/**
 * Property 1: HTTPS URL Validation
 *
 * For any string provided as an Integration_Endpoint URL when saving an
 * ActionConfiguration, the validation SHALL accept the URL if and only if
 * it matches the HTTPS scheme pattern (`https://...`).
 *
 * **Validates: Requirements 1.2, 8.1**
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import mongoose from "mongoose";

// Import the schema directly to test Mongoose validation
import ActionConfiguration from "@/lib/models/action-configuration";

/**
 * Helper: Validates a single tool config's endpointUrl using the Mongoose model.
 * Returns true if validation passes, false if it fails on the endpointUrl field.
 */
function validateEndpointUrl(url: string): boolean {
  const doc = new ActionConfiguration({
    projectId: new mongoose.Types.ObjectId(),
    tools: [
      {
        toolType: "send_email",
        enabled: true,
        endpointUrl: url,
        authMethod: "bearer",
        authCredentials: { token: "test-token" },
        guardrails: [],
      },
    ],
  });

  const error = doc.validateSync();

  if (!error) return true;

  // Check if the error is specifically about endpointUrl
  const urlError = error.errors["tools.0.endpointUrl"];
  return !urlError;
}

describe("Feature: agent-action-tools, Property 1: HTTPS URL Validation", () => {
  /**
   * Arbitrary for valid HTTPS URLs: starts with "https://" followed by
   * at least one non-empty character (simulating a hostname/path).
   */
  const validHttpsUrlArb = fc
    .tuple(
      fc.stringMatching(/^[a-z][a-z0-9\-.]{0,20}$/),
      fc.stringMatching(/^[a-z]{2,6}$/),
      fc.stringMatching(/^[a-z0-9/\-_]{0,30}$/)
    )
    .map(([host, tld, path]) => {
      const cleanPath = path.startsWith("/") ? path : `/${path}`;
      return `https://${host}.${tld}${cleanPath}`;
    });

  /**
   * Arbitrary for HTTP URLs (not HTTPS) — these should always fail.
   */
  const httpUrlArb = fc
    .tuple(
      fc.stringMatching(/^[a-z][a-z0-9\-.]{0,20}$/),
      fc.stringMatching(/^[a-z]{2,6}$/)
    )
    .map(([host, tld]) => `http://${host}.${tld}/path`);

  /**
   * Arbitrary for random strings that do NOT start with "https://".
   */
  const nonHttpsStringArb = fc
    .string({ minLength: 0, maxLength: 100 })
    .filter((s) => !s.startsWith("https://"));

  /**
   * Arbitrary for strings starting with "https://" followed by at least one character.
   * These should always pass.
   */
  const httpsWithContentArb = fc
    .string({ minLength: 1, maxLength: 80 })
    .map((suffix) => `https://${suffix}`);

  it("URLs starting with https:// followed by content always pass validation", () => {
    fc.assert(
      fc.property(validHttpsUrlArb, (url) => {
        expect(validateEndpointUrl(url)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it("any string starting with https:// and at least one more character passes validation", () => {
    fc.assert(
      fc.property(httpsWithContentArb, (url) => {
        expect(validateEndpointUrl(url)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it("HTTP URLs (non-HTTPS) always fail validation", () => {
    fc.assert(
      fc.property(httpUrlArb, (url) => {
        expect(validateEndpointUrl(url)).toBe(false);
      }),
      { numRuns: 100 }
    );
  });

  it("random strings not starting with https:// always fail validation", () => {
    fc.assert(
      fc.property(nonHttpsStringArb, (url) => {
        expect(validateEndpointUrl(url)).toBe(false);
      }),
      { numRuns: 100 }
    );
  });

  it("bare https:// with no content after it fails validation", () => {
    // The regex requires at least one character after "https://"
    expect(validateEndpointUrl("https://")).toBe(false);
  });

  it("empty string always fails validation", () => {
    expect(validateEndpointUrl("")).toBe(false);
  });
});
