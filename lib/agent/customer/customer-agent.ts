import { IProject } from "@/lib/models/project";
import { IConversation, IDbOperationLog } from "@/lib/models/conversation";
import { ChannelRouter, ChannelMessage } from "./channel-router";
import { matchTrigger, startFlow, advanceFlow, FlowSession, FlowStepResult } from "./flow-engine";
import { IKnowledgeBaseService, KnowledgeBaseService } from "./knowledge-base";
import { HandoffEngine, IHandoffEngine, EscalationResult } from "./handoff-engine";
import { shouldAIRespond } from "./state-machine";
import { checkBusinessHours, shouldAutoReply } from "./business-hours";
import { buildCustomerAgentSystemPrompt, RAGChunk, buildAttachmentInstructions, AttachmentContext } from "@/lib/agent/system-prompt";
import { AgentOrchestrator } from "@/lib/agent/orchestrator";
import { createAgentTools } from "@/lib/agent/tools/database";
import { fireConversationDbOperation } from "@/lib/webhooks/dispatch";
import type { CollectionSchema, DBConnector } from "@/lib/agent/connectors";
import { IConversationFlow } from "@/lib/models/conversation-flow";
import ActionConfiguration from "@/lib/models/action-configuration";
import { createActionTools } from "@/lib/agent/tools/actions";
import { loadMemoriesForPrompt } from "@/lib/agent/memory-loader";
import { createMemoryTools } from "@/lib/agent/tools/memory";
import { createPlanningTools } from "@/lib/agent/tools/planning";
import { createExternalApiTools } from "@/lib/agent/tools/external-api";
import { loadSuggestionsForPrompt } from "@/lib/agent/suggestions/loader";
import {
  validateAttachments,
  extractText,
  buildCurrentMessageContent,
  reconstructContentFromMetadata,
} from "@/lib/agent/attachments";
import type {
  RawAttachment,
  ClassifiedAttachment,
  MessageContent,
  MultiPartMessage,
  ExtractionResult,
} from "@/lib/agent/attachments";

/**
 * Result of processing a customer message through the Customer Agent pipeline.
 */
export interface CustomerAgentResponse {
  /** The response content to deliver to the customer */
  content: string;
  /** Whether the conversation was escalated to a human agent */
  escalated: boolean;
  /** Whether the response is an auto-reply (outside business hours) */
  autoReply: boolean;
  /** Whether a flow is active */
  flowActive: boolean;
  /** Metadata about the response */
  metadata: {
    ragSources?: { documentTitle: string; documentId: string }[];
    dbOperations?: IDbOperationLog[];
    flowSession?: FlowSession | null;
    suggestionChips?: { text: string; priority: number }[];
  };
}

/**
 * Configuration for the Customer Agent.
 */
export interface CustomerAgentConfig {
  project: IProject;
  connector: DBConnector;
  schema: CollectionSchema[];
  knowledgeBaseService?: IKnowledgeBaseService;
  handoffEngine?: IHandoffEngine;
  channelRouter?: ChannelRouter;
  flows?: IConversationFlow[];
  generateAIResponse?: AIResponseGenerator;
}

/**
 * Function type for generating AI responses.
 * Abstracted to allow dependency injection for testing.
 */
export type AIResponseGenerator = (
  systemPrompt: string,
  messages: MultiPartMessage[],
  tools: Record<string, any>
) => Promise<{ text: string; toolResults?: ToolCallResult[] }>;

/**
 * Result from a tool call during AI response generation.
 */
export interface ToolCallResult {
  toolName: string;
  args: Record<string, any>;
  result: any;
}

/**
 * Determines the effective allowed operations for the customer agent.
 * Filters the project's allowedOperations based on confirmWrites setting:
 * - If confirmWrites is true: all project operations are available (writes require confirmation)
 * - If confirmWrites is false: only read operations are available (writes are rejected)
 *
 * Requirements: 1.3, 1.4, 1.5
 */
export function getEffectiveOperations(project: IProject): string[] {
  const projectOps = [...project.allowedOperations];
  const confirmWrites = project.customerAgent?.confirmWrites ?? true;

  if (!confirmWrites) {
    // When confirmWrites is disabled, only allow read operations
    return projectOps.filter((op) => op === "read");
  }

  return projectOps;
}

/**
 * Filters the schema based on project's allowedCollections and blockedCollections.
 * The filtered schema is what the agent sees — it cannot access collections outside this list.
 *
 * Requirements: 1.5
 */
export function filterSchema(
  schema: CollectionSchema[],
  allowedCollections: string[],
  blockedCollections: string[]
): CollectionSchema[] {
  return schema.filter((s) => {
    const name = s.name.toLowerCase();
    if (blockedCollections.some((b) => b.toLowerCase() === name)) return false;
    if (allowedCollections.length > 0 && !allowedCollections.some((a) => a.toLowerCase() === name)) {
      return false;
    }
    return true;
  });
}

/**
 * Checks if a requested operation is allowed given the project configuration.
 * Returns a generic error message without revealing internal config details.
 *
 * Requirements: 1.5, 1.6
 */
export function isOperationAllowed(
  operationType: "read" | "create" | "update" | "delete",
  collection: string,
  project: IProject
): { allowed: boolean; reason?: string } {
  const effectiveOps = getEffectiveOperations(project);

  // Check if the operation type is allowed
  if (!effectiveOps.includes(operationType)) {
    return {
      allowed: false,
      reason: "The requested action cannot be performed through this agent.",
    };
  }

  // Check if the collection is blocked
  const blocked = project.blockedCollections || [];
  if (blocked.some((b) => b.toLowerCase() === collection.toLowerCase())) {
    return {
      allowed: false,
      reason: "The requested action cannot be performed through this agent.",
    };
  }

  // Check if the collection is in the allowed list (if allowedCollections is non-empty)
  const allowed = project.allowedCollections || [];
  if (allowed.length > 0 && !allowed.some((a) => a.toLowerCase() === collection.toLowerCase())) {
    return {
      allowed: false,
      reason: "The requested action cannot be performed through this agent.",
    };
  }

  return { allowed: true };
}

/**
 * Logs a database operation to the conversation's dbOperations array.
 * Each operation records the type, collection, success status, and timestamp.
 *
 * Requirements: 1.7
 */
export function logDbOperation(
  conversation: IConversation,
  operation: {
    type: "read" | "create" | "update" | "delete";
    collection: string;
    success: boolean;
  }
): IDbOperationLog {
  const log: IDbOperationLog = {
    type: operation.type,
    collection: operation.collection,
    success: operation.success,
    timestamp: new Date(),
  };

  if (!conversation.dbOperations) {
    conversation.dbOperations = [];
  }
  conversation.dbOperations.push(log);

  return log;
}

/**
 * CustomerAgent — the core orchestrator for customer-facing AI support.
 *
 * Integrates:
 * - Channel Router: normalizes inbound messages and delivers outbound responses
 * - Flow Engine: handles scripted conversation flows
 * - Knowledge Base: RAG-powered document search for context
 * - System Prompt Builder: constructs the AI system prompt with persona, tone, and context
 * - Orchestrator: self-healing wrapper for tool executions
 * - DB Tools: database query and mutation tools with mandatory filters
 * - Handoff Engine: escalation detection and human agent routing
 *
 * Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8
 */
export class CustomerAgent {
  private project: IProject;
  private connector: DBConnector;
  private schema: CollectionSchema[];
  private knowledgeBaseService: IKnowledgeBaseService;
  private handoffEngine: IHandoffEngine;
  private channelRouter: ChannelRouter;
  private flows: IConversationFlow[];
  private generateAI: AIResponseGenerator;

  constructor(config: CustomerAgentConfig) {
    this.project = config.project;
    this.connector = config.connector;
    this.schema = config.schema;
    this.knowledgeBaseService = config.knowledgeBaseService ?? new KnowledgeBaseService();
    this.handoffEngine = config.handoffEngine ?? new HandoffEngine();
    this.channelRouter = config.channelRouter ?? new ChannelRouter();
    this.flows = config.flows ?? [];
    this.generateAI = config.generateAIResponse ?? defaultAIResponseGenerator;
  }

  /**
   * Process an inbound customer message through the full pipeline.
   *
   * Pipeline order:
   * 1. Check if AI should respond (state machine guard)
   * 2. Check business hours (auto-reply for new conversations outside hours)
   * 3. Check conversation flows (scripted interactions)
   * 4. Evaluate escalation rules
   * 5. Search Knowledge Base for RAG context
   * 6. Build system prompt and generate AI response with DB tools
   * 7. Log any DB operations
   * 8. Return response for delivery
   *
   * @param conversation - The conversation document
   * @param customerMessage - The customer's message text
   * @param isNewConversation - Whether this is the first message in a new conversation
   * @returns CustomerAgentResponse with the response content and metadata
   */
  async processMessage(
    conversation: IConversation,
    customerMessage: string,
    isNewConversation: boolean = false,
    attachments?: RawAttachment[]
  ): Promise<CustomerAgentResponse> {
    // Step 0: Validate attachments early
    if (attachments && attachments.length > 0) {
      const validationResult = validateAttachments(attachments);
      if (!validationResult.valid) {
        return {
          content: validationResult.error!,
          escalated: false,
          autoReply: false,
          flowActive: false,
          metadata: {},
        };
      }
    }

    // Step 1: Check if AI should respond (state machine guard)
    if (!shouldAIRespond(conversation)) {
      return this.buildPendingHandoffResponse(conversation);
    }

    // Step 2: Check business hours for new conversations
    const businessHoursConfig = this.project.customerAgent?.businessHours;
    if (businessHoursConfig && isNewConversation) {
      const autoReplyResult = shouldAutoReply(businessHoursConfig, false);
      if (autoReplyResult.shouldReply && autoReplyResult.message) {
        return {
          content: autoReplyResult.message,
          escalated: false,
          autoReply: true,
          flowActive: false,
          metadata: {},
        };
      }
    }

    // Step 3: Check conversation flows
    const flowResult = await this.handleFlows(conversation, customerMessage);
    if (flowResult) {
      return flowResult;
    }

    // Step 4: Evaluate escalation rules
    const escalationResult = await this.evaluateEscalation(conversation, customerMessage);
    if (escalationResult.shouldEscalate) {
      await this.handoffEngine.escalate(
        conversation,
        escalationResult.reason!,
        escalationResult.ruleId!
      );
      return {
        content: "I'm connecting you with a human agent who can better assist you. Please hold on.",
        escalated: true,
        autoReply: false,
        flowActive: false,
        metadata: {},
      };
    }

    // Step 5: Search Knowledge Base for RAG context
    const ragChunks = await this.searchKnowledgeBase(customerMessage);

    // Step 6: Generate AI response with DB tools
    try {
      const response = await this.generateResponse(conversation, customerMessage, ragChunks, attachments);
      return response;
    } catch (error) {
      // Step 8 (error path): Present generic error and offer escalation
      return this.buildErrorResponse();
    }
  }

  /**
   * Handle conversation flow matching and execution.
   * Returns a response if a flow is active or triggered, null otherwise.
   */
  private async handleFlows(
    conversation: IConversation,
    customerMessage: string
  ): Promise<CustomerAgentResponse | null> {
    // Check if there's an active flow session in the conversation metadata
    const activeSession = conversation.metadata?.flowSession as FlowSession | undefined;

    if (activeSession) {
      // Advance the active flow
      const activeFlow = this.flows.find(
        (f) => f._id?.toString() === activeSession.flowId
      );

      if (activeFlow) {
        const stepResult = advanceFlow(customerMessage, activeSession, activeFlow);
        return this.buildFlowResponse(conversation, stepResult);
      }

      // Flow not found — clear session and fall through to normal processing
      conversation.metadata = { ...conversation.metadata, flowSession: null };
      return null;
    }

    // Try to match a new flow
    const activeFlows = this.flows.filter((f) => f.isActive);
    if (activeFlows.length === 0) return null;

    const matchResult = matchTrigger(customerMessage, activeFlows);
    if (!matchResult.matched || !matchResult.flow) return null;

    // Start the matched flow
    const stepResult = startFlow(matchResult.flow);
    return this.buildFlowResponse(conversation, stepResult);
  }

  /**
   * Build a response from a flow step result.
   * Handles terminal actions (resolve, escalate) and flow continuation.
   */
  private buildFlowResponse(
    conversation: IConversation,
    stepResult: FlowStepResult
  ): CustomerAgentResponse {
    switch (stepResult.type) {
      case "escalate":
        // Clear flow session and trigger escalation
        conversation.metadata = { ...conversation.metadata, flowSession: null };
        return {
          content: stepResult.content || "I'm connecting you with a human agent.",
          escalated: true,
          autoReply: false,
          flowActive: false,
          metadata: { flowSession: null },
        };

      case "resolve":
        // Clear flow session — conversation resolved by flow
        conversation.metadata = { ...conversation.metadata, flowSession: null };
        return {
          content: stepResult.content,
          escalated: false,
          autoReply: false,
          flowActive: false,
          metadata: { flowSession: null },
        };

      case "fallback":
        // Exit flow — return null to fall through to AI response
        conversation.metadata = { ...conversation.metadata, flowSession: null };
        return null as any; // Will be handled by caller checking for null

      case "options":
      case "response":
        // Continue flow — store session and present content/options
        conversation.metadata = { ...conversation.metadata, flowSession: stepResult.session };
        let content = stepResult.content;
        if (stepResult.options && stepResult.options.length > 0) {
          content += "\n\n" + stepResult.options.map((opt, i) => `${i + 1}. ${opt}`).join("\n");
        }
        return {
          content,
          escalated: false,
          autoReply: false,
          flowActive: true,
          metadata: { flowSession: stepResult.session },
        };

      default:
        return null as any;
    }
  }

  /**
   * Evaluate escalation rules against the current conversation turn.
   */
  private async evaluateEscalation(
    conversation: IConversation,
    latestMessage: string
  ): Promise<EscalationResult> {
    try {
      return await this.handoffEngine.evaluate(this.project, conversation, latestMessage);
    } catch {
      // If escalation evaluation fails, don't escalate
      return { shouldEscalate: false };
    }
  }

  /**
   * Search the Knowledge Base for relevant context chunks.
   * Returns empty array if KB is not configured or search fails.
   */
  private async searchKnowledgeBase(query: string): Promise<RAGChunk[]> {
    // Search KB by projectId directly — the KB is always scoped to the project.
    // Also check knowledgeBaseId for backward compatibility.
    const knowledgeBaseId = this.project.customerAgent?.knowledgeBaseId;
    const projectId = this.project._id.toString();

    // If no KB is configured AND no KB exists for this project, skip search
    if (!knowledgeBaseId) {
      // Check if a KB exists for this project (auto-created by crawler or document upload)
      const { default: KnowledgeBase } = await import("@/lib/models/knowledge-base");
      const kb = await KnowledgeBase.findOne({ projectId: this.project._id }).lean();
      if (!kb || !(kb as any).documents?.length) return [];
    }

    try {
      const results = await this.knowledgeBaseService.search(
        projectId,
        query,
        5
      );
      return results.map((r) => ({
        content: r.content,
        documentTitle: r.documentTitle,
        documentId: r.documentId,
        score: r.score,
      }));
    } catch {
      // If KB search fails, continue without RAG context
      return [];
    }
  }

  /**
   * Generate an AI response using the system prompt, RAG context, and DB tools.
   * Logs all DB operations to the conversation.
   *
   * Requirements: 1.1, 1.2, 1.3, 1.4, 1.7, 1.8
   */
  private async generateResponse(
    conversation: IConversation,
    customerMessage: string,
    ragChunks: RAGChunk[],
    attachments?: RawAttachment[]
  ): Promise<CustomerAgentResponse> {
    const persona = this.project.customerAgent?.persona ?? {
      name: "Support Agent",
      avatarUrl: "",
      welcomeMessage: "Hello! How can I help you today?",
      toneDirective: "",
      fallbackMessage: "I'm sorry, I couldn't find an answer to your question.",
    };

    const confirmWrites = this.project.customerAgent?.confirmWrites ?? true;
    const effectiveOps = getEffectiveOperations(this.project);
    const filteredSchema = filterSchema(
      this.schema,
      this.project.allowedCollections || [],
      this.project.blockedCollections || []
    );

    // Build the mandatory filter for multi-tenant scoping
    const mandatoryFilter = this.getMandatoryFilter(conversation);

    // Load action tool configuration for this project
    let actionConfig: any = null;
    let enabledActionTools: string[] = [];
    try {
      actionConfig = await ActionConfiguration.findOne({ projectId: this.project._id }).lean();
      enabledActionTools = actionConfig?.tools?.filter((t: any) => t.enabled).map((t: any) => t.toolType) || [];
    } catch {
      // If loading action config fails, skip action tools entirely (fail-open)
    }

    // Load memories for prompt injection
    const memories = await loadMemoriesForPrompt(
      this.project._id.toString(),
      conversation.externalUserId,
      this.project.customerAgent?.memoryTtlDays ?? 90
    );

    // Load proactive suggestions for conversation start
    const loadedSuggestions = await loadSuggestionsForPrompt({
      projectId: this.project._id.toString(),
      externalUserId: conversation.externalUserId,
      connector: this.connector,
      mandatoryFilter,
    });
    const suggestionTexts = loadedSuggestions.suggestions.map((s) => s.text);

    // Create memory tools
    const memoryTools = createMemoryTools({
      projectId: this.project._id.toString(),
      externalUserId: conversation.externalUserId,
      ttlDays: this.project.customerAgent?.memoryTtlDays ?? 90,
    });

    // Create planning tools
    const planningTools = createPlanningTools({ conversation });

    // Process attachments if present
    let images: ClassifiedAttachment[] = [];
    let documentResults: ExtractionResult[] = [];
    let attachmentContext: AttachmentContext | undefined;

    if (attachments && attachments.length > 0) {
      const validationResult = validateAttachments(attachments);
      if (validationResult.valid && validationResult.classified) {
        images = validationResult.classified.filter((a) => a.category === "image");
        const documents = validationResult.classified.filter((a) => a.category === "document");

        // Extract text from documents
        documentResults = await Promise.all(
          documents.map((doc) => extractText(doc.url, doc.type, doc.filename))
        );

        // Build attachment context for system prompt
        attachmentContext = {
          hasImages: images.length > 0,
          hasDocuments: documents.length > 0,
          imageCount: images.length,
          documentFilenames: documents.map((d) => d.filename),
        };
      }
    }

    // Load external API tools for this project (before the prompt, which lists them)
    let externalApiTools: Record<string, any> = {};
    try {
      externalApiTools = await createExternalApiTools({
        projectId: this.project._id.toString(),
        conversationId: conversation._id.toString(),
      });
    } catch {
      // If loading external API tools fails, skip them (fail-open)
    }
    const enabledExternalApiNames = Object.keys(externalApiTools);

    // Build the system prompt
    const systemPrompt = buildCustomerAgentSystemPrompt({
      persona,
      toneDirective: persona.toneDirective || "",
      ragChunks,
      projectName: this.project.name,
      dbType: this.project.dbType,
      schema: filteredSchema,
      allowedOps: effectiveOps,
      mandatoryFilter,
      confirmWrites,
      actionToolsEnabled: enabledActionTools.length > 0 ? enabledActionTools : undefined,
      memories,
      memoryToolsEnabled: Object.keys(memoryTools).length > 0,
      planningToolsEnabled: true,
      externalApiToolsEnabled: enabledExternalApiNames.length > 0 ? enabledExternalApiNames : undefined,
      suggestions: suggestionTexts.length > 0 ? suggestionTexts : undefined,
      attachmentContext,
    });

    // Create DB tools with the orchestrator wrapper
    const dbTools = createAgentTools(
      this.connector,
      filteredSchema,
      effectiveOps,
      this.project.allowedCollections || [],
      this.project.blockedCollections || [],
      mandatoryFilter
    );

    // Wrap tools with operation logging
    const dbOperations: IDbOperationLog[] = [];
    const instrumentedTools = this.instrumentTools(dbTools, conversation, dbOperations);

    // Create action tools if configured
    let allTools: Record<string, any> = { ...instrumentedTools };
    if (actionConfig && enabledActionTools.length > 0) {
      const actionTools = createActionTools({
        projectId: this.project._id.toString(),
        conversationId: conversation._id.toString(),
        conversation,
        config: actionConfig as any,
      });
      allTools = { ...allTools, ...actionTools };
    }

    // Merge memory tools into allTools
    allTools = { ...allTools, ...memoryTools };

    // Merge planning tools into allTools
    allTools = { ...allTools, ...planningTools };

    // Merge external API tools into allTools
    allTools = { ...allTools, ...externalApiTools };

    // Build conversation history for the AI
    const messages = this.buildMessageHistory(conversation, customerMessage, images, documentResults);

    // Generate AI response
    const aiResult = await this.generateAI(systemPrompt, messages, allTools);

    // Fire webhook for any DB operations that occurred
    for (const op of dbOperations) {
      fireConversationDbOperation({
        projectId: this.project._id.toString(),
        conversationId: conversation._id.toString(),
        operationType: op.type,
        collection: op.collection,
        success: op.success,
      }).catch(() => {});
    }

    // Build RAG source metadata
    const ragSources = ragChunks.length > 0
      ? ragChunks.map((c) => ({ documentTitle: c.documentTitle, documentId: c.documentId }))
      : undefined;

    return {
      content: aiResult.text,
      escalated: false,
      autoReply: false,
      flowActive: false,
      metadata: {
        ragSources,
        dbOperations: dbOperations.length > 0 ? dbOperations : undefined,
        suggestionChips: loadedSuggestions.suggestions.length > 0
          ? loadedSuggestions.suggestions.map((s) => ({ text: s.text, priority: s.priority }))
          : undefined,
      },
    };
  }

  /**
   * Instrument DB tools to log operations and handle errors gracefully.
   * Wraps each tool's execute function to:
   * - Log the operation to conversation.dbOperations
   * - Present generic error messages on failure
   * - Offer escalation on DB operation failure
   *
   * Requirements: 1.7, 1.8
   */
  private instrumentTools(
    tools: Record<string, any>,
    conversation: IConversation,
    dbOperations: IDbOperationLog[]
  ): Record<string, any> {
    const instrumented: Record<string, any> = {};

    for (const [name, toolDef] of Object.entries(tools)) {
      instrumented[name] = {
        ...toolDef,
        execute: async (args: any) => {
          const opType = this.getOperationType(name);
          const collection = args.collection || "unknown";

          try {
            const result = await toolDef.execute(args);
            const success = result?.success !== false;

            // Log the operation
            if (opType) {
              const log = logDbOperation(conversation, {
                type: opType,
                collection,
                success,
              });
              dbOperations.push(log);
            }

            if (!success && result?.error) {
              // Return a sanitized error — don't reveal internal details
              return {
                success: false,
                error: "The operation could not be completed. You may offer to escalate to a human agent.",
              };
            }

            return result;
          } catch (error: any) {
            // Log the failed operation
            if (opType) {
              const log = logDbOperation(conversation, {
                type: opType,
                collection,
                success: false,
              });
              dbOperations.push(log);
            }

            // Return generic error without revealing internals
            return {
              success: false,
              error: "The operation could not be completed. You may offer to escalate to a human agent.",
            };
          }
        },
      };
    }

    return instrumented;
  }

  /**
   * Map tool names to operation types for logging.
   */
  private getOperationType(toolName: string): IDbOperationLog["type"] | null {
    switch (toolName) {
      case "query_documents":
      case "count_documents":
      case "aggregate_documents":
      case "get_schema":
        return "read";
      case "create_document":
        return "create";
      case "update_document":
        return "update";
      case "delete_document":
        return "delete";
      default:
        return null;
    }
  }

  /**
   * Get the mandatory filter for multi-tenant data scoping.
   * Uses the conversation's externalUserId to scope queries to the customer's data.
   *
   * Requirements: 1.2
   */
  private getMandatoryFilter(conversation: IConversation): Record<string, any> {
    const filter: Record<string, any> = {};

    // If the conversation has an external user ID, use it as a tenant filter
    if (conversation.externalUserId) {
      filter.userId = conversation.externalUserId;
    }

    // Merge with any project-level mandatory filter from metadata
    const projectFilter = conversation.metadata?.mandatoryFilter;
    if (projectFilter && typeof projectFilter === "object") {
      Object.assign(filter, projectFilter);
    }

    return filter;
  }

  /**
   * Build the message history for the AI from the conversation.
   * Converts IConversationMessage[] to the format expected by the AI.
   */
  private buildMessageHistory(
    conversation: IConversation,
    currentMessage: string,
    images: ClassifiedAttachment[] = [],
    documentResults: ExtractionResult[] = []
  ): MultiPartMessage[] {
    const messages: MultiPartMessage[] = [];

    // Include recent conversation history (last 20 messages max)
    const recentMessages = conversation.messages.slice(-20);
    for (const msg of recentMessages) {
      if (msg.role === "user") {
        // Reconstruct multi-part content if historical message has attachments
        if (msg.attachments && msg.attachments.length > 0) {
          messages.push({
            role: "user",
            content: reconstructContentFromMetadata(msg.content, msg.attachments),
          });
        } else {
          messages.push({ role: "user", content: msg.content });
        }
      } else if (msg.role === "assistant") {
        messages.push({ role: "assistant", content: msg.content });
      } else if (msg.role === "human_agent") {
        messages.push({ role: "assistant", content: msg.content });
      }
      // Skip system messages in the AI context
    }

    // Add the current message (with attachments if present)
    const currentContent = buildCurrentMessageContent(currentMessage, images, documentResults);
    messages.push({ role: "user", content: currentContent });

    return messages;
  }

  /**
   * Build a response for when the conversation is in pending_handoff state.
   * Acknowledges receipt without generating a full AI response.
   *
   * Requirements: 5.5
   */
  private buildPendingHandoffResponse(conversation: IConversation): CustomerAgentResponse {
    const status = conversation.status;

    if (status === "pending_handoff") {
      return {
        content: "Thank you for your message. A human agent will be with you shortly.",
        escalated: false,
        autoReply: false,
        flowActive: false,
        metadata: {},
      };
    }

    // human_assigned — AI should not respond at all
    return {
      content: "",
      escalated: false,
      autoReply: false,
      flowActive: false,
      metadata: {},
    };
  }

  /**
   * Build a generic error response without revealing internal configuration.
   * Offers escalation to a human agent.
   *
   * Requirements: 1.8
   */
  private buildErrorResponse(): CustomerAgentResponse {
    return {
      content:
        "I'm sorry, I encountered an issue processing your request. " +
        "Would you like me to connect you with a human agent who can help?",
      escalated: false,
      autoReply: false,
      flowActive: false,
      metadata: {},
    };
  }

  /**
   * Get the welcome message for a new conversation during business hours.
   *
   * Requirements: 6.6
   */
  getWelcomeMessage(): string {
    return (
      this.project.customerAgent?.persona?.welcomeMessage ||
      "Hello! How can I help you today?"
    );
  }

  /**
   * Get the fallback message when no answer is found.
   *
   * Requirements: 6.7
   */
  getFallbackMessage(): string {
    return (
      this.project.customerAgent?.persona?.fallbackMessage ||
      "I'm sorry, I couldn't find an answer to your question. Let me connect you with a human agent."
    );
  }
}

/**
 * Default AI response generator using OpenAI via the Vercel AI SDK.
 * This is the production implementation; tests can inject a mock.
 */
async function defaultAIResponseGenerator(
  systemPrompt: string,
  messages: MultiPartMessage[],
  tools: Record<string, any>
): Promise<{ text: string; toolResults?: ToolCallResult[] }> {
  const { generateText } = await import("ai");
  const { openai } = await import("@ai-sdk/openai");

  const result = await generateText({
    model: openai("gpt-4o-mini"),
    system: systemPrompt,
    messages: messages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
    tools,
    maxOutputTokens: 4096,
    temperature: 0.3,
    maxSteps: 10,
  } as any);

  return { text: result.text };
}

/**
 * Factory function to create a CustomerAgent instance.
 */
export function createCustomerAgent(config: CustomerAgentConfig): CustomerAgent {
  return new CustomerAgent(config);
}
