/**
 * Property 5: Crawl Limits Enforcement
 *
 * For any crawl job with configured maxPages and maxDepth, the total number of
 * successfully fetched pages SHALL never exceed maxPages, and no fetched page
 * SHALL have a depth greater than maxDepth.
 *
 * Specifically:
 * - For any maxPages in [1, 200] and pagesProcessed >= maxPages, hasReachedPageLimit returns true
 * - For any maxDepth in [1, 5] and currentDepth >= maxDepth, hasReachedDepthLimit returns true
 * - For any pagesProcessed < maxPages, shouldStopCrawling returns false
 *
 * **Validates: Requirements 3.1, 3.2**
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import {
  hasReachedPageLimit,
  hasReachedDepthLimit,
  shouldStopCrawling,
} from "@/lib/services/crawler/crawl-limits";

describe("Feature: kb-site-crawler, Property 5: Crawl Limits Enforcement", () => {
  /**
   * Arbitrary for maxPages within the valid configured range [1, 200].
   */
  const maxPagesArb = fc.integer({ min: 1, max: 200 });

  /**
   * Arbitrary for maxDepth within the valid configured range [1, 5].
   */
  const maxDepthArb = fc.integer({ min: 1, max: 5 });

  it("hasReachedPageLimit returns true when pagesProcessed >= maxPages", () => {
    fc.assert(
      fc.property(
        maxPagesArb,
        fc.integer({ min: 0, max: 500 }),
        (maxPages, extra) => {
          // pagesProcessed is at least maxPages (could be equal or above)
          const pagesProcessed = maxPages + extra;

          expect(hasReachedPageLimit(pagesProcessed, maxPages)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("hasReachedPageLimit returns false when pagesProcessed < maxPages", () => {
    fc.assert(
      fc.property(
        maxPagesArb.chain((maxPages) =>
          fc.tuple(fc.constant(maxPages), fc.integer({ min: 0, max: maxPages - 1 }))
        ),
        ([maxPages, pagesProcessed]) => {
          expect(hasReachedPageLimit(pagesProcessed, maxPages)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("hasReachedDepthLimit returns true when currentDepth >= maxDepth", () => {
    fc.assert(
      fc.property(
        maxDepthArb,
        fc.integer({ min: 0, max: 20 }),
        (maxDepth, extra) => {
          // currentDepth is at least maxDepth
          const currentDepth = maxDepth + extra;

          expect(hasReachedDepthLimit(currentDepth, maxDepth)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("hasReachedDepthLimit returns false when currentDepth < maxDepth", () => {
    fc.assert(
      fc.property(
        maxDepthArb.chain((maxDepth) =>
          fc.tuple(fc.constant(maxDepth), fc.integer({ min: 0, max: maxDepth - 1 }))
        ),
        ([maxDepth, currentDepth]) => {
          expect(hasReachedDepthLimit(currentDepth, maxDepth)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("shouldStopCrawling returns false when pagesProcessed < maxPages", () => {
    fc.assert(
      fc.property(
        maxPagesArb.chain((maxPages) =>
          fc.tuple(fc.constant(maxPages), fc.integer({ min: 0, max: maxPages - 1 }))
        ),
        ([maxPages, pagesProcessed]) => {
          expect(shouldStopCrawling(pagesProcessed, maxPages)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("shouldStopCrawling returns true when pagesProcessed >= maxPages", () => {
    fc.assert(
      fc.property(
        maxPagesArb,
        fc.integer({ min: 0, max: 500 }),
        (maxPages, extra) => {
          const pagesProcessed = maxPages + extra;

          expect(shouldStopCrawling(pagesProcessed, maxPages)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("the crawler never processes more pages than maxPages (limit boundary)", () => {
    fc.assert(
      fc.property(
        maxPagesArb,
        fc.integer({ min: 0, max: 400 }),
        (maxPages, pagesProcessed) => {
          // Simulates the crawl loop invariant:
          // If the limit check says stop, no more pages should be processed.
          // If pagesProcessed < maxPages, crawling can continue (not stopped).
          // If pagesProcessed >= maxPages, crawling must stop.
          const shouldStop = shouldStopCrawling(pagesProcessed, maxPages);
          const limitReached = hasReachedPageLimit(pagesProcessed, maxPages);

          if (pagesProcessed >= maxPages) {
            expect(shouldStop).toBe(true);
            expect(limitReached).toBe(true);
          } else {
            expect(shouldStop).toBe(false);
            expect(limitReached).toBe(false);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("no page at depth >= maxDepth should have its links followed", () => {
    fc.assert(
      fc.property(
        maxDepthArb,
        fc.integer({ min: 0, max: 10 }),
        (maxDepth, currentDepth) => {
          // The invariant: links from a page at currentDepth should only be
          // followed if currentDepth < maxDepth
          const depthLimitReached = hasReachedDepthLimit(currentDepth, maxDepth);

          if (currentDepth >= maxDepth) {
            // Links at this depth should NOT be followed
            expect(depthLimitReached).toBe(true);
          } else {
            // Links at this depth CAN be followed
            expect(depthLimitReached).toBe(false);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
