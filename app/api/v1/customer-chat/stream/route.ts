import { fireConversationCreated } from "@/lib/webhooks/dispatch";
import { writeReply } from "@/lib/agent/customer/reply";
import { authenticateApiKey } from "@/lib/auth/api-key";
import { connectPlatformDB } from "@/lib/db/platform";
import { createConnector } from "@/lib/agent/connectors";
import { isOutsideBusinessHours } from "@/lib/agent/customer/business-hours";
import { buildCustomerAgentSystemPrompt, RAGChunk } from "@/lib/agent/system-prompt";
import { announceUpdate } from "@/lib/realtime/announce";
import { loadSchema } from "@/lib/agent/schema-cache";
import { getEffectiveOperations } from "@/lib/agent/customer/customer-agent";
import { customerDatabase, customerDatabaseTools, customerFilter } from "@/lib/agent/customer/customer-database";
import { findOrCreateConversation } from "@/lib/agent/customer/find-conversation";
import { KnowledgeBaseService } from "@/lib/agent/customer/knowledge-base";
import { HandoffEngine } from "@/lib/agent/customer/handoff-engine";
import { matchTrigger, startFlow, advanceFlow } from "@/lib/agent/customer/flow-engine";
import { shouldAIRespond } from "@/lib/agent/customer/state-machine";
import { shouldAutoReply } from "@/lib/agent/customer/business-hours";
import ConversationFlow from "@/lib/models/conversation-flow";
import type { CollectionSchema } from "@/lib/agent/connectors";

export const maxDuration = 120;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
  // Without this a page on another site can't read them
  "Access-Control-Expose-Headers": "X-Conversation-Id, X-Escalated, X-Flow-Active",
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

  const { project, operations, logRequest } = auth;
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
    const { conversation, isNew } = await findOrCreateConversation({
      projectId: project._id.toString(), conversationId, externalUserId, filter, metadata,
    });

    if (isNew) {
      fireConversationCreated({
        projectId: project._id.toString(),
        conversationId: conversation._id.toString(),
        customerIdentifier: externalUserId || "",
        channel: "widget",
      }).catch(() => {});
    }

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
      await announceUpdate(conversation);
      return new Response(pendingMsg, {
        headers: { "Content-Type": "text/plain; charset=utf-8", ...CORS_HEADERS,
          "X-Conversation-Id": conversation._id.toString(),
          "X-Escalated": "true",
        },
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
          headers: { "Content-Type": "text/plain; charset=utf-8", ...CORS_HEADERS, "X-Conversation-Id": conversation._id.toString() },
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
          if (stepResult.type === "escalate") {
            await new HandoffEngine().escalate(conversation, "A conversation flow asked for a person", "flow");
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
          if (stepResult.type === "escalate") {
            await new HandoffEngine().escalate(conversation, "A conversation flow asked for a person", "flow");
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
        schema = await loadSchema(project, connector, connectionString);
      } catch { /* DB connection failure — continue without DB tools */ }
    }

    // Build system prompt
    const persona = project.customerAgent?.persona ?? {
      name: "Support Agent", avatarUrl: "", welcomeMessage: "Hello! How can I help you today?",
      toneDirective: "", fallbackMessage: "I'm sorry, I couldn't find an answer to your question.",
    };
    const confirmWrites = project.customerAgent?.confirmWrites ?? true;
    const effectiveOps = getEffectiveOperations(project, operations);
    const database = customerDatabase({ project, connector, schema, conversation, operations: effectiveOps });

    const systemPrompt = buildCustomerAgentSystemPrompt({
      persona, toneDirective: persona.toneDirective || "", ragChunks,
      projectName: project.name, dbType: project.dbType, schema: database?.schema ?? [],
      allowedOps: database ? effectiveOps : [], mandatoryFilter: customerFilter(conversation), confirmWrites,
    });

    const tools = customerDatabaseTools(database, project._id.toString(), conversation._id.toString());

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
      // Without the last one: the current message is added below
      const recentMessages = conversation.messages.slice(-17, -1);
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
        // The reply is finished and saved even when the customer has closed the page
        const send = (text: string) => {
          try {
            controller.enqueue(encoder.encode(text));
          } catch { /* the page is gone */ }
        };
        try {
          const { text: fullText, toolsUsed, tokens } = await writeReply({ system: systemPrompt, messages: aiMessages, tools, onText: send });

          // Save the full response to conversation
          conversation.messages.push({
            role: "assistant", content: fullText, timestamp: new Date(), channel: "widget",
          });
          await conversation.save();

          logRequest({ status: 200, latencyMs: Date.now() - startTime, toolsUsed, tokensUsed: tokens, userMessage: message.trim().slice(0, 500) });
        } catch (e: any) {
          const errorMsg = "I'm sorry, I encountered an issue. Would you like me to connect you with a human agent?";
          send(errorMsg);
          await conversation.save().catch(() => {}); // keep the customer's message
          logRequest({ status: 500, latencyMs: Date.now() - startTime, error: e.message });
        } finally {
          await connector?.disconnect().catch(() => {});
          try {
            controller.close();
          } catch { /* the page is gone */ }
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
