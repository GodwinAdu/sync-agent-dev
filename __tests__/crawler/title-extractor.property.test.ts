/**
 * Property 9: HTML Title Extraction
 *
 * For any HTML document, the title extraction function SHALL return the text
 * content of the first <title> element truncated to 200 characters. If no
 * <title> element exists or it is empty, the function SHALL return the page URL.
 *
 * **Validates: Requirements 6.2, 6.3**
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { TitleExtractor } from "@/lib/services/crawler/title-extractor";

const extractor = new TitleExtractor();

/**
 * Generate plain text strings safe for use inside HTML title elements.
 * Excludes characters that would be interpreted as HTML markup (< > &).
 */
function safeTextArb(opts: { minLength: number; maxLength: number }) {
  return fc
    .string({ minLength: opts.minLength, maxLength: opts.maxLength })
    .map((s) => s.replace(/[<>&]/g, "x"));
}

describe("Feature: kb-site-crawler, Property 9: HTML Title Extraction", () => {
  it("extracted title is always <= 200 characters", () => {
    fc.assert(
      fc.property(
        safeTextArb({ minLength: 1, maxLength: 500 }),
        fc.webUrl(),
        (titleContent, pageUrl) => {
          const html = `<html><head><title>${titleContent}</title></head><body></body></html>`;
          const result = extractor.extractTitle(html, pageUrl);
          expect(result.length).toBeLessThanOrEqual(200);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("when a title element exists with non-whitespace content, the result is never the fallback URL", () => {
    fc.assert(
      fc.property(
        safeTextArb({ minLength: 1, maxLength: 300 }).filter(
          (s) => s.trim().length > 0
        ),
        fc.webUrl(),
        (titleContent, pageUrl) => {
          const html = `<html><head><title>${titleContent}</title></head><body></body></html>`;
          const result = extractor.extractTitle(html, pageUrl);
          expect(result).not.toBe(pageUrl);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("when no title element exists, the result equals the fallback URL", () => {
    fc.assert(
      fc.property(
        safeTextArb({ minLength: 0, maxLength: 200 }),
        fc.webUrl(),
        (bodyContent, pageUrl) => {
          const html = `<html><head></head><body>${bodyContent}</body></html>`;
          const result = extractor.extractTitle(html, pageUrl);
          expect(result).toBe(pageUrl);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("when title element is empty or whitespace-only, the result equals the fallback URL", () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant(""),
          fc
            .array(fc.constantFrom(" ", "\t", "\n", "\r"), {
              minLength: 1,
              maxLength: 20,
            })
            .map((arr) => arr.join(""))
        ),
        fc.webUrl(),
        (emptyTitle, pageUrl) => {
          const html = `<html><head><title>${emptyTitle}</title></head><body></body></html>`;
          const result = extractor.extractTitle(html, pageUrl);
          expect(result).toBe(pageUrl);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("the result is always a non-empty string", () => {
    fc.assert(
      fc.property(
        fc.oneof(
          // HTML with a title
          safeTextArb({ minLength: 0, maxLength: 300 }).map(
            (title) =>
              `<html><head><title>${title}</title></head><body></body></html>`
          ),
          // HTML without a title
          safeTextArb({ minLength: 0, maxLength: 200 }).map(
            (body) => `<html><head></head><body>${body}</body></html>`
          )
        ),
        fc.webUrl(),
        (html, pageUrl) => {
          const result = extractor.extractTitle(html, pageUrl);
          expect(typeof result).toBe("string");
          expect(result.length).toBeGreaterThan(0);
        }
      ),
      { numRuns: 100 }
    );
  });
});
