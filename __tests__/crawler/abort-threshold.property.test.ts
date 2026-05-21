/**
 * Property 11: Failure Rate Abort Threshold
 *
 * For any crawl job where at least 5 pages have been attempted, if the ratio
 * of failed pages to total attempted pages exceeds 50%, the crawler SHALL abort
 * the job with a "failed" status.
 *
 * **Validates: Requirements 9.3**
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { shouldAbortJob } from "@/lib/services/crawler/fetch-with-retry";

describe("Feature: kb-site-crawler, Property 11: Failure Rate Abort Threshold", () => {
  it("when totalAttempted < minAttempted, always returns false", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 5, max: 100 }), // minAttempted
        fc.integer({ min: 0, max: 100 }), // pagesProcessed
        fc.integer({ min: 0, max: 100 }), // pagesFailed
        (minAttempted, pagesProcessed, pagesFailed) => {
          // Ensure totalAttempted < minAttempted
          fc.pre(pagesProcessed + pagesFailed < minAttempted);

          const result = shouldAbortJob(pagesProcessed, pagesFailed, minAttempted);
          expect(result).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("when failureRate > 50% AND totalAttempted >= minAttempted, always returns true", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 5, max: 200 }), // minAttempted
        fc.integer({ min: 0, max: 100 }), // pagesProcessed
        fc.integer({ min: 1, max: 200 }), // pagesFailed
        (minAttempted, pagesProcessed, pagesFailed) => {
          const totalAttempted = pagesProcessed + pagesFailed;
          // Ensure totalAttempted >= minAttempted
          fc.pre(totalAttempted >= minAttempted);
          // Ensure failure rate > 50%
          fc.pre(pagesFailed / totalAttempted > 0.5);

          const result = shouldAbortJob(pagesProcessed, pagesFailed, minAttempted);
          expect(result).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("when failureRate <= 50%, always returns false regardless of total attempted", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 5, max: 200 }), // minAttempted
        fc.integer({ min: 1, max: 200 }), // pagesProcessed
        fc.integer({ min: 0, max: 200 }), // pagesFailed
        (minAttempted, pagesProcessed, pagesFailed) => {
          const totalAttempted = pagesProcessed + pagesFailed;
          // Ensure totalAttempted >= minAttempted
          fc.pre(totalAttempted >= minAttempted);
          // Ensure failure rate <= 50%
          fc.pre(pagesFailed / totalAttempted <= 0.5);

          const result = shouldAbortJob(pagesProcessed, pagesFailed, minAttempted);
          expect(result).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("uses default minAttempted of 5 when not specified", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 4 }), // pagesProcessed (keep total < 5)
        fc.integer({ min: 0, max: 4 }), // pagesFailed
        (pagesProcessed, pagesFailed) => {
          fc.pre(pagesProcessed + pagesFailed < 5);

          const result = shouldAbortJob(pagesProcessed, pagesFailed);
          expect(result).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });
});
