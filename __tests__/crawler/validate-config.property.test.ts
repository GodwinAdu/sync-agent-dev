/**
 * Property 12: Input Validation Correctness
 *
 * For any string input for Root URL, the validator SHALL accept it if and only if
 * it is a well-formed URL with HTTPS scheme and a valid hostname.
 * For any numeric input for Max Pages, the validator SHALL accept it if and only if
 * it is a whole number in [1, 200].
 * For any numeric input for Max Depth, the validator SHALL accept it if and only if
 * it is a whole number in [1, 5].
 *
 * **Validates: Requirements 10.1, 10.2, 10.3**
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { validateCrawlConfig } from "@/lib/services/crawler/validate-config";

describe("Feature: kb-site-crawler, Property 12: Input Validation Correctness", () => {
  /**
   * Arbitrary for valid hostnames: at least two labels separated by dots,
   * each label 1-63 chars of alphanumeric, TLD not all numeric.
   */
  const validLabelArb = fc.stringMatching(/^[a-z][a-z0-9]{0,9}$/);
  const validTldArb = fc.stringMatching(/^[a-z]{2,6}$/);

  const validHostnameArb = fc
    .tuple(validLabelArb, validTldArb)
    .map(([label, tld]) => `${label}.${tld}`);

  /**
   * Arbitrary for valid HTTPS URLs with valid hostnames and optional paths.
   */
  const validHttpsUrlArb = fc
    .tuple(
      validHostnameArb,
      fc.stringMatching(/^[a-z0-9\-_/]{0,30}$/)
    )
    .map(([hostname, path]) => {
      const cleanPath = path.startsWith("/") ? path : `/${path}`;
      return `https://${hostname}${cleanPath}`;
    });

  /**
   * Arbitrary for valid maxPages values: integers in [1, 200].
   */
  const validMaxPagesArb = fc.integer({ min: 1, max: 200 });

  /**
   * Arbitrary for valid maxDepth values: integers in [1, 5].
   */
  const validMaxDepthArb = fc.integer({ min: 1, max: 5 });

  it("valid HTTPS URLs with valid hostnames and integers in range always pass validation", () => {
    fc.assert(
      fc.property(
        validHttpsUrlArb,
        validMaxPagesArb,
        validMaxDepthArb,
        (rootUrl, maxPages, maxDepth) => {
          const result = validateCrawlConfig({ rootUrl, maxPages, maxDepth });
          expect(result.valid).toBe(true);
          expect(result.errors).toHaveLength(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("HTTP URLs always fail validation", () => {
    fc.assert(
      fc.property(
        validHostnameArb,
        validMaxPagesArb,
        validMaxDepthArb,
        (hostname, maxPages, maxDepth) => {
          const rootUrl = `http://${hostname}/path`;
          const result = validateCrawlConfig({ rootUrl, maxPages, maxDepth });

          expect(result.valid).toBe(false);
          expect(result.errors.some((e) => e.field === "rootUrl")).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("maxPages outside [1, 200] always fails validation", () => {
    const invalidMaxPagesArb = fc.oneof(
      fc.integer({ min: -1_000_000, max: 0 }),
      fc.integer({ min: 201, max: 1_000_000 })
    );

    fc.assert(
      fc.property(
        validHttpsUrlArb,
        invalidMaxPagesArb,
        validMaxDepthArb,
        (rootUrl, maxPages, maxDepth) => {
          const result = validateCrawlConfig({ rootUrl, maxPages, maxDepth });

          expect(result.valid).toBe(false);
          expect(result.errors.some((e) => e.field === "maxPages")).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("maxDepth outside [1, 5] always fails validation", () => {
    const invalidMaxDepthArb = fc.oneof(
      fc.integer({ min: -1_000_000, max: 0 }),
      fc.integer({ min: 6, max: 1_000_000 })
    );

    fc.assert(
      fc.property(
        validHttpsUrlArb,
        validMaxPagesArb,
        invalidMaxDepthArb,
        (rootUrl, maxPages, maxDepth) => {
          const result = validateCrawlConfig({ rootUrl, maxPages, maxDepth });

          expect(result.valid).toBe(false);
          expect(result.errors.some((e) => e.field === "maxDepth")).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("non-integer maxPages always fails validation", () => {
    const nonIntegerArb = fc
      .double({ min: 0.01, max: 200, noNaN: true })
      .filter((n) => !Number.isInteger(n));

    fc.assert(
      fc.property(
        validHttpsUrlArb,
        nonIntegerArb,
        validMaxDepthArb,
        (rootUrl, maxPages, maxDepth) => {
          const result = validateCrawlConfig({ rootUrl, maxPages, maxDepth });

          expect(result.valid).toBe(false);
          expect(result.errors.some((e) => e.field === "maxPages")).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("non-integer maxDepth always fails validation", () => {
    const nonIntegerArb = fc
      .double({ min: 0.01, max: 5, noNaN: true })
      .filter((n) => !Number.isInteger(n));

    fc.assert(
      fc.property(
        validHttpsUrlArb,
        validMaxPagesArb,
        nonIntegerArb,
        (rootUrl, maxPages, maxDepth) => {
          const result = validateCrawlConfig({ rootUrl, maxPages, maxDepth });

          expect(result.valid).toBe(false);
          expect(result.errors.some((e) => e.field === "maxDepth")).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("validation result always has a boolean `valid` field and an `errors` array", () => {
    const arbitraryUrlArb = fc.oneof(
      validHttpsUrlArb,
      fc.string({ minLength: 0, maxLength: 100 }),
      fc.constant("http://example.com"),
      fc.constant("")
    );
    const arbitraryNumberArb = fc.oneof(
      fc.integer({ min: -100, max: 500 }),
      fc.double({ min: -100, max: 500, noNaN: true })
    );

    fc.assert(
      fc.property(
        arbitraryUrlArb,
        arbitraryNumberArb,
        arbitraryNumberArb,
        (rootUrl, maxPages, maxDepth) => {
          const result = validateCrawlConfig({ rootUrl, maxPages, maxDepth });

          expect(typeof result.valid).toBe("boolean");
          expect(Array.isArray(result.errors)).toBe(true);
          // When valid is true, errors must be empty
          if (result.valid) {
            expect(result.errors).toHaveLength(0);
          }
          // When valid is false, there must be at least one error
          if (!result.valid) {
            expect(result.errors.length).toBeGreaterThan(0);
          }
          // Each error must have a field and message
          for (const error of result.errors) {
            expect(["rootUrl", "maxPages", "maxDepth"]).toContain(error.field);
            expect(typeof error.message).toBe("string");
            expect(error.message.length).toBeGreaterThan(0);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
