import { authenticateApiKey } from "@/lib/auth/api-key";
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
 * GET /api/v1/conversations/:id
 * Get a single conversation with full messages.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateApiKey(request);
  if (auth instanceof Response) {
    const headers = new Headers(auth.headers);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
    return new Response(auth.body, { status: auth.status, headers });
  }

  const { project } = auth;
  await connectPlatformDB();

  const { id } = await params;
  const conv = await Conversation.findOne({ _id: id, projectId: project._id }).lean() as any;

  if (!conv) {
    return Response.json({ error: "Conversation not found" }, { status: 404, headers: CORS_HEADERS });
  }

  return Response.json({
    success: true,
    conversation: {
      id: conv._id.toString(),
      title: conv.title,
      externalUserId: conv.externalUserId,
      messages: conv.messages.map((m: any) => ({
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
      })),
      metadata: conv.metadata,
      createdAt: conv.createdAt,
      updatedAt: conv.updatedAt,
    },
  }, { headers: CORS_HEADERS });
}
