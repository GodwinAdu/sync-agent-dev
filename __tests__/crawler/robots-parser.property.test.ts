/**
 * Property 7: Robots.txt Rule Matching
 *
 * For any set of robots.txt rules and any URL, the `isAllowed` function SHALL
 * return `false` if and only if the URL matches a Disallow pattern for the
 * "SyncAgent-KnowledgeBase/1.0" user-agent (or the wildcard agent as fallback)
 * and is not overridden by a more specific Allow pattern.
 *
 * **Validates: Requirements 4.3**
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { RobotsRules, parseRobotsTxt } from "@/lib/services/crawler/robots-parser";

describe("Feature: kb-site-crawler, Property 7: Robots.txt Rule Matching", () => {
  /**
   * Generator for valid path segments (alphanumeric with hyphens/underscores).
   */
  const pathSegment = fc
    .string({ minLength: 1, maxLength: 12, unit: "grapheme" })
    .map((s) => s.replace(/[^a-z0-9\-_]/gi, "a"))
    .filter((s) => s.length >= 1);

  /**
   * Generator for a path prefix like "/foo/bar"
   */
  const pathPrefix = fc
    .array(pathSegment, { minLength: 1, maxLength: 4 })
    .map((segments) => "/" + segments.join("/"));

  /**
   * Generator for a suffix to append after a prefix (to create URLs that start with the prefix).
   */
  const pathSuffix = fc
    .array(pathSegment, { minLength: 0, maxLength: 3 })
    .map((segments) => (segments.length > 0 ? "/" + segments.join("/") : ""));

  /**
   * Generator for a different path segment that won't collide with the disallow prefix.
   */
  const differentFirstSegment = fc
    .string({ minLength: 1, maxLength: 8, unit: "grapheme" })
    .map((s) => "other-" + s.replace(/[^a-z0-9]/gi, "x"));

  it("URLs matching a Disallow prefix pattern are blocked", () => {
    fc.assert(
      fc.property(
        pathPrefix,
        pathSuffix,
        (disallowPrefix, suffix) => {
          // Build robots.txt with a Disallow rule for the prefix
          const robotsTxt = `User-agent: *\nDisallow: ${disallowPrefix}/`;
          const blocks = parseRobotsTxt(robotsTxt);
          const rules = new RobotsRules(blocks);

          // A URL whose path starts with the disallowed prefix should be blocked
          const blockedUrl = `https://example.com${disallowPrefix}/${suffix.replace(/^\//, "")}`;
          expect(rules.isAllowed(blockedUrl)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("URLs not matching any Disallow pattern are allowed", () => {
    fc.assert(
      fc.property(
        pathPrefix,
        differentFirstSegment,
        pathSuffix,
        (disallowPrefix, differentSegment, suffix) => {
          // Build robots.txt with a Disallow rule for the prefix
          const robotsTxt = `User-agent: *\nDisallow: ${disallowPrefix}/`;
          const blocks = parseRobotsTxt(robotsTxt);
          const rules = new RobotsRules(blocks);

          // A URL with a completely different path should be allowed
          const allowedUrl = `https://example.com/${differentSegment}${suffix}`;

          // Only assert if the allowed URL path doesn't accidentally start with the disallow prefix
          const urlPath = new URL(allowedUrl).pathname;
          if (!urlPath.startsWith(disallowPrefix + "/") && urlPath !== disallowPrefix) {
            expect(rules.isAllowed(allowedUrl)).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("RobotsRules.allowAll() always returns true for any URL", () => {
    fc.assert(
      fc.property(
        pathPrefix,
        pathSuffix,
        (prefix, suffix) => {
          const rules = RobotsRules.allowAll();
          const url = `https://example.com${prefix}${suffix}`;
          expect(rules.isAllowed(url)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("agent-specific Disallow rules block URLs for that agent", () => {
    fc.assert(
      fc.property(
        pathPrefix,
        pathSuffix,
        (disallowPrefix, suffix) => {
          // Build robots.txt with agent-specific rules
          const robotsTxt = [
            "User-agent: SyncAgent-KnowledgeBase/1.0",
            `Disallow: ${disallowPrefix}/`,
          ].join("\n");
          const blocks = parseRobotsTxt(robotsTxt);
          const rules = new RobotsRules(blocks);

          const blockedUrl = `https://example.com${disallowPrefix}/${suffix.replace(/^\//, "")}`;
          expect(rules.isAllowed(blockedUrl, "SyncAgent-KnowledgeBase/1.0")).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("a more specific Allow pattern overrides a Disallow pattern", () => {
    fc.assert(
      fc.property(
        pathPrefix,
        pathSegment,
        (disallowPrefix, allowedSegment) => {
          // Disallow the prefix but Allow a more specific sub-path
          const allowPath = `${disallowPrefix}/${allowedSegment}`;
          const robotsTxt = [
            "User-agent: *",
            `Disallow: ${disallowPrefix}/`,
            `Allow: ${allowPath}`,
          ].join("\n");
          const blocks = parseRobotsTxt(robotsTxt);
          const rules = new RobotsRules(blocks);

          // The more specific Allow path should be allowed (longer pattern wins)
          const allowedUrl = `https://example.com${allowPath}`;
          expect(rules.isAllowed(allowedUrl)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("empty Disallow pattern does not block any URL", () => {
    fc.assert(
      fc.property(
        pathPrefix,
        pathSuffix,
        (prefix, suffix) => {
          // An empty Disallow means allow all
          const robotsTxt = "User-agent: *\nDisallow:";
          const blocks = parseRobotsTxt(robotsTxt);
          const rules = new RobotsRules(blocks);

          const url = `https://example.com${prefix}${suffix}`;
          expect(rules.isAllowed(url)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});
