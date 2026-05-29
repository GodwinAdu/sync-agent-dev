import { openai } from "@ai-sdk/openai";
import { streamText, stepCountIs } from "ai";
import { authenticateApiKey } from "@/lib/auth/api-key";
import { connectPlatformDB } from "@/lib/db/platform";
import { createConnector } from "@/lib/agent/connectors";
import { isOutsideBusinessHours } from "@/lib/agent/customer/business-hours";
import { buildCustomerAgentSystemPrompt, RAGChunk } from "@/lib/agent/system-prompt";
import { createAgentTools } from "@/lib/agent/tools/database";
import { getEffectiveOperations, filterSchema } from "@/lib/agent/customer/customer-agent";
import { KnowledgeBaseService } from "@/lib/agent/customer/knowledge-base";
import { HandoffEngine } from "@/lib/agent/customer/handoff-engine";
import { matchTrigger, startFlow, advanceFlow } from "@/lib/agent/customer/flow-engine";
import { shouldAIRespond } from "@/lib/agent/customer/state-machine";
import { shouldAutoReply } from "@/lib/agent/customer/business-hours";
import Conversation from "@/lib/models/conversation";
import ConversationFlow from "@/lib/models/conversation-flow";
import type { IConversation } from "@/lib/models/conversation";
import type { CollectionSchema } from "@/lib/agent/connectors";

export const maxDuration = 60;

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
 * POST /api/v1/customer-chat/stream
 *
 * Streaming version of the customer chat endpoint.
 * Returns a text stream for real-time token delivery to the widget.
 * Provides a much more natural conversation experience.
 *
 * Body:
 *   - message: string (required)
 *   - conversationId?: string
 *   - externalUserId?: string
 *   - connectionString?: string
 *   - filter?: Record<string, any>
 *   - metadata?: Record<string, any>
 *   - history?: { role: string; content: string }[] — recent client-side messages for context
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
    const { message, conversationId, externalUserId, connectionString, filter, metadata, history } = body;

    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return Response.json({ error: "message is required" }, { status: 400, headers: CORS_HEADERS });
    }

    if (!project.customerAgent?.enabled) {
      return Response.json(
        { error: "Customer agent mode is not enabled" },
        { status: 403, headers: CORS_HEADERS }
      );
    }

    await connectPlatformDB();

    // Find or create conversation
    const { conversation, isNew } = await findOrCreateConversation(
      project._id.toString(), conversationId, externalUserId || null, filter, metadata
    );

    // Append user message
    conversation.messages.push({
      role: "user", content: message.trim(), timestamp: new Date(), channel: "widget",
    });

    // Check if AI should respond (state machine)
    if (!shouldAIRespond(conversation)) {
      const pendingMsg = conversation.status === "pending_handoff"
        ? "Thank you for your message. A human agent will be with you shortly."
        : "";
      await conversation.save();
      return new Response(pendingMsg, {
        headers: { "Content-Type": "text/plain; charset=utf-8", ...CORS_HEADERS },
      });
    }

    // Check business hours for new conversations
    const businessHoursConfig = project.customerAgent?.businessHours;
    if (businessHoursConfig && isNew) {
      const autoReplyResult = shouldAutoReply(businessHoursConfig, false);
      if (autoReplyResult.shouldReply && autoReplyResult.message) {
        conversation.messages.push({
          role: "assistant", content: autoReplyResult.message, timestamp: new Date(), channel: "widget",
        });
        await conversation.save();
        return new Response(autoReplyResult.message, {
          headers: { "Content-Type": "text/plain; charset=utf-8", ...CORS_HEADERS },
        });
      }
    }


    // Check conversation flows
    const flows = await ConversationFlow.find({ projectId: project._id, isActive: true }).lean();
    const activeSession = conversation.metadata?.flowSession;
    if (activeSession) {
      const activeFlow = flows.find((f: any) => f._id?.toString() === activeSession.flowId);
      if (activeFlow) {
        const { advanceFlow } = await import("@/lib/agent/customer/flow-engine");
        const stepResult = advanceFlow(message.trim(), activeSession, activeFlow);
        if (stepResult.type !== "fallback") {
          let content = stepResult.content || "";
          if (stepResult.options?.length) {
            content += "\n\n" + stepResult.options.map((opt: string, i: number) => `${i + 1}. ${opt}`).join("\n");
          }
          conversation.metadata = { ...conversation.metadata, flowSession: stepResult.session ?? null };
          if (content) {
            conversation.messages.push({ role: "assistant", content, timestamp: new Date(), channel: "widget" });
          }
          await conversation.save();
          return new Response(content, {
            headers: { "Content-Type": "text/plain; charset=utf-8", ...CORS_HEADERS,
              "X-Conversation-Id": conversation._id.toString(),
              "X-Flow-Active": "true",
              "X-Escalated": stepResult.type === "escalate" ? "true" : "false",
            },
          });
        }
        conversation.metadata = { ...conversation.metadata, flowSession: null };
      }
    } else {
      const activeFlows = flows.filter((f: any) => f.isActive);
      if (activeFlows.length > 0) {
        const matchResult = matchTrigger(message.trim(), activeFlows as any);
        if (matchResult.matched && matchResult.flow) {
          const stepResult = startFlow(matchResult.flow as any);
          let content = stepResult.content || "";
          if (stepResult.options?.length) {
            content += "\n\n" + stepResult.options.map((opt: string, i: number) => `${i + 1}. ${opt}`).join("\n");
          }
          conversation.metadata = { ...conversation.metadata, flowSession: stepResult.session ?? null };
          if (content) {
            conversation.messages.push({ role: "assistant", content, timestamp: new Date(), channel: "widget" });
          }
          await conversation.save();
          return new Response(content, {
            headers: { "Content-Type": "text/plain; charset=utf-8", ...CORS_HEADERS,
              "X-Conversation-Id": conversation._id.toString(),
              "X-Flow-Active": "true",
            },
          });
        }
      }
    }

    // Evaluate escalation rules
    const handoffEngine = new HandoffEngine();
    const escalationResult = await handoffEngine.evaluate(project, conversation, message.trim());
    if (escalationResult.shouldEscalate) {
      await handoffEngine.escalate(conversation, escalationResult.reason!, escalationResult.ruleId!);
      const escalationMsg = "I'm connecting you with a human agent who can better assist you. Please hold on.";
      conversation.messages.push({ role: "assistant", content: escalationMsg, timestamp: new Date(), channel: "widget" });
      await conversation.save();
      return new Response(escalationMsg, {
        headers: { "Content-Type": "text/plain; charset=utf-8", ...CORS_HEADERS,
          "X-Conversation-Id": conversation._id.toString(),
          "X-Escalated": "true",
        },
      });
    }


    // Search Knowledge Base for RAG context
    let ragChunks: RAGChunk[] = [];
    try {
      const kbService = new KnowledgeBaseService();
      const results = await kbService.search(project._id.toString(), message.trim(), 5);
      ragChunks = results.map((r) => ({
        content: r.content, documentTitle: r.documentTitle,
        documentId: r.documentId, score: r.score,
      }));
    } catch { /* KB search failure is non-critical */ }

    // Connect to database if connectionString provided
    let connector: any = null;
    let schema: CollectionSchema[] = [];
    if (connectionString) {
      try {
        connector = createConnector(project.dbType, connectionString);
        await connector.connect();
        const cacheAge = project.schemaCachedAt ? Date.now() - new Date(project.schemaCachedAt).getTime() : Infinity;
        const hasFreshCache = cacheAge < 5 * 60 * 1000 && project.schemaCache && Object.keys(project.schemaCache).length > 0;
        if (hasFreshCache) {
          schema = Object.values(project.schemaCache) as CollectionSchema[];
        } else {
          schema = await connector.discoverSchema();
          if (schema.length > 0) {
            project.schemaCache = Object.fromEntries(schema.map((s: CollectionSchema) => [s.name, s]));
            project.schemaCachedAt = new Date();
            await project.save();
          }
        }
      } catch { /* DB connection failure — continue without DB tools */ }
    }

    // Build system prompt
    const persona = project.customerAgent?.persona ?? {
      name: "Support Agent", avatarUrl: "", welcomeMessage: "Hello! How can I help you today?",
      toneDirective: "", fallbackMessage: "I'm sorry, I couldn't find an answer to your question.",
    };
    const confirmWrites = project.customerAgent?.confirmWrites ?? true;
    const effectiveOps = getEffectiveOperations(project);
    const filteredSchema = filterSchema(schema, project.allowedCollections || [], project.blockedCollections || []);
    const mandatoryFilter: Record<string, any> = {};
    if (conversation.externalUserId) mandatoryFilter.userId = conversation.externalUserId;
    const projectFilter = conversation.metadata?.mandatoryFilter;
    if (projectFilter && typeof projectFilter === "object") Object.assign(mandatoryFilter, projectFilter);

    const systemPrompt = buildCustomerAgentSystemPrompt({
      persona, toneDirective: persona.toneDirective || "", ragChunks,
      projectName: project.name, dbType: project.dbType, schema: filteredSchema,
      allowedOps: effectiveOps, mandatoryFilter, confirmWrites,
    });

    // Build DB tools (if connected)
    let tools: Record<string, any> = {};
    if (connector && filteredSchema.length > 0) {
      tools = createAgentTools(
        connector, filteredSchema, effectiveOps,
        project.allowedCollections || [], project.blockedCollections || [],
        mandatoryFilter
      );
    }

    // Build message history for context
    const aiMessages: { role: "user" | "assistant"; content: string }[] = [];
    // Use client-provided history if available, otherwise use stored conversation
    if (history && Array.isArray(history) && history.length > 0) {
      for (const msg of history.slice(-16)) {
        if (msg.role === "user" || msg.role === "assistant") {
          aiMessages.push({ role: msg.role, content: msg.content });
        }
      }
    } else {
      const recentMessages = conversation.messages.slice(-16);
      for (const msg of recentMessages) {
        if (msg.role === "user") aiMessages.push({ role: "user", content: msg.content });
        else if (msg.role === "assistant") aiMessages.push({ role: "assistant", content: msg.content });
      }
    }
    // Add current message
    aiMessages.push({ role: "user", content: message.trim() });


    // Stream the AI response
    const encoder = new TextEncoder();
    const responseStream = new ReadableStream({
      async start(controller) {
        try {
          const result = streamText({
            model: openai("gpt-4o-mini"),
            system: systemPrompt,
            messages: aiMessages,
            tools: Object.keys(tools).length > 0 ? tools : undefined,
            maxOutputTokens: 4096,
            temperature: 0.4,
            stopWhen: stepCountIs(8),
          });

          let fullText = "";
          const reader = result.toTextStreamResponse().body?.getReader();
          const decoder = new TextDecoder();

          if (reader) {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              controller.enqueue(value);
              const chunk = decoder.decode(value, { stream: true });
              // Extract actual text tokens (format: "0:\"text\"")
              for (const line of chunk.split("\n")) {
                const trimmed = line.trim();
                if (trimmed.startsWith("0:")) {
                  try {
                    const parsed = JSON.parse(trimmed.substring(2));
                    if (typeof parsed === "string") fullText += parsed;
                  } catch {}
                }
              }
            }
          }

          // Save the full response to conversation
          if (fullText) {
            conversation.messages.push({
              role: "assistant", content: fullText, timestamp: new Date(), channel: "widget",
            });
          }
          await conversation.save();

          // Disconnect DB
          if (connector) {
            try { await connector.disconnect(); } catch {}
          }

          logRequest({ status: 200, latencyMs: Date.now() - startTime, userMessage: message.trim().slice(0, 500) });
        } catch (e: any) {
          const errorMsg = "I'm sorry, I encountered an issue. Would you like me to connect you with a human agent?";
          controller.enqueue(encoder.encode(errorMsg));
          logRequest({ status: 500, latencyMs: Date.now() - startTime, error: e.message });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(responseStream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "X-Conversation-Id": conversation._id.toString(),
        ...CORS_HEADERS,
      },
    });
  } catch (error: any) {
    logRequest({ status: 500, latencyMs: Date.now() - startTime, error: error.message });
    return Response.json(
      { error: "An error occurred. Please try again." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

async function findOrCreateConversation(
  projectId: string, conversationId: string | undefined,
  externalUserId: string | null, filter?: Record<string, any>, metadata?: Record<string, any>
): Promise<{ conversation: IConversation; isNew: boolean }> {
  if (conversationId) {
    const existing = await Conversation.findOne({ _id: conversationId, projectId });
    if (existing) return { conversation: existing, isNew: false };
  }
  if (externalUserId) {
    const existing = await Conversation.findOne({
      projectId, externalUserId, status: { $in: ["open", "pending_handoff", "human_assigned"] },
    }).sort({ updatedAt: -1 });
    if (existing) return { conversation: existing, isNew: false };
  }
  const conversation = await Conversation.create({
    projectId, externalUserId, title: "Customer conversation",
    messages: [], status: "open", channel: "widget",
    metadata: { ...(metadata || {}), ...(filter ? { mandatoryFilter: filter } : {}) },
  });
  return { conversation, isNew: true };
}
