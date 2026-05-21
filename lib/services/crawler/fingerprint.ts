import { createHash } from "crypto";

/**
 * Compute a SHA-256 fingerprint of the given text content.
 * Used for change detection during incremental re-crawls.
 *
 * @param content - The extracted text content of a page
 * @returns A hex-encoded SHA-256 hash string
 */
export function computeFingerprint(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

/**
 * Compare a newly computed fingerprint against a stored fingerprint
 * to determine if the page content has changed.
 *
 * @param newFingerprint - The fingerprint of the freshly fetched content
 * @param storedFingerprint - The fingerprint from the previous crawl (may be null/undefined)
 * @returns `true` if the content has changed (fingerprints differ or stored is unavailable)
 */
export function hasChanged(
  newFingerprint: string,
  storedFingerprint: string | null | undefined
): boolean {
  if (!storedFingerprint) {
    return true;
  }
  return newFingerprint !== storedFingerprint;
}
