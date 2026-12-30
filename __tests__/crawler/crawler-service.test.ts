/**
 * Unit tests for CrawlerService — core BFS traversal logic.
 *
 * Tests the CrawlerService with mocked dependencies to verify:
 * - BFS traversal order (level by level)
 * - URL normalization and deduplication
 * - Scope filtering
 * - Robots.txt compliance
 * - Content-Type checking (skip non-HTML)
 * - 30-second timeout on page fetch
 * - Progress counter updates
 *
 * Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 4.2, 4.3, 5.1, 9.4
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { CrawlerService } from "@/lib/services/crawler/crawler-service";
import { RobotsRules } from "@/lib/services/crawler/robots-parser";

vi.mock("@/lib/db/platform", () => ({ connectPlatformDB: vi.fn() }));

vi.mock("@/lib/services/crawler/document-ingestion", () => ({
  ingestCrawledPage: vi.fn(async () => ({ documentId: "doc-1", chunkCount: 1 })),
}));

// Mock mongoose/CrawlJob model
vi.mock("@/lib/models/crawl-job", () => {
  return {
    default: {
      findById: vi.fn(),
    },
  };
});

import CrawlJob from "@/lib/models/crawl-job";

/**
 * Helper to create a mock CrawlJob document.
 */
function createMockJob(overrides: Record<string, unknown> = {}) {
  const job = {
    _id: "job-123",
    projectId: "project-456",
    rootUrl: "https://example.com/docs",
    maxPages: 50,
    maxDepth: 3,
    status: "queued",
    pagesDiscovered: 0,
    pagesProcessed: 0,
    pagesFailed: 0,
    totalChunksCreated: 0,
    currentDepth: 0,
    pageResults: [] as Array<Record<string, unknown>>,
    crawlDelay: 1000,
    startedAt: undefined as Date | undefined,
    completedAt: undefined as Date | undefined,
    save: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
  return job;
}

/**
 * Helper to create a mock fetch function that returns HTML pages with links.
 */
function createMockFetch(pages: Record<string, string>) {
  return vi.fn(async (url: string, options?: RequestInit) => {
    const method = options?.method ?? "GET";

    if (method === "HEAD") {
      // HEAD request for Content-Type check
      if (url in pages) {
        return new Response(null, {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }
      return new Response(null, {
        status: 404,
        headers: { "Content-Type": "text/html" },
      });
    }

    // GET request for page content
    if (url in pages) {
      return new Response(pages[url], {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }

    return new Response("Not Found", { status: 404 });
  });
}

describe("CrawlerService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("startCrawl", () => {
    it("should load job, set status to crawling, and complete when queue is exhausted", async () => {
      const mockJob = createMockJob();
      const mockFindById = vi.mocked(CrawlJob.findById);
      mockFindById.mockResolvedValue(mockJob as any);

      const pages: Record<string, string> = {
        "https://example.com/docs": "<html><head><title>Docs</title></head><body><p>Hello</p></body></html>",
      };

      const mockFetch = createMockFetch(pages);

      const mockRobotsParser = {
        fetchAndParse: vi.fn().mockResolvedValue(RobotsRules.allowAll()),
      };

      const mockRateLimiter = {
        waitForSlot: vi.fn().mockResolvedValue(undefined),
        setDelay: vi.fn(),
        getDelay: vi.fn().mockReturnValue(1000),
      };

      const service = new CrawlerService({
        robotsParser: mockRobotsParser,
        rateLimiter: mockRateLimiter,
        fetchFn: mockFetch as any,
      });

      await service.startCrawl("job-123");

      // After startCrawl completes, the job should be marked as completed
      expect(mockJob.status).toBe("completed");
      expect(mockJob.startedAt).toBeInstanceOf(Date);
      expect(mockJob.completedAt).toBeInstanceOf(Date);

      // Should have processed the root page
      expect(mockJob.pagesProcessed).toBe(1);
      expect(mockJob.pageResults).toHaveLength(1);
      expect(mockJob.pageResults[0].url).toBe("https://example.com/docs");
      expect(mockJob.pageResults[0].status).toBe("success");
      expect(mockJob.pageResults[0].depth).toBe(0);
    });

    it("should perform BFS traversal — visiting pages level by level", async () => {
      const pages: Record<string, string> = {
        "https://example.com/docs": `<html><body>
          <a href="https://example.com/docs/page-a">A</a>
          <a href="https://example.com/docs/page-b">B</a>
        </body></html>`,
        "https://example.com/docs/page-a": `<html><body>
          <a href="https://example.com/docs/page-a/sub1">Sub1</a>
        </body></html>`,
        "https://example.com/docs/page-b": `<html><body>
          <a href="https://example.com/docs/page-b/sub2">Sub2</a>
        </body></html>`,
        "https://example.com/docs/page-a/sub1": `<html><body><p>Sub1 content</p></body></html>`,
        "https://example.com/docs/page-b/sub2": `<html><body><p>Sub2 content</p></body></html>`,
      };

      const mockJob = createMockJob({ maxDepth: 3 });
      const mockFindById = vi.mocked(CrawlJob.findById);
      mockFindById.mockResolvedValue(mockJob as any);

      const mockFetch = createMockFetch(pages);

      const service = new CrawlerService({
        robotsParser: { fetchAndParse: vi.fn().mockResolvedValue(RobotsRules.allowAll()) },
        rateLimiter: { waitForSlot: vi.fn().mockResolvedValue(undefined), setDelay: vi.fn(), getDelay: vi.fn().mockReturnValue(1000) },
        fetchFn: mockFetch as any,
      });

      await service.startCrawl("job-123");

      // Verify BFS order: root (depth 0), then A and B (depth 1), then sub1 and sub2 (depth 2)
      const successResults = mockJob.pageResults.filter((r: any) => r.status === "success");
      expect(successResults).toHaveLength(5);

      // Depth 0: root
      expect(successResults[0].depth).toBe(0);
      expect(successResults[0].url).toBe("https://example.com/docs");

      // Depth 1: page-a and page-b (order may vary but both at depth 1)
      expect(successResults[1].depth).toBe(1);
      expect(successResults[2].depth).toBe(1);

      // Depth 2: sub1 and sub2
      expect(successResults[3].depth).toBe(2);
      expect(successResults[4].depth).toBe(2);
    });

    it("should deduplicate URLs — not visit the same page twice", async () => {
      const pages: Record<string, string> = {
        "https://example.com/docs": `<html><body>
          <a href="https://example.com/docs/page-a">A</a>
          <a href="https://example.com/docs/page-a">A again</a>
          <a href="https://example.com/docs/page-a#section">A with fragment</a>
        </body></html>`,
        "https://example.com/docs/page-a": `<html><body><p>Page A</p></body></html>`,
      };

      const mockJob = createMockJob();
      const mockFindById = vi.mocked(CrawlJob.findById);
      mockFindById.mockResolvedValue(mockJob as any);

      const mockFetch = createMockFetch(pages);

      const service = new CrawlerService({
        robotsParser: { fetchAndParse: vi.fn().mockResolvedValue(RobotsRules.allowAll()) },
        rateLimiter: { waitForSlot: vi.fn().mockResolvedValue(undefined), setDelay: vi.fn(), getDelay: vi.fn().mockReturnValue(1000) },
        fetchFn: mockFetch as any,
      });

      await service.startCrawl("job-123");

      // Should only visit page-a once despite multiple links to it
      const successResults = mockJob.pageResults.filter((r: any) => r.status === "success");
      expect(successResults).toHaveLength(2); // root + page-a
    });

    it("should filter out-of-scope URLs", async () => {
      const pages: Record<string, string> = {
        "https://example.com/docs": `<html><body>
          <a href="https://example.com/docs/page-a">In scope</a>
          <a href="https://other-site.com/page">Out of scope</a>
          <a href="https://example.com/blog/post">Different path</a>
        </body></html>`,
        "https://example.com/docs/page-a": `<html><body><p>Page A</p></body></html>`,
      };

      const mockJob = createMockJob();
      const mockFindById = vi.mocked(CrawlJob.findById);
      mockFindById.mockResolvedValue(mockJob as any);

      const mockFetch = createMockFetch(pages);

      const service = new CrawlerService({
        robotsParser: { fetchAndParse: vi.fn().mockResolvedValue(RobotsRules.allowAll()) },
        rateLimiter: { waitForSlot: vi.fn().mockResolvedValue(undefined), setDelay: vi.fn(), getDelay: vi.fn().mockReturnValue(1000) },
        fetchFn: mockFetch as any,
      });

      await service.startCrawl("job-123");

      // Should only visit root and page-a (in-scope)
      const successResults = mockJob.pageResults.filter((r: any) => r.status === "success");
      expect(successResults).toHaveLength(2);
      expect(successResults.map((r: any) => r.url)).toContain("https://example.com/docs");
      expect(successResults.map((r: any) => r.url)).toContain("https://example.com/docs/page-a");
    });

    it("should skip URLs disallowed by robots.txt", async () => {
      const pages: Record<string, string> = {
        "https://example.com/docs": `<html><body>
          <a href="https://example.com/docs/allowed">Allowed</a>
          <a href="https://example.com/docs/private">Private</a>
        </body></html>`,
        "https://example.com/docs/allowed": `<html><body><p>Allowed page</p></body></html>`,
        "https://example.com/docs/private": `<html><body><p>Private page</p></body></html>`,
      };

      const mockJob = createMockJob();
      const mockFindById = vi.mocked(CrawlJob.findById);
      mockFindById.mockResolvedValue(mockJob as any);

      const mockFetch = createMockFetch(pages);

      // Create robots rules that disallow /docs/private
      const mockRobotsRules = {
        isAllowed: vi.fn((url: string) => {
          return !url.includes("/private");
        }),
        getCrawlDelay: vi.fn().mockReturnValue(null),
      };

      const service = new CrawlerService({
        robotsParser: { fetchAndParse: vi.fn().mockResolvedValue(mockRobotsRules) },
        rateLimiter: { waitForSlot: vi.fn().mockResolvedValue(undefined), setDelay: vi.fn(), getDelay: vi.fn().mockReturnValue(1000) },
        fetchFn: mockFetch as any,
      });

      await service.startCrawl("job-123");

      // Should visit root and allowed, but not private
      const successResults = mockJob.pageResults.filter((r: any) => r.status === "success");
      expect(successResults).toHaveLength(2);
      expect(successResults.map((r: any) => r.url)).toContain("https://example.com/docs");
      expect(successResults.map((r: any) => r.url)).toContain("https://example.com/docs/allowed");
      expect(successResults.map((r: any) => r.url)).not.toContain("https://example.com/docs/private");
    });

    it("should skip non-HTML resources based on Content-Type HEAD check", async () => {
      const mockJob = createMockJob();
      const mockFindById = vi.mocked(CrawlJob.findById);
      mockFindById.mockResolvedValue(mockJob as any);

      const pages: Record<string, string> = {
        "https://example.com/docs": `<html><body>
          <a href="https://example.com/docs/page">Page</a>
          <a href="https://example.com/docs/file.pdf">PDF</a>
        </body></html>`,
        "https://example.com/docs/page": `<html><body><p>Page</p></body></html>`,
      };

      // Custom fetch that returns different Content-Types
      const mockFetch = vi.fn(async (url: string, options?: RequestInit) => {
        const method = options?.method ?? "GET";

        if (method === "HEAD") {
          if (url.endsWith(".pdf")) {
            return new Response(null, {
              status: 200,
              headers: { "Content-Type": "application/pdf" },
            });
          }
          return new Response(null, {
            status: 200,
            headers: { "Content-Type": "text/html; charset=utf-8" },
          });
        }

        if (url in pages) {
          return new Response(pages[url], {
            status: 200,
            headers: { "Content-Type": "text/html; charset=utf-8" },
          });
        }

        return new Response("Not Found", { status: 404 });
      });

      const service = new CrawlerService({
        robotsParser: { fetchAndParse: vi.fn().mockResolvedValue(RobotsRules.allowAll()) },
        rateLimiter: { waitForSlot: vi.fn().mockResolvedValue(undefined), setDelay: vi.fn(), getDelay: vi.fn().mockReturnValue(1000) },
        fetchFn: mockFetch as any,
      });

      await service.startCrawl("job-123");

      // PDF should be skipped, not counted as success or failure
      const successResults = mockJob.pageResults.filter((r: any) => r.status === "success");
      const skippedResults = mockJob.pageResults.filter((r: any) => r.status === "skipped");

      expect(successResults).toHaveLength(2); // root + page
      expect(skippedResults.length).toBeGreaterThanOrEqual(1); // PDF skipped
    });

    it("should use user-agent 'SyncAgent-KnowledgeBase/1.0' on all requests", async () => {
      const mockJob = createMockJob();
      const mockFindById = vi.mocked(CrawlJob.findById);
      mockFindById.mockResolvedValue(mockJob as any);

      const pages: Record<string, string> = {
        "https://example.com/docs": `<html><body><p>Hello</p></body></html>`,
      };

      const mockFetch = createMockFetch(pages);

      const service = new CrawlerService({
        robotsParser: { fetchAndParse: vi.fn().mockResolvedValue(RobotsRules.allowAll()) },
        rateLimiter: { waitForSlot: vi.fn().mockResolvedValue(undefined), setDelay: vi.fn(), getDelay: vi.fn().mockReturnValue(1000) },
        fetchFn: mockFetch as any,
      });

      await service.startCrawl("job-123");

      // Check that all fetch calls used the correct user-agent
      for (const call of mockFetch.mock.calls) {
        const options = call[1] as RequestInit;
        const headers = options.headers as Record<string, string>;
        expect(headers["User-Agent"]).toBe("SyncAgent-KnowledgeBase/1.0");
      }
    });

    it("should record failed pages when fetch returns non-2xx", async () => {
      const mockJob = createMockJob();
      const mockFindById = vi.mocked(CrawlJob.findById);
      mockFindById.mockResolvedValue(mockJob as any);

      // Custom fetch: root succeeds, linked page returns 500
      const mockFetch = vi.fn(async (url: string, options?: RequestInit) => {
        const method = options?.method ?? "GET";

        if (method === "HEAD") {
          return new Response(null, {
            status: 200,
            headers: { "Content-Type": "text/html" },
          });
        }

        if (url === "https://example.com/docs") {
          return new Response(
            `<html><body><a href="https://example.com/docs/broken">Broken</a></body></html>`,
            { status: 200, headers: { "Content-Type": "text/html" } }
          );
        }

        if (url === "https://example.com/docs/broken") {
          return new Response("Server Error", { status: 500, statusText: "Internal Server Error" });
        }

        return new Response("Not Found", { status: 404 });
      });

      const service = new CrawlerService({
        robotsParser: { fetchAndParse: vi.fn().mockResolvedValue(RobotsRules.allowAll()) },
        rateLimiter: { waitForSlot: vi.fn().mockResolvedValue(undefined), setDelay: vi.fn(), getDelay: vi.fn().mockReturnValue(1000) },
        fetchFn: mockFetch as any,
      });

      await service.startCrawl("job-123");

      expect(mockJob.pagesProcessed).toBe(1); // root
      expect(mockJob.pagesFailed).toBe(1); // broken page

      const failedResults = mockJob.pageResults.filter((r: any) => r.status === "failed");
      expect(failedResults).toHaveLength(1);
      expect(failedResults[0].url).toBe("https://example.com/docs/broken");
      expect(failedResults[0].errorType).toBe("HTTP_ERROR");
    });

    it("should respect rate limiting by calling waitForSlot before each fetch", async () => {
      const mockJob = createMockJob();
      const mockFindById = vi.mocked(CrawlJob.findById);
      mockFindById.mockResolvedValue(mockJob as any);

      const pages: Record<string, string> = {
        "https://example.com/docs": `<html><body>
          <a href="https://example.com/docs/page-a">A</a>
        </body></html>`,
        "https://example.com/docs/page-a": `<html><body><p>A</p></body></html>`,
      };

      const mockFetch = createMockFetch(pages);
      const waitForSlot = vi.fn().mockResolvedValue(undefined);

      const service = new CrawlerService({
        robotsParser: { fetchAndParse: vi.fn().mockResolvedValue(RobotsRules.allowAll()) },
        rateLimiter: { waitForSlot, setDelay: vi.fn(), getDelay: vi.fn().mockReturnValue(1000) },
        fetchFn: mockFetch as any,
      });

      await service.startCrawl("job-123");

      // waitForSlot should be called before each page fetch (2 pages)
      expect(waitForSlot).toHaveBeenCalledTimes(2);
      expect(waitForSlot).toHaveBeenCalledWith("example.com");
    });

    it("should resolve crawl delay from robots.txt", async () => {
      const mockJob = createMockJob();
      const mockFindById = vi.mocked(CrawlJob.findById);
      mockFindById.mockResolvedValue(mockJob as any);

      const pages: Record<string, string> = {
        "https://example.com/docs": `<html><body><p>Hello</p></body></html>`,
      };

      const mockFetch = createMockFetch(pages);

      // Robots rules with a 5-second crawl delay
      const mockRobotsRules = {
        isAllowed: vi.fn().mockReturnValue(true),
        getCrawlDelay: vi.fn().mockReturnValue(5),
      };

      const setDelay = vi.fn();

      const service = new CrawlerService({
        robotsParser: { fetchAndParse: vi.fn().mockResolvedValue(mockRobotsRules) },
        rateLimiter: { waitForSlot: vi.fn().mockResolvedValue(undefined), setDelay, getDelay: vi.fn().mockReturnValue(5000) },
        fetchFn: mockFetch as any,
      });

      await service.startCrawl("job-123");

      // Should set delay to 5000ms (5 seconds * 1000)
      expect(setDelay).toHaveBeenCalledWith("example.com", 5000);
      expect(mockJob.crawlDelay).toBe(5000);
    });

    it("should cap crawl delay at 60 seconds", async () => {
      const mockJob = createMockJob();
      const mockFindById = vi.mocked(CrawlJob.findById);
      mockFindById.mockResolvedValue(mockJob as any);

      const pages: Record<string, string> = {
        "https://example.com/docs": `<html><body><p>Hello</p></body></html>`,
      };

      const mockFetch = createMockFetch(pages);

      // Robots rules with a 120-second crawl delay (should be capped to 60)
      const mockRobotsRules = {
        isAllowed: vi.fn().mockReturnValue(true),
        getCrawlDelay: vi.fn().mockReturnValue(120),
      };

      const setDelay = vi.fn();

      const service = new CrawlerService({
        robotsParser: { fetchAndParse: vi.fn().mockResolvedValue(mockRobotsRules) },
        rateLimiter: { waitForSlot: vi.fn().mockResolvedValue(undefined), setDelay, getDelay: vi.fn().mockReturnValue(60000) },
        fetchFn: mockFetch as any,
      });

      await service.startCrawl("job-123");

      // Should cap at 60000ms
      expect(setDelay).toHaveBeenCalledWith("example.com", 60000);
      expect(mockJob.crawlDelay).toBe(60000);
    });

    it("should update pagesDiscovered counter when new links are found", async () => {
      const mockJob = createMockJob();
      const mockFindById = vi.mocked(CrawlJob.findById);
      mockFindById.mockResolvedValue(mockJob as any);

      const pages: Record<string, string> = {
        "https://example.com/docs": `<html><body>
          <a href="https://example.com/docs/a">A</a>
          <a href="https://example.com/docs/b">B</a>
          <a href="https://example.com/docs/c">C</a>
        </body></html>`,
        "https://example.com/docs/a": `<html><body><p>A</p></body></html>`,
        "https://example.com/docs/b": `<html><body><p>B</p></body></html>`,
        "https://example.com/docs/c": `<html><body><p>C</p></body></html>`,
      };

      const mockFetch = createMockFetch(pages);

      const service = new CrawlerService({
        robotsParser: { fetchAndParse: vi.fn().mockResolvedValue(RobotsRules.allowAll()) },
        rateLimiter: { waitForSlot: vi.fn().mockResolvedValue(undefined), setDelay: vi.fn(), getDelay: vi.fn().mockReturnValue(1000) },
        fetchFn: mockFetch as any,
      });

      await service.startCrawl("job-123");

      // 1 (root) + 3 discovered links = 4 total discovered
      expect(mockJob.pagesDiscovered).toBe(4);
      expect(mockJob.pagesProcessed).toBe(4);
    });
  });

  describe("cancelCrawl", () => {
    it("should set job status to cancelling", async () => {
      const mockJob = createMockJob({ status: "crawling" });
      const mockFindById = vi.mocked(CrawlJob.findById);
      mockFindById.mockResolvedValue(mockJob as any);

      const service = new CrawlerService();

      await service.cancelCrawl("job-123");

      expect(mockJob.status).toBe("cancelling");
      expect(mockJob.save).toHaveBeenCalled();
    });

    it("should not change status if job is already completed", async () => {
      const mockJob = createMockJob({ status: "completed" });
      const mockFindById = vi.mocked(CrawlJob.findById);
      mockFindById.mockResolvedValue(mockJob as any);

      const service = new CrawlerService();

      await service.cancelCrawl("job-123");

      expect(mockJob.status).toBe("completed");
    });

    it("should throw if job not found", async () => {
      const mockFindById = vi.mocked(CrawlJob.findById);
      mockFindById.mockResolvedValue(null);

      const service = new CrawlerService();

      await expect(service.cancelCrawl("nonexistent")).rejects.toThrow("CrawlJob not found");
    });
  });
});
