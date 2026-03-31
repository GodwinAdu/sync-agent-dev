"use server";

import { connectPlatformDB } from "@/lib/db/platform";
import RequestLog from "@/lib/models/request-log";
import Project from "@/lib/models/project";
import { getCurrentUser } from "@/lib/auth/session";
import { PLAN_LIMITS } from "@/lib/models/plans";

async function requireProjectAccess(projectId: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  await connectPlatformDB();
  const uid = (user as any)._id;
  const project = await Project.findOne({
    _id: projectId,
    isActive: true,
    $or: [{ userId: uid }, { "members.userId": uid }],
  });
  if (!project) throw new Error("Project not found");
  return { user, project };
}

export async function getProjectAnalytics(projectId: string) {
  try {
    const { project } = await requireProjectAccess(projectId);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [dailyStats, recentErrors, totalStats] = await Promise.all([
      // Daily request counts for chart
      RequestLog.aggregate([
        { $match: { projectId: project._id, timestamp: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$timestamp" } },
            count: { $sum: 1 },
            errors: { $sum: { $cond: [{ $gte: ["$status", 400] }, 1, 0] } },
            avgLatency: { $avg: "$latencyMs" },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      // Recent errors
      RequestLog.find({ projectId: project._id, status: { $gte: 400 } })
        .sort({ timestamp: -1 })
        .limit(20)
        .select("timestamp status latencyMs error toolsUsed")
        .lean(),
      // Totals
      RequestLog.aggregate([
        { $match: { projectId: project._id, timestamp: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            errors: { $sum: { $cond: [{ $gte: ["$status", 400] }, 1, 0] } },
            avgLatency: { $avg: "$latencyMs" },
          },
        },
      ]),
    ]);

    const limits = PLAN_LIMITS[project.plan] || PLAN_LIMITS.free;
    const stats = totalStats[0] || { total: 0, errors: 0, avgLatency: 0 };

    return {
      success: true,
      data: {
        daily: dailyStats.map((d: any) => ({
          date: d._id,
          count: d.count,
          errors: d.errors,
          avgLatency: Math.round(d.avgLatency),
        })),
        errors: recentErrors.map((e: any) => ({
          id: e._id.toString(),
          timestamp: e.timestamp,
          status: e.status,
          latencyMs: e.latencyMs,
          error: e.error,
          toolsUsed: e.toolsUsed,
        })),
        summary: {
          totalRequests: stats.total,
          totalErrors: stats.errors,
          avgLatency: Math.round(stats.avgLatency),
          requestsThisMonth: project.usage?.requestsThisMonth || 0,
          monthlyLimit: limits.requests === Infinity ? null : limits.requests,
          plan: project.plan,
        },
      },
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
