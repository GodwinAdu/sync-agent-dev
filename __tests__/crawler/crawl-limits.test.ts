/**
 * Unit tests for crawl limits enforcement.
 *
 * Tests the helper functions that determine when a crawl should stop
 * based on maxPages and maxDepth configuration.
 *
 * Validates: Requirements 3.1, 3.2, 3.3
 */

import { describe, it, expect } from "vitest";
import {
  hasReachedPageLimit,
  hasReachedDepthLimit,
  shouldStopCrawling,
  determineCrawlStopStatus,
} from "@/lib/services/crawler/crawl-limits";

describe("crawl-limits", () => {
  describe("hasReachedPageLimit", () => {
    it("returns false when pagesProcessed is below maxPages", () => {
      expect(hasReachedPageLimit(0, 50)).toBe(false);
      expect(hasReachedPageLimit(10, 50)).toBe(false);
      expect(hasReachedPageLimit(49, 50)).toBe(false);
    });

    it("returns true when pagesProcessed equals maxPages", () => {
      expect(hasReachedPageLimit(50, 50)).toBe(true);
      expect(hasReachedPageLimit(1, 1)).toBe(true);
      expect(hasReachedPageLimit(200, 200)).toBe(true);
    });

    it("returns true when pagesProcessed exceeds maxPages", () => {
      expect(hasReachedPageLimit(51, 50)).toBe(true);
      expect(hasReachedPageLimit(100, 50)).toBe(true);
    });

    it("handles edge case of maxPages = 1", () => {
      expect(hasReachedPageLimit(0, 1)).toBe(false);
      expect(hasReachedPageLimit(1, 1)).toBe(true);
    });

    it("handles maximum allowed maxPages (200)", () => {
      expect(hasReachedPageLimit(199, 200)).toBe(false);
      expect(hasReachedPageLimit(200, 200)).toBe(true);
    });
  });

  describe("hasReachedDepthLimit", () => {
    it("returns false when currentDepth is below maxDepth", () => {
      expect(hasReachedDepthLimit(0, 3)).toBe(false);
      expect(hasReachedDepthLimit(1, 3)).toBe(false);
      expect(hasReachedDepthLimit(2, 3)).toBe(false);
    });

    it("returns true when currentDepth equals maxDepth", () => {
      expect(hasReachedDepthLimit(3, 3)).toBe(true);
      expect(hasReachedDepthLimit(1, 1)).toBe(true);
      expect(hasReachedDepthLimit(5, 5)).toBe(true);
    });

    it("returns true when currentDepth exceeds maxDepth", () => {
      expect(hasReachedDepthLimit(4, 3)).toBe(true);
      expect(hasReachedDepthLimit(10, 5)).toBe(true);
    });

    it("root URL at depth 0 is never at the depth limit (maxDepth >= 1)", () => {
      expect(hasReachedDepthLimit(0, 1)).toBe(false);
      expect(hasReachedDepthLimit(0, 5)).toBe(false);
    });

    it("handles maxDepth = 1 (only root URL links are followed)", () => {
      expect(hasReachedDepthLimit(0, 1)).toBe(false); // root page can be fetched
      expect(hasReachedDepthLimit(1, 1)).toBe(true); // links from depth-1 pages are NOT followed
    });

    it("handles maximum allowed maxDepth (5)", () => {
      expect(hasReachedDepthLimit(4, 5)).toBe(false);
      expect(hasReachedDepthLimit(5, 5)).toBe(true);
    });
  });

  describe("shouldStopCrawling", () => {
    it("returns false when pagesProcessed is below maxPages", () => {
      expect(shouldStopCrawling(0, 50)).toBe(false);
      expect(shouldStopCrawling(25, 50)).toBe(false);
      expect(shouldStopCrawling(49, 50)).toBe(false);
    });

    it("returns true when pagesProcessed reaches maxPages", () => {
      expect(shouldStopCrawling(50, 50)).toBe(true);
      expect(shouldStopCrawling(1, 1)).toBe(true);
    });

    it("returns true when pagesProcessed exceeds maxPages", () => {
      expect(shouldStopCrawling(51, 50)).toBe(true);
    });

    it("is consistent with hasReachedPageLimit", () => {
      // shouldStopCrawling should always agree with hasReachedPageLimit
      for (let pages = 0; pages <= 55; pages++) {
        expect(shouldStopCrawling(pages, 50)).toBe(hasReachedPageLimit(pages, 50));
      }
    });
  });

  describe("determineCrawlStopStatus", () => {
    it("returns 'limit-reached' when page limit hit and queue is not empty", () => {
      expect(determineCrawlStopStatus(50, 50, false)).toBe("limit-reached");
      expect(determineCrawlStopStatus(200, 200, false)).toBe("limit-reached");
      expect(determineCrawlStopStatus(1, 1, false)).toBe("limit-reached");
    });

    it("returns null when page limit hit but queue is empty (completed normally)", () => {
      expect(determineCrawlStopStatus(50, 50, true)).toBe(null);
      expect(determineCrawlStopStatus(200, 200, true)).toBe(null);
    });

    it("returns null when page limit not reached and queue is empty", () => {
      expect(determineCrawlStopStatus(30, 50, true)).toBe(null);
      expect(determineCrawlStopStatus(0, 50, true)).toBe(null);
    });

    it("returns null when page limit not reached and queue is not empty", () => {
      // This case shouldn't happen in practice (crawl would continue),
      // but the function should still return null since limit wasn't hit
      expect(determineCrawlStopStatus(30, 50, false)).toBe(null);
    });

    it("returns 'limit-reached' when pages exceed maxPages and queue not empty", () => {
      // Edge case: if somehow pagesProcessed > maxPages
      expect(determineCrawlStopStatus(55, 50, false)).toBe("limit-reached");
    });
  });
});
