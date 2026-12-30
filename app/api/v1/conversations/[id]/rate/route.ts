import { authenticateApiKey } from "@/lib/auth/api-key";
import { connectPlatformDB } from "@/lib/db/platform";
import Conversation from "@/lib/models/conversation";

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
 * POST /api/v1/conversations/[id]/rate
 *
 * Submit a post-conversation satisfaction rating (1-5 scale).
 * Called by the widget after a conversation is resolved.
 *
 * Auth: API key (widget/SDK)
 * Body: { rating: number (1-5) }
 *
 * Requirements: 8.3, 8.8
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authenticateApiKey(request);
  if (auth instanceof Response) {
    const headers = new Headers(auth.headers);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
    return new Response(auth.body, { status: auth.status, headers });
  }

  const { project } = auth;
  const { id: conversationId } = await params;

  try {
    const body = await request.json();
    const { rating, externalUserId } = body;

    // Validate rating
    if (rating === undefined || rating === null) {
      return Response.json(
        { error: "rating is required" },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const numRating = Number(rating);
    if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
      return Response.json(
        { error: "rating must be an integer between 1 and 5" },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    await connectPlatformDB();

    // Find the conversation and verify it belongs to this project
    const conversation = await Conversation.findOne({
      _id: conversationId,
      projectId: project._id,
      ...(externalUserId ? { externalUserId: String(externalUserId) } : {}),
    });

    if (!conversation) {
      return Response.json(
        { error: "Conversation not found" },
        { status: 404, headers: CORS_HEADERS }
      );
    }

    // Only allow rating on resolved or closed conversations
    if (!["resolved", "closed"].includes(conversation.status)) {
      return Response.json(
        { error: "Conversation must be resolved before rating" },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Update the satisfaction rating
    conversation.satisfactionRating = numRating;
    await conversation.save();

    return Response.json(
      { success: true, rating: numRating },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error: any) {
    return Response.json(
      { error: "Failed to submit rating" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
