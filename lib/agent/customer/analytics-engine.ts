import { IConversation, IConversationMessage } from "@/lib/models/conversation";

/**
 * Interface for the Analytics Engine.
 * Computes conversation metrics, sentiment analysis, topic classification,
 * and generates alerts for flagged/unresolved conversations.
 */
export interface IAnalyticsEngine {
  /** Compute resolution rate for a time period */
  getResolutionRate(
    projectId: string,
    period: "daily" | "weekly" | "monthly",
    range: { start: Date; end: Date }
  ): Promise<number>;

  /** Compute average response time in seconds */
  getAvgResponseTime(
    projectId: string,
    period: "daily" | "weekly" | "monthly",
    range: { start: Date; end: Date }
  ): Promise<number>;

  /** Get average satisfaction score (1-5) from non-null ratings only */
  getSatisfactionScore(
    projectId: string,
    period: "daily" | "weekly" | "monthly",
    range: { start: Date; end: Date }
  ): Promise<number>;

  /** Get common topics aggregated from resolved conversations */
  getCommonTopics(
    projectId: string,
    range: { start: Date; end: Date },
    limit?: number
  ): Promise<{ topic: string; count: number }[]>;

  /** Get handoff metrics: total, avg resolution time, reason distribution */
  getHandoffMetrics(
    projectId: string,
    period: "daily" | "weekly" | "monthly",
    range: { start: Date; end: Date }
  ): Promise<{
    total: number;
    avgResolutionMinutes: number;
    reasons: { reason: string; count: number }[];
  }>;

  /** Classify conversation topic on resolution */
  classifyTopic(conversation: IConversation): Promise<string>;

  /** Compute sentiment score (-1.0 to 1.0) for a message */
  analyzeSentiment(text: string): Promise<number>;
}

/**
 * Repository interface for conversation persistence operations.
 * Allows dependency injection for testing.
 */
export interface IAnalyticsConversationRepository {
  findResolved(
    projectId: string,
    range: { start: Date; end: Date }
  ): Promise<IConversation[]>;

  findWithRatings(
    projectId: string,
    range: { start: Date; end: Date }
  ): Promise<IConversation[]>;

  findHandedOff(
    projectId: string,
    range: { start: Date; end: Date }
  ): Promise<IConversation[]>;

  findResolvedOrClosed(
    projectId: string,
    range: { start: Date; end: Date }
  ): Promise<IConversation[]>;

  findUnresolved(
    projectId: string,
    unresolvedDurationMs: number
  ): Promise<IConversation[]>;

  updateSentimentFlag(
    conversationId: string,
    flagged: boolean
  ): Promise<void>;
}

/**
 * AI service interface for topic classification and sentiment analysis.
 * Allows dependency injection for testing.
 */
export interface IAnalyticsAIService {
  classifyTopic(messages: IConversationMessage[]): Promise<string>;
  analyzeSentiment(text: string): Promise<number>;
}

/**
 * Options for constructing the AnalyticsEngine.
 */
export interface AnalyticsEngineOptions {
  repository?: IAnalyticsConversationRepository;
  aiService?: IAnalyticsAIService;
  sentimentThreshold?: number;
  unresolvedDurationMs?: number;
}

/**
 * Default MongoDB-based conversation repository for analytics.
 */
class MongoAnalyticsRepository implements IAnalyticsConversationRepository {
  async findResolved(
    projectId: string,
    range: { start: Date; end: Date }
  ): Promise<IConversation[]> {
    const Conversation = (await import("@/lib/models/conversation")).default;
    return Conversation.find({
      projectId,
      status: "resolved",
      resolvedAt: { $gte: range.start, $lte: range.end },
    });
  }

  async findWithRatings(
    projectId: string,
    range: { start: Date; end: Date }
  ): Promise<IConversation[]> {
    const Conversation = (await import("@/lib/models/conversation")).default;
    return Conversation.find({
      projectId,
      satisfactionRating: { $ne: null },
      resolvedAt: { $gte: range.start, $lte: range.end },
    });
  }

  async findHandedOff(
    projectId: string,
    range: { start: Date; end: Date }
  ): Promise<IConversation[]> {
    const Conversation = (await import("@/lib/models/conversation")).default;
    return Conversation.find({
      projectId,
      resolvedBy: "human",
      resolvedAt: { $gte: range.start, $lte: range.end },
    });
  }

  async findResolvedOrClosed(
    projectId: string,
    range: { start: Date; end: Date }
  ): Promise<IConversation[]> {
    const Conversation = (await import("@/lib/models/conversation")).default;
    return Conversation.find({
      projectId,
      status: { $in: ["resolved", "closed"] },
      resolvedAt: { $gte: range.start, $lte: range.end },
    });
  }

  async findUnresolved(
    projectId: string,
    unresolvedDurationMs: number
  ): Promise<IConversation[]> {
    const Conversation = (await import("@/lib/models/conversation")).default;
    const cutoff = new Date(Date.now() - unresolvedDurationMs);
    return Conversation.find({
      projectId,
      status: { $in: ["open", "pending_handoff"] },
      updatedAt: { $lte: cutoff },
    });
  }

  async updateSentimentFlag(
    conversationId: string,
    flagged: boolean
  ): Promise<void> {
    const Conversation = (await import("@/lib/models/conversation")).default;
    await Conversation.findByIdAndUpdate(conversationId, {
      $set: { "metadata.negative_sentiment_flagged": flagged },
    });
  }
}

/**
 * Default AI service using OpenAI for topic classification and sentiment analysis.
 */
class OpenAIAnalyticsService implements IAnalyticsAIService {
  async classifyTopic(messages: IConversationMessage[]): Promise<string> {
    const { generateText } = await import("ai");
    const { openai } = await import("@ai-sdk/openai");

    const conversationText = messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .slice(0, 10)
      .map((m) => `${m.role}: ${m.content}`)
      .join("\n");

    const result = await generateText({
      model: openai("gpt-4o-mini"),
      system:
        "You are a topic classifier. Given a customer support conversation, classify it into a single short topic label (2-4 words). " +
        "Examples: 'Order Status', 'Billing Issue', 'Account Access', 'Product Question', 'Technical Support', 'Refund Request'. " +
        "Respond with ONLY the topic label, nothing else.",
      prompt: conversationText,
    });

    return result.text.trim() || "General Inquiry";
  }

  async analyzeSentiment(text: string): Promise<number> {
    const { generateText } = await import("ai");
    const { openai } = await import("@ai-sdk/openai");

    const result = await generateText({
      model: openai("gpt-4o-mini"),
      system:
        "You are a sentiment analyzer. Given a message, output a single number between -1.0 and 1.0 representing the sentiment. " +
        "-1.0 is extremely negative, 0.0 is neutral, 1.0 is extremely positive. " +
        "Respond with ONLY the number, nothing else.",
      prompt: text,
    });

    const score = parseFloat(result.text.trim());
    if (isNaN(score)) return 0;
    return Math.max(-1, Math.min(1, score));
  }
}

/**
 * Computes the resolution rate: percentage of resolved conversations that were
 * never in "human_assigned" status (i.e., resolved purely by AI).
 *
 * Resolution rate = (conversations resolved without human assignment) / (total resolved)
 */
export function computeResolutionRate(conversations: IConversation[]): number {
  if (conversations.length === 0) return 0;

  const resolvedByAI = conversations.filter(
    (conv) => conv.resolvedBy !== "human"
  ).length;

  return resolvedByAI / conversations.length;
}

/**
 * Computes the average response time in seconds.
 * For each user message, finds the next assistant/human_agent reply and computes the delta.
 */
export function computeAvgResponseTime(conversations: IConversation[]): number {
  const responseTimes: number[] = [];

  for (const conv of conversations) {
    const messages = conv.messages;
    for (let i = 0; i < messages.length; i++) {
      if (messages[i].role === "user") {
        // Find the next agent reply
        for (let j = i + 1; j < messages.length; j++) {
          if (messages[j].role === "assistant" || messages[j].role === "human_agent") {
            const userTime = new Date(messages[i].timestamp).getTime();
            const replyTime = new Date(messages[j].timestamp).getTime();
            const deltaMs = replyTime - userTime;
            if (deltaMs >= 0) {
              responseTimes.push(deltaMs / 1000); // Convert to seconds
            }
            break;
          }
        }
      }
    }
  }

  if (responseTimes.length === 0) return 0;
  return responseTimes.reduce((sum, t) => sum + t, 0) / responseTimes.length;
}

/**
 * Computes the average satisfaction score from conversations with non-null ratings.
 * Only includes conversations that have a submitted rating (1-5).
 */
export function computeSatisfactionScore(conversations: IConversation[]): number {
  const rated = conversations.filter(
    (conv) => conv.satisfactionRating !== null && conv.satisfactionRating !== undefined
  );

  if (rated.length === 0) return 0;

  const sum = rated.reduce((acc, conv) => acc + conv.satisfactionRating!, 0);
  return sum / rated.length;
}

/**
 * Checks if a conversation's sentiment score is below the threshold.
 * Returns true if the score is strictly less than the threshold.
 */
export function shouldFlagSentiment(
  sentimentScore: number | null,
  threshold: number
): boolean {
  if (sentimentScore === null) return false;
  return sentimentScore < threshold;
}

/**
 * Checks if a conversation is unresolved for longer than the configured duration.
 * Returns true if the conversation's age exceeds the duration.
 */
export function isUnresolvedAlert(
  conversation: IConversation,
  unresolvedDurationMs: number,
  now: Date = new Date()
): boolean {
  if (conversation.status !== "open" && conversation.status !== "pending_handoff") {
    return false;
  }

  // Use updatedAt (last activity) as the reference time
  const lastActivity = new Date(conversation.updatedAt).getTime();
  const age = now.getTime() - lastActivity;
  return age > unresolvedDurationMs;
}

/**
 * AnalyticsEngine implementation.
 *
 * Computes conversation metrics including resolution rate, response time,
 * satisfaction scores, topic classification, sentiment analysis, and handoff metrics.
 *
 * Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8
 */
export class AnalyticsEngine implements IAnalyticsEngine {
  private repository: IAnalyticsConversationRepository;
  private aiService: IAnalyticsAIService;
  private sentimentThreshold: number;
  private unresolvedDurationMs: number;

  constructor(options: AnalyticsEngineOptions = {}) {
    this.repository = options.repository ?? new MongoAnalyticsRepository();
    this.aiService = options.aiService ?? new OpenAIAnalyticsService();
    this.sentimentThreshold = options.sentimentThreshold ?? -0.5;
    this.unresolvedDurationMs = options.unresolvedDurationMs ?? 24 * 60 * 60 * 1000; // 24 hours
  }

  /**
   * Compute resolution rate for a time period.
   * Resolution rate = conversations resolved without human assignment / total resolved.
   *
   * Requirements: 8.1
   */
  async getResolutionRate(
    projectId: string,
    _period: "daily" | "weekly" | "monthly",
    range: { start: Date; end: Date }
  ): Promise<number> {
    const conversations = await this.repository.findResolved(projectId, range);
    return computeResolutionRate(conversations);
  }

  /**
   * Compute average response time in seconds.
   * Mean of (next_agent_reply_timestamp - customer_message_timestamp).
   *
   * Requirements: 8.2
   */
  async getAvgResponseTime(
    projectId: string,
    _period: "daily" | "weekly" | "monthly",
    range: { start: Date; end: Date }
  ): Promise<number> {
    const conversations = await this.repository.findResolved(projectId, range);
    return computeAvgResponseTime(conversations);
  }

  /**
   * Get average satisfaction score from non-null ratings only.
   *
   * Requirements: 8.3, 8.8
   */
  async getSatisfactionScore(
    projectId: string,
    _period: "daily" | "weekly" | "monthly",
    range: { start: Date; end: Date }
  ): Promise<number> {
    const conversations = await this.repository.findWithRatings(projectId, range);
    return computeSatisfactionScore(conversations);
  }

  /**
   * Get common topics classified from resolved/closed conversations.
   * Returns top N topics (default 20) sorted by frequency.
   *
   * Requirements: 8.4
   */
  async getCommonTopics(
    projectId: string,
    range: { start: Date; end: Date },
    limit: number = 20
  ): Promise<{ topic: string; count: number }[]> {
    const conversations = await this.repository.findResolvedOrClosed(projectId, range);

    // Classify each conversation's topic
    const topicCounts = new Map<string, number>();

    for (const conv of conversations) {
      // Use metadata.topic if already classified, otherwise classify now
      let topic: string;
      if (conv.metadata?.topic) {
        topic = conv.metadata.topic;
      } else {
        topic = await this.classifyTopic(conv);
      }

      const normalizedTopic = topic.trim();
      topicCounts.set(normalizedTopic, (topicCounts.get(normalizedTopic) || 0) + 1);
    }

    // Sort by count descending and take top N
    const sorted = Array.from(topicCounts.entries())
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

    return sorted;
  }

  /**
   * Get handoff metrics: total handoffs, average resolution time, reason distribution.
   *
   * Requirements: 8.7
   */
  async getHandoffMetrics(
    projectId: string,
    _period: "daily" | "weekly" | "monthly",
    range: { start: Date; end: Date }
  ): Promise<{
    total: number;
    avgResolutionMinutes: number;
    reasons: { reason: string; count: number }[];
  }> {
    const conversations = await this.repository.findHandedOff(projectId, range);

    const total = conversations.length;

    // Compute average resolution time (from human_assigned to resolved)
    const resolutionTimes: number[] = [];
    for (const conv of conversations) {
      if (conv.resolvedAt) {
        // Find when the conversation was assigned to human
        // Use the timestamp of the first human_agent message as proxy for assignment time
        // or fall back to createdAt
        const assignedAt = findAssignmentTime(conv);
        const resolvedAt = new Date(conv.resolvedAt).getTime();
        const deltaMs = resolvedAt - assignedAt;
        if (deltaMs >= 0) {
          resolutionTimes.push(deltaMs / (1000 * 60)); // Convert to minutes
        }
      }
    }

    const avgResolutionMinutes =
      resolutionTimes.length > 0
        ? resolutionTimes.reduce((sum, t) => sum + t, 0) / resolutionTimes.length
        : 0;

    // Aggregate escalation reasons
    const reasonCounts = new Map<string, number>();
    for (const conv of conversations) {
      const reason = conv.escalationReason || "Unknown";
      reasonCounts.set(reason, (reasonCounts.get(reason) || 0) + 1);
    }

    const reasons = Array.from(reasonCounts.entries())
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count);

    return { total, avgResolutionMinutes, reasons };
  }

  /**
   * Classify conversation topic using AI.
   * Called when a conversation transitions to resolved/closed.
   *
   * Requirements: 8.4
   */
  async classifyTopic(conversation: IConversation): Promise<string> {
    if (conversation.messages.length === 0) {
      return "General Inquiry";
    }
    return this.aiService.classifyTopic(conversation.messages);
  }

  /**
   * Compute sentiment score (-1.0 to 1.0) for a message using AI.
   *
   * Requirements: 8.5
   */
  async analyzeSentiment(text: string): Promise<number> {
    if (!text || text.trim().length === 0) {
      return 0;
    }
    return this.aiService.analyzeSentiment(text);
  }

  /**
   * Check if a conversation's sentiment should be flagged.
   * Flags when sentiment score is strictly less than the configured threshold.
   *
   * Requirements: 8.5
   */
  checkSentimentFlag(sentimentScore: number | null): boolean {
    return shouldFlagSentiment(sentimentScore, this.sentimentThreshold);
  }

  /**
   * Flag a conversation for negative sentiment and persist the flag.
   *
   * Requirements: 8.5
   */
  async flagSentiment(conversationId: string, sentimentScore: number): Promise<boolean> {
    const flagged = shouldFlagSentiment(sentimentScore, this.sentimentThreshold);
    await this.repository.updateSentimentFlag(conversationId, flagged);
    return flagged;
  }

  /**
   * Check for unresolved conversations that exceed the configured duration.
   * Returns conversations that should trigger an alert.
   *
   * Requirements: 8.6
   */
  async getUnresolvedAlerts(projectId: string): Promise<IConversation[]> {
    return this.repository.findUnresolved(projectId, this.unresolvedDurationMs);
  }

  /**
   * Check if a specific conversation should trigger an unresolved alert.
   *
   * Requirements: 8.6
   */
  checkUnresolvedAlert(conversation: IConversation, now?: Date): boolean {
    return isUnresolvedAlert(conversation, this.unresolvedDurationMs, now);
  }

  /**
   * Get the configured sentiment threshold.
   */
  getSentimentThreshold(): number {
    return this.sentimentThreshold;
  }

  /**
   * Get the configured unresolved duration in milliseconds.
   */
  getUnresolvedDurationMs(): number {
    return this.unresolvedDurationMs;
  }
}

/**
 * Find the approximate time a conversation was assigned to a human agent.
 * Uses the first human_agent message timestamp, or falls back to createdAt.
 */
function findAssignmentTime(conversation: IConversation): number {
  for (const msg of conversation.messages) {
    if (msg.role === "human_agent") {
      return new Date(msg.timestamp).getTime();
    }
  }
  // Fallback: use conversation creation time
  return new Date(conversation.createdAt).getTime();
}

/**
 * Create an AnalyticsEngine instance with default configuration.
 */
export function createAnalyticsEngine(options?: AnalyticsEngineOptions): AnalyticsEngine {
  return new AnalyticsEngine(options);
}
