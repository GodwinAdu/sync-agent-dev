/**
 * Weekly Digest Cron Job
 * Trigger via Vercel Cron or external scheduler: GET /api/cron/weekly-digest
 * Sends usage summary emails to project owners who have weeklyDigest enabled.
 */

import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import User from "@/lib/models/user";
import RequestLog from "@/lib/models/request-log";
import { sendMail } from "@/lib/email/mailer";
import { weeklyDigestEmail } from "@/lib/email/templates";

export async function GET(request: Request) {
  // Set CRON_SECRET to use this: without it, anyone could make the server send email
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectPlatformDB();

  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  // Find all active projects with weekly digest enabled
  const projects = await Project.find({ isActive: true, weeklyDigest: true }).lean() as any[];

  // Group projects by owner
  const ownerProjects = new Map<string, any[]>();
  for (const p of projects) {
    const ownerId = p.userId.toString();
    if (!ownerProjects.has(ownerId)) ownerProjects.set(ownerId, []);
    ownerProjects.get(ownerId)!.push(p);
  }

  let emailsSent = 0;

  for (const [ownerId, userProjects] of ownerProjects) {
    try {
      const user = await User.findById(ownerId).select("name email").lean() as any;
      if (!user) continue;

      // Get weekly stats for each project
      const projectStats = await Promise.all(
        userProjects.map(async (p: any) => {
          const logs = await RequestLog.find({
            projectId: p._id,
            timestamp: { $gte: oneWeekAgo },
          }).lean() as any[];

          const requestsThisWeek = logs.length;
          const errorsThisWeek = logs.filter((l: any) => l.status >= 400).length;
          const avgLatency = logs.length > 0
            ? Math.round(logs.reduce((sum: number, l: any) => sum + (l.latencyMs || 0), 0) / logs.length)
            : 0;

          return {
            name: p.name,
            requestsThisWeek,
            errorsThisWeek,
            avgLatency,
          };
        })
      );

      // Skip if no activity this week
      const totalRequests = projectStats.reduce((s, p) => s + p.requestsThisWeek, 0);
      const totalErrors = projectStats.reduce((s, p) => s + p.errorsThisWeek, 0);
      if (totalRequests === 0) continue;

      const { subject, html } = weeklyDigestEmail({
        ownerName: user.name,
        projects: projectStats,
        totalRequests,
        totalErrors,
      });

      await sendMail(user.email, subject, html);
      emailsSent++;
    } catch (err: any) {
      console.error(`[WeeklyDigest] Failed for user ${ownerId}:`, err.message);
    }
  }

  return Response.json({
    success: true,
    emailsSent,
    projectsProcessed: projects.length,
    ownersProcessed: ownerProjects.size,
  });
}
