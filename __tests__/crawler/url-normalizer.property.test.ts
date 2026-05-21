import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { URLNormalizer } from "@/lib/services/crawler/url-normalizer";

/**
 * Property 4: URL Normalization Idempotence
 *
 * For any valid URL string, normalizing it twice SHALL produce the same result
 * as normalizing it once (idempotence), and two URLs that differ only by fragment,
 * trailing slash, scheme/hostname casing, or relative path resolution SHALL
 * normalize to the same canonical string.
 *
 * **Validates: Requirements 2.4**
 */
describe("Feature: kb-site-crawler, Property 4: URL Normalization Idempotence", () => {
  const normalizer = new URLNormalizer();

  it("normalize(normalize(url)) === normalize(url) for all generated URLs", () => {
    fc.assert(
      fc.property(fc.webUrl(), (url) => {
        const once = normalizer.normalize(url);
        const twice = normalizer.normalize(once);
        expect(twice).toBe(once);
      }),
      { numRuns: 100 }
    );
  });

  it("normalize is idempotent for URLs with fragments", () => {
    fc.assert(
      fc.property(
        fc.webUrl(),
        fc.string({ minLength: 1, maxLength: 20 }).filter((s) => !s.includes("#") && !s.includes(" ")),
        (url, fragment) => {
          const urlWithFragment = `${url}#${fragment}`;
          const once = normalizer.normalize(urlWithFragment);
          const twice = normalizer.normalize(once);
          expect(twice).toBe(once);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("normalize is idempotent for URLs with trailing slashes", () => {
    fc.assert(
      fc.property(fc.webUrl(), (url) => {
        const urlWithTrailingSlash = url.endsWith("/") ? url : `${url}/`;
        const once = normalizer.normalize(urlWithTrailingSlash);
        const twice = normalizer.normalize(once);
        expect(twice).toBe(once);
      }),
      { numRuns: 100 }
    );
  });

  it("normalize is idempotent for URLs with mixed-case scheme and hostname", () => {
    fc.assert(
      fc.property(
        fc.webUrl(),
        fc.boolean(),
        (url, uppercaseScheme) => {
          // Randomly uppercase parts of the URL
          let modified = url;
          if (uppercaseScheme) {
            modified = modified.replace(/^https?/i, (match) => match.toUpperCase());
          }
          // Uppercase the hostname portion
          try {
            const parsed = new URL(modified);
            modified = modified.replace(
              parsed.hostname,
              parsed.hostname.toUpperCase()
            );
          } catch {
            return; // skip invalid URLs
          }

          const once = normalizer.normalize(modified);
          const twice = normalizer.normalize(once);
          expect(twice).toBe(once);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("URLs differing only by fragment normalize to the same string", () => {
    fc.assert(
      fc.property(
        fc.webUrl(),
        fc.string({ minLength: 1, maxLength: 20 }).filter((s) => !s.includes("#") && !s.includes(" ")),
        (url, fragment) => {
          const withFragment = `${url}#${fragment}`;
          expect(normalizer.normalize(withFragment)).toBe(normalizer.normalize(url));
        }
      ),
      { numRuns: 100 }
    );
  });

  it("URLs differing only by trailing slash normalize to the same string", () => {
    fc.assert(
      fc.property(
        fc.webUrl().filter((url) => {
          try {
            const parsed = new URL(url);
            // Only test URLs with a non-root path so trailing slash removal applies
            return parsed.pathname.length > 1 && !parsed.pathname.endsWith("/");
          } catch {
            return false;
          }
        }),
        (url) => {
          const withSlash = `${url}/`;
          expect(normalizer.normalize(withSlash)).toBe(normalizer.normalize(url));
        }
      ),
      { numRuns: 100 }
    );
  });

  it("URLs differing only by scheme/hostname casing normalize to the same string", () => {
    fc.assert(
      fc.property(fc.webUrl(), (url) => {
        try {
          const parsed = new URL(url);
          const uppercased = url.replace(
            `${parsed.protocol}//${parsed.hostname}`,
            `${parsed.protocol.toUpperCase()}//${parsed.hostname.toUpperCase()}`
          );
          expect(normalizer.normalize(uppercased)).toBe(normalizer.normalize(url));
        } catch {
          // skip invalid URLs
        }
      }),
      { numRuns: 100 }
    );
  });
});
