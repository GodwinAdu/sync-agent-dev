import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import CrawlJob from "@/lib/models/crawl-job";
import type { CrawlJobStatus } from "@/lib/models/crawl-job";

/**
 * Authenticate the current user and verify they have access to the project.
 */
async function authenticateDashboard(projectId: string) {
  const user = await getCurrentUser();
  if (!user) return null;

  await connectPlatformDB();
  const uid = (user as any)._id;

  const project = await Project.findOne({
    _id: projectId,
    isActive: true,
    $or: [
      { userId: uid },
      { members: { $elemMatch: { userId: uid, role: { $in: ["owner", "admin"] } } } },
    ],
  });

  if (!project) return null;
  return { user, project };
}

const CANCELLABLE_STATUSES: CrawlJobStatus[] = ["queued", "crawling"];

/**
 * POST /api/v1/crawl-jobs/[jobId]/cancel
 * Cancel a crawl job that is currently queued or crawling.
 *
 * Requirements: 7.5, 7.6
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;

  await connectPlatformDB();

  const job = await CrawlJob.findById(jobId);
  if (!job) {
    return Response.json({ error: "Crawl job not found" }, { status: 404 });
  }

  const auth = await authenticateDashboard(job.projectId.toString());
  if (!auth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!CANCELLABLE_STATUSES.includes(job.status)) {
    return Response.json(
      { error: `Cannot cancel job with status "${job.status}". Job must be in "queued" or "crawling" status.` },
      { status: 400 }
    );
  }

  job.status = "cancelling";
  await job.save();

  return Response.json({
    success: true,
    status: "cancelling" as const,
  });
}
