import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import CrawlJob from "@/lib/models/crawl-job";
import { validateCrawlConfig, clampConfig } from "@/lib/services/crawler/validate-config";
import { CrawlerService } from "@/lib/services/crawler/crawler-service";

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

/**
 * GET /api/v1/crawl-jobs?projectId=xxx
 * List all crawl jobs for a project.
 *
 * Requirements: 7.2
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const projectId = url.searchParams.get("projectId");

  if (!projectId) {
    return Response.json({ error: "projectId query parameter is required" }, { status: 400 });
  }

  const auth = await authenticateDashboard(projectId);
  if (!auth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const jobs = await CrawlJob.find({ projectId })
    .sort({ createdAt: -1 })
    .select("rootUrl status pagesProcessed pagesFailed createdAt completedAt")
    .lean();

  return Response.json({
    success: true,
    jobs: jobs.map((job: any) => ({
      id: job._id.toString(),
      rootUrl: job.rootUrl,
      status: job.status,
      pagesProcessed: job.pagesProcessed,
      pagesFailed: job.pagesFailed,
      createdAt: job.createdAt?.toISOString?.() || job.createdAt,
      completedAt: job.completedAt?.toISOString?.() || job.completedAt || null,
    })),
  });
}

/**
 * POST /api/v1/crawl-jobs
 * Create a new crawl job and start crawling asynchronously.
 *
 * Body (JSON):
 * - projectId: string (required)
 * - rootUrl: string (required)
 * - maxPages?: number (default: 50, max: 200)
 * - maxDepth?: number (default: 3, max: 5)
 * - previousJobId?: string (for re-crawl)
 *
 * Requirements: 1.4, 10.1, 10.2, 10.3, 3.4, 3.5
 */
export async function POST(request: Request) {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid request. Expected JSON body." },
      { status: 400 }
    );
  }

  const { projectId, rootUrl, maxPages = 50, maxDepth = 3, previousJobId } = body;

  if (!projectId) {
    return Response.json({ error: "projectId is required" }, { status: 400 });
  }

  // Authenticate and verify project access
  const auth = await authenticateDashboard(projectId);
  if (!auth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!rootUrl) {
    return Response.json({ error: "rootUrl is required" }, { status: 400 });
  }

  // Validate input
  const validation = validateCrawlConfig({
    rootUrl,
    maxPages: Number(maxPages),
    maxDepth: Number(maxDepth),
  });

  if (!validation.valid) {
    return Response.json(
      {
        error: "Validation failed",
        details: validation.errors,
      },
      { status: 400 }
    );
  }

  // Clamp values to enforce hard upper limits (Req 3.4, 3.5)
  const clamped = clampConfig({
    rootUrl,
    maxPages: Number(maxPages),
    maxDepth: Number(maxDepth),
  });

  // Create CrawlJob document with status "queued"
  const job = await CrawlJob.create({
    projectId: auth.project._id,
    rootUrl: clamped.rootUrl,
    maxPages: clamped.maxPages,
    maxDepth: clamped.maxDepth,
    status: "queued",
    ...(previousJobId && { previousJobId }),
  });

  // Start crawl asynchronously (detached promise — fire and forget)
  const crawlerService = new CrawlerService();
  crawlerService.startCrawl(job._id.toString()).catch((error) => {
    console.error(`[Crawl Job ${job._id}] Crawl failed:`, error);
  });

  // Return 201 with job details
  return Response.json(
    {
      success: true,
      job: {
        id: job._id.toString(),
        status: job.status,
        rootUrl: job.rootUrl,
        maxPages: job.maxPages,
        maxDepth: job.maxDepth,
        createdAt: job.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
