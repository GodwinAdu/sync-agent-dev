import { canUseInbox } from "@/lib/auth/project-access";
import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import Conversation from "@/lib/models/conversation";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * GET /api/v1/inbox/conversations
 * List conversations for the Live Inbox — pending handoff and assigned conversations.
 *
 * Query params:
 *   - projectId (required): The project to list conversations for
 *   - status: Filter by status (pending_handoff, human_assigned, or both if omitted)
 *   - assignedTo: Filter by assigned agent ID
 *   - limit: Max results (default 50, max 100)
 *   - offset: Pagination offset (default 0)
 *
 * Returns conversations with: customer identifier, source channel, status,
 * time elapsed since last customer message, and most recent 2 messages as preview.
 *
 * Requirements: 7.1, 7.7
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  await connectPlatformDB();

  const url = new URL(request.url);
  const projectId = url.searchParams.get("projectId");
  const statusFilter = url.searchParams.get("status");
  const assignedTo = url.searchParams.get("assignedTo");
  const limit = Math.min(parseInt(url.searchParams.get("limit") || "50"), 100);
  const offset = parseInt(url.searchParams.get("offset") || "0");

  if (!projectId) {
    return Response.json(
      { error: "projectId query parameter is required" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  if (!(await canUseInbox(user._id, projectId, "read"))) {
    return Response.json({ error: "Project not found" }, { status: 404, headers: CORS_HEADERS });
  }

  // Build the filter
  const filter: Record<string, any> = { projectId };

  if (statusFilter) {
    const validStatuses = ["pending_handoff", "human_assigned"];
    if (!validStatuses.includes(statusFilter)) {
      return Response.json(
        { error: `status must be one of: ${validStatuses.join(", ")}` },
        { status: 400, headers: CORS_HEADERS }
      );
    }
    filter.status = statusFilter;
  } else {
    // Default: show both pending_handoff and human_assigned
    filter.status = { $in: ["pending_handoff", "human_assigned"] };
  }

  if (assignedTo) {
    filter.assignedTo = assignedTo;
  }

  // Query conversations
  const [conversations, total] = await Promise.all([
    Conversation.find(filter)
      .sort({ updatedAt: -1 })
      .skip(offset)
      .limit(limit)
      .lean(),
    Conversation.countDocuments(filter),
  ]);

  // Format the response with preview data
  const now = new Date();
  const formattedConversations = conversations.map((conv: any) => {
    const messages = conv.messages || [];

    // Find the last customer message timestamp for elapsed time calculation
    const lastCustomerMessage = [...messages]
      .reverse()
      .find((m: any) => m.role === "user");
    const lastCustomerMessageAt = lastCustomerMessage?.timestamp || conv.updatedAt;
    const elapsedMs = now.getTime() - new Date(lastCustomerMessageAt).getTime();
    const elapsedSeconds = Math.floor(elapsedMs / 1000);

    // Get the most recent 2 messages as preview
    const preview = messages.slice(-2).map((m: any) => ({
      role: m.role,
      content: m.content?.slice(0, 150) || "",
      timestamp: m.timestamp,
    }));

    return {
      id: conv._id.toString(),
      externalUserId: conv.externalUserId,
      title: conv.title,
      channel: conv.channel,
      status: conv.status,
      assignedTo: conv.assignedTo?.toString() || null,
      escalationReason: conv.escalationReason,
      elapsedSeconds,
      lastCustomerMessageAt,
      preview,
      messageCount: messages.length,
      deliveryFailed: conv.deliveryStatus === "failed",
      deliveryError: conv.deliveryError,
      createdAt: conv.createdAt,
      updatedAt: conv.updatedAt,
    };
  });

  return Response.json(
    {
      success: true,
      conversations: formattedConversations,
      total,
      limit,
      offset,
    },
    { headers: CORS_HEADERS }
  );
}
