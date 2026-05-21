import { authenticateApiKey } from "@/lib/auth/api-key";
import { connectPlatformDB } from "@/lib/db/platform";
import ConversationFlow from "@/lib/models/conversation-flow";
import { validateFlow } from "@/lib/agent/customer/flow-validator";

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
 * GET /api/v1/flows
 * List conversation flows for the authenticated project.
 * Query params: ?active=true&limit=50&offset=0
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
  const activeOnly = url.searchParams.get("active");
  const limit = Math.min(parseInt(url.searchParams.get("limit") || "50"), 100);
  const offset = parseInt(url.searchParams.get("offset") || "0");

  const filter: Record<string, any> = { projectId: project._id };
  if (activeOnly === "true") filter.isActive = true;

  const [flows, total] = await Promise.all([
    ConversationFlow.find(filter)
      .sort({ priority: -1, createdAt: -1 })
      .skip(offset)
      .limit(limit)
      .lean(),
    ConversationFlow.countDocuments(filter),
  ]);

  return Response.json({
    success: true,
    flows: flows.map((f: any) => ({
      id: f._id.toString(),
      name: f.name,
      triggerPhrases: f.triggerPhrases,
      priority: f.priority,
      isActive: f.isActive,
      nodeCount: f.nodes?.length || 0,
      createdAt: f.createdAt,
      updatedAt: f.updatedAt,
    })),
    total,
    limit,
    offset,
  }, { headers: CORS_HEADERS });
}

/**
 * POST /api/v1/flows
 * Create a new conversation flow.
 * Body: { name, triggerPhrases, priority?, isActive?, nodes }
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
  const { name, triggerPhrases, priority, isActive, nodes } = body;

  if (!name || typeof name !== "string") {
    return Response.json(
      { error: "name is required and must be a string" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  if (!nodes || !Array.isArray(nodes)) {
    return Response.json(
      { error: "nodes array is required" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  // Validate flow structure
  const validation = validateFlow({ triggerPhrases: triggerPhrases || [], nodes });
  if (!validation.valid) {
    return Response.json(
      { error: "Flow validation failed", details: validation.errors },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const flow = await ConversationFlow.create({
    projectId: project._id,
    name,
    triggerPhrases: triggerPhrases || [],
    priority: priority ?? 0,
    isActive: isActive ?? true,
    nodes,
  });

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
  }, { status: 201, headers: CORS_HEADERS });
}
