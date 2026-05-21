import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import Conversation from "@/lib/models/conversation";
import { createAnalyticsEngine } from "@/lib/agent/customer/analytics-engine";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Cookie",
  "Access-Control-Max-Age": "86400",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * GET /api/v1/analytics/customer?projectId=xxx&period=daily|weekly|monthly&startDate=ISO&endDate=ISO
 *
 * Retrieve customer agent analytics for a project.
 * Returns resolution rate, avg response time, satisfaction score,
 * common topics, handoff metrics, flagged conversations, and unresolved alerts.
 *
 * Auth: JWT (dashboard session)
 * Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8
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

  const period = (url.searchParams.get("period") || "weekly") as "daily" | "weekly" | "monthly";
  if (!["daily", "weekly", "monthly"].includes(period)) {
    return Response.json(
      { error: "period must be daily, weekly, or monthly" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  // Parse date range (default to last 30 days)
  const now = new Date();
  const defaultStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const startDate = url.searchParams.get("startDate")
    ? new Date(url.searchParams.get("startDate")!)
    : defaultStart;
  const endDate = url.searchParams.get("endDate")
    ? new Date(url.searchParams.get("endDate")!)
    : now;

  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
    return Response.json(
      { error: "Invalid date format. Use ISO 8601 format." },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  await connectPlatformDB();
  const uid = (user as any)._id;
  const project = await Project.findOne({
    _id: projectId,
    isActive: true,
    $or: [{ userId: uid }, { "members.userId": uid }],
  }).lean() as any;

  if (!project) {
    return Response.json(
      { error: "Project not found" },
      { status: 404, headers: CORS_HEADERS }
    );
  }

  const range = { start: startDate, end: endDate };
  const engine = createAnalyticsEngine();

  try {
    // Fetch all analytics in parallel
    const [
      resolutionRate,
      avgResponseTime,
      satisfactionScore,
      commonTopics,
      handoffMetrics,
      unresolvedAlerts,
      flaggedConversations,
    ] = await Promise.all([
      engine.getResolutionRate(projectId, period, range),
      engine.getAvgResponseTime(projectId, period, range),
      engine.getSatisfactionScore(projectId, period, range),
      engine.getCommonTopics(projectId, range, 20),
      engine.getHandoffMetrics(projectId, period, range),
      engine.getUnresolvedAlerts(projectId),
      // Flagged conversations: negative sentiment flagged
      Conversation.find({
        projectId,
        "metadata.negative_sentiment_flagged": true,
        status: { $in: ["open", "pending_handoff", "human_assigned"] },
      })
        .sort({ updatedAt: -1 })
        .limit(20)
        .select("externalUserId status channel sentimentScore updatedAt messages title")
        .lean(),
    ]);

    return Response.json({
      success: true,
      analytics: {
        resolutionRate,
        avgResponseTime,
        satisfactionScore,
        commonTopics,
        handoffMetrics,
        flaggedConversations: (flaggedConversations as any[]).map((c) => ({
          id: c._id.toString(),
          title: c.title,
          externalUserId: c.externalUserId,
          status: c.status,
          channel: c.channel,
          sentimentScore: c.sentimentScore,
          lastActivity: c.updatedAt,
          preview: c.messages?.slice(-1)[0]?.content?.slice(0, 100) || "",
        })),
        unresolvedAlerts: (unresolvedAlerts as any[]).map((c) => ({
          id: c._id.toString(),
          title: c.title,
          externalUserId: c.externalUserId,
          status: c.status,
          channel: c.channel,
          lastActivity: c.updatedAt,
          preview: c.messages?.slice(-1)[0]?.content?.slice(0, 100) || "",
        })),
      },
      period,
      range: { start: startDate.toISOString(), end: endDate.toISOString() },
    }, { headers: CORS_HEADERS });
  } catch (error: any) {
    return Response.json(
      { error: "Failed to compute analytics: " + (error.message || "Unknown error") },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
