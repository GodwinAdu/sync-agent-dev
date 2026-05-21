/**
 * Property 8: Rate Limiting Delay Resolution
 *
 * For any delay value D set via setDelay(), the resolved delay SHALL be clamped
 * to [1000ms, 60000ms]. Specifically:
 * - If D ≤ 1000, the resolved delay SHALL be 1000ms (minimum)
 * - If 1000 < D ≤ 60000, the resolved delay SHALL be D (unchanged)
 * - If D > 60000, the resolved delay SHALL be 60000ms (maximum)
 *
 * Additionally, getDelay() SHALL always return a value within [1000ms, 60000ms]
 * regardless of what was passed to setDelay().
 *
 * **Validates: Requirements 5.1, 5.2, 5.3**
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { RateLimiter } from "@/lib/services/crawler/rate-limiter";

describe("Feature: kb-site-crawler, Property 8: Rate Limiting Delay Resolution", () => {
  const MIN_DELAY = 1000;
  const MAX_DELAY = 60000;

  /**
   * Arbitrary for domain strings.
   */
  const domainArb = fc.webUrl().map((url) => {
    try {
      return new URL(url).hostname;
    } catch {
      return "example.com";
    }
  });

  /**
   * Arbitrary for delay values including negatives, zero, very large numbers,
   * and values within the valid range.
   */
  const delayArb = fc.oneof(
    fc.integer({ min: -1_000_000, max: -1 }), // negative values
    fc.constant(0), // zero
    fc.integer({ min: 1, max: 999 }), // below minimum
    fc.constant(1000), // exact minimum
    fc.integer({ min: 1001, max: 59999 }), // within valid range
    fc.constant(60000), // exact maximum
    fc.integer({ min: 60001, max: 10_000_000 }), // above maximum
    fc.double({ min: -1e9, max: 1e9, noNaN: true, noDefaultInfinity: true }) // floating point values
  );

  it("setDelay() clamps any value to [1000ms, 60000ms] and getDelay() returns the clamped value", () => {
    fc.assert(
      fc.property(domainArb, delayArb, (domain, delayMs) => {
        const limiter = new RateLimiter();

        limiter.setDelay(domain, delayMs);
        const resolved = limiter.getDelay(domain);

        // The resolved delay must always be within [MIN_DELAY, MAX_DELAY]
        expect(resolved).toBeGreaterThanOrEqual(MIN_DELAY);
        expect(resolved).toBeLessThanOrEqual(MAX_DELAY);

        // Verify the specific clamping behavior
        if (delayMs <= MIN_DELAY) {
          expect(resolved).toBe(MIN_DELAY);
        } else if (delayMs >= MAX_DELAY) {
          expect(resolved).toBe(MAX_DELAY);
        } else {
          expect(resolved).toBe(delayMs);
        }
      }),
      { numRuns: 100 }
    );
  });

  it("getDelay() returns default (1000ms) for domains with no configured delay", () => {
    fc.assert(
      fc.property(domainArb, (domain) => {
        const limiter = new RateLimiter();

        const resolved = limiter.getDelay(domain);

        // Default delay should be the minimum (1000ms)
        expect(resolved).toBe(MIN_DELAY);
        // And it must be within the valid range
        expect(resolved).toBeGreaterThanOrEqual(MIN_DELAY);
        expect(resolved).toBeLessThanOrEqual(MAX_DELAY);
      }),
      { numRuns: 100 }
    );
  });

  it("multiple setDelay() calls always result in a clamped value within bounds", () => {
    fc.assert(
      fc.property(
        domainArb,
        fc.array(delayArb, { minLength: 1, maxLength: 10 }),
        (domain, delays) => {
          const limiter = new RateLimiter();

          for (const delayMs of delays) {
            limiter.setDelay(domain, delayMs);
            const resolved = limiter.getDelay(domain);

            // After every setDelay call, getDelay must return a value in bounds
            expect(resolved).toBeGreaterThanOrEqual(MIN_DELAY);
            expect(resolved).toBeLessThanOrEqual(MAX_DELAY);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("per-domain delays are independent — setting one domain does not affect another", () => {
    fc.assert(
      fc.property(
        domainArb,
        domainArb,
        delayArb,
        delayArb,
        (domain1, domain2, delay1, delay2) => {
          // Only test when domains are different
          fc.pre(domain1 !== domain2);

          const limiter = new RateLimiter();

          limiter.setDelay(domain1, delay1);
          limiter.setDelay(domain2, delay2);

          const resolved1 = limiter.getDelay(domain1);
          const resolved2 = limiter.getDelay(domain2);

          // Both must be within bounds
          expect(resolved1).toBeGreaterThanOrEqual(MIN_DELAY);
          expect(resolved1).toBeLessThanOrEqual(MAX_DELAY);
          expect(resolved2).toBeGreaterThanOrEqual(MIN_DELAY);
          expect(resolved2).toBeLessThanOrEqual(MAX_DELAY);

          // Each domain's delay is resolved independently
          const expectedResolved1 = Math.max(MIN_DELAY, Math.min(MAX_DELAY, delay1));
          const expectedResolved2 = Math.max(MIN_DELAY, Math.min(MAX_DELAY, delay2));
          expect(resolved1).toBe(expectedResolved1);
          expect(resolved2).toBe(expectedResolved2);
        }
      ),
      { numRuns: 100 }
    );
  });
});
