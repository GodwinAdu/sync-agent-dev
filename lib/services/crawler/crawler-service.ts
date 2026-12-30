/**
 * CrawlerService — Core BFS web crawler for the KB Site Crawler feature.
 *
 * Orchestrates breadth-first traversal of a website starting from a root URL.
 * Integrates with utility modules for URL normalization, scope filtering,
 * robots.txt compliance, rate limiting, link extraction, and title extraction.
 *
 * Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 4.2, 4.3, 5.1, 9.4
 */

import { readLimited, safeFetch } from "@/lib/net/safe-fetch";
import CrawlJob, { ICrawlJob, ICrawlPageResult } from "@/lib/models/crawl-job";
import { URLNormalizer, IURLNormalizer } from "./url-normalizer";
import { ScopeFilter, IScopeFilter } from "./scope-filter";
import { RobotsTxtParser, IRobotsTxtParser, RobotsRules } from "./robots-parser";
import { RateLimiter, IRateLimiter } from "./rate-limiter";
import { LinkExtractor, ILinkExtractor } from "./link-extractor";
import { TitleExtractor, ITitleExtractor } from "./title-extractor";
import { ingestCrawledPage } from "./document-ingestion";
import { computeFingerprint } from "./fingerprint";
import { connectPlatformDB } from "@/lib/db/platform";

const USER_AGENT = "SyncAgent-KnowledgeBase/1.0";
const PAGE_FETCH_TIMEOUT_MS = 30_000;
const HEAD_REQUEST_TIMEOUT_MS = 10_000;
const DEFAULT_CRAWL_DELAY_MS = 1000;
const MAX_CRAWL_DELAY_MS = 60_000;

/** Entry in the BFS crawl queue */
export interface QueueEntry {
  url: string;
  depth: number;
}

export interface ICrawlerService {
  startCrawl(jobId: string): Promise<void>;
  cancelCrawl(jobId: string): Promise<void>;
}

export interface CrawlerServiceDeps {
  robotsParser?: IRobotsTxtParser;
  rateLimiter?: IRateLimiter;
  urlNormalizer?: IURLNormalizer;
  scopeFilter?: IScopeFilter;
  linkExtractor?: ILinkExtractor;
  titleExtractor?: ITitleExtractor;
  fetchFn?: typeof fetch;
}

export class CrawlerService implements ICrawlerService {
  private robotsParser: IRobotsTxtParser;
  private rateLimiter: IRateLimiter;
  private urlNormalizer: IURLNormalizer;
  private scopeFilter: IScopeFilter;
  private linkExtractor: ILinkExtractor;
  private titleExtractor: ITitleExtractor;
  private fetchFn: typeof fetch;

  constructor(deps: CrawlerServiceDeps = {}) {
    this.robotsParser = deps.robotsParser ?? new RobotsTxtParser();
    this.rateLimiter = deps.rateLimiter ?? new RateLimiter();
    this.urlNormalizer = deps.urlNormalizer ?? new URLNormalizer();
    this.scopeFilter = deps.scopeFilter ?? new ScopeFilter();
    this.linkExtractor = deps.linkExtractor ?? new LinkExtractor();
    this.titleExtractor = deps.titleExtractor ?? new TitleExtractor();
    this.fetchFn = deps.fetchFn ?? safeFetch;
  }

  /**
   * Start crawling a site based on the given job ID.
   *
   * Flow:
   * 1. Load job config from database
   * 2. Update status to "crawling"
   * 3. Fetch and parse robots.txt
   * 4. Resolve crawl delay from robots.txt directives
   * 5. Run BFS loop: fetch pages level by level, extract links, filter, deduplicate
   * 6. Update job progress after each page
   * 7. Mark job as completed when queue is exhausted
   */
  async startCrawl(jobId: string): Promise<void> {
    // Ensure database connection (this runs as a detached async task)
    await connectPlatformDB();

    // 1. Load job configuration
    const job = await CrawlJob.findById(jobId);
    if (!job) {
      throw new Error(`CrawlJob not found: ${jobId}`);
    }

    try {
      // 2. Update status to "crawling"
      job.status = "crawling";
      job.startedAt = new Date();
      await job.save();

      // 3. Fetch and parse robots.txt
      const robotsRules = await this.fetchRobotsTxt(job.rootUrl);

      // 4. Resolve crawl delay
      const crawlDelay = this.resolveCrawlDelay(robotsRules);
      const domain = new URL(job.rootUrl).hostname;
      this.rateLimiter.setDelay(domain, crawlDelay);
      job.crawlDelay = crawlDelay;
      await job.save();

      // 5. Run BFS loop
      await this.runBfsLoop(job, robotsRules);

      // 6. Mark job as completed (if not already set to another terminal status)
      await job.save();
      const finalJob = await CrawlJob.findById(jobId);
      if (finalJob && finalJob.status === "crawling") {
        finalJob.status = "completed";
        finalJob.completedAt = new Date();
        await finalJob.save();
      }
    } catch (error) {
      // Mark job as failed if an unhandled error occurs
      try {
        const failedJob = await CrawlJob.findById(jobId);
        if (failedJob && !["completed", "cancelled", "failed"].includes(failedJob.status)) {
          failedJob.status = "failed";
          failedJob.error = error instanceof Error ? error.message : "Unknown crawl error";
          failedJob.completedAt = new Date();
          await failedJob.save();
        }
      } catch {
        // If we can't even update the job status, just log
      }
      throw error;
    }
  }

  /**
   * Cancel a crawl job. Sets status to "cancelling".
   * The BFS loop checks for cancellation before each page fetch.
   * (Full cancellation logic will be implemented in task 4.7)
   */
  async cancelCrawl(jobId: string): Promise<void> {
    const job = await CrawlJob.findById(jobId);
    if (!job) {
      throw new Error(`CrawlJob not found: ${jobId}`);
    }

    if (job.status === "queued" || job.status === "crawling") {
      job.status = "cancelling";
      await job.save();
    }
  }

  /**
   * Run the BFS traversal loop.
   *
   * Maintains a queue with depth tracking. Processes pages level by level:
   * - Fetch page content
   * - Extract links from the page
   * - Filter links by scope and robots.txt
   * - Normalize and deduplicate URLs
   * - Add new URLs to the queue
   * - Update progress counters
   */
  private async runBfsLoop(job: ICrawlJob, robotsRules: RobotsRules): Promise<void> {
    const normalizedRoot = this.urlNormalizer.normalize(job.rootUrl);
    const visited = new Set<string>([normalizedRoot]);
    const queue: QueueEntry[] = [{ url: normalizedRoot, depth: 0 }];

    job.pagesDiscovered = 1;
    await job.save();

    while (queue.length > 0) {
      const entry = queue.shift()!;
      const { url, depth } = entry;

      // Check cancellation before each page fetch (placeholder for task 4.7)
      const freshJob = await CrawlJob.findById(job._id);
      if (!freshJob || freshJob.status === "cancelling" || freshJob.status === "cancelled") {
        break;
      }

      // Check depth limit
      if (depth > job.maxDepth) {
        continue;
      }

      // Check max pages limit
      if (job.pagesProcessed >= job.maxPages) {
        job.status = "limit-reached";
        job.completedAt = new Date();
        await job.save();
        break;
      }

      // Update current depth on the job
      job.currentDepth = depth;

      // Check robots.txt allowance
      if (!robotsRules.isAllowed(url, USER_AGENT)) {
        // Record as skipped
        const skipResult: ICrawlPageResult = {
          url,
          status: "skipped",
          depth,
          fetchedAt: new Date(),
        };
        job.pageResults.push(skipResult);
        await job.save();
        continue;
      }

      // Rate limiting: wait for slot
      const domain = new URL(url).hostname;
      await this.rateLimiter.waitForSlot(domain);

      // Check Content-Type via HEAD request — skip non-HTML resources
      const isHtml = await this.isHtmlResource(url);
      if (!isHtml) {
        // Skip non-HTML resources without counting toward maxPages (Req 2.5)
        const skipResult: ICrawlPageResult = {
          url,
          status: "skipped",
          depth,
          fetchedAt: new Date(),
        };
        job.pageResults.push(skipResult);
        await job.save();
        continue;
      }

      // Fetch the page
      const fetchResult = await this.fetchPage(url);

      if (!fetchResult.success) {
        // Record failure
        const failResult: ICrawlPageResult = {
          url,
          status: "failed",
          error: fetchResult.error,
          errorType: fetchResult.errorType,
          depth,
          fetchedAt: new Date(),
        };
        job.pageResults.push(failResult);
        job.pagesFailed += 1;
        await job.save();
        continue;
      }

      // Page fetched successfully
      const html = fetchResult.html!;

      // Compute content fingerprint for change detection
      const fingerprint = computeFingerprint(html);

      // Ingest the page into the knowledge base (create document, chunk, embed, store)
      let documentId: string | undefined;
      try {
        const ingestionResult = await ingestCrawledPage({
          projectId: job.projectId.toString(),
          crawlJobId: job._id.toString(),
          url,
          html,
        });
        documentId = ingestionResult.documentId;
      } catch (ingestionError) {
        // Ingestion failure is non-fatal — record the page as failed but continue crawling
        const failResult: ICrawlPageResult = {
          url,
          status: "failed",
          error: ingestionError instanceof Error ? ingestionError.message : "Ingestion failed",
          errorType: "INGESTION_ERROR",
          fingerprint,
          depth,
          fetchedAt: new Date(),
        };
        job.pageResults.push(failResult);
        job.pagesFailed += 1;
        await job.save();
        // Still extract links from the page even if ingestion failed
        if (depth < job.maxDepth) {
          const links = this.linkExtractor.extractLinks(html, url);
          for (const link of links) {
            const normalizedLink = this.urlNormalizer.normalize(link);
            if (visited.has(normalizedLink)) continue;
            if (!this.scopeFilter.isInScope(normalizedLink, job.rootUrl)) continue;
            if (!robotsRules.isAllowed(normalizedLink, USER_AGENT)) continue;
            visited.add(normalizedLink);
            queue.push({ url: normalizedLink, depth: depth + 1 });
            job.pagesDiscovered += 1;
          }
          await job.save();
        }
        continue;
      }

      // Record success with fingerprint and documentId
      const successResult: ICrawlPageResult = {
        url,
        status: "success",
        documentId,
        fingerprint,
        depth,
        fetchedAt: new Date(),
      };
      job.pageResults.push(successResult);
      job.pagesProcessed += 1;
      await job.save();

      // Extract links and add to queue (only if we haven't hit depth limit)
      if (depth < job.maxDepth) {
        const links = this.linkExtractor.extractLinks(html, url);

        for (const link of links) {
          const normalizedLink = this.urlNormalizer.normalize(link);

          // Skip already visited
          if (visited.has(normalizedLink)) {
            continue;
          }

          // Check scope
          if (!this.scopeFilter.isInScope(normalizedLink, job.rootUrl)) {
            continue;
          }

          // Check robots.txt allowance for discovered link
          if (!robotsRules.isAllowed(normalizedLink, USER_AGENT)) {
            continue;
          }

          visited.add(normalizedLink);
          queue.push({ url: normalizedLink, depth: depth + 1 });
          job.pagesDiscovered += 1;
        }

        await job.save();
      }
    }
  }

  /**
   * Fetch and parse robots.txt for the root URL's domain.
   * On failure (except 403), returns allow-all rules.
   */
  private async fetchRobotsTxt(rootUrl: string): Promise<RobotsRules> {
    const domain = new URL(rootUrl).hostname;
    return this.robotsParser.fetchAndParse(domain);
  }

  /**
   * Resolve the crawl delay from robots.txt directives.
   *
   * Rules:
   * - If crawl-delay <= 1: use default 1000ms
   * - If 1 < crawl-delay <= 60: use crawl-delay * 1000ms
   * - If crawl-delay > 60: cap at 60000ms
   * - If no crawl-delay specified: use default 1000ms
   */
  private resolveCrawlDelay(robotsRules: RobotsRules): number {
    const crawlDelay = robotsRules.getCrawlDelay(USER_AGENT);

    if (crawlDelay === null) {
      return DEFAULT_CRAWL_DELAY_MS;
    }

    if (crawlDelay <= 1) {
      return DEFAULT_CRAWL_DELAY_MS;
    }

    const delayMs = crawlDelay * 1000;

    if (delayMs > MAX_CRAWL_DELAY_MS) {
      return MAX_CRAWL_DELAY_MS;
    }

    return delayMs;
  }

  /**
   * Check if a URL points to an HTML resource by sending a HEAD request
   * and inspecting the Content-Type header.
   *
   * Returns true if Content-Type starts with "text/html".
   * Returns false if Content-Type is non-HTML.
   * If the HEAD request fails or times out (10s), returns false (skip the URL).
   *
   * Requirements: 2.5, 2.6
   */
  private async isHtmlResource(url: string): Promise<boolean> {
    try {
      const response = await this.fetchFn(url, {
        method: "HEAD",
        headers: {
          "User-Agent": USER_AGENT,
        },
        signal: AbortSignal.timeout(HEAD_REQUEST_TIMEOUT_MS),
        redirect: "follow",
      });

      const contentType = response.headers.get("content-type");
      if (!contentType) {
        // If no Content-Type header, assume it might be HTML (give it a chance)
        return true;
      }

      return contentType.toLowerCase().startsWith("text/html");
    } catch {
      // Req 2.6: If HEAD request fails or times out, skip the URL
      return false;
    }
  }

  /**
   * Fetch a page's HTML content with a 30-second timeout.
   *
   * Uses the configured user-agent on all requests.
   * Returns the HTML content on success, or error info on failure.
   *
   * Requirement: 9.4 (30-second timeout), 4.2 (user-agent)
   */
  private async fetchPage(url: string): Promise<FetchPageResult> {
    try {
      const response = await this.fetchFn(url, {
        method: "GET",
        headers: {
          "User-Agent": USER_AGENT,
        },
        signal: AbortSignal.timeout(PAGE_FETCH_TIMEOUT_MS),
        redirect: "follow",
      });

      if (!response.ok) {
        return {
          success: false,
          error: `HTTP ${response.status}: ${response.statusText}`,
          errorType: "HTTP_ERROR",
        };
      }

      const html = (await readLimited(response, MAX_PAGE_BYTES)).toString("utf8");
      return { success: true, html };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      if (message.includes("timeout") || message.includes("abort")) {
        return {
          success: false,
          error: `Request timed out after ${PAGE_FETCH_TIMEOUT_MS}ms`,
          errorType: "TIMEOUT",
        };
      }

      return {
        success: false,
        error: message,
        errorType: "NETWORK_ERROR",
      };
    }
  }
}

const MAX_PAGE_BYTES = 5 * 1024 * 1024;

interface FetchPageResult {
  success: boolean;
  html?: string;
  error?: string;
  errorType?: string;
}
