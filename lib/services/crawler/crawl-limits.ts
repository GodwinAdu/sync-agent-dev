/**
 * Crawl limits enforcement helpers.
 *
 * These functions check whether a crawl job should stop fetching pages
 * based on configured maxPages and maxDepth limits.
 *
 * Requirements: 3.1, 3.2, 3.3
 */

export type CrawlStopReason = "limit-reached" | null;

/**
 * Returns true when the number of pages processed has reached the configured maxPages limit.
 * When this returns true, the crawler should stop fetching and discard remaining queue.
 *
 * Requirement 3.1: WHEN the number of successfully fetched pages reaches the configured
 * Max_Pages limit, THE Crawler SHALL stop fetching additional pages and discard any
 * remaining URLs in the crawl queue.
 *
 * @param pagesProcessed - Number of pages successfully fetched so far
 * @param maxPages - The configured maximum pages limit
 * @returns true if the page limit has been reached
 */
export function hasReachedPageLimit(pagesProcessed: number, maxPages: number): boolean {
  return pagesProcessed >= maxPages;
}

/**
 * Returns true when the current depth is at or beyond the configured maxDepth limit.
 * When this returns true, the crawler should not follow links discovered at this depth.
 *
 * Requirement 3.2: THE Crawler SHALL treat the Root_URL as depth 0 and SHALL stop
 * following links discovered at or beyond the configured Max_Depth level from the Root_URL.
 *
 * @param currentDepth - The depth of the current page being processed
 * @param maxDepth - The configured maximum depth limit
 * @returns true if the depth limit has been reached (should not follow links from this page)
 */
export function hasReachedDepthLimit(currentDepth: number, maxDepth: number): boolean {
  return currentDepth >= maxDepth;
}

/**
 * Returns true when the crawl should stop entirely (no more pages should be fetched).
 * This is equivalent to hasReachedPageLimit — when maxPages is hit, crawling stops.
 *
 * Requirement 3.1: Stop fetching when pagesProcessed reaches maxPages.
 * Requirement 3.3: WHEN the Max_Pages limit is reached before all discovered pages
 * are fetched, THE Crawl_Job SHALL complete with a status of "limit-reached".
 *
 * @param pagesProcessed - Number of pages successfully fetched so far
 * @param maxPages - The configured maximum pages limit
 * @returns true if crawling should stop
 */
export function shouldStopCrawling(pagesProcessed: number, maxPages: number): boolean {
  return pagesProcessed >= maxPages;
}

/**
 * Determines the final status when crawling stops due to limits.
 * Returns "limit-reached" if the page limit was hit before the queue was exhausted,
 * or null if crawling completed normally (queue exhausted).
 *
 * Requirement 3.3: WHEN the Max_Pages limit is reached before all discovered pages
 * are fetched, THE Crawl_Job SHALL complete with a status of "limit-reached"
 * indicating which limit was hit.
 *
 * @param pagesProcessed - Number of pages successfully fetched
 * @param maxPages - The configured maximum pages limit
 * @param queueEmpty - Whether the crawl queue is empty (all URLs processed)
 * @returns "limit-reached" if stopped due to page limit, null if completed normally
 */
export function determineCrawlStopStatus(
  pagesProcessed: number,
  maxPages: number,
  queueEmpty: boolean
): CrawlStopReason {
  if (hasReachedPageLimit(pagesProcessed, maxPages) && !queueEmpty) {
    return "limit-reached";
  }
  return null;
}
