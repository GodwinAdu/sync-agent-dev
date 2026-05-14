import { authenticateApiKey } from "@/lib/auth/api-key";
import { connectPlatformDB } from "@/lib/db/platform";
import Conversation from "@/lib/models/conversation";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * GET /api/v1/conversations
 * List conversations for the authenticated project.
 * Query params: ?userId=xxx&limit=20&offset=0
 */
export async function GET(request: Request) {
  const auth = await authenticateApiKey(request);
  if (auth instanceof Response) {
    const headers = new Headers(auth.headers);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
    return new Response(auth.body, { status: auth.status, headers });
  }

  const { project } = auth;
  await connectPlatformDB();

  const url = new URL(request.url);
  const userId = url.searchParams.get("userId");
  const limit = Math.min(parseInt(url.searchParams.get("limit") || "20"), 100);
  const offset = parseInt(url.searchParams.get("offset") || "0");

  const filter: Record<string, any> = { projectId: project._id };
  if (userId) filter.externalUserId = userId;

  const [conversations, total] = await Promise.all([
    Conversation.find(filter)
      .sort({ updatedAt: -1 })
      .skip(offset)
      .limit(limit)
      .select("title externalUserId metadata createdAt updatedAt")
      .lean(),
    Conversation.countDocuments(filter),
  ]);

  return Response.json({
    success: true,
    conversations: conversations.map((c: any) => ({
      id: c._id.toString(),
      title: c.title,
      externalUserId: c.externalUserId,
      metadata: c.metadata,
      messageCount: c.messages?.length || 0,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    })),
    total,
    limit,
    offset,
  }, { headers: CORS_HEADERS });
}

/**
 * POST /api/v1/conversations
 * Create or update a conversation.
 * Body: { id?, title?, userId?, messages: [{role, content}], metadata? }
 */
export async function POST(request: Request) {
  const auth = await authenticateApiKey(request);
  if (auth instanceof Response) {
    const headers = new Headers(auth.headers);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
    return new Response(auth.body, { status: auth.status, headers });
  }

  const { project } = auth;
  await connectPlatformDB();

  const body = await request.json();
  const { id, title, userId, messages, metadata } = body;

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return Response.json({ error: "messages array is required" }, { status: 400, headers: CORS_HEADERS });
  }

  // Validate messages
  const validMessages = messages.map((m: any) => ({
    role: m.role === "assistant" ? "assistant" : "user",
    content: String(m.content || ""),
    timestamp: m.timestamp ? new Date(m.timestamp) : new Date(),
  }));

  if (id) {
    // Update existing conversation
    const conv = await Conversation.findOneAndUpdate(
      { _id: id, projectId: project._id },
      {
        $set: {
          messages: validMessages,
          ...(title && { title }),
          ...(metadata && { metadata }),
        },
      },
      { new: true }
    );

    if (!conv) {
      return Response.json({ error: "Conversation not found" }, { status: 404, headers: CORS_HEADERS });
    }

    return Response.json({
      success: true,
      conversation: {
        id: conv._id.toString(),
        title: conv.title,
        messageCount: conv.messages.length,
        updatedAt: conv.updatedAt,
      },
    }, { headers: CORS_HEADERS });
  }

  // Create new conversation
  const autoTitle = validMessages[0]?.content?.slice(0, 60) || "Untitled";
  const conv = await Conversation.create({
    projectId: project._id,
    externalUserId: userId || null,
    title: title || autoTitle,
    messages: validMessages,
    metadata: metadata || {},
  });

  return Response.json({
    success: true,
    conversation: {
      id: conv._id.toString(),
      title: conv.title,
      messageCount: conv.messages.length,
      createdAt: conv.createdAt,
    },
  }, { status: 201, headers: CORS_HEADERS });
}

/**
 * DELETE /api/v1/conversations
 * Delete a conversation by ID.
 * Body: { id: string }
 */
export async function DELETE(request: Request) {
  const auth = await authenticateApiKey(request);
  if (auth instanceof Response) {
    const headers = new Headers(auth.headers);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
    return new Response(auth.body, { status: auth.status, headers });
  }

  const { project } = auth;
  await connectPlatformDB();

  const body = await request.json();
  const { id } = body;

  if (!id) {
    return Response.json({ error: "id is required" }, { status: 400, headers: CORS_HEADERS });
  }

  const result = await Conversation.deleteOne({ _id: id, projectId: project._id });
  if (result.deletedCount === 0) {
    return Response.json({ error: "Conversation not found" }, { status: 404, headers: CORS_HEADERS });
  }

  return Response.json({ success: true }, { headers: CORS_HEADERS });
}
