import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  AnalyticsEngine,
  computeResolutionRate,
  computeAvgResponseTime,
  computeSatisfactionScore,
  shouldFlagSentiment,
  isUnresolvedAlert,
  IAnalyticsConversationRepository,
  IAnalyticsAIService,
} from "./analytics-engine";
import { IConversation, IConversationMessage } from "@/lib/models/conversation";

// --- Test Helpers ---

function createMockConversation(overrides: Partial<IConversation> = {}): IConversation {
  return {
    _id: { toString: () => overrides._id?.toString?.() || "conv-123" },
    projectId: { toString: () => "proj-456" },
    status: "resolved",
    channel: "widget",
    messages: [],
    assignedTo: null,
    escalationReason: null,
    sentimentScore: null,
    satisfactionRating: null,
    resolvedAt: new Date(),
    resolvedBy: "ai",
    dbOperations: [],
    deliveryStatus: null,
    deliveryError: null,
    metadata: {},
    externalUserId: null,
    title: "Test conversation",
    createdAt: new Date("2024-01-01T10:00:00Z"),
    updatedAt: new Date("2024-01-01T10:00:00Z"),
    save: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  } as unknown as IConversation;
}

function createMockRepository(
  overrides: Partial<IAnalyticsConversationRepository> = {}
): IAnalyticsConversationRepository {
  return {
    findResolved: vi.fn().mockResolvedValue([]),
    findWithRatings: vi.fn().mockResolvedValue([]),
    findHandedOff: vi.fn().mockResolvedValue([]),
    findResolvedOrClosed: vi.fn().mockResolvedValue([]),
    findUnresolved: vi.fn().mockResolvedValue([]),
    updateSentimentFlag: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function createMockAIService(
  overrides: Partial<IAnalyticsAIService> = {}
): IAnalyticsAIService {
  return {
    classifyTopic: vi.fn().mockResolvedValue("General Inquiry"),
    analyzeSentiment: vi.fn().mockResolvedValue(0),
    ...overrides,
  };
}

// --- Tests ---

describe("AnalyticsEngine", () => {
  let repository: IAnalyticsConversationRepository;
  let aiService: IAnalyticsAIService;
  let engine: AnalyticsEngine;

  beforeEach(() => {
    repository = createMockRepository();
    aiService = createMockAIService();
    engine = new AnalyticsEngine({ repository, aiService });
  });

  describe("computeResolutionRate()", () => {
    it("should return 0 for empty conversations", () => {
      expect(computeResolutionRate([])).toBe(0);
    });

    it("should return 1.0 when all conversations resolved by AI", () => {
      const conversations = [
        createMockConversation({ resolvedBy: "ai" }),
        createMockConversation({ resolvedBy: "ai" }),
      ];
      expect(computeResolutionRate(conversations)).toBe(1);
    });

    it("should return 0 when all conversations resolved by human", () => {
      const conversations = [
        createMockConversation({ resolvedBy: "human" }),
        createMockConversation({ resolvedBy: "human" }),
      ];
      expect(computeResolutionRate(conversations)).toBe(0);
    });

    it("should compute correct ratio for mixed resolutions", () => {
      const conversations = [
        createMockConversation({ resolvedBy: "ai" }),
        createMockConversation({ resolvedBy: "human" }),
        createMockConversation({ resolvedBy: "ai" }),
        createMockConversation({ resolvedBy: "human" }),
      ];
      expect(computeResolutionRate(conversations)).toBe(0.5);
    });
  });

  describe("computeAvgResponseTime()", () => {
    it("should return 0 for empty conversations", () => {
      expect(computeAvgResponseTime([])).toBe(0);
    });

    it("should return 0 when no user messages exist", () => {
      const conversations = [
        createMockConversation({
          messages: [
            { role: "assistant", content: "Hello!", timestamp: new Date("2024-01-01T10:00:00Z") },
          ] as IConversationMessage[],
        }),
      ];
      expect(computeAvgResponseTime(conversations)).toBe(0);
    });

    it("should compute average response time correctly", () => {
      const conversations = [
        createMockConversation({
          messages: [
            { role: "user", content: "Hi", timestamp: new Date("2024-01-01T10:00:00Z") },
            { role: "assistant", content: "Hello!", timestamp: new Date("2024-01-01T10:00:10Z") },
            { role: "user", content: "Help", timestamp: new Date("2024-01-01T10:01:00Z") },
            { role: "assistant", content: "Sure!", timestamp: new Date("2024-01-01T10:01:20Z") },
          ] as IConversationMessage[],
        }),
      ];
      // First response: 10 seconds, Second response: 20 seconds, Average: 15 seconds
      expect(computeAvgResponseTime(conversations)).toBe(15);
    });

    it("should handle user messages without a reply", () => {
      const conversations = [
        createMockConversation({
          messages: [
            { role: "user", content: "Hi", timestamp: new Date("2024-01-01T10:00:00Z") },
            { role: "assistant", content: "Hello!", timestamp: new Date("2024-01-01T10:00:30Z") },
            { role: "user", content: "Thanks", timestamp: new Date("2024-01-01T10:01:00Z") },
            // No reply to the last message
          ] as IConversationMessage[],
        }),
      ];
      // Only one response time: 30 seconds
      expect(computeAvgResponseTime(conversations)).toBe(30);
    });

    it("should include human_agent replies in response time", () => {
      const conversations = [
        createMockConversation({
          messages: [
            { role: "user", content: "Hi", timestamp: new Date("2024-01-01T10:00:00Z") },
            { role: "human_agent", content: "Hello!", timestamp: new Date("2024-01-01T10:00:45Z") },
          ] as IConversationMessage[],
        }),
      ];
      expect(computeAvgResponseTime(conversations)).toBe(45);
    });
  });

  describe("computeSatisfactionScore()", () => {
    it("should return 0 for empty conversations", () => {
      expect(computeSatisfactionScore([])).toBe(0);
    });

    it("should return 0 when all ratings are null", () => {
      const conversations = [
        createMockConversation({ satisfactionRating: null }),
        createMockConversation({ satisfactionRating: null }),
      ];
      expect(computeSatisfactionScore(conversations)).toBe(0);
    });

    it("should compute average from non-null ratings only", () => {
      const conversations = [
        createMockConversation({ satisfactionRating: 5 }),
        createMockConversation({ satisfactionRating: null }),
        createMockConversation({ satisfactionRating: 3 }),
      ];
      // Average of 5 and 3 = 4
      expect(computeSatisfactionScore(conversations)).toBe(4);
    });

    it("should handle all rated conversations", () => {
      const conversations = [
        createMockConversation({ satisfactionRating: 4 }),
        createMockConversation({ satisfactionRating: 5 }),
        createMockConversation({ satisfactionRating: 3 }),
      ];
      expect(computeSatisfactionScore(conversations)).toBe(4);
    });
  });

  describe("shouldFlagSentiment()", () => {
    it("should return false for null sentiment", () => {
      expect(shouldFlagSentiment(null, -0.5)).toBe(false);
    });

    it("should return true when score is below threshold", () => {
      expect(shouldFlagSentiment(-0.7, -0.5)).toBe(true);
    });

    it("should return false when score equals threshold", () => {
      expect(shouldFlagSentiment(-0.5, -0.5)).toBe(false);
    });

    it("should return false when score is above threshold", () => {
      expect(shouldFlagSentiment(-0.3, -0.5)).toBe(false);
    });

    it("should return true for very negative sentiment", () => {
      expect(shouldFlagSentiment(-1.0, -0.5)).toBe(true);
    });
  });

  describe("isUnresolvedAlert()", () => {
    const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

    it("should return false for resolved conversations", () => {
      const conv = createMockConversation({
        status: "resolved",
        updatedAt: new Date("2024-01-01T00:00:00Z"),
      });
      const now = new Date("2024-01-03T00:00:00Z");
      expect(isUnresolvedAlert(conv, TWENTY_FOUR_HOURS_MS, now)).toBe(false);
    });

    it("should return false for closed conversations", () => {
      const conv = createMockConversation({
        status: "closed",
        updatedAt: new Date("2024-01-01T00:00:00Z"),
      });
      const now = new Date("2024-01-03T00:00:00Z");
      expect(isUnresolvedAlert(conv, TWENTY_FOUR_HOURS_MS, now)).toBe(false);
    });

    it("should return true for open conversation exceeding duration", () => {
      const conv = createMockConversation({
        status: "open",
        updatedAt: new Date("2024-01-01T00:00:00Z"),
      });
      const now = new Date("2024-01-02T01:00:00Z"); // 25 hours later
      expect(isUnresolvedAlert(conv, TWENTY_FOUR_HOURS_MS, now)).toBe(true);
    });

    it("should return true for pending_handoff conversation exceeding duration", () => {
      const conv = createMockConversation({
        status: "pending_handoff",
        updatedAt: new Date("2024-01-01T00:00:00Z"),
      });
      const now = new Date("2024-01-02T01:00:00Z"); // 25 hours later
      expect(isUnresolvedAlert(conv, TWENTY_FOUR_HOURS_MS, now)).toBe(true);
    });

    it("should return false for open conversation within duration", () => {
      const conv = createMockConversation({
        status: "open",
        updatedAt: new Date("2024-01-01T00:00:00Z"),
      });
      const now = new Date("2024-01-01T12:00:00Z"); // 12 hours later
      expect(isUnresolvedAlert(conv, TWENTY_FOUR_HOURS_MS, now)).toBe(false);
    });
  });

  describe("getResolutionRate()", () => {
    it("should delegate to repository and compute rate", async () => {
      const conversations = [
        createMockConversation({ resolvedBy: "ai" }),
        createMockConversation({ resolvedBy: "human" }),
      ];
      repository = createMockRepository({
        findResolved: vi.fn().mockResolvedValue(conversations),
      });
      engine = new AnalyticsEngine({ repository, aiService });

      const rate = await engine.getResolutionRate("proj-1", "daily", {
        start: new Date(),
        end: new Date(),
      });

      expect(rate).toBe(0.5);
    });
  });

  describe("getAvgResponseTime()", () => {
    it("should delegate to repository and compute average", async () => {
      const conversations = [
        createMockConversation({
          messages: [
            { role: "user", content: "Hi", timestamp: new Date("2024-01-01T10:00:00Z") },
            { role: "assistant", content: "Hello!", timestamp: new Date("2024-01-01T10:00:05Z") },
          ] as IConversationMessage[],
        }),
      ];
      repository = createMockRepository({
        findResolved: vi.fn().mockResolvedValue(conversations),
      });
      engine = new AnalyticsEngine({ repository, aiService });

      const avgTime = await engine.getAvgResponseTime("proj-1", "weekly", {
        start: new Date(),
        end: new Date(),
      });

      expect(avgTime).toBe(5);
    });
  });

  describe("getSatisfactionScore()", () => {
    it("should delegate to repository and compute average", async () => {
      const conversations = [
        createMockConversation({ satisfactionRating: 4 }),
        createMockConversation({ satisfactionRating: 5 }),
      ];
      repository = createMockRepository({
        findWithRatings: vi.fn().mockResolvedValue(conversations),
      });
      engine = new AnalyticsEngine({ repository, aiService });

      const score = await engine.getSatisfactionScore("proj-1", "monthly", {
        start: new Date(),
        end: new Date(),
      });

      expect(score).toBe(4.5);
    });
  });

  describe("getCommonTopics()", () => {
    it("should classify and aggregate topics", async () => {
      const conversations = [
        createMockConversation({ metadata: { topic: "Billing Issue" } }),
        createMockConversation({ metadata: { topic: "Billing Issue" } }),
        createMockConversation({ metadata: { topic: "Order Status" } }),
      ];
      repository = createMockRepository({
        findResolvedOrClosed: vi.fn().mockResolvedValue(conversations),
      });
      engine = new AnalyticsEngine({ repository, aiService });

      const topics = await engine.getCommonTopics("proj-1", {
        start: new Date(),
        end: new Date(),
      });

      expect(topics).toHaveLength(2);
      expect(topics[0]).toEqual({ topic: "Billing Issue", count: 2 });
      expect(topics[1]).toEqual({ topic: "Order Status", count: 1 });
    });

    it("should use AI to classify when no topic in metadata", async () => {
      const conversations = [
        createMockConversation({
          messages: [
            { role: "user", content: "Where is my order?", timestamp: new Date() },
          ] as IConversationMessage[],
        }),
      ];
      repository = createMockRepository({
        findResolvedOrClosed: vi.fn().mockResolvedValue(conversations),
      });
      aiService = createMockAIService({
        classifyTopic: vi.fn().mockResolvedValue("Order Status"),
      });
      engine = new AnalyticsEngine({ repository, aiService });

      const topics = await engine.getCommonTopics("proj-1", {
        start: new Date(),
        end: new Date(),
      });

      expect(topics).toHaveLength(1);
      expect(topics[0]).toEqual({ topic: "Order Status", count: 1 });
      expect(aiService.classifyTopic).toHaveBeenCalled();
    });

    it("should respect the limit parameter", async () => {
      const conversations = Array.from({ length: 25 }, (_, i) =>
        createMockConversation({ metadata: { topic: `Topic ${i}` } })
      );
      repository = createMockRepository({
        findResolvedOrClosed: vi.fn().mockResolvedValue(conversations),
      });
      engine = new AnalyticsEngine({ repository, aiService });

      const topics = await engine.getCommonTopics(
        "proj-1",
        { start: new Date(), end: new Date() },
        20
      );

      expect(topics.length).toBeLessThanOrEqual(20);
    });
  });

  describe("getHandoffMetrics()", () => {
    it("should return zero metrics for no handoffs", async () => {
      repository = createMockRepository({
        findHandedOff: vi.fn().mockResolvedValue([]),
      });
      engine = new AnalyticsEngine({ repository, aiService });

      const metrics = await engine.getHandoffMetrics("proj-1", "daily", {
        start: new Date(),
        end: new Date(),
      });

      expect(metrics.total).toBe(0);
      expect(metrics.avgResolutionMinutes).toBe(0);
      expect(metrics.reasons).toEqual([]);
    });

    it("should compute handoff metrics correctly", async () => {
      const conversations = [
        createMockConversation({
          resolvedBy: "human",
          resolvedAt: new Date("2024-01-01T10:30:00Z"),
          escalationReason: "Negative sentiment",
          messages: [
            { role: "human_agent", content: "Hi", timestamp: new Date("2024-01-01T10:00:00Z") },
          ] as IConversationMessage[],
        }),
        createMockConversation({
          resolvedBy: "human",
          resolvedAt: new Date("2024-01-01T11:00:00Z"),
          escalationReason: "Negative sentiment",
          messages: [
            { role: "human_agent", content: "Hi", timestamp: new Date("2024-01-01T10:00:00Z") },
          ] as IConversationMessage[],
        }),
        createMockConversation({
          resolvedBy: "human",
          resolvedAt: new Date("2024-01-01T10:15:00Z"),
          escalationReason: "Keyword match",
          messages: [
            { role: "human_agent", content: "Hi", timestamp: new Date("2024-01-01T10:00:00Z") },
          ] as IConversationMessage[],
        }),
      ];
      repository = createMockRepository({
        findHandedOff: vi.fn().mockResolvedValue(conversations),
      });
      engine = new AnalyticsEngine({ repository, aiService });

      const metrics = await engine.getHandoffMetrics("proj-1", "daily", {
        start: new Date(),
        end: new Date(),
      });

      expect(metrics.total).toBe(3);
      // Resolution times: 30min, 60min, 15min → avg = 35min
      expect(metrics.avgResolutionMinutes).toBe(35);
      expect(metrics.reasons).toHaveLength(2);
      expect(metrics.reasons[0]).toEqual({ reason: "Negative sentiment", count: 2 });
      expect(metrics.reasons[1]).toEqual({ reason: "Keyword match", count: 1 });
    });
  });

  describe("classifyTopic()", () => {
    it("should return 'General Inquiry' for empty messages", async () => {
      const conv = createMockConversation({ messages: [] });
      const topic = await engine.classifyTopic(conv);
      expect(topic).toBe("General Inquiry");
    });

    it("should delegate to AI service for non-empty messages", async () => {
      aiService = createMockAIService({
        classifyTopic: vi.fn().mockResolvedValue("Billing Issue"),
      });
      engine = new AnalyticsEngine({ repository, aiService });

      const conv = createMockConversation({
        messages: [
          { role: "user", content: "I have a billing question", timestamp: new Date() },
        ] as IConversationMessage[],
      });

      const topic = await engine.classifyTopic(conv);
      expect(topic).toBe("Billing Issue");
      expect(aiService.classifyTopic).toHaveBeenCalledWith(conv.messages);
    });
  });

  describe("analyzeSentiment()", () => {
    it("should return 0 for empty text", async () => {
      const score = await engine.analyzeSentiment("");
      expect(score).toBe(0);
    });

    it("should return 0 for whitespace-only text", async () => {
      const score = await engine.analyzeSentiment("   ");
      expect(score).toBe(0);
    });

    it("should delegate to AI service for non-empty text", async () => {
      aiService = createMockAIService({
        analyzeSentiment: vi.fn().mockResolvedValue(-0.8),
      });
      engine = new AnalyticsEngine({ repository, aiService });

      const score = await engine.analyzeSentiment("I am very upset");
      expect(score).toBe(-0.8);
      expect(aiService.analyzeSentiment).toHaveBeenCalledWith("I am very upset");
    });
  });

  describe("checkSentimentFlag()", () => {
    it("should use configured threshold", () => {
      engine = new AnalyticsEngine({ repository, aiService, sentimentThreshold: -0.3 });
      expect(engine.checkSentimentFlag(-0.4)).toBe(true);
      expect(engine.checkSentimentFlag(-0.3)).toBe(false);
      expect(engine.checkSentimentFlag(-0.2)).toBe(false);
    });

    it("should use default threshold of -0.5", () => {
      engine = new AnalyticsEngine({ repository, aiService });
      expect(engine.checkSentimentFlag(-0.6)).toBe(true);
      expect(engine.checkSentimentFlag(-0.5)).toBe(false);
      expect(engine.checkSentimentFlag(-0.4)).toBe(false);
    });
  });

  describe("flagSentiment()", () => {
    it("should flag and persist when below threshold", async () => {
      const result = await engine.flagSentiment("conv-123", -0.7);
      expect(result).toBe(true);
      expect(repository.updateSentimentFlag).toHaveBeenCalledWith("conv-123", true);
    });

    it("should not flag when above threshold", async () => {
      const result = await engine.flagSentiment("conv-123", 0.2);
      expect(result).toBe(false);
      expect(repository.updateSentimentFlag).toHaveBeenCalledWith("conv-123", false);
    });
  });

  describe("checkUnresolvedAlert()", () => {
    it("should return true for stale open conversations", () => {
      const conv = createMockConversation({
        status: "open",
        updatedAt: new Date("2024-01-01T00:00:00Z"),
      });
      const now = new Date("2024-01-02T01:00:00Z");
      expect(engine.checkUnresolvedAlert(conv, now)).toBe(true);
    });

    it("should return false for recent open conversations", () => {
      const conv = createMockConversation({
        status: "open",
        updatedAt: new Date("2024-01-01T12:00:00Z"),
      });
      const now = new Date("2024-01-01T18:00:00Z");
      expect(engine.checkUnresolvedAlert(conv, now)).toBe(false);
    });
  });

  describe("getUnresolvedAlerts()", () => {
    it("should delegate to repository", async () => {
      const staleConversations = [
        createMockConversation({ status: "open" }),
      ];
      repository = createMockRepository({
        findUnresolved: vi.fn().mockResolvedValue(staleConversations),
      });
      engine = new AnalyticsEngine({ repository, aiService });

      const alerts = await engine.getUnresolvedAlerts("proj-1");
      expect(alerts).toHaveLength(1);
      expect(repository.findUnresolved).toHaveBeenCalledWith("proj-1", 24 * 60 * 60 * 1000);
    });
  });
});
