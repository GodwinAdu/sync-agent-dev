import { IConversation } from "@/lib/models/conversation";
import { IProject, IEscalationRule } from "@/lib/models/project";
import { transition, InvalidTransitionError } from "./state-machine";
import { IPusherService, pusherService } from "@/lib/realtime/pusher-server";
import { fireConversationEscalated } from "@/lib/webhooks/dispatch";

/**
 * Result of evaluating escalation rules against a conversation turn.
 */
export interface EscalationResult {
  shouldEscalate: boolean;
  reason?: string;
  ruleId?: string;
}

/**
 * Interface for the Handoff Engine.
 * Manages escalation detection, human agent assignment, resolution, and timeouts.
 */
export interface IHandoffEngine {
  /** Evaluate escalation rules against a conversation turn */
  evaluate(
    project: IProject,
    conversation: IConversation,
    latestMessage: string
  ): Promise<EscalationResult>;

  /** Transition conversation to pending_handoff and notify agents */
  escalate(conversation: IConversation, reason: string, ruleId: string): Promise<void>;

  /** Assign conversation to a human agent */
  assign(
    conversationId: string,
    agentId: string
  ): Promise<{ success: boolean; error?: string }>;

  /** Mark conversation as resolved by human */
  resolve(conversationId: string, agentId: string): Promise<void>;

  /** Handle timeout — no agent accepted within configured period */
  handleTimeout(conversation: IConversation): Promise<void>;
}

/**
 * Options for constructing the HandoffEngine.
 * Allows dependency injection for testing.
 */
export interface HandoffEngineOptions {
  pusher?: IPusherService;
  conversationRepository?: IConversationRepository;
  timeoutMinutes?: number;
}

/**
 * Repository interface for conversation persistence operations.
 * Allows dependency injection for testing.
 */
export interface IConversationRepository {
  findById(id: string): Promise<IConversation | null>;
  save(conversation: IConversation): Promise<IConversation>;
}

/**
 * Default conversation repository using Mongoose.
 */
class MongoConversationRepository implements IConversationRepository {
  async findById(id: string): Promise<IConversation | null> {
    const Conversation = (await import("@/lib/models/conversation")).default;
    return Conversation.findById(id);
  }

  async save(conversation: IConversation): Promise<IConversation> {
    return conversation.save();
  }
}

/**
 * Evaluates a single escalation rule against the conversation content.
 *
 * Supported rule types:
 * - "sentiment": Triggers if the conversation's sentimentScore is below config.threshold
 * - "keyword": Triggers if the latest message contains any of config.keywords (case-insensitive)
 * - "repeated_failure": Triggers if the conversation has >= config.threshold consecutive failures
 * - "manual_request": Triggers if the latest message contains phrases indicating a human request
 */
export function evaluateRule(
  rule: IEscalationRule,
  conversation: IConversation,
  latestMessage: string
): boolean {
  if (!rule.isActive) return false;

  switch (rule.type) {
    case "sentiment": {
      const threshold = rule.config.threshold ?? -0.5;
      return conversation.sentimentScore !== null && conversation.sentimentScore < threshold;
    }

    case "keyword": {
      const keywords: string[] = rule.config.keywords ?? [];
      const messageLower = latestMessage.toLowerCase();
      return keywords.some((kw) => messageLower.includes(kw.toLowerCase()));
    }

    case "repeated_failure": {
      const failureThreshold = rule.config.threshold ?? 3;
      const ops = conversation.dbOperations ?? [];
      // Count consecutive failures from the end
      let consecutiveFailures = 0;
      for (let i = ops.length - 1; i >= 0; i--) {
        if (!ops[i].success) {
          consecutiveFailures++;
        } else {
          break;
        }
      }
      return consecutiveFailures >= failureThreshold;
    }

    case "manual_request": {
      const defaultPhrases = [
        "speak to human",
        "talk to a person",
        "human agent",
        "real person",
        "speak to agent",
        "talk to human",
        "connect me to a human",
        "transfer to agent",
      ];
      const phrases: string[] = rule.config.phrases ?? defaultPhrases;
      const messageLower = latestMessage.toLowerCase();
      return phrases.some((phrase) => messageLower.includes(phrase.toLowerCase()));
    }

    default:
      return false;
  }
}

/**
 * HandoffEngine implementation.
 *
 * Evaluates escalation rules in descending priority order, manages conversation
 * state transitions for handoff, assignment, and resolution, and publishes
 * real-time events via Pusher.
 */
export class HandoffEngine implements IHandoffEngine {
  private pusher: IPusherService;
  private repository: IConversationRepository;
  private defaultTimeoutMinutes: number;

  constructor(options: HandoffEngineOptions = {}) {
    this.pusher = options.pusher ?? pusherService;
    this.repository = options.conversationRepository ?? new MongoConversationRepository();
    this.defaultTimeoutMinutes = options.timeoutMinutes ?? 5;
  }

  /**
   * Evaluate escalation rules against a conversation turn.
   * Rules are checked in descending priority order (highest priority first).
   * Returns the first matching rule.
   *
   * Requirements: 5.1
   */
  async evaluate(
    project: IProject,
    conversation: IConversation,
    latestMessage: string
  ): Promise<EscalationResult> {
    const rules = project.customerAgent?.escalation?.rules ?? [];

    // Sort rules by priority descending (higher priority = evaluated first)
    const sortedRules = [...rules]
      .filter((r) => r.isActive)
      .sort((a, b) => b.priority - a.priority);

    for (const rule of sortedRules) {
      if (evaluateRule(rule, conversation, latestMessage)) {
        return {
          shouldEscalate: true,
          reason: rule.name,
          ruleId: rule.id,
        };
      }
    }

    return { shouldEscalate: false };
  }

  /**
   * Transition conversation to pending_handoff and notify agents via Pusher.
   * Publishes the event within 2 seconds of detection.
   *
   * Requirements: 5.2, 5.6
   */
  async escalate(conversation: IConversation, reason: string, ruleId: string): Promise<void> {
    // Transition to pending_handoff using the state machine
    transition(conversation, "pending_handoff");

    // Record escalation metadata
    conversation.escalationReason = reason;

    // Persist the state change
    await this.repository.save(conversation);

    // Publish Pusher event to notify available agents
    const projectId = conversation.projectId.toString();
    await this.pusher.trigger(`private-project-${projectId}`, "notification:escalation", {
      conversationId: conversation._id.toString(),
      reason,
      ruleId,
      timestamp: new Date().toISOString(),
    });

    // Fire conversation.escalated webhook event
    fireConversationEscalated({
      projectId,
      conversationId: conversation._id.toString(),
      escalationReason: reason,
      ruleId,
    }).catch(() => {});
  }

  /**
   * Assign conversation to a human agent.
   * Transitions to human_assigned. Rejects if already assigned.
   *
   * Requirements: 5.3
   */
  async assign(
    conversationId: string,
    agentId: string
  ): Promise<{ success: boolean; error?: string }> {
    const conversation = await this.repository.findById(conversationId);

    if (!conversation) {
      return { success: false, error: "Conversation not found" };
    }

    // Reject if already assigned to a human agent
    if (conversation.status === "human_assigned") {
      return {
        success: false,
        error: "Conversation is already assigned to another agent",
      };
    }

    try {
      // Transition to human_assigned using the state machine
      transition(conversation, "human_assigned");
    } catch (err) {
      if (err instanceof InvalidTransitionError) {
        return {
          success: false,
          error: err.message,
        };
      }
      throw err;
    }

    // Record the assigned agent
    conversation.assignedTo = agentId as any; // ObjectId cast handled by Mongoose

    // Persist the state change
    await this.repository.save(conversation);

    // Notify via Pusher
    const projectId = conversation.projectId.toString();
    await this.pusher.trigger(`private-project-${projectId}`, "conversation:updated", {
      conversationId: conversation._id.toString(),
      status: "human_assigned",
      assignedTo: agentId,
    });

    return { success: true };
  }

  /**
   * Mark conversation as resolved by a human agent.
   * Transitions to resolved, records resolvedBy and resolvedAt.
   *
   * Requirements: 5.6
   */
  async resolve(conversationId: string, agentId: string): Promise<void> {
    const conversation = await this.repository.findById(conversationId);

    if (!conversation) {
      throw new Error("Conversation not found");
    }

    // Transition to resolved using the state machine
    transition(conversation, "resolved");

    // Record resolution metadata
    conversation.resolvedBy = "human";
    conversation.resolvedAt = new Date();

    // Persist the state change
    await this.repository.save(conversation);

    // Notify via Pusher
    const projectId = conversation.projectId.toString();
    await this.pusher.trigger(`private-project-${projectId}`, "conversation:updated", {
      conversationId: conversation._id.toString(),
      status: "resolved",
      resolvedBy: "human",
      resolvedAt: conversation.resolvedAt.toISOString(),
    });
  }

  /**
   * Handle timeout when no agent accepts within the configured period.
   * Sends a contact form message to the customer and adds a system message.
   *
   * Default timeout: 5 minutes (configurable 1-60 minutes).
   *
   * Requirements: 5.7
   */
  async handleTimeout(conversation: IConversation): Promise<void> {
    // Add a system message informing the customer about the wait
    const contactFormMessage = {
      role: "system" as const,
      content:
        "We're sorry, but all our agents are currently busy. " +
        "Please leave your contact information and we'll get back to you as soon as possible. " +
        "You can provide your name, email, and a brief description of your issue.",
      timestamp: new Date(),
    };

    conversation.messages.push(contactFormMessage);

    // Persist the updated conversation
    await this.repository.save(conversation);

    // Notify via Pusher that a timeout occurred
    const projectId = conversation.projectId.toString();
    await this.pusher.trigger(
      `private-conversation-${conversation._id.toString()}`,
      "conversation:message",
      {
        conversationId: conversation._id.toString(),
        message: contactFormMessage,
      }
    );
  }

  /**
   * Get the configured timeout in minutes.
   */
  getTimeoutMinutes(): number {
    return this.defaultTimeoutMinutes;
  }
}

/**
 * Create a HandoffEngine instance with default configuration.
 */
export function createHandoffEngine(options?: HandoffEngineOptions): HandoffEngine {
  return new HandoffEngine(options);
}
