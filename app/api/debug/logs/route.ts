import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import RequestLog from "@/lib/models/request-log";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  await connectPlatformDB();
  const uid = (user as any)._id;

  const projects = await Project.find({
    isActive: true,
    $or: [{ userId: uid }, { "members.userId": uid }],
  }).select("name _id");

  const results = [];
  for (const project of projects) {
    const count = await RequestLog.countDocuments({ projectId: project._id });
    const recent = await RequestLog.find({ projectId: project._id })
      .sort({ timestamp: -1 })
      .limit(5)
      .lean();

    results.push({
      projectId: project._id.toString(),
      projectName: project.name,
      totalLogs: count,
      recentLogs: recent.map((log: any) => ({
        timestamp: log.timestamp,
        status: log.status,
        latencyMs: log.latencyMs,
        error: log.error,
      })),
    });
  }

  return Response.json({ projects: results });
}
