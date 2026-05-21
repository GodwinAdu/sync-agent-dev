/**
 * Link Extractor for the KB Site Crawler.
 *
 * Parses HTML content and extracts all href values from anchor elements.
 * Filters out non-HTTP schemes (javascript:, mailto:, tel:) and resolves
 * relative URLs against the page's base URL.
 *
 * Validates: Requirements 2.1
 */

import { parse } from "node-html-parser";

export interface ILinkExtractor {
  /** Extract all valid links from HTML content, resolved against the base URL */
  extractLinks(html: string, baseUrl: string): string[];
}

/** Schemes to exclude from extracted links */
const EXCLUDED_SCHEMES = ["javascript:", "mailto:", "tel:"];

export class LinkExtractor implements ILinkExtractor {
  /**
   * Extract all hyperlinks from anchor elements in the given HTML.
   *
   * Steps:
   * 1. Parse the HTML document
   * 2. Find all <a> elements with href attributes
   * 3. Filter out excluded schemes (javascript:, mailto:, tel:)
   * 4. Resolve relative URLs against the base URL
   * 5. Return the list of resolved absolute URLs
   */
  extractLinks(html: string, baseUrl: string): string[] {
    const root = parse(html);
    const anchors = root.querySelectorAll("a");
    const links: string[] = [];

    for (const anchor of anchors) {
      const href = anchor.getAttribute("href");

      if (href == null || href.trim() === "") {
        continue;
      }

      const trimmedHref = href.trim();

      // Skip excluded schemes
      if (isExcludedScheme(trimmedHref)) {
        continue;
      }

      // Resolve relative URLs against the base URL
      try {
        const resolved = new URL(trimmedHref, baseUrl);
        links.push(resolved.href);
      } catch {
        // Skip malformed URLs that cannot be resolved
        continue;
      }
    }

    return links;
  }
}

/**
 * Check if a href value starts with an excluded scheme.
 */
function isExcludedScheme(href: string): boolean {
  const lower = href.toLowerCase();
  return EXCLUDED_SCHEMES.some((scheme) => lower.startsWith(scheme));
}
