import mongoose from "mongoose";
import { canUseInbox } from "@/lib/auth/project-access";
import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import Conversation from "@/lib/models/conversation";
import HumanAgent from "@/lib/models/human-agent";
import { transition, InvalidTransitionError } from "@/lib/agent/customer/state-machine";
import { pusherService } from "@/lib/realtime/pusher-server";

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
 * POST /api/v1/inbox/accept
 * Accept a conversation from the Live Inbox (assign to the current human agent).
 *
 * Body: { conversationId: string }
 *
 * Transitions the conversation from pending_handoff → human_assigned.
 * Rejects if the conversation is already assigned to another agent.
 * Updates the agent's activeConversations count.
 * Triggers Pusher events to notify all connected agents.
 *
 * Requirements: 7.1, 7.5, 7.6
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

  // Reject if already assigned to a human agent
  if (conversation.status === "human_assigned") {
    return Response.json(
      { error: "Conversation is already assigned to another agent" },
      { status: 409, headers: CORS_HEADERS }
    );
  }

  // Validate the agent exists and is not offline
  const agent = await HumanAgent.findOne({
    projectId: conversation.projectId,
    userId: user._id,
  });

  if (agent && agent.status === "offline") {
    return Response.json(
      { error: "Cannot accept conversations while offline. Change your status first." },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  // Check max concurrent conversations
  if (agent && agent.activeConversations >= agent.maxConcurrent) {
    return Response.json(
      { error: "Maximum concurrent conversations reached" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  // Transition to human_assigned using the state machine
  try {
    transition(conversation, "human_assigned");
  } catch (err) {
    if (err instanceof InvalidTransitionError) {
      return Response.json(
        { error: err.message },
        { status: 400, headers: CORS_HEADERS }
      );
    }
    throw err;
  }

  // Assign the agent
  conversation.assignedTo = user._id as any;
  await conversation.save();

  // Update agent's active conversation count
  if (agent) {
    agent.activeConversations = Math.min(agent.activeConversations + 1, agent.maxConcurrent);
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
      status: "human_assigned",
      assignedTo: user._id.toString(),
    }
  );

  return Response.json(
    {
      success: true,
      conversation: {
        id: conversation._id.toString(),
        status: conversation.status,
        assignedTo: user._id.toString(),
      },
    },
    { headers: CORS_HEADERS }
  );
}
