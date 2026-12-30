import type { IConversation } from "@/lib/models/conversation";
import { pusherService } from "./pusher-server";

/** Tell the project's open inboxes that a conversation changed. They fetch what is new themselves. */
export function announceUpdate(conversation: IConversation): Promise<void> {
  return pusherService.trigger(`private-project-${conversation.projectId}`, "conversation:updated", {
    conversationId: conversation._id.toString(),
    status: conversation.status,
    ...(conversation.assignedTo && { assignedTo: conversation.assignedTo.toString() }),
  });
}
