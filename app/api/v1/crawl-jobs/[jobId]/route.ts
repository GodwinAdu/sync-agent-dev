import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import CrawlJob from "@/lib/models/crawl-job";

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

const PAGE_RESULTS_LIMIT = 50;

/**
 * GET /api/v1/crawl-jobs/[jobId]
 * Get full crawl job details including progress counters and pageResults.
 *
 * Requirements: 7.1, 7.4
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;

  if (!jobId) {
    return Response.json({ error: "jobId is required" }, { status: 400 });
  }

  await connectPlatformDB();

  const job = await CrawlJob.findById(jobId).lean() as any;

  if (!job) {
    return Response.json({ error: "Crawl job not found" }, { status: 404 });
  }

  const auth = await authenticateDashboard(job.projectId.toString());
  if (!auth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const pageResults = (job.pageResults || []).slice(0, PAGE_RESULTS_LIMIT).map((r: any) => ({
    url: r.url,
    status: r.status,
    documentId: r.documentId || null,
    error: r.error || null,
    errorType: r.errorType || null,
    fingerprint: r.fingerprint || null,
    fetchedAt: r.fetchedAt?.toISOString?.() || r.fetchedAt || null,
    depth: r.depth,
  }));

  return Response.json({
    success: true,
    job: {
      id: job._id.toString(),
      projectId: job.projectId.toString(),
      rootUrl: job.rootUrl,
      maxPages: job.maxPages,
      maxDepth: job.maxDepth,
      status: job.status,
      pagesDiscovered: job.pagesDiscovered,
      pagesProcessed: job.pagesProcessed,
      pagesFailed: job.pagesFailed,
      totalChunksCreated: job.totalChunksCreated,
      currentDepth: job.currentDepth,
      crawlDelay: job.crawlDelay,
      error: job.error || null,
      errorType: job.errorType || null,
      startedAt: job.startedAt?.toISOString?.() || job.startedAt || null,
      completedAt: job.completedAt?.toISOString?.() || job.completedAt || null,
      previousJobId: job.previousJobId?.toString() || null,
      pageResults,
      createdAt: job.createdAt?.toISOString?.() || job.createdAt,
      updatedAt: job.updatedAt?.toISOString?.() || job.updatedAt,
    },
  });
}
