import { authenticateApiKey } from "@/lib/auth/api-key";
import { connectPlatformDB } from "@/lib/db/platform";
import { createConnector } from "@/lib/agent/connectors";
import { createCustomerAgent, CustomerAgentResponse } from "@/lib/agent/customer/customer-agent";
import { isOutsideBusinessHours } from "@/lib/agent/customer/business-hours";
import { fireWebhook } from "@/lib/webhooks/dispatch";
import Conversation from "@/lib/models/conversation";
import ConversationFlow from "@/lib/models/conversation-flow";
import type { IConversation } from "@/lib/models/conversation";
import type { CollectionSchema } from "@/lib/agent/connectors";

export const maxDuration = 60;

// ── CORS headers for cross-origin widget/SDK usage ───────────────────────────
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * POST /api/v1/customer-chat
 *
 * Customer-facing chat endpoint for the widget/SDK.
 * Accepts messages from end-users authenticated via API key.
 * Routes through the Customer Agent pipeline:
 *   persona → flow check → KB search → escalation check → AI response
 *
 * Body:
 *   - message: string (required) — the customer's message
 *   - conversationId?: string — existing conversation ID to continue
 *   - externalUserId?: string — customer identifier for multi-tenant scoping
 *   - connectionString: string (required) — database connection string
 *   - filter?: Record<string, any> — mandatory filter for multi-tenant data scoping
 *   - metadata?: Record<string, any> — additional metadata to store on the conversation
 *
 * Requirements: 1.1, 6.1, 6.3, 6.6, 5.5
 */
export async function POST(request: Request) {
  const auth = await authenticateApiKey(request);
  if (auth instanceof Response) {
    const headers = new Headers(auth.headers);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
    return new Response(auth.body, { status: auth.status, headers });
  }

  const { project, logRequest } = auth;
  const startTime = Date.now();

  try {
    const body = await request.json();
    const { message, conversationId, externalUserId, connectionString, filter, metadata } = body;

    // Validate required fields
    if (!message || typeof message !== "string" || message.trim().length === 0) {
      logRequest({ status: 400, latencyMs: Date.now() - startTime, error: "message is required" });
      return Response.json(
        { error: "message is required" },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // connectionString is optional for customer chat — when omitted, DB tools are disabled
    // and the agent uses only persona, knowledge base, flows, and escalation
    const hasDatabase = !!connectionString;

    // Verify customer agent mode is enabled
    if (!project.customerAgent?.enabled) {
      logRequest({ status: 403, latencyMs: Date.now() - startTime, error: "Customer agent mode is not enabled" });
      return Response.json(
        { error: "Customer agent mode is not enabled for this project" },
        { status: 403, headers: CORS_HEADERS }
      );
    }

    await connectPlatformDB();

    // Find or create conversation
    const { conversation, isNew } = await findOrCreateConversation(
      project._id.toString(),
      conversationId,
      externalUserId || null,
      filter,
      metadata
    );

    // Append the customer's message to the conversation
    conversation.messages.push({
      role: "user",
      content: message.trim(),
      timestamp: new Date(),
      channel: "widget",
    });

    // Connect to the customer's database (only if connectionString provided)
    let connector: any = null;
    let schema: CollectionSchema[] = [];

    if (hasDatabase) {
      connector = createConnector(project.dbType, connectionString);
      await connector.connect();

      // Discover or use cached schema
      const cacheAge = project.schemaCachedAt
        ? Date.now() - new Date(project.schemaCachedAt).getTime()
        : Infinity;
      const hasFreshCache =
        cacheAge < 5 * 60 * 1000 &&
        project.schemaCache &&
        Object.keys(project.schemaCache).length > 0;

      if (hasFreshCache) {
        schema = Object.values(project.schemaCache) as CollectionSchema[];
      } else {
        schema = await connector.discoverSchema();
        if (schema.length > 0) {
          project.schemaCache = Object.fromEntries(schema.map((s) => [s.name, s]));
          project.schemaCachedAt = new Date();
          await project.save();
        }
      }
    }

    // Load active conversation flows for this project
    const flows = await ConversationFlow.find({
      projectId: project._id,
      isActive: true,
    }).lean();

    // Create the Customer Agent instance
    const customerAgent = createCustomerAgent({
      project,
      connector,
      schema,
      flows,
    });

    // Determine if this is the first interaction (for welcome message / auto-reply)
    const isFirstInteraction = isNew || conversation.messages.length <= 1;

    // Process the message through the Customer Agent pipeline
    let response: CustomerAgentResponse;

    // Handle welcome message for new conversations during business hours
    if (isFirstInteraction && !isAutoReplyScenario(project)) {
      // Send welcome message first, then process the actual message
      const welcomeMessage = customerAgent.getWelcomeMessage();
      if (welcomeMessage) {
        conversation.messages.push({
          role: "assistant",
          content: welcomeMessage,
          timestamp: new Date(),
          channel: "widget",
        });
      }
    }

    // Process through the full pipeline
    response = await customerAgent.processMessage(
      conversation,
      message.trim(),
      isFirstInteraction
    );

    // If the response has content, append it to the conversation
    if (response.content) {
      conversation.messages.push({
        role: "assistant",
        content: response.content,
        timestamp: new Date(),
        channel: "widget",
      });
    }

    // Run sentiment analysis on the customer message (Analytics Engine)
    // Requirements: 8.5
    try {
      const { createAnalyticsEngine } = await import("@/lib/agent/customer/analytics-engine");
      const analyticsEngine = createAnalyticsEngine();
      const sentimentScore = await analyticsEngine.analyzeSentiment(message.trim());
      conversation.sentimentScore = sentimentScore;

      // Flag if below threshold
      if (analyticsEngine.checkSentimentFlag(sentimentScore)) {
        conversation.metadata = {
          ...conversation.metadata,
          negative_sentiment_flagged: true,
        };
      }
    } catch {
      // Sentiment analysis failure is non-critical — continue
    }

    // Save the conversation
    await conversation.save();

    // Fire webhook for new conversations
    if (isNew) {
      fireWebhook(project._id.toString(), "conversation.created", {
        conversationId: conversation._id.toString(),
        projectId: project._id.toString(),
        customerId: externalUserId || null,
        channel: "widget",
        timestamp: new Date().toISOString(),
      }).catch(() => {});
    }

    // Fire escalation webhook and Pusher notification if escalated
    // (Already handled by HandoffEngine.escalate() in the Customer Agent pipeline)

    // Publish real-time message event via Pusher for Live Inbox
    // Requirements: 5.2, 7.1
    if (response.content) {
      try {
        const { pusherService } = await import("@/lib/realtime/pusher-server");
        await pusherService.trigger(
          `private-conversation-${conversation._id.toString()}`,
          "conversation:message",
          {
            conversationId: conversation._id.toString(),
            message: {
              role: "assistant",
              content: response.content,
              timestamp: new Date().toISOString(),
              channel: "widget",
            },
          }
        );
      } catch {
        // Pusher failure is non-critical
      }
    }

    // Disconnect from the customer's database (if connected)
    if (connector) {
      try {
        await connector.disconnect();
      } catch {
        // Non-critical — ignore disconnect errors
      }
    }

    // Build the response payload
    const responsePayload: Record<string, any> = {
      conversationId: conversation._id.toString(),
      response: response.content,
      escalated: response.escalated,
      autoReply: response.autoReply,
      flowActive: response.flowActive,
      resolved: conversation.status === "resolved",
    };

    // Include welcome message in response if it was sent
    if (isFirstInteraction && !isAutoReplyScenario(project) && !response.autoReply) {
      const welcomeMessage = customerAgent.getWelcomeMessage();
      if (welcomeMessage) {
        responsePayload.welcomeMessage = welcomeMessage;
      }
    }

    // Include metadata if present
    if (response.metadata.ragSources) {
      responsePayload.sources = response.metadata.ragSources;
    }
    if (response.metadata.flowSession) {
      responsePayload.flowSession = {
        flowId: response.metadata.flowSession.flowId,
        currentNodeId: response.metadata.flowSession.currentNodeId,
      };
    }

    logRequest({
      status: 200,
      latencyMs: Date.now() - startTime,
      userMessage: message.trim().slice(0, 500),
    });

    return Response.json(responsePayload, { status: 200, headers: CORS_HEADERS });
  } catch (error: any) {
    const errorMessage = error.message || "Internal server error";
    logRequest({ status: 500, latencyMs: Date.now() - startTime, error: errorMessage });
    return Response.json(
      { error: "An error occurred processing your message. Please try again." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

/**
 * Find an existing conversation or create a new one.
 * If conversationId is provided, look it up directly.
 * Otherwise, find the most recent open conversation for the externalUserId.
 */
async function findOrCreateConversation(
  projectId: string,
  conversationId: string | undefined,
  externalUserId: string | null,
  filter?: Record<string, any>,
  metadata?: Record<string, any>
): Promise<{ conversation: IConversation; isNew: boolean }> {
  // If a specific conversation ID is provided, use it
  if (conversationId) {
    const existing = await Conversation.findOne({
      _id: conversationId,
      projectId,
    });

    if (existing) {
      return { conversation: existing, isNew: false };
    }
    // If not found, fall through to create a new one
  }

  // Try to find an existing open conversation for this user
  if (externalUserId) {
    const existing = await Conversation.findOne({
      projectId,
      externalUserId,
      status: { $in: ["open", "pending_handoff", "human_assigned"] },
    }).sort({ updatedAt: -1 });

    if (existing) {
      return { conversation: existing, isNew: false };
    }
  }

  // Create a new conversation
  const conversationData: Record<string, any> = {
    projectId,
    externalUserId,
    title: "Customer conversation",
    messages: [],
    status: "open",
    channel: "widget",
    metadata: {
      ...(metadata || {}),
      ...(filter ? { mandatoryFilter: filter } : {}),
    },
  };

  const conversation = await Conversation.create(conversationData);
  return { conversation, isNew: true };
}

/**
 * Check if the current request would trigger an auto-reply (outside business hours).
 * Used to determine whether to send the welcome message.
 */
function isAutoReplyScenario(project: any): boolean {
  const config = project.customerAgent?.businessHours;
  if (!config || !config.enabled) return false;

  return isOutsideBusinessHours(config);
}
