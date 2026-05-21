/**
 * URL Normalizer for the KB Site Crawler.
 *
 * Normalizes URLs to a canonical form by:
 * - Removing fragments (#...)
 * - Removing trailing slashes (except for root path "/")
 * - Lowercasing scheme and hostname
 * - Resolving relative paths against a base URL
 *
 * Validates: Requirements 2.4
 */

export interface IURLNormalizer {
  /** Normalize a URL to its canonical form */
  normalize(url: string, baseUrl?: string): string;
  /** Check if two URLs are equivalent after normalization */
  areEquivalent(url1: string, url2: string): boolean;
}

export class URLNormalizer implements IURLNormalizer {
  /**
   * Normalize a URL to its canonical form.
   *
   * Steps:
   * 1. Resolve relative URLs against the base URL (if provided)
   * 2. Lowercase the scheme and hostname
   * 3. Remove the fragment (hash)
   * 4. Remove trailing slashes from the path (unless path is "/")
   * 5. Resolve path segments (e.g., /a/../b → /b)
   */
  normalize(url: string, baseUrl?: string): string {
    let parsed: URL;

    try {
      if (baseUrl) {
        parsed = new URL(url, baseUrl);
      } else {
        parsed = new URL(url);
      }
    } catch {
      // If the URL is invalid, return it as-is
      return url;
    }

    // Lowercase scheme and hostname (URL constructor already lowercases these,
    // but we ensure it explicitly)
    const scheme = parsed.protocol.toLowerCase();
    const hostname = parsed.hostname.toLowerCase();

    // Remove fragment
    parsed.hash = "";

    // Resolve the path (URL constructor handles ../ and ./ resolution)
    let path = parsed.pathname;

    // Remove all trailing slashes unless the path is just "/"
    while (path.length > 1 && path.endsWith("/")) {
      path = path.slice(0, -1);
    }

    // Reconstruct the URL
    const port = parsed.port ? `:${parsed.port}` : "";
    const search = parsed.search; // preserve query string

    return `${scheme}//${hostname}${port}${path}${search}`;
  }

  /**
   * Check if two URLs are equivalent after normalization.
   */
  areEquivalent(url1: string, url2: string): boolean {
    return this.normalize(url1) === this.normalize(url2);
  }
}
