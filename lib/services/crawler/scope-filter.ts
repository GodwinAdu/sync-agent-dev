/**
 * Scope Filter — determines whether a discovered URL falls within
 * the crawl scope defined by the root URL.
 *
 * A URL is in scope when:
 * 1. It shares the exact same hostname as the root URL (case-insensitive)
 * 2. Its path starts with the root URL's path prefix
 */

export interface IScopeFilter {
  /** Determine if a URL is within the crawl scope of the root URL */
  isInScope(url: string, rootUrl: string): boolean;
}

export class ScopeFilter implements IScopeFilter {
  /**
   * Returns true if `url` shares the same hostname (case-insensitive)
   * and its path starts with the root URL's path prefix.
   *
   * Both URLs must be parseable; returns false for malformed inputs.
   */
  isInScope(url: string, rootUrl: string): boolean {
    let parsedUrl: URL;
    let parsedRoot: URL;

    try {
      parsedUrl = new URL(url);
      parsedRoot = new URL(rootUrl);
    } catch {
      return false;
    }

    // Hostname comparison is case-insensitive (URL constructor lowercases automatically)
    if (parsedUrl.hostname !== parsedRoot.hostname) {
      return false;
    }

    // Derive the path prefix from the root URL.
    // If the root path ends with '/', use it as-is as the prefix.
    // Otherwise, use the directory portion (up to and including the last '/').
    const rootPath = parsedRoot.pathname;
    const pathPrefix = rootPath.endsWith("/")
      ? rootPath
      : rootPath.substring(0, rootPath.lastIndexOf("/") + 1);

    const urlPath = parsedUrl.pathname;

    return urlPath.startsWith(pathPrefix);
  }
}
