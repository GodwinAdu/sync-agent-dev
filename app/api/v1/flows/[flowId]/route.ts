import { authenticateApiKey } from "@/lib/auth/api-key";
import { connectPlatformDB } from "@/lib/db/platform";
import ConversationFlow from "@/lib/models/conversation-flow";
import { validateFlow } from "@/lib/agent/customer/flow-validator";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * GET /api/v1/flows/:flowId
 * Get a single conversation flow with full node details.
 */
export async function GET(request: Request, { params }: { params: Promise<{ flowId: string }> }) {
  const auth = await authenticateApiKey(request);
  if (auth instanceof Response) {
    const headers = new Headers(auth.headers);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
    return new Response(auth.body, { status: auth.status, headers });
  }

  const { project } = auth;
  await connectPlatformDB();

  const { flowId } = await params;
  const flow = await ConversationFlow.findOne({ _id: flowId, projectId: project._id }).lean() as any;

  if (!flow) {
    return Response.json({ error: "Flow not found" }, { status: 404, headers: CORS_HEADERS });
  }

  return Response.json({
    success: true,
    flow: {
      id: flow._id.toString(),
      name: flow.name,
      triggerPhrases: flow.triggerPhrases,
      priority: flow.priority,
      isActive: flow.isActive,
      nodes: flow.nodes,
      createdAt: flow.createdAt,
      updatedAt: flow.updatedAt,
    },
  }, { headers: CORS_HEADERS });
}

/**
 * PUT /api/v1/flows/:flowId
 * Update an existing conversation flow.
 * Body: { name?, triggerPhrases?, priority?, isActive?, nodes? }
 */
export async function PUT(request: Request, { params }: { params: Promise<{ flowId: string }> }) {
  const auth = await authenticateApiKey(request);
  if (auth instanceof Response) {
    const headers = new Headers(auth.headers);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
    return new Response(auth.body, { status: auth.status, headers });
  }

  const { project } = auth;
  await connectPlatformDB();

  const { flowId } = await params;
  const body = await request.json();
  const { name, triggerPhrases, priority, isActive, nodes } = body;

  const existing = await ConversationFlow.findOne({ _id: flowId, projectId: project._id });
  if (!existing) {
    return Response.json({ error: "Flow not found" }, { status: 404, headers: CORS_HEADERS });
  }

  // If nodes or triggerPhrases are being updated, validate the resulting flow
  const updatedTriggerPhrases = triggerPhrases ?? existing.triggerPhrases;
  const updatedNodes = nodes ?? existing.nodes;

  const validation = validateFlow({ triggerPhrases: updatedTriggerPhrases, nodes: updatedNodes });
  if (!validation.valid) {
    return Response.json(
      { error: "Flow validation failed", details: validation.errors },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  // Apply updates
  if (name !== undefined) existing.name = name;
  if (triggerPhrases !== undefined) existing.triggerPhrases = triggerPhrases;
  if (priority !== undefined) existing.priority = priority;
  if (isActive !== undefined) existing.isActive = isActive;
  if (nodes !== undefined) existing.nodes = nodes;

  await existing.save();

  return Response.json({
    success: true,
    flow: {
      id: existing._id.toString(),
      name: existing.name,
      triggerPhrases: existing.triggerPhrases,
      priority: existing.priority,
      isActive: existing.isActive,
      nodes: existing.nodes,
      createdAt: existing.createdAt,
      updatedAt: existing.updatedAt,
    },
  }, { headers: CORS_HEADERS });
}

/**
 * DELETE /api/v1/flows/:flowId
 * Delete a conversation flow.
 */
export async function DELETE(request: Request, { params }: { params: Promise<{ flowId: string }> }) {
  const auth = await authenticateApiKey(request);
  if (auth instanceof Response) {
    const headers = new Headers(auth.headers);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
    return new Response(auth.body, { status: auth.status, headers });
  }

  const { project } = auth;
  await connectPlatformDB();

  const { flowId } = await params;
  const result = await ConversationFlow.deleteOne({ _id: flowId, projectId: project._id });

  if (result.deletedCount === 0) {
    return Response.json({ error: "Flow not found" }, { status: 404, headers: CORS_HEADERS });
  }

  return Response.json({ success: true }, { headers: CORS_HEADERS });
}
