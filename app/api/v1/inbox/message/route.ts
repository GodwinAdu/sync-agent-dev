import mongoose from "mongoose";
import { canUseInbox } from "@/lib/auth/project-access";
import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import Conversation from "@/lib/models/conversation";
import Project from "@/lib/models/project";
import { announceUpdate } from "@/lib/realtime/announce";
import { ChannelRouter } from "@/lib/agent/customer/channel-router";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * GET /api/v1/inbox/message?conversationId=...
 * The whole conversation, for the team member who answers it.
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401, headers: CORS_HEADERS });

  await connectPlatformDB();
  const id = request.nextUrl.searchParams.get("conversationId");
  const conversation = mongoose.isValidObjectId(id) ? await Conversation.findById(id).lean<any>() : null;
  if (!conversation || !(await canUseInbox(user._id, conversation.projectId, "read"))) {
    return Response.json({ error: "Conversation not found" }, { status: 404, headers: CORS_HEADERS });
  }
  return Response.json(
    {
      success: true,
      messages: conversation.messages.map((m: any) => ({ id: String(m._id), role: m.role, content: m.content, timestamp: m.timestamp })),
    },
    { headers: CORS_HEADERS }
  );
}

/**
 * POST /api/v1/inbox/message
 * Send a message as a human agent in an assigned conversation.
 *
 * Body: { conversationId: string, content: string }
 *
 * Saves the message, and sends it to the customer when they wrote through WhatsApp,
 * email, SMS or Slack. A web chat picks it up from /conversations/:id/updates.
 *
 * With `retry: true` in place of `content`, the last message is sent again.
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

  const { conversationId, content, retry } = body;

  if (!conversationId) {
    return Response.json(
      { error: "conversationId is required" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  if (!retry && (!content || typeof content !== "string" || content.trim().length === 0)) {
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

  let message;
  if (retry) {
    message = conversation.messages.findLast((m: any) => m.role === "human_agent" || m.role === "assistant");
    if (!message || conversation.deliveryStatus !== "failed") {
      return Response.json({ error: "There is no failed message to send again" }, { status: 400, headers: CORS_HEADERS });
    }
  } else {
    message = { role: "human_agent" as const, content: content.trim(), timestamp: new Date(), channel: conversation.channel };
    conversation.messages.push(message);
    await conversation.save();
  }

  let deliveryResult: { success: boolean; error?: string } = { success: true };
  if (conversation.channel !== "widget") {
    const router = ChannelRouter.forProject(await Project.findById(conversation.projectId));
    // One attempt: the team member is waiting, sees the error and can press Retry
    deliveryResult = await router.deliverOutbound(conversation, message.content);
    await router.recordDelivery(conversation, deliveryResult);
  }

  await announceUpdate(conversation);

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
