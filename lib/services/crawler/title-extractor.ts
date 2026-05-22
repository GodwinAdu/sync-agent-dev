/**
 * Title Extractor for the KB Site Crawler.
 *
 * Extracts the page title from HTML content by finding the first <title> element.
 * Truncates the title to a maximum of 200 characters.
 * Falls back to the page URL if no title is found or the title is empty.
 *
 * Validates: Requirements 6.2, 6.3
 */

import { parse } from "node-html-parser";

/** Maximum length for extracted titles */
const MAX_TITLE_LENGTH = 200;

export interface ITitleExtractor {
  /** Extract the page title from HTML content, falling back to the URL */
  extractTitle(html: string, pageUrl: string): string;
}

export class TitleExtractor implements ITitleExtractor {
  /**
   * Extract the page title from the given HTML.
   *
   * Steps:
   * 1. Parse the HTML document
   * 2. Try <title> element first
   * 3. If <title> is generic (same as site name), try <h1> instead
   * 4. If still no good title, use the URL path as a readable title
   * 5. Truncate to 200 characters
   */
  extractTitle(html: string, pageUrl: string): string {
    const root = parse(html);

    // Try <title> element
    const titleElement = root.querySelector("title");
    const titleText = titleElement?.textContent?.trim() || "";

    // Try <h1> element — often more specific than <title> for inner pages
    const h1Element = root.querySelector("h1");
    const h1Text = h1Element?.textContent?.trim() || "";

    // Try og:title meta tag
    const ogTitle = root.querySelector('meta[property="og:title"]');
    const ogTitleText = ogTitle?.getAttribute("content")?.trim() || "";

    // Decision logic:
    // 1. If h1 exists and is different from <title>, prefer h1 (it's page-specific)
    // 2. If og:title exists and is different from <title>, use it
    // 3. If <title> contains a separator (| or — or -), use the part before it
    // 4. Fall back to URL path as readable title

    let bestTitle = "";

    // Prefer h1 if it's meaningful and different from the site-wide title
    if (h1Text && h1Text.length > 2 && h1Text !== titleText) {
      bestTitle = h1Text;
    } else if (ogTitleText && ogTitleText !== titleText) {
      bestTitle = ogTitleText;
    } else if (titleText) {
      // Try to extract the page-specific part from title (before separator)
      const separators = [" | ", " — ", " - ", " · "];
      for (const sep of separators) {
        if (titleText.includes(sep)) {
          const parts = titleText.split(sep);
          // Use the first part if it's not just the site name
          if (parts[0].trim().length > 2) {
            bestTitle = parts[0].trim();
            break;
          }
        }
      }
      if (!bestTitle) {
        bestTitle = titleText;
      }
    }

    // If we still have no title or it's empty, derive from URL
    if (!bestTitle || bestTitle.length < 2) {
      bestTitle = this.titleFromUrl(pageUrl);
    }

    // Truncate
    if (bestTitle.length > MAX_TITLE_LENGTH) {
      return bestTitle.slice(0, MAX_TITLE_LENGTH);
    }

    return bestTitle;
  }

  /**
   * Generate a readable title from a URL path.
   * e.g., "/docs/getting-started" → "Docs - Getting Started"
   */
  private titleFromUrl(url: string): string {
    try {
      const parsed = new URL(url);
      const path = parsed.pathname;

      if (path === "/" || path === "") {
        return parsed.hostname;
      }

      // Split path, remove empty segments, capitalize each
      const segments = path.split("/").filter(Boolean);
      const readable = segments.map(seg =>
        seg.replace(/[-_]/g, " ").replace(/\b\w/g, c => c.toUpperCase())
      );

      return readable.join(" - ");
    } catch {
      return url;
    }
  }
}
