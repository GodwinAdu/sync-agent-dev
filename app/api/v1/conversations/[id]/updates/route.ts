import mongoose from "mongoose";
import { authenticateApiKey } from "@/lib/auth/api-key";
import { connectPlatformDB } from "@/lib/db/platform";
import Conversation from "@/lib/models/conversation";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
  "Cache-Control": "no-store",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * POST /api/v1/conversations/:id/updates
 *
 * What a customer's chat asks for while a person answers: the messages your team wrote,
 * and whether the conversation is resolved. The assistant's own replies aren't included,
 * because the chat gets those when it sends a message.
 *
 * Body:
 *   - externalUserId: string (required), the customer the conversation belongs to
 *   - after?: string, the id of the last message the chat already has
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateApiKey(request, { count: false });
  if (auth instanceof Response) {
    const headers = new Headers(auth.headers);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
    return new Response(auth.body, { status: auth.status, headers });
  }

  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body?.externalUserId) {
    return Response.json({ error: "externalUserId is required" }, { status: 400, headers: CORS_HEADERS });
  }

  await connectPlatformDB();
  // An id alone isn't enough: the conversation has to be this customer's
  const conversation = mongoose.isValidObjectId(id)
    ? await Conversation.findOne({ _id: id, projectId: auth.project._id, externalUserId: String(body.externalUserId), channel: "widget" }).lean<any>()
    : null;
  if (!conversation) return Response.json({ error: "Conversation not found" }, { status: 404, headers: CORS_HEADERS });

  const seen = conversation.messages.findIndex((m: any) => String(m._id) === body.after);
  const messages = conversation.messages
    .slice(seen + 1)
    .filter((m: any) => m.role === "human_agent")
    .map((m: any) => ({ id: String(m._id), content: m.content, timestamp: m.timestamp }));

  return Response.json({ status: conversation.status, messages }, { headers: CORS_HEADERS });
}
