import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import { validatePersona, type PersonaInput } from "@/lib/agent/customer/persona-validator";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Cookie",
  "Access-Control-Max-Age": "86400",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * GET /api/v1/customer-agent/config?projectId=xxx
 * Retrieve customer agent configuration for a project.
 * Auth: JWT (dashboard session)
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  const url = new URL(request.url);
  const projectId = url.searchParams.get("projectId");
  if (!projectId) {
    return Response.json(
      { error: "projectId query parameter is required" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  await connectPlatformDB();
  const uid = (user as any)._id;
  const project = await Project.findOne({
    _id: projectId,
    isActive: true,
    $or: [{ userId: uid }, { "members.userId": uid }],
  })
    .select("customerAgent allowedOperations blockedCollections")
    .lean() as any;

  if (!project) {
    return Response.json(
      { error: "Project not found" },
      { status: 404, headers: CORS_HEADERS }
    );
  }

  const ca = project.customerAgent || {};
  return Response.json({
    success: true,
    config: {
      enabled: ca.enabled || false,
      persona: {
        name: ca.persona?.name || "",
        avatarUrl: ca.persona?.avatarUrl || "",
        welcomeMessage: ca.persona?.welcomeMessage || "",
        toneDirective: ca.persona?.toneDirective || "",
        fallbackMessage: ca.persona?.fallbackMessage || "",
      },
      businessHours: {
        enabled: ca.businessHours?.enabled || false,
        timezone: ca.businessHours?.timezone || "UTC",
        schedule: ca.businessHours?.schedule || [],
        autoReply: ca.businessHours?.autoReply || "",
      },
      escalation: {
        rules: (ca.escalation?.rules || []).map((r: any) => ({
          id: r.id,
          name: r.name,
          type: r.type,
          config: r.config || {},
          priority: r.priority || 0,
          isActive: r.isActive !== false,
        })),
        timeoutMinutes: ca.escalation?.timeoutMinutes || 5,
      },
      confirmWrites: ca.confirmWrites !== false,
      allowedOperations: project.allowedOperations || ["read", "create", "update", "delete"],
      blockedCollections: project.blockedCollections || [],
    },
  }, { headers: CORS_HEADERS });
}

/**
 * PUT /api/v1/customer-agent/config?projectId=xxx
 * Update customer agent configuration for a project.
 * Auth: JWT (dashboard session)
 * Body: Partial customer agent config
 */
export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  const url = new URL(request.url);
  const projectId = url.searchParams.get("projectId");
  if (!projectId) {
    return Response.json(
      { error: "projectId query parameter is required" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  await connectPlatformDB();
  const uid = (user as any)._id;
  const project = await Project.findOne({
    _id: projectId,
    isActive: true,
    $or: [{ userId: uid }, { "members.userId": uid, "members.role": { $in: ["owner", "admin"] } }],
  });

  if (!project) {
    return Response.json(
      { error: "Project not found or insufficient permissions" },
      { status: 404, headers: CORS_HEADERS }
    );
  }

  const body = await request.json();

  // Validate persona if provided
  if (body.persona) {
    const validation = validatePersona(body.persona as PersonaInput);
    if (!validation.valid) {
      return Response.json(
        { error: "Persona validation failed", details: validation.errors },
        { status: 400, headers: CORS_HEADERS }
      );
    }
  }

  // Validate escalation rules if provided
  if (body.escalation?.rules) {
    for (const rule of body.escalation.rules) {
      if (!rule.id || !rule.name || !rule.type) {
        return Response.json(
          { error: "Each escalation rule must have id, name, and type" },
          { status: 400, headers: CORS_HEADERS }
        );
      }
      if (!["sentiment", "keyword", "repeated_failure", "manual_request"].includes(rule.type)) {
        return Response.json(
          { error: `Invalid escalation rule type: ${rule.type}` },
          { status: 400, headers: CORS_HEADERS }
        );
      }
    }
  }

  // Validate business hours schedule if provided
  if (body.businessHours?.schedule) {
    for (const entry of body.businessHours.schedule) {
      if (entry.day < 0 || entry.day > 6) {
        return Response.json(
          { error: "Schedule day must be between 0 (Sunday) and 6 (Saturday)" },
          { status: 400, headers: CORS_HEADERS }
        );
      }
      if (!/^\d{2}:\d{2}$/.test(entry.start) || !/^\d{2}:\d{2}$/.test(entry.end)) {
        return Response.json(
          { error: "Schedule times must be in HH:MM format" },
          { status: 400, headers: CORS_HEADERS }
        );
      }
    }
  }

  // Validate timeout if provided
  if (body.escalation?.timeoutMinutes !== undefined) {
    const t = body.escalation.timeoutMinutes;
    if (t < 1 || t > 60) {
      return Response.json(
        { error: "Timeout must be between 1 and 60 minutes" },
        { status: 400, headers: CORS_HEADERS }
      );
    }
  }

  // Build update object
  const update: Record<string, any> = {};

  if (body.enabled !== undefined) {
    update["customerAgent.enabled"] = body.enabled;
  }
  if (body.persona) {
    update["customerAgent.persona"] = body.persona;
  }
  if (body.businessHours) {
    update["customerAgent.businessHours"] = body.businessHours;
  }
  if (body.escalation) {
    update["customerAgent.escalation"] = body.escalation;
  }
  if (body.confirmWrites !== undefined) {
    update["customerAgent.confirmWrites"] = body.confirmWrites;
  }
  if (body.allowedOperations) {
    update["allowedOperations"] = body.allowedOperations;
  }
  if (body.blockedCollections) {
    update["blockedCollections"] = body.blockedCollections;
  }

  await Project.updateOne({ _id: projectId }, { $set: update });

  return Response.json({ success: true }, { headers: CORS_HEADERS });
}
