import mongoose from "mongoose";
import { canUseInbox } from "@/lib/auth/project-access";
import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import Conversation from "@/lib/models/conversation";
import HumanAgent from "@/lib/models/human-agent";
import { transition, InvalidTransitionError } from "@/lib/agent/customer/state-machine";
import { pusherService } from "@/lib/realtime/pusher-server";
import { fireConversationResolved } from "@/lib/webhooks/dispatch";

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
 * POST /api/v1/inbox/resolve
 * Resolve a conversation that is currently assigned to the human agent.
 *
 * Body: { conversationId: string }
 *
 * Transitions the conversation to "resolved" status, records resolution
 * metadata (resolvedBy, resolvedAt), decrements the agent's active
 * conversation count, and triggers Pusher events.
 *
 * Requirements: 7.1, 7.2
 */
export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  await connectPlatformDB();

  let body: any;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON body" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const { conversationId } = body;

  if (!conversationId) {
    return Response.json(
      { error: "conversationId is required" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  // Find the conversation
  const conversation = mongoose.isValidObjectId(conversationId) ? await Conversation.findById(conversationId) : null;
  if (!conversation || !(await canUseInbox(user._id, conversation.projectId, "write"))) {
    return Response.json(
      { error: "Conversation not found" },
      { status: 404, headers: CORS_HEADERS }
    );
  }

  // Verify the conversation is assigned to this agent (or is in a resolvable state)
  if (
    conversation.status === "human_assigned" &&
    conversation.assignedTo &&
    conversation.assignedTo.toString() !== user._id.toString()
  ) {
    return Response.json(
      { error: "Conversation is assigned to a different agent" },
      { status: 403, headers: CORS_HEADERS }
    );
  }

  // Transition to resolved using the state machine
  try {
    transition(conversation, "resolved");
  } catch (err) {
    if (err instanceof InvalidTransitionError) {
      return Response.json(
        { error: err.message },
        { status: 400, headers: CORS_HEADERS }
      );
    }
    throw err;
  }

  // Record resolution metadata
  conversation.resolvedBy = "human";
  conversation.resolvedAt = new Date();
  await conversation.save();

  // Decrement agent's active conversation count
  const agent = await HumanAgent.findOne({
    projectId: conversation.projectId,
    userId: user._id,
  });

  if (agent && agent.activeConversations > 0) {
    agent.activeConversations -= 1;
    agent.lastActiveAt = new Date();
    await agent.save();
  }

  // Trigger Pusher events
  const projectId = conversation.projectId.toString();

  await pusherService.trigger(
    `private-project-${projectId}`,
    "conversation:updated",
    {
      conversationId: conversation._id.toString(),
      status: "resolved",
      resolvedBy: "human",
      resolvedAt: conversation.resolvedAt!.toISOString(),
    }
  );

  // Also notify the conversation channel
  await pusherService.trigger(
    `private-conversation-${conversationId}`,
    "conversation:message",
    {
      conversationId,
      message: {
        role: "system",
        content: "This conversation has been resolved by the support agent.",
        timestamp: conversation.resolvedAt!.toISOString(),
      },
    }
  );

  // Fire conversation.resolved webhook event
  const createdAt = conversation.createdAt
    ? new Date(conversation.createdAt).getTime()
    : conversation.messages?.[0]?.timestamp
      ? new Date(conversation.messages[0].timestamp).getTime()
      : Date.now();
  const durationSeconds = Math.round(
    (conversation.resolvedAt!.getTime() - createdAt) / 1000
  );

  fireConversationResolved({
    projectId,
    conversationId: conversation._id.toString(),
    resolvedBy: "human",
    durationSeconds,
    satisfactionScore: conversation.satisfactionRating ?? null,
  }).catch(() => {});

  return Response.json(
    {
      success: true,
      conversation: {
        id: conversation._id.toString(),
        status: "resolved",
        resolvedBy: "human",
        resolvedAt: conversation.resolvedAt,
      },
    },
    { headers: CORS_HEADERS }
  );
}
