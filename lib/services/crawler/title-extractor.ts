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
   * 2. Find the first <title> element
   * 3. Extract its text content and trim whitespace
   * 4. If the title is empty or no <title> element exists, return the page URL
   * 5. Truncate the title to 200 characters
   */
  extractTitle(html: string, pageUrl: string): string {
    const root = parse(html);
    const titleElement = root.querySelector("title");

    if (!titleElement) {
      return pageUrl;
    }

    const titleText = titleElement.textContent.trim();

    if (titleText === "") {
      return pageUrl;
    }

    if (titleText.length > MAX_TITLE_LENGTH) {
      return titleText.slice(0, MAX_TITLE_LENGTH);
    }

    return titleText;
  }
}
