import mongoose from "mongoose";
import Conversation from "@/lib/models/conversation";
import type { IConversation } from "@/lib/models/conversation";
import { transition } from "./state-machine";

/**
 * Continue a conversation or start one. An id alone isn't enough to continue:
 * the conversation must belong to the same customer, or anyone who learned an id
 * could read and write in someone else's chat.
 */
export async function findOrCreateConversation(options: {
  projectId: string;
  conversationId?: unknown;
  externalUserId?: string | null;
  filter?: Record<string, any>;
  metadata?: Record<string, any>;
}): Promise<{ conversation: IConversation; isNew: boolean }> {
  const { projectId, conversationId, filter, metadata } = options;
  const externalUserId = options.externalUserId ? String(options.externalUserId) : null;

  let existing: IConversation | null = null;
  if (typeof conversationId === "string" && mongoose.isValidObjectId(conversationId)) {
    existing = await Conversation.findOne({ _id: conversationId, projectId, externalUserId, channel: "widget", status: { $ne: "closed" } });
  }
  if (!existing && externalUserId) {
    existing = await Conversation.findOne({
      projectId,
      externalUserId,
      // Not a phone's or mailbox's conversation, whatever id the page sends
      channel: "widget",
      status: { $in: ["open", "pending_handoff", "human_assigned"] },
    }).sort({ updatedAt: -1 });
  }
  if (existing) {
    // The newest filter counts: the customer's access may have changed since
    if (filter) existing.metadata = { ...existing.metadata, mandatoryFilter: filter };
    if (existing.status === "resolved") {
      transition(existing, "open");
      Object.assign(existing, { assignedTo: null, resolvedAt: null, resolvedBy: null });
    }
    return { conversation: existing, isNew: false };
  }

  // Metadata may come from the browser, so it can't be where the filter is set
  const { mandatoryFilter: _ignored, ...rest } = metadata || {};
  const conversation = await Conversation.create({
    projectId,
    externalUserId,
    title: "Customer conversation",
    messages: [],
    status: "open",
    channel: "widget",
    metadata: { ...rest, ...(filter ? { mandatoryFilter: filter } : {}) },
  });
  return { conversation, isNew: true };
}
