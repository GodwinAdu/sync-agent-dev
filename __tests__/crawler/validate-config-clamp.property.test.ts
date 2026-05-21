/**
 * Property 6: Configuration Value Clamping
 *
 * For any integer value provided for maxPages, the resolved value SHALL be
 * clamped to the range [1, 200]. For any integer value provided for maxDepth,
 * the resolved value SHALL be clamped to the range [1, 5].
 *
 * Additionally:
 * - Values already within range are preserved unchanged
 * - rootUrl is never modified by clamping
 *
 * **Validates: Requirements 3.4, 3.5**
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { clampConfig } from "@/lib/services/crawler/validate-config";

describe("Feature: kb-site-crawler, Property 6: Configuration Value Clamping", () => {
  const MIN_PAGES = 1;
  const MAX_PAGES = 200;
  const MIN_DEPTH = 1;
  const MAX_DEPTH = 5;

  /**
   * Arbitrary for rootUrl strings — any non-empty string to verify it passes through unchanged.
   */
  const rootUrlArb = fc.oneof(
    fc.webUrl(),
    fc.string({ minLength: 1 }),
    fc.constant("https://example.com/docs"),
    fc.constant("https://deep.nested.subdomain.example.org/path/to/page")
  );

  /**
   * Arbitrary for maxPages values including negatives, zero, very large numbers,
   * and values within the valid range.
   */
  const maxPagesArb = fc.oneof(
    fc.integer({ min: -1_000_000, max: 0 }), // below minimum
    fc.integer({ min: 1, max: 200 }), // within valid range
    fc.integer({ min: 201, max: 1_000_000 }) // above maximum
  );

  /**
   * Arbitrary for maxDepth values including negatives, zero, very large numbers,
   * and values within the valid range.
   */
  const maxDepthArb = fc.oneof(
    fc.integer({ min: -1_000_000, max: 0 }), // below minimum
    fc.integer({ min: 1, max: 5 }), // within valid range
    fc.integer({ min: 6, max: 1_000_000 }) // above maximum
  );

  it("clampConfig() always returns maxPages in [1, 200]", () => {
    fc.assert(
      fc.property(rootUrlArb, maxPagesArb, maxDepthArb, (rootUrl, maxPages, maxDepth) => {
        const result = clampConfig({ rootUrl, maxPages, maxDepth });

        expect(result.maxPages).toBeGreaterThanOrEqual(MIN_PAGES);
        expect(result.maxPages).toBeLessThanOrEqual(MAX_PAGES);
      }),
      { numRuns: 100 }
    );
  });

  it("clampConfig() always returns maxDepth in [1, 5]", () => {
    fc.assert(
      fc.property(rootUrlArb, maxPagesArb, maxDepthArb, (rootUrl, maxPages, maxDepth) => {
        const result = clampConfig({ rootUrl, maxPages, maxDepth });

        expect(result.maxDepth).toBeGreaterThanOrEqual(MIN_DEPTH);
        expect(result.maxDepth).toBeLessThanOrEqual(MAX_DEPTH);
      }),
      { numRuns: 100 }
    );
  });

  it("values already within range are preserved unchanged", () => {
    fc.assert(
      fc.property(
        rootUrlArb,
        fc.integer({ min: MIN_PAGES, max: MAX_PAGES }),
        fc.integer({ min: MIN_DEPTH, max: MAX_DEPTH }),
        (rootUrl, maxPages, maxDepth) => {
          const result = clampConfig({ rootUrl, maxPages, maxDepth });

          // Values within range must be preserved exactly
          expect(result.maxPages).toBe(maxPages);
          expect(result.maxDepth).toBe(maxDepth);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("rootUrl is never modified by clamping", () => {
    fc.assert(
      fc.property(rootUrlArb, maxPagesArb, maxDepthArb, (rootUrl, maxPages, maxDepth) => {
        const result = clampConfig({ rootUrl, maxPages, maxDepth });

        expect(result.rootUrl).toBe(rootUrl);
      }),
      { numRuns: 100 }
    );
  });
});
