import CrawlJob from "@/lib/models/crawl-job";
import { ICrawlPageResult } from "@/lib/models/crawl-job";
import { hasChanged } from "./fingerprint";

/**
 * A map of URL → page result from a previous crawl job,
 * used for fingerprint comparison during incremental re-crawls.
 */
export type PreviousResultsMap = Map<string, ICrawlPageResult>;

/**
 * The action to take for a page during an incremental re-crawl.
 * - "skip": page content unchanged, retain existing chunks
 * - "re-ingest": page content changed or fingerprint missing/corrupted, delete old chunks and re-ingest
 * - "new": page was not present in the previous crawl, ingest as new document
 */
export type PageAction = "skip" | "re-ingest" | "new";

/**
 * Represents a page that was in the previous crawl but returned 404 or is
 * no longer reachable, requiring cleanup of its document entry and chunks.
 */
export interface RemovedPage {
  url: string;
  documentId?: string;
  fingerprint?: string;
}

/**
 * Load page results from a previous crawl job and return them as a
 * URL-keyed map for efficient lookup during the current crawl.
 *
 * Only includes pages that were successfully crawled (status === "success").
 *
 * @param previousJobId - The ID of the previous crawl job
 * @returns A map of URL → ICrawlPageResult for successful pages, or an empty map if the job is not found
 */
export async function loadPreviousResults(
  previousJobId: string
): Promise<PreviousResultsMap> {
  const previousJob = await CrawlJob.findById(previousJobId).lean();

  if (!previousJob) {
    return new Map();
  }

  const resultsMap: PreviousResultsMap = new Map();

  for (const result of previousJob.pageResults) {
    if (result.status === "success") {
      resultsMap.set(result.url, result);
    }
  }

  return resultsMap;
}

/**
 * Determine what action to take for a page during an incremental re-crawl
 * based on fingerprint comparison against the previous crawl results.
 *
 * Logic:
 * - If the URL was not in the previous crawl → "new"
 * - If the previous result has no fingerprint (missing/corrupted) → "re-ingest" (Req 8.7)
 * - If the new fingerprint matches the stored fingerprint → "skip" (Req 8.2)
 * - If the fingerprints differ → "re-ingest" (Req 8.3)
 *
 * @param url - The URL of the page being evaluated
 * @param newFingerprint - The fingerprint computed from the freshly fetched content
 * @param previousResults - Map of previous crawl results keyed by URL
 * @returns The action to take: "skip", "re-ingest", or "new"
 */
export function determinePageAction(
  url: string,
  newFingerprint: string,
  previousResults: PreviousResultsMap
): PageAction {
  const previousResult = previousResults.get(url);

  // Page not in previous crawl — it's new (Req 8.6)
  if (!previousResult) {
    return "new";
  }

  const storedFingerprint = previousResult.fingerprint;

  // Missing or corrupted fingerprint — treat as changed (Req 8.7)
  if (!storedFingerprint || storedFingerprint.trim() === "") {
    return "re-ingest";
  }

  // Compare fingerprints using the hasChanged utility
  if (hasChanged(newFingerprint, storedFingerprint)) {
    // Content changed — re-ingest (Req 8.3)
    return "re-ingest";
  }

  // Content unchanged — skip (Req 8.2)
  return "skip";
}

/**
 * Identify pages from the previous crawl that returned 404 in the current crawl
 * or are no longer present, requiring cleanup of their document entries and chunks.
 *
 * A page is considered "removed" if:
 * - It existed in the previous crawl (status "success")
 * - In the current crawl, it either returned a 404 (status "failed" with errorType containing "404")
 *   or was not encountered at all during the current crawl
 *
 * @param previousResults - Map of previous crawl results (successful pages only)
 * @param currentResults - Array of page results from the current crawl
 * @returns Array of removed pages that need document/chunk cleanup
 */
export function handleRemovedPages(
  previousResults: PreviousResultsMap,
  currentResults: ICrawlPageResult[]
): RemovedPage[] {
  const removedPages: RemovedPage[] = [];

  // Build a set of current URLs that returned 404
  const current404Urls = new Set<string>();
  for (const result of currentResults) {
    if (
      result.status === "failed" &&
      result.errorType &&
      (result.errorType === "HTTP_404" ||
        result.errorType.includes("404"))
    ) {
      current404Urls.add(result.url);
    }
  }

  // Check each previously successful page
  for (const [url, previousResult] of previousResults) {
    if (current404Urls.has(url)) {
      // Page returned 404 — needs cleanup (Req 8.4)
      removedPages.push({
        url,
        documentId: previousResult.documentId,
        fingerprint: previousResult.fingerprint,
      });
    }
  }

  return removedPages;
}
