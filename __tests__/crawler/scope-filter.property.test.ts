import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { ScopeFilter } from "@/lib/services/crawler/scope-filter";

/**
 * Property 2: URL Scope Filtering
 *
 * For any discovered URL and root URL, the scope filter SHALL return `true`
 * if and only if the discovered URL shares the exact same hostname
 * (case-insensitive) and its path starts with the root URL's path prefix.
 *
 * **Validates: Requirements 2.2**
 */
describe("Feature: kb-site-crawler, Property 2: URL Scope Filtering", () => {
  const filter = new ScopeFilter();

  /**
   * Generator for a valid hostname (lowercase, simple segments).
   */
  const hostnameArb = fc
    .tuple(
      fc.stringMatching(/^[a-z][a-z0-9]{0,9}$/),
      fc.stringMatching(/^[a-z]{2,5}$/)
    )
    .map(([name, tld]) => `${name}.${tld}`);

  /**
   * Generator for a path segment (alphanumeric, hyphens).
   */
  const pathSegmentArb = fc.stringMatching(/^[a-z0-9][a-z0-9\-]{0,10}$/);

  /**
   * Generator for a path prefix (1-4 segments joined by /).
   */
  const pathPrefixArb = fc
    .array(pathSegmentArb, { minLength: 1, maxLength: 4 })
    .map((segments) => "/" + segments.join("/") + "/");

  /**
   * Generator for additional path segments appended after the prefix.
   */
  const suffixPathArb = fc
    .array(pathSegmentArb, { minLength: 0, maxLength: 3 })
    .map((segments) => (segments.length > 0 ? segments.join("/") : ""));

  it("a URL with the same hostname and path starting with root path prefix is always in scope", () => {
    fc.assert(
      fc.property(
        hostnameArb,
        pathPrefixArb,
        suffixPathArb,
        (hostname, rootPath, suffix) => {
          const rootUrl = `https://${hostname}${rootPath}`;
          const discoveredUrl = `https://${hostname}${rootPath}${suffix}`;

          expect(filter.isInScope(discoveredUrl, rootUrl)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("a URL with a different hostname is never in scope", () => {
    fc.assert(
      fc.property(
        hostnameArb,
        hostnameArb,
        pathPrefixArb,
        suffixPathArb,
        (hostname1, hostname2, rootPath, suffix) => {
          // Ensure hostnames are actually different
          fc.pre(hostname1 !== hostname2);

          const rootUrl = `https://${hostname1}${rootPath}`;
          const discoveredUrl = `https://${hostname2}${rootPath}${suffix}`;

          expect(filter.isInScope(discoveredUrl, rootUrl)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("hostname comparison is case-insensitive (mixed case same host is in scope)", () => {
    fc.assert(
      fc.property(
        hostnameArb,
        pathPrefixArb,
        suffixPathArb,
        (hostname, rootPath, suffix) => {
          const rootUrl = `https://${hostname}${rootPath}`;
          // Uppercase the hostname in the discovered URL
          const discoveredUrl = `https://${hostname.toUpperCase()}${rootPath}${suffix}`;

          expect(filter.isInScope(discoveredUrl, rootUrl)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("the root URL itself is always in scope", () => {
    fc.assert(
      fc.property(hostnameArb, pathPrefixArb, (hostname, rootPath) => {
        const rootUrl = `https://${hostname}${rootPath}`;

        expect(filter.isInScope(rootUrl, rootUrl)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it("a URL whose path does not start with the root path prefix is out of scope", () => {
    fc.assert(
      fc.property(
        hostnameArb,
        pathPrefixArb,
        pathSegmentArb,
        suffixPathArb,
        (hostname, rootPath, divergentSegment, suffix) => {
          // Build a path that diverges from the root prefix
          // Use a completely different first segment to ensure it doesn't match
          const differentPath = `/other-${divergentSegment}/${suffix}`;

          const rootUrl = `https://${hostname}${rootPath}`;
          const discoveredUrl = `https://${hostname}${differentPath}`;

          // Only assert if the different path truly doesn't start with rootPath
          fc.pre(!differentPath.startsWith(rootPath));

          expect(filter.isInScope(discoveredUrl, rootUrl)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });
});
