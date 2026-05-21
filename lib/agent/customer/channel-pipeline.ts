import { connectPlatformDB } from "@/lib/db/platform";
import { createConnector } from "@/lib/agent/connectors";
import { createCustomerAgent, CustomerAgentResponse } from "./customer-agent";
import { ChannelRouter, ChannelMessage } from "./channel-router";
import { AnalyticsEngine, createAnalyticsEngine } from "./analytics-engine";
import { isOutsideBusinessHours } from "./business-hours";
import { fireWebhook, fireConversationResolved } from "@/lib/webhooks/dispatch";
import { pusherService } from "@/lib/realtime/pusher-server";
import Conversation from "@/lib/models/conversation";
import ConversationFlow from "@/lib/models/conversation-flow";
import Project from "@/lib/models/project";
import type { IConversation } from "@/lib/models/conversation";
import type { IProject } from "@/lib/models/project";
import type { CollectionSchema } from "@/lib/agent/connectors";

/**
 * Channel Pipeline — processes inbound channel messages through the full
 * Customer Agent pipeline and delivers responses back through the Channel Router.
 *
 * This module wires together:
 * - Channel Router: normalize + route inbound, deliver outbound
 * - Customer Agent: process message (flows, KB, escalation, AI response)
 * - Analytics Engine: sentiment analysis on each message
 * - Pusher: real-time notifications for escalation events
 * - Webhook dispatch: conversation lifecycle events
 *
 * Used by channel webhook receivers (WhatsApp, Email, SMS, Slack, Discord)
 * to process messages end-to-end rather than just routing them.
 *
 * Requirements: 1.1, 2.7, 5.2, 9.1-9.4
 */

export interface ChannelPipelineResult {
  conversationId: string;
  response: string;
  escalated: boolean;
  delivered: boolean;
  deliveryError?: string;
  sentimentScore?: number;
}

/**
 * Process an inbound channel message through the full Customer Agent pipeline.
 *
 * Pipeline:
 * 1. Normalize and route the inbound message (Channel Router)
 * 2. Run sentiment analysis on the customer message (Analytics Engine)
 * 3. Process through Customer Agent (flows, KB, escalation, AI response)
 * 4. Deliver the response back through the originating channel (Channel Router)
 * 5. Fire webhook events for conversation lifecycle
 * 6. Publish Pusher events for real-time updates
 *
 * @param project - The project with customer agent mode enabled
 * @param channelMessage - The normalized inbound channel message
 * @param router - The Channel Router instance (with adapters registered)
 * @returns Pipeline result with response and delivery status
 */
export async function processChannelMessage(
  project: IProject,
  channelMessage: ChannelMessage,
  router: ChannelRouter
): Promise<ChannelPipelineResult> {
  await connectPlatformDB();

  // Step 1: Route inbound — find or create conversation
  const conversation = await router.routeInbound(project._id.toString(), channelMessage);
  const isNew = conversation.messages.length <= 1;

  // Step 2: Run sentiment analysis on the customer message
  const analyticsEngine = createAnalyticsEngine();
  let sentimentScore: number | undefined;
  try {
    sentimentScore = await analyticsEngine.analyzeSentiment(channelMessage.content);
    // Update conversation sentiment score
    conversation.sentimentScore = sentimentScore;

    // Flag if below threshold
    if (analyticsEngine.checkSentimentFlag(sentimentScore)) {
      conversation.metadata = {
        ...conversation.metadata,
        negative_sentiment_flagged: true,
      };
    }
  } catch {
    // Sentiment analysis failure is non-critical — continue pipeline
  }

  // Step 3: Process through Customer Agent pipeline
  const connectionString = getProjectConnectionString(project);
  if (!connectionString) {
    // No connection string configured — can't process DB queries
    // Still respond with KB/flow-based answers
    const response = await processWithoutDB(project, conversation, channelMessage.content, isNew);
    await conversation.save();

    // Step 4: Deliver response back through the channel
    const deliveryResult = await deliverResponse(router, conversation, response.content);

    return {
      conversationId: conversation._id.toString(),
      response: response.content,
      escalated: response.escalated,
      delivered: deliveryResult.success,
      deliveryError: deliveryResult.error,
      sentimentScore,
    };
  }

  // Connect to the project's database
  const connector = createConnector(project.dbType, connectionString);
  await connector.connect();

  try {
    // Discover or use cached schema
    const schema = await getSchema(project, connector);

    // Load active conversation flows
    const flows = await ConversationFlow.find({
      projectId: project._id,
      isActive: true,
    }).lean();

    // Create the Customer Agent
    const customerAgent = createCustomerAgent({
      project,
      connector,
      schema,
      flows,
      channelRouter: router,
    });

    // Process the message
    const response = await customerAgent.processMessage(
      conversation,
      channelMessage.content,
      isNew
    );

    // Append AI response to conversation
    if (response.content) {
      conversation.messages.push({
        role: "assistant",
        content: response.content,
        timestamp: new Date(),
        channel: channelMessage.channel,
      });
    }

    await conversation.save();

    // Step 4: Deliver response back through the originating channel
    let deliveryResult: { success: boolean; error?: string } = { success: true };
    if (response.content && !response.escalated) {
      deliveryResult = await deliverResponse(router, conversation, response.content);
    }

    // Step 5: Fire webhook events
    if (response.escalated) {
      // Escalation webhook is already fired by HandoffEngine.escalate()
      // Pusher notification is already fired by HandoffEngine.escalate()
    }

    // Step 6: Publish real-time update for new messages
    try {
      await pusherService.trigger(
        `private-conversation-${conversation._id.toString()}`,
        "conversation:message",
        {
          conversationId: conversation._id.toString(),
          message: {
            role: "assistant",
            content: response.content,
            timestamp: new Date().toISOString(),
            channel: channelMessage.channel,
          },
        }
      );
    } catch {
      // Pusher failure is non-critical
    }

    return {
      conversationId: conversation._id.toString(),
      response: response.content,
      escalated: response.escalated,
      delivered: deliveryResult.success,
      deliveryError: deliveryResult.error,
      sentimentScore,
    };
  } finally {
    try {
      await connector.disconnect();
    } catch {
      // Non-critical
    }
  }
}

/**
 * Deliver a response back through the Channel Router with retry logic.
 * If initial delivery fails, retries up to 3 times with exponential backoff.
 *
 * Requirements: 2.7, 2.8
 */
async function deliverResponse(
  router: ChannelRouter,
  conversation: IConversation,
  content: string
): Promise<{ success: boolean; error?: string }> {
  // First attempt
  const result = await router.deliverOutbound(conversation, content);

  if (result.success) {
    return { success: true };
  }

  // Retry with exponential backoff (up to 3 attempts total)
  for (let attempt = 1; attempt <= 3; attempt++) {
    const retryResult = await router.retryDelivery(conversation, content, attempt);
    if (retryResult.success) {
      return { success: true };
    }
  }

  return { success: false, error: result.error };
}

/**
 * Process a message without database connectivity.
 * Uses only Knowledge Base and conversation flows.
 */
async function processWithoutDB(
  project: IProject,
  conversation: IConversation,
  message: string,
  isNew: boolean
): Promise<CustomerAgentResponse> {
  const flows = await ConversationFlow.find({
    projectId: project._id,
    isActive: true,
  }).lean();

  // Create a minimal connector stub that does nothing
  const stubConnector = {
    connect: async () => {},
    disconnect: async () => {},
    discoverSchema: async () => [],
    query: async () => ({ data: [], count: 0 }),
  } as any;

  const customerAgent = createCustomerAgent({
    project,
    connector: stubConnector,
    schema: [],
    flows,
  });

  return customerAgent.processMessage(conversation, message, isNew);
}

/**
 * Get the project's connection string from its configuration.
 * Returns null if not configured.
 */
function getProjectConnectionString(project: IProject): string | null {
  // The connection string may be stored in the project's metadata or environment
  // For customer agent mode, it's typically stored in the project config
  return (project as any).connectionString || (project as any).dbConnectionString || null;
}

/**
 * Get schema for the project, using cache when available.
 */
async function getSchema(project: IProject, connector: any): Promise<CollectionSchema[]> {
  const cacheAge = project.schemaCachedAt
    ? Date.now() - new Date(project.schemaCachedAt).getTime()
    : Infinity;

  const hasFreshCache =
    cacheAge < 5 * 60 * 1000 &&
    project.schemaCache &&
    Object.keys(project.schemaCache).length > 0;

  if (hasFreshCache) {
    return Object.values(project.schemaCache) as CollectionSchema[];
  }

  const schema = await connector.discoverSchema();
  if (schema.length > 0) {
    project.schemaCache = Object.fromEntries(schema.map((s: CollectionSchema) => [s.name, s]));
    project.schemaCachedAt = new Date();
    await project.save();
  }

  return schema;
}
