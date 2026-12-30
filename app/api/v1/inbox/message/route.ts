import mongoose from "mongoose";
import { canUseInbox } from "@/lib/auth/project-access";
import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import Conversation from "@/lib/models/conversation";
import { pusherService } from "@/lib/realtime/pusher-server";
import { ChannelRouter } from "@/lib/agent/customer/channel-router";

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
 * POST /api/v1/inbox/message
 * Send a message as a human agent in an assigned conversation.
 *
 * Body: { conversationId: string, content: string }
 *
 * Appends the message to the conversation, delivers it through the
 * Channel Router to the customer's originating channel, and triggers
 * Pusher events for real-time updates.
 *
 * Requirements: 7.3, 7.7, 7.8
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

  const { conversationId, content } = body;

  if (!conversationId) {
    return Response.json(
      { error: "conversationId is required" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  if (!content || typeof content !== "string" || content.trim().length === 0) {
    return Response.json(
      { error: "content is required and must be a non-empty string" },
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

  // Verify the conversation is assigned to this agent
  if (conversation.status !== "human_assigned") {
    return Response.json(
      { error: "Conversation is not currently assigned to a human agent" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  if (
    conversation.assignedTo &&
    conversation.assignedTo.toString() !== user._id.toString()
  ) {
    return Response.json(
      { error: "Conversation is assigned to a different agent" },
      { status: 403, headers: CORS_HEADERS }
    );
  }

  // Create the message object
  const message = {
    role: "human_agent" as const,
    content: content.trim(),
    timestamp: new Date(),
    channel: conversation.channel,
  };

  // Append message to conversation
  conversation.messages.push(message);
  await conversation.save();

  // Deliver the message through the Channel Router to the customer's channel
  let deliveryResult: { success: boolean; error?: string } = { success: true };

  // Only attempt channel delivery for non-widget channels
  if (conversation.channel !== "widget") {
    const channelRouter = new ChannelRouter();
    deliveryResult = await channelRouter.deliverOutbound(conversation, content.trim());

    // If delivery failed, mark it on the conversation
    if (!deliveryResult.success) {
      conversation.deliveryStatus = "failed";
      conversation.deliveryError = deliveryResult.error || "Delivery failed";
      await conversation.save();
    }
  }

  // Trigger Pusher event for real-time message delivery
  const projectId = conversation.projectId.toString();

  await pusherService.trigger(
    `private-conversation-${conversationId}`,
    "conversation:message",
    {
      conversationId,
      message: {
        role: message.role,
        content: message.content,
        timestamp: message.timestamp.toISOString(),
        channel: message.channel,
      },
    }
  );

  // Also notify the project channel for inbox list updates
  await pusherService.trigger(
    `private-project-${projectId}`,
    "conversation:updated",
    {
      conversationId,
      status: conversation.status,
      lastMessage: {
        role: message.role,
        content: message.content.slice(0, 100),
        timestamp: message.timestamp.toISOString(),
      },
    }
  );

  // Build response
  const response: any = {
    success: true,
    message: {
      role: message.role,
      content: message.content,
      timestamp: message.timestamp,
      channel: message.channel,
    },
  };

  // Include delivery status if delivery was attempted
  if (conversation.channel !== "widget") {
    response.delivery = {
      success: deliveryResult.success,
      error: deliveryResult.error || null,
    };
  }

  return Response.json(response, { headers: CORS_HEADERS });
}
