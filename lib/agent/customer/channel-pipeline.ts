import { connectPlatformDB } from "@/lib/db/platform";
import { createCustomerAgent } from "./customer-agent";
import { ChannelRouter, ChannelMessage } from "./channel-router";
import { createAnalyticsEngine } from "./analytics-engine";
import { shouldAIRespond } from "./state-machine";
import { announceUpdate } from "@/lib/realtime/announce";
import ConversationFlow from "@/lib/models/conversation-flow";
import type { IConversation } from "@/lib/models/conversation";
import type { IProject } from "@/lib/models/project";

/** Answers a message that came in through WhatsApp, email, SMS or Slack. */

export interface ChannelPipelineResult {
  conversationId: string;
  response: string;
  escalated: boolean;
  delivered: boolean;
  deliveryError?: string;
}

// Two quick messages from one person are answered one after the other. Handled at the
// same time, each would start a conversation and miss what the other said.
const queues = new Map<string, Promise<unknown>>();

function inOrder<T>(key: string, work: () => Promise<T>): Promise<T> {
  const mine = (queues.get(key) ?? Promise.resolve()).then(work, work);
  const settled = mine.catch(() => {}).then(() => {
    if (queues.get(key) === settled) queues.delete(key);
  });
  queues.set(key, settled);
  return mine;
}

/**
 * Save the message, let the support agent answer it, and send the answer back.
 * Returns null for a message the provider sent twice.
 */
export async function processChannelMessage(
  project: IProject,
  message: ChannelMessage,
  router: ChannelRouter = ChannelRouter.forProject(project)
): Promise<ChannelPipelineResult | null> {
  const key = [project._id, message.channel, message.senderId].join(":");
  const answer = await inOrder(key, () => answerMessage(project, message, router));
  if (!answer) return null;

  const { conversation, content, escalated } = answer;
  // Without a reply a person is answering, so there is nothing to send
  const delivery = content ? await router.deliver(conversation, content) : { success: true };
  if (!delivery.success) {
    console.error(`[Channels] A reply on ${message.channel} did not arrive: ${delivery.error}`);
  }
  return {
    conversationId: conversation._id.toString(),
    response: content,
    escalated,
    delivered: delivery.success,
    deliveryError: delivery.error,
  };
}

async function answerMessage(
  project: IProject,
  message: ChannelMessage,
  router: ChannelRouter
): Promise<{ conversation: IConversation; content: string; escalated: boolean } | null> {
  await connectPlatformDB();

  const conversation = await router.routeInbound(project._id.toString(), message);
  if (!conversation) return null;
  const isNew = conversation.messages.length <= 1;

  try {
    const analytics = createAnalyticsEngine();
    conversation.sentimentScore = await analytics.analyzeSentiment(message.content);
    if (analytics.checkSentimentFlag(conversation.sentimentScore)) {
      conversation.metadata = { ...conversation.metadata, negative_sentiment_flagged: true };
    }
  } catch {
    // The score is only for the statistics
  }

  const flows = await ConversationFlow.find({ projectId: project._id, isActive: true }).lean();
  // SyncAgent doesn't keep a project's connection string, so here the agent has the
  // knowledge base, the flows and the persona, but no database
  const agent = createCustomerAgent({ project, connector: null, schema: [], flows: flows as any, channelRouter: router });
  const response = await agent.processMessage(conversation, message.content, isNew);

  if (response.content) {
    conversation.messages.push({ role: "assistant", content: response.content, timestamp: new Date(), channel: message.channel });
  }
  await conversation.save();
  if (!shouldAIRespond(conversation)) await announceUpdate(conversation);

  return { conversation, content: response.content, escalated: response.escalated };
}
