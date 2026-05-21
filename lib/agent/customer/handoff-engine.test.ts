import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  HandoffEngine,
  evaluateRule,
  EscalationResult,
  IConversationRepository,
} from "./handoff-engine";
import { IPusherService } from "@/lib/realtime/pusher-server";
import { IConversation } from "@/lib/models/conversation";
import { IProject, IEscalationRule } from "@/lib/models/project";
import { InvalidTransitionError } from "./state-machine";

// --- Test Helpers ---

function createMockPusher(): IPusherService & { calls: any[] } {
  const calls: any[] = [];
  return {
    calls,
    async trigger(channel: string, event: string, data: Record<string, any>) {
      calls.push({ channel, event, data });
    },
  };
}

function createMockConversation(overrides: Partial<IConversation> = {}): IConversation {
  return {
    _id: { toString: () => "conv-123" },
    projectId: { toString: () => "proj-456" },
    status: "open",
    channel: "widget",
    messages: [],
    assignedTo: null,
    escalationReason: null,
    sentimentScore: null,
    satisfactionRating: null,
    resolvedAt: null,
    resolvedBy: null,
    dbOperations: [],
    deliveryStatus: null,
    deliveryError: null,
    metadata: {},
    externalUserId: null,
    title: "Test conversation",
    createdAt: new Date(),
    updatedAt: new Date(),
    save: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  } as unknown as IConversation;
}

function createMockProject(rules: IEscalationRule[] = []): IProject {
  return {
    customerAgent: {
      enabled: true,
      escalation: {
        rules,
        timeoutMinutes: 5,
      },
      persona: { name: "Bot", avatarUrl: "", welcomeMessage: "", toneDirective: "", fallbackMessage: "" },
      businessHours: { enabled: false, timezone: "UTC", schedule: [], autoReply: "" },
      channels: [],
      confirmWrites: true,
      knowledgeBaseId: null,
    },
  } as unknown as IProject;
}

function createMockRepository(conversation?: IConversation): IConversationRepository {
  return {
    findById: vi.fn().mockResolvedValue(conversation ?? null),
    save: vi.fn().mockImplementation(async (conv) => conv),
  };
}

// --- Tests ---

describe("HandoffEngine", () => {
  let pusher: IPusherService & { calls: any[] };
  let engine: HandoffEngine;

  beforeEach(() => {
    pusher = createMockPusher();
  });

  describe("evaluateRule", () => {
    it("should match sentiment rule when score is below threshold", () => {
      const rule: IEscalationRule = {
        id: "rule-1",
        name: "Negative sentiment",
        type: "sentiment",
        config: { threshold: -0.5 },
        priority: 10,
        isActive: true,
      };
      const conversation = createMockConversation({ sentimentScore: -0.7 });
      expect(evaluateRule(rule, conversation, "I am upset")).toBe(true);
    });

    it("should not match sentiment rule when score is above threshold", () => {
      const rule: IEscalationRule = {
        id: "rule-1",
        name: "Negative sentiment",
        type: "sentiment",
        config: { threshold: -0.5 },
        priority: 10,
        isActive: true,
      };
      const conversation = createMockConversation({ sentimentScore: 0.2 });
      expect(evaluateRule(rule, conversation, "I am happy")).toBe(false);
    });

    it("should not match sentiment rule when score is null", () => {
      const rule: IEscalationRule = {
        id: "rule-1",
        name: "Negative sentiment",
        type: "sentiment",
        config: { threshold: -0.5 },
        priority: 10,
        isActive: true,
      };
      const conversation = createMockConversation({ sentimentScore: null });
      expect(evaluateRule(rule, conversation, "hello")).toBe(false);
    });

    it("should match keyword rule when message contains keyword", () => {
      const rule: IEscalationRule = {
        id: "rule-2",
        name: "Keyword match",
        type: "keyword",
        config: { keywords: ["refund", "cancel"] },
        priority: 5,
        isActive: true,
      };
      const conversation = createMockConversation();
      expect(evaluateRule(rule, conversation, "I want a refund please")).toBe(true);
    });

    it("should match keyword rule case-insensitively", () => {
      const rule: IEscalationRule = {
        id: "rule-2",
        name: "Keyword match",
        type: "keyword",
        config: { keywords: ["REFUND"] },
        priority: 5,
        isActive: true,
      };
      const conversation = createMockConversation();
      expect(evaluateRule(rule, conversation, "I want a refund")).toBe(true);
    });

    it("should not match keyword rule when no keywords present", () => {
      const rule: IEscalationRule = {
        id: "rule-2",
        name: "Keyword match",
        type: "keyword",
        config: { keywords: ["refund", "cancel"] },
        priority: 5,
        isActive: true,
      };
      const conversation = createMockConversation();
      expect(evaluateRule(rule, conversation, "How do I update my profile?")).toBe(false);
    });

    it("should match repeated_failure rule when consecutive failures exceed threshold", () => {
      const rule: IEscalationRule = {
        id: "rule-3",
        name: "Repeated failures",
        type: "repeated_failure",
        config: { threshold: 3 },
        priority: 8,
        isActive: true,
      };
      const conversation = createMockConversation({
        dbOperations: [
          { type: "read", collection: "orders", success: true, timestamp: new Date() },
          { type: "read", collection: "orders", success: false, timestamp: new Date() },
          { type: "update", collection: "orders", success: false, timestamp: new Date() },
          { type: "read", collection: "users", success: false, timestamp: new Date() },
        ],
      });
      expect(evaluateRule(rule, conversation, "try again")).toBe(true);
    });

    it("should not match repeated_failure when failures are not consecutive", () => {
      const rule: IEscalationRule = {
        id: "rule-3",
        name: "Repeated failures",
        type: "repeated_failure",
        config: { threshold: 3 },
        priority: 8,
        isActive: true,
      };
      const conversation = createMockConversation({
        dbOperations: [
          { type: "read", collection: "orders", success: false, timestamp: new Date() },
          { type: "read", collection: "orders", success: true, timestamp: new Date() },
          { type: "update", collection: "orders", success: false, timestamp: new Date() },
          { type: "read", collection: "users", success: false, timestamp: new Date() },
        ],
      });
      // Only 2 consecutive failures from the end
      expect(evaluateRule(rule, conversation, "try again")).toBe(false);
    });

    it("should match manual_request rule with default phrases", () => {
      const rule: IEscalationRule = {
        id: "rule-4",
        name: "Manual request",
        type: "manual_request",
        config: {},
        priority: 20,
        isActive: true,
      };
      const conversation = createMockConversation();
      expect(evaluateRule(rule, conversation, "I want to speak to human")).toBe(true);
    });

    it("should match manual_request rule with custom phrases", () => {
      const rule: IEscalationRule = {
        id: "rule-4",
        name: "Manual request",
        type: "manual_request",
        config: { phrases: ["help me", "operator"] },
        priority: 20,
        isActive: true,
      };
      const conversation = createMockConversation();
      expect(evaluateRule(rule, conversation, "I need an operator")).toBe(true);
    });

    it("should not match inactive rules", () => {
      const rule: IEscalationRule = {
        id: "rule-1",
        name: "Inactive rule",
        type: "keyword",
        config: { keywords: ["refund"] },
        priority: 10,
        isActive: false,
      };
      const conversation = createMockConversation();
      expect(evaluateRule(rule, conversation, "I want a refund")).toBe(false);
    });
  });

  describe("evaluate()", () => {
    it("should return first matching rule by descending priority", async () => {
      const rules: IEscalationRule[] = [
        {
          id: "low-priority",
          name: "Keyword match",
          type: "keyword",
          config: { keywords: ["help"] },
          priority: 1,
          isActive: true,
        },
        {
          id: "high-priority",
          name: "Manual request",
          type: "manual_request",
          config: { phrases: ["help me please"] },
          priority: 10,
          isActive: true,
        },
      ];

      const project = createMockProject(rules);
      const conversation = createMockConversation();
      engine = new HandoffEngine({ pusher });

      const result = await engine.evaluate(project, conversation, "help me please");

      expect(result.shouldEscalate).toBe(true);
      expect(result.ruleId).toBe("high-priority");
      expect(result.reason).toBe("Manual request");
    });

    it("should return no escalation when no rules match", async () => {
      const rules: IEscalationRule[] = [
        {
          id: "rule-1",
          name: "Keyword match",
          type: "keyword",
          config: { keywords: ["refund"] },
          priority: 5,
          isActive: true,
        },
      ];

      const project = createMockProject(rules);
      const conversation = createMockConversation();
      engine = new HandoffEngine({ pusher });

      const result = await engine.evaluate(project, conversation, "How do I update my profile?");

      expect(result.shouldEscalate).toBe(false);
      expect(result.reason).toBeUndefined();
      expect(result.ruleId).toBeUndefined();
    });

    it("should skip inactive rules", async () => {
      const rules: IEscalationRule[] = [
        {
          id: "rule-1",
          name: "Keyword match",
          type: "keyword",
          config: { keywords: ["refund"] },
          priority: 10,
          isActive: false,
        },
        {
          id: "rule-2",
          name: "Another keyword",
          type: "keyword",
          config: { keywords: ["refund"] },
          priority: 5,
          isActive: true,
        },
      ];

      const project = createMockProject(rules);
      const conversation = createMockConversation();
      engine = new HandoffEngine({ pusher });

      const result = await engine.evaluate(project, conversation, "I want a refund");

      expect(result.shouldEscalate).toBe(true);
      expect(result.ruleId).toBe("rule-2");
    });

    it("should handle empty rules gracefully", async () => {
      const project = createMockProject([]);
      const conversation = createMockConversation();
      engine = new HandoffEngine({ pusher });

      const result = await engine.evaluate(project, conversation, "anything");

      expect(result.shouldEscalate).toBe(false);
    });
  });

  describe("escalate()", () => {
    it("should transition conversation to pending_handoff and publish Pusher event", async () => {
      const conversation = createMockConversation({ status: "open" });
      const repository = createMockRepository();
      engine = new HandoffEngine({ pusher, conversationRepository: repository });

      await engine.escalate(conversation, "Negative sentiment", "rule-1");

      expect(conversation.status).toBe("pending_handoff");
      expect(conversation.escalationReason).toBe("Negative sentiment");
      expect(repository.save).toHaveBeenCalledWith(conversation);
      expect(pusher.calls).toHaveLength(1);
      expect(pusher.calls[0].channel).toBe("private-project-proj-456");
      expect(pusher.calls[0].event).toBe("notification:escalation");
      expect(pusher.calls[0].data.conversationId).toBe("conv-123");
      expect(pusher.calls[0].data.reason).toBe("Negative sentiment");
      expect(pusher.calls[0].data.ruleId).toBe("rule-1");
    });

    it("should throw if transition is invalid", async () => {
      const conversation = createMockConversation({ status: "closed" });
      const repository = createMockRepository();
      engine = new HandoffEngine({ pusher, conversationRepository: repository });

      await expect(
        engine.escalate(conversation, "test", "rule-1")
      ).rejects.toThrow(InvalidTransitionError);
    });
  });

  describe("assign()", () => {
    it("should transition conversation to human_assigned", async () => {
      const conversation = createMockConversation({ status: "pending_handoff" });
      const repository = createMockRepository(conversation);
      engine = new HandoffEngine({ pusher, conversationRepository: repository });

      const result = await engine.assign("conv-123", "agent-789");

      expect(result.success).toBe(true);
      expect(conversation.status).toBe("human_assigned");
      expect(conversation.assignedTo).toBe("agent-789");
      expect(repository.save).toHaveBeenCalledWith(conversation);
      expect(pusher.calls).toHaveLength(1);
      expect(pusher.calls[0].event).toBe("conversation:updated");
    });

    it("should reject if conversation is already assigned", async () => {
      const conversation = createMockConversation({ status: "human_assigned" });
      const repository = createMockRepository(conversation);
      engine = new HandoffEngine({ pusher, conversationRepository: repository });

      const result = await engine.assign("conv-123", "agent-999");

      expect(result.success).toBe(false);
      expect(result.error).toBe("Conversation is already assigned to another agent");
    });

    it("should reject if conversation not found", async () => {
      const repository = createMockRepository(undefined);
      engine = new HandoffEngine({ pusher, conversationRepository: repository });

      const result = await engine.assign("nonexistent", "agent-789");

      expect(result.success).toBe(false);
      expect(result.error).toBe("Conversation not found");
    });

    it("should reject if transition is invalid (e.g., from open)", async () => {
      const conversation = createMockConversation({ status: "open" });
      const repository = createMockRepository(conversation);
      engine = new HandoffEngine({ pusher, conversationRepository: repository });

      const result = await engine.assign("conv-123", "agent-789");

      expect(result.success).toBe(false);
      expect(result.error).toContain("Invalid transition");
    });
  });

  describe("resolve()", () => {
    it("should transition conversation to resolved and record metadata", async () => {
      const conversation = createMockConversation({ status: "human_assigned" });
      const repository = createMockRepository(conversation);
      engine = new HandoffEngine({ pusher, conversationRepository: repository });

      await engine.resolve("conv-123", "agent-789");

      expect(conversation.status).toBe("resolved");
      expect(conversation.resolvedBy).toBe("human");
      expect(conversation.resolvedAt).toBeInstanceOf(Date);
      expect(repository.save).toHaveBeenCalledWith(conversation);
      expect(pusher.calls).toHaveLength(1);
      expect(pusher.calls[0].event).toBe("conversation:updated");
      expect(pusher.calls[0].data.status).toBe("resolved");
    });

    it("should throw if conversation not found", async () => {
      const repository = createMockRepository(undefined);
      engine = new HandoffEngine({ pusher, conversationRepository: repository });

      await expect(engine.resolve("nonexistent", "agent-789")).rejects.toThrow(
        "Conversation not found"
      );
    });

    it("should throw if transition is invalid", async () => {
      const conversation = createMockConversation({ status: "pending_handoff" });
      const repository = createMockRepository(conversation);
      engine = new HandoffEngine({ pusher, conversationRepository: repository });

      await expect(engine.resolve("conv-123", "agent-789")).rejects.toThrow(
        InvalidTransitionError
      );
    });
  });

  describe("handleTimeout()", () => {
    it("should add a contact form system message and publish Pusher event", async () => {
      const conversation = createMockConversation({
        status: "pending_handoff",
        messages: [],
      });
      const repository = createMockRepository();
      engine = new HandoffEngine({ pusher, conversationRepository: repository });

      await engine.handleTimeout(conversation);

      expect(conversation.messages).toHaveLength(1);
      expect(conversation.messages[0].role).toBe("system");
      expect(conversation.messages[0].content).toContain("contact information");
      expect(repository.save).toHaveBeenCalledWith(conversation);
      expect(pusher.calls).toHaveLength(1);
      expect(pusher.calls[0].channel).toBe("private-conversation-conv-123");
      expect(pusher.calls[0].event).toBe("conversation:message");
    });
  });

  describe("getTimeoutMinutes()", () => {
    it("should return default timeout of 5 minutes", () => {
      engine = new HandoffEngine({ pusher });
      expect(engine.getTimeoutMinutes()).toBe(5);
    });

    it("should return custom timeout when configured", () => {
      engine = new HandoffEngine({ pusher, timeoutMinutes: 10 });
      expect(engine.getTimeoutMinutes()).toBe(10);
    });
  });
});
