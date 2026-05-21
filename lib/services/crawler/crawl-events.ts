/**
 * Crawl Events — Pusher event emission for crawl lifecycle.
 *
 * Emits real-time events on the `private-project-{projectId}` channel
 * so the dashboard can update crawl progress instantly.
 *
 * Events:
 * - crawl:started   — crawl begins fetching
 * - crawl:progress  — after each page processed (counters + currentDepth)
 * - crawl:completed — crawl finishes (final stats)
 * - crawl:failed    — crawl fails (error info)
 * - crawl:cancelled — crawl is cancelled
 *
 * Requirements: 7.1, 7.2
 */

import { IPusherService, pusherService } from "@/lib/realtime/pusher-server";

export interface CrawlProgressPayload {
  jobId: string;
  pagesDiscovered: number;
  pagesProcessed: number;
  pagesFailed: number;
  currentDepth: number;
}

export interface CrawlCompletedPayload {
  jobId: string;
  status: string;
  pagesProcessed: number;
  totalChunksCreated: number;
}

export interface CrawlFailedPayload {
  jobId: string;
  error: string;
  errorType?: string;
}

function getChannel(projectId: string): string {
  return `private-project-${projectId}`;
}

/**
 * Emit `crawl:started` when crawl begins fetching.
 */
export async function emitCrawlStarted(
  projectId: string,
  jobId: string,
  rootUrl?: string,
  pusher: IPusherService = pusherService
): Promise<void> {
  await pusher.trigger(getChannel(projectId), "crawl:started", {
    jobId,
    rootUrl,
  });
}

/**
 * Emit `crawl:progress` after each page processed.
 */
export async function emitCrawlProgress(
  projectId: string,
  jobId: string,
  counters: Omit<CrawlProgressPayload, "jobId">,
  pusher: IPusherService = pusherService
): Promise<void> {
  await pusher.trigger(getChannel(projectId), "crawl:progress", {
    jobId,
    pagesDiscovered: counters.pagesDiscovered,
    pagesProcessed: counters.pagesProcessed,
    pagesFailed: counters.pagesFailed,
    currentDepth: counters.currentDepth,
  });
}

/**
 * Emit `crawl:completed` when crawl finishes with final stats.
 */
export async function emitCrawlCompleted(
  projectId: string,
  jobId: string,
  stats: Omit<CrawlCompletedPayload, "jobId">,
  pusher: IPusherService = pusherService
): Promise<void> {
  await pusher.trigger(getChannel(projectId), "crawl:completed", {
    jobId,
    status: stats.status,
    pagesProcessed: stats.pagesProcessed,
    totalChunksCreated: stats.totalChunksCreated,
  });
}

/**
 * Emit `crawl:failed` when crawl fails with error info.
 */
export async function emitCrawlFailed(
  projectId: string,
  jobId: string,
  error: Omit<CrawlFailedPayload, "jobId">,
  pusher: IPusherService = pusherService
): Promise<void> {
  await pusher.trigger(getChannel(projectId), "crawl:failed", {
    jobId,
    error: error.error,
    errorType: error.errorType,
  });
}

/**
 * Emit `crawl:cancelled` when crawl is cancelled.
 */
export async function emitCrawlCancelled(
  projectId: string,
  jobId: string,
  pusher: IPusherService = pusherService
): Promise<void> {
  await pusher.trigger(getChannel(projectId), "crawl:cancelled", {
    jobId,
  });
}
