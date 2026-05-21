import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { LinkExtractor } from "@/lib/services/crawler/link-extractor";

/**
 * Property 1: Link Extraction Completeness
 *
 * For any valid HTML document containing anchor elements with href attributes,
 * the link extraction function SHALL return all href values from those anchor
 * elements with valid HTTP/HTTPS URLs and no values from non-anchor elements.
 *
 * **Validates: Requirements 2.1**
 */
describe("Feature: kb-site-crawler, Property 1: Link Extraction Completeness", () => {
  const extractor = new LinkExtractor();
  const baseUrl = "https://example.com/docs/";

  /**
   * Generator for valid path segments (alphanumeric with hyphens)
   */
  const pathSegment = fc
    .stringMatching(/^[a-z0-9][a-z0-9\-_]{0,10}[a-z0-9]$/)
    .filter((s) => s.length >= 2);

  /**
   * Generator for valid absolute HTTP/HTTPS URLs constructed from random path segments
   */
  const validHttpUrl = fc
    .tuple(
      fc.constantFrom("http", "https"),
      fc.stringMatching(/^[a-z]{3,10}$/),
      fc.constantFrom(".com", ".org", ".net", ".io"),
      fc.array(pathSegment, { minLength: 0, maxLength: 4 })
    )
    .map(([scheme, host, tld, segments]) => {
      const path = segments.length > 0 ? "/" + segments.join("/") : "";
      return `${scheme}://${host}${tld}${path}`;
    });

  /**
   * Generator for excluded scheme URLs (javascript:, mailto:, tel:)
   */
  const excludedSchemeUrl = fc.oneof(
    fc
      .stringMatching(/^[a-z]{1,15}$/)
      .map((s) => `javascript:${s}`),
    fc
      .tuple(
        fc.stringMatching(/^[a-z]{2,8}$/),
        fc.stringMatching(/^[a-z]{2,8}$/),
        fc.constantFrom(".com", ".org", ".net")
      )
      .map(([user, domain, tld]) => `mailto:${user}@${domain}${tld}`),
    fc
      .stringMatching(/^[0-9]{5,12}$/)
      .map((s) => `tel:+${s}`)
  );

  /**
   * Helper to wrap a URL in an anchor tag
   */
  function makeAnchor(href: string, text: string = "Link"): string {
    return `<a href="${href}">${text}</a>`;
  }

  /**
   * Helper to build an HTML document from a body content string
   */
  function wrapHtml(body: string): string {
    return `<html><head><title>Test</title></head><body>${body}</body></html>`;
  }

  it("every generated HTTP/HTTPS URL in an anchor element appears in the extracted links", () => {
    fc.assert(
      fc.property(
        fc.array(validHttpUrl, { minLength: 1, maxLength: 10 }),
        (urls) => {
          const anchors = urls.map((url, i) => makeAnchor(url, `Link ${i}`));
          const html = wrapHtml(anchors.join("\n"));

          const extracted = extractor.extractLinks(html, baseUrl);

          // Every generated URL must appear in the extracted links
          for (const url of urls) {
            // The extractor resolves URLs, so we compare against the resolved form
            const resolved = new URL(url, baseUrl).href;
            expect(extracted).toContain(resolved);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("javascript:, mailto:, and tel: links are never present in the extracted result", () => {
    fc.assert(
      fc.property(
        fc.array(excludedSchemeUrl, { minLength: 1, maxLength: 5 }),
        fc.array(validHttpUrl, { minLength: 0, maxLength: 5 }),
        (excludedUrls, validUrls) => {
          const allAnchors = [
            ...excludedUrls.map((url, i) => makeAnchor(url, `Excluded ${i}`)),
            ...validUrls.map((url, i) => makeAnchor(url, `Valid ${i}`)),
          ];
          const html = wrapHtml(allAnchors.join("\n"));

          const extracted = extractor.extractLinks(html, baseUrl);

          // No extracted link should start with an excluded scheme
          for (const link of extracted) {
            const lower = link.toLowerCase();
            expect(lower.startsWith("javascript:")).toBe(false);
            expect(lower.startsWith("mailto:")).toBe(false);
            expect(lower.startsWith("tel:")).toBe(false);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("links in non-anchor elements are not extracted", () => {
    fc.assert(
      fc.property(validHttpUrl, (url) => {
        // Put the URL in non-anchor elements only
        const html = wrapHtml(`
          <link href="${url}" rel="stylesheet">
          <script src="${url}"></script>
          <img src="${url}">
          <div data-href="${url}">Content</div>
        `);

        const extracted = extractor.extractLinks(html, baseUrl);

        // None of these should appear since they're not in <a> elements
        expect(extracted).toEqual([]);
      }),
      { numRuns: 100 }
    );
  });

  it("extraction result count matches the number of valid HTTP/HTTPS anchor hrefs", () => {
    fc.assert(
      fc.property(
        fc.array(validHttpUrl, { minLength: 1, maxLength: 8 }),
        fc.array(excludedSchemeUrl, { minLength: 0, maxLength: 4 }),
        (validUrls, excludedUrls) => {
          const anchors = [
            ...validUrls.map((url, i) => makeAnchor(url, `Valid ${i}`)),
            ...excludedUrls.map((url, i) => makeAnchor(url, `Excluded ${i}`)),
          ];
          const html = wrapHtml(anchors.join("\n"));

          const extracted = extractor.extractLinks(html, baseUrl);

          // The number of extracted links should equal the number of valid URLs
          expect(extracted.length).toBe(validUrls.length);
        }
      ),
      { numRuns: 100 }
    );
  });
});
