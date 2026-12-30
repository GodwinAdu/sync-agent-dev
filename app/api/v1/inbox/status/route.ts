import { canUseInbox } from "@/lib/auth/project-access";
import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import HumanAgent from "@/lib/models/human-agent";
import { pusherService } from "@/lib/realtime/pusher-server";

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
 * POST /api/v1/inbox/status
 * Set the human agent's availability status (online/away/offline).
 *
 * Body: { projectId: string, status: "online" | "away" | "offline" }
 *
 * Updates the HumanAgent record in MongoDB and triggers a Pusher event
 * on the presence-inbox channel so other agents see the status change.
 *
 * Requirements: 7.4, 7.5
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

  const { projectId, status } = body;

  if (!projectId) {
    return Response.json(
      { error: "projectId is required" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const validStatuses = ["online", "away", "offline"];
  if (!status || !validStatuses.includes(status)) {
    return Response.json(
      { error: `status must be one of: ${validStatuses.join(", ")}` },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  if (!(await canUseInbox(user._id, projectId, "write"))) {
    return Response.json({ error: "Project not found" }, { status: 404, headers: CORS_HEADERS });
  }

  // Find or create the human agent record for this user in this project
  const agent = await HumanAgent.findOneAndUpdate(
    { projectId, userId: user._id },
    {
      $set: {
        status,
        lastActiveAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  // Trigger Pusher event so other agents see the status change
  await pusherService.trigger(
    `presence-inbox-${projectId}`,
    "agent:status_changed",
    {
      agentId: user._id.toString(),
      status,
      lastActiveAt: agent.lastActiveAt.toISOString(),
    }
  );

  return Response.json(
    {
      success: true,
      agent: {
        id: agent._id.toString(),
        userId: agent.userId.toString(),
        status: agent.status,
        lastActiveAt: agent.lastActiveAt,
      },
    },
    { headers: CORS_HEADERS }
  );
}
