/**
 * Property 10: Fingerprint-Based Change Detection
 *
 * For any page content, computing the fingerprint and comparing it to a stored
 * fingerprint SHALL correctly identify unchanged pages (same hash → skip) and
 * changed pages (different hash → re-ingest). Computing the fingerprint of the
 * same content twice SHALL produce the same hash.
 *
 * **Validates: Requirements 8.1, 8.2, 8.3, 8.5**
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { computeFingerprint, hasChanged } from "@/lib/services/crawler/fingerprint";

describe("Feature: kb-site-crawler, Property 10: Fingerprint-Based Change Detection", () => {
  it("same content always produces the same fingerprint (determinism)", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 0, maxLength: 5000 }), (content) => {
        const fingerprint1 = computeFingerprint(content);
        const fingerprint2 = computeFingerprint(content);
        expect(fingerprint1).toBe(fingerprint2);
      }),
      { numRuns: 100 }
    );
  });

  it("different content produces different fingerprints (collision resistance)", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 5000 }),
        fc.string({ minLength: 1, maxLength: 5000 }),
        (contentA, contentB) => {
          fc.pre(contentA !== contentB);
          const fingerprintA = computeFingerprint(contentA);
          const fingerprintB = computeFingerprint(contentB);
          expect(fingerprintA).not.toBe(fingerprintB);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("hasChanged(fp, fp) is always false (same fingerprint = no change)", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 0, maxLength: 5000 }), (content) => {
        const fingerprint = computeFingerprint(content);
        expect(hasChanged(fingerprint, fingerprint)).toBe(false);
      }),
      { numRuns: 100 }
    );
  });

  it("hasChanged(fp, null) is always true (missing stored = changed)", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 0, maxLength: 5000 }), (content) => {
        const fingerprint = computeFingerprint(content);
        expect(hasChanged(fingerprint, null)).toBe(true);
        expect(hasChanged(fingerprint, undefined)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it("hasChanged(fp1, fp2) where fp1 !== fp2 is always true", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 5000 }),
        fc.string({ minLength: 1, maxLength: 5000 }),
        (contentA, contentB) => {
          fc.pre(contentA !== contentB);
          const fp1 = computeFingerprint(contentA);
          const fp2 = computeFingerprint(contentB);
          // Since SHA-256 of different inputs produces different hashes,
          // fp1 !== fp2, so hasChanged should return true
          expect(hasChanged(fp1, fp2)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("fingerprint is always a 64-character hex string", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 0, maxLength: 5000 }), (content) => {
        const fingerprint = computeFingerprint(content);
        expect(fingerprint).toHaveLength(64);
        expect(fingerprint).toMatch(/^[0-9a-f]{64}$/);
      }),
      { numRuns: 100 }
    );
  });
});
