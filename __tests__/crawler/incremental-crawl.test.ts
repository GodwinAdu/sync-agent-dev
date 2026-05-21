/**
 * Unit tests for incremental re-crawl logic.
 *
 * Tests the three exported functions:
 * - loadPreviousResults: loads page results from a previous crawl job
 * - determinePageAction: decides skip/re-ingest/new based on fingerprint comparison
 * - handleRemovedPages: identifies pages that returned 404 and need cleanup
 *
 * **Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7**
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  loadPreviousResults,
  determinePageAction,
  handleRemovedPages,
  PreviousResultsMap,
} from "@/lib/services/crawler/incremental-crawl";
import { ICrawlPageResult } from "@/lib/models/crawl-job";

// Mock the CrawlJob model
vi.mock("@/lib/models/crawl-job", () => {
  const mockFindById = vi.fn();
  return {
    default: {
      findById: mockFindById,
    },
    // Re-export the interface types (not needed at runtime, but keeps imports clean)
  };
});

import CrawlJob from "@/lib/models/crawl-job";

const mockFindById = CrawlJob.findById as ReturnType<typeof vi.fn>;

describe("incremental-crawl", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("loadPreviousResults", () => {
    it("returns an empty map when the previous job is not found", async () => {
      mockFindById.mockReturnValue({ lean: () => Promise.resolve(null) });

      const results = await loadPreviousResults("nonexistent-id");

      expect(results.size).toBe(0);
    });

    it("returns only successful page results keyed by URL", async () => {
      const pageResults: ICrawlPageResult[] = [
        {
          url: "https://example.com/page1",
          status: "success",
          fingerprint: "abc123",
          depth: 1,
          documentId: "doc1",
          fetchedAt: new Date(),
        },
        {
          url: "https://example.com/page2",
          status: "failed",
          error: "timeout",
          errorType: "TIMEOUT",
          depth: 1,
          fetchedAt: new Date(),
        },
        {
          url: "https://example.com/page3",
          status: "success",
          fingerprint: "def456",
          depth: 2,
          documentId: "doc3",
          fetchedAt: new Date(),
        },
        {
          url: "https://example.com/page4",
          status: "skipped",
          depth: 1,
          fetchedAt: new Date(),
        },
      ];

      mockFindById.mockReturnValue({
        lean: () => Promise.resolve({ pageResults }),
      });

      const results = await loadPreviousResults("job-123");

      expect(results.size).toBe(2);
      expect(results.has("https://example.com/page1")).toBe(true);
      expect(results.has("https://example.com/page3")).toBe(true);
      expect(results.has("https://example.com/page2")).toBe(false);
      expect(results.has("https://example.com/page4")).toBe(false);
    });

    it("preserves fingerprint and documentId in the results map", async () => {
      const pageResults: ICrawlPageResult[] = [
        {
          url: "https://example.com/page1",
          status: "success",
          fingerprint: "hash-abc",
          documentId: "doc-xyz",
          depth: 0,
          fetchedAt: new Date(),
        },
      ];

      mockFindById.mockReturnValue({
        lean: () => Promise.resolve({ pageResults }),
      });

      const results = await loadPreviousResults("job-456");
      const entry = results.get("https://example.com/page1");

      expect(entry).toBeDefined();
      expect(entry!.fingerprint).toBe("hash-abc");
      expect(entry!.documentId).toBe("doc-xyz");
    });

    it("returns an empty map when the previous job has no page results", async () => {
      mockFindById.mockReturnValue({
        lean: () => Promise.resolve({ pageResults: [] }),
      });

      const results = await loadPreviousResults("job-empty");

      expect(results.size).toBe(0);
    });
  });

  describe("determinePageAction", () => {
    it('returns "new" when the URL is not in previous results (Req 8.6)', () => {
      const previousResults: PreviousResultsMap = new Map();

      const action = determinePageAction(
        "https://example.com/new-page",
        "fingerprint-123",
        previousResults
      );

      expect(action).toBe("new");
    });

    it('returns "skip" when fingerprints match (Req 8.2)', () => {
      const previousResults: PreviousResultsMap = new Map([
        [
          "https://example.com/page1",
          {
            url: "https://example.com/page1",
            status: "success",
            fingerprint: "same-hash",
            depth: 1,
            documentId: "doc1",
          },
        ],
      ]);

      const action = determinePageAction(
        "https://example.com/page1",
        "same-hash",
        previousResults
      );

      expect(action).toBe("skip");
    });

    it('returns "re-ingest" when fingerprints differ (Req 8.3)', () => {
      const previousResults: PreviousResultsMap = new Map([
        [
          "https://example.com/page1",
          {
            url: "https://example.com/page1",
            status: "success",
            fingerprint: "old-hash",
            depth: 1,
            documentId: "doc1",
          },
        ],
      ]);

      const action = determinePageAction(
        "https://example.com/page1",
        "new-hash",
        previousResults
      );

      expect(action).toBe("re-ingest");
    });

    it('returns "re-ingest" when stored fingerprint is null (Req 8.7)', () => {
      const previousResults: PreviousResultsMap = new Map([
        [
          "https://example.com/page1",
          {
            url: "https://example.com/page1",
            status: "success",
            fingerprint: undefined,
            depth: 1,
            documentId: "doc1",
          },
        ],
      ]);

      const action = determinePageAction(
        "https://example.com/page1",
        "new-hash",
        previousResults
      );

      expect(action).toBe("re-ingest");
    });

    it('returns "re-ingest" when stored fingerprint is empty string (corrupted) (Req 8.7)', () => {
      const previousResults: PreviousResultsMap = new Map([
        [
          "https://example.com/page1",
          {
            url: "https://example.com/page1",
            status: "success",
            fingerprint: "",
            depth: 1,
            documentId: "doc1",
          },
        ],
      ]);

      const action = determinePageAction(
        "https://example.com/page1",
        "new-hash",
        previousResults
      );

      expect(action).toBe("re-ingest");
    });

    it('returns "re-ingest" when stored fingerprint is whitespace-only (corrupted) (Req 8.7)', () => {
      const previousResults: PreviousResultsMap = new Map([
        [
          "https://example.com/page1",
          {
            url: "https://example.com/page1",
            status: "success",
            fingerprint: "   ",
            depth: 1,
            documentId: "doc1",
          },
        ],
      ]);

      const action = determinePageAction(
        "https://example.com/page1",
        "new-hash",
        previousResults
      );

      expect(action).toBe("re-ingest");
    });
  });

  describe("handleRemovedPages", () => {
    it("returns empty array when no pages returned 404", () => {
      const previousResults: PreviousResultsMap = new Map([
        [
          "https://example.com/page1",
          {
            url: "https://example.com/page1",
            status: "success",
            fingerprint: "hash1",
            documentId: "doc1",
            depth: 1,
          },
        ],
      ]);

      const currentResults: ICrawlPageResult[] = [
        {
          url: "https://example.com/page1",
          status: "success",
          fingerprint: "hash1",
          depth: 1,
        },
      ];

      const removed = handleRemovedPages(previousResults, currentResults);

      expect(removed).toHaveLength(0);
    });

    it("identifies pages that returned 404 (Req 8.4)", () => {
      const previousResults: PreviousResultsMap = new Map([
        [
          "https://example.com/page1",
          {
            url: "https://example.com/page1",
            status: "success",
            fingerprint: "hash1",
            documentId: "doc1",
            depth: 1,
          },
        ],
        [
          "https://example.com/page2",
          {
            url: "https://example.com/page2",
            status: "success",
            fingerprint: "hash2",
            documentId: "doc2",
            depth: 1,
          },
        ],
      ]);

      const currentResults: ICrawlPageResult[] = [
        {
          url: "https://example.com/page1",
          status: "success",
          fingerprint: "hash1",
          depth: 1,
        },
        {
          url: "https://example.com/page2",
          status: "failed",
          error: "Not Found",
          errorType: "HTTP_404",
          depth: 1,
        },
      ];

      const removed = handleRemovedPages(previousResults, currentResults);

      expect(removed).toHaveLength(1);
      expect(removed[0].url).toBe("https://example.com/page2");
      expect(removed[0].documentId).toBe("doc2");
      expect(removed[0].fingerprint).toBe("hash2");
    });

    it("handles errorType containing '404' substring", () => {
      const previousResults: PreviousResultsMap = new Map([
        [
          "https://example.com/gone",
          {
            url: "https://example.com/gone",
            status: "success",
            fingerprint: "hash-gone",
            documentId: "doc-gone",
            depth: 2,
          },
        ],
      ]);

      const currentResults: ICrawlPageResult[] = [
        {
          url: "https://example.com/gone",
          status: "failed",
          error: "Page not found",
          errorType: "HTTP_ERROR_404",
          depth: 2,
        },
      ];

      const removed = handleRemovedPages(previousResults, currentResults);

      expect(removed).toHaveLength(1);
      expect(removed[0].url).toBe("https://example.com/gone");
    });

    it("does not include pages that failed with non-404 errors", () => {
      const previousResults: PreviousResultsMap = new Map([
        [
          "https://example.com/page1",
          {
            url: "https://example.com/page1",
            status: "success",
            fingerprint: "hash1",
            documentId: "doc1",
            depth: 1,
          },
        ],
      ]);

      const currentResults: ICrawlPageResult[] = [
        {
          url: "https://example.com/page1",
          status: "failed",
          error: "Server error",
          errorType: "HTTP_500",
          depth: 1,
        },
      ];

      const removed = handleRemovedPages(previousResults, currentResults);

      expect(removed).toHaveLength(0);
    });

    it("does not include pages that were not in the previous crawl", () => {
      const previousResults: PreviousResultsMap = new Map();

      const currentResults: ICrawlPageResult[] = [
        {
          url: "https://example.com/new-page",
          status: "failed",
          error: "Not Found",
          errorType: "HTTP_404",
          depth: 1,
        },
      ];

      const removed = handleRemovedPages(previousResults, currentResults);

      expect(removed).toHaveLength(0);
    });

    it("handles multiple 404 pages correctly", () => {
      const previousResults: PreviousResultsMap = new Map([
        [
          "https://example.com/page1",
          {
            url: "https://example.com/page1",
            status: "success",
            fingerprint: "h1",
            documentId: "d1",
            depth: 1,
          },
        ],
        [
          "https://example.com/page2",
          {
            url: "https://example.com/page2",
            status: "success",
            fingerprint: "h2",
            documentId: "d2",
            depth: 1,
          },
        ],
        [
          "https://example.com/page3",
          {
            url: "https://example.com/page3",
            status: "success",
            fingerprint: "h3",
            documentId: "d3",
            depth: 2,
          },
        ],
      ]);

      const currentResults: ICrawlPageResult[] = [
        {
          url: "https://example.com/page1",
          status: "failed",
          error: "Not Found",
          errorType: "HTTP_404",
          depth: 1,
        },
        {
          url: "https://example.com/page2",
          status: "success",
          fingerprint: "h2",
          depth: 1,
        },
        {
          url: "https://example.com/page3",
          status: "failed",
          error: "Not Found",
          errorType: "HTTP_404",
          depth: 2,
        },
      ];

      const removed = handleRemovedPages(previousResults, currentResults);

      expect(removed).toHaveLength(2);
      const removedUrls = removed.map((r) => r.url);
      expect(removedUrls).toContain("https://example.com/page1");
      expect(removedUrls).toContain("https://example.com/page3");
    });

    it("handles empty current results (no pages crawled yet)", () => {
      const previousResults: PreviousResultsMap = new Map([
        [
          "https://example.com/page1",
          {
            url: "https://example.com/page1",
            status: "success",
            fingerprint: "h1",
            documentId: "d1",
            depth: 1,
          },
        ],
      ]);

      const currentResults: ICrawlPageResult[] = [];

      const removed = handleRemovedPages(previousResults, currentResults);

      // No 404s in current results, so nothing to remove
      expect(removed).toHaveLength(0);
    });
  });
});
