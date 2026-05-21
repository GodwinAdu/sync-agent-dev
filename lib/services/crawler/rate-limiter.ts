/**
 * Rate limiter for the site crawler.
 *
 * Enforces minimum delay between consecutive HTTP requests to the same domain.
 * Respects Crawl-delay directives from robots.txt and backs off on 429 responses.
 *
 * Requirements: 5.1, 5.2, 5.3
 */

export interface IRateLimiter {
  /** Wait until it's safe to make the next request to the given domain */
  waitForSlot(domain: string): Promise<void>;
  /** Set the delay for a specific domain (from robots.txt or 429 response) */
  setDelay(domain: string, delayMs: number): void;
  /** Get the current resolved delay for a domain */
  getDelay(domain: string): number;
}

const DEFAULT_DELAY_MS = 1000;
const MIN_DELAY_MS = 1000;
const MAX_DELAY_MS = 60000;

/**
 * Clamp a delay value to the allowed range [MIN_DELAY_MS, MAX_DELAY_MS].
 */
function clampDelay(delayMs: number): number {
  if (delayMs < MIN_DELAY_MS) return MIN_DELAY_MS;
  if (delayMs > MAX_DELAY_MS) return MAX_DELAY_MS;
  return delayMs;
}

export class RateLimiter implements IRateLimiter {
  /** Per-domain configured delay in milliseconds */
  private delays: Map<string, number> = new Map();
  /** Per-domain timestamp of the last request */
  private lastRequestTime: Map<string, number> = new Map();

  /**
   * Wait until it's safe to make the next request to the given domain.
   * Resolves after the required delay has elapsed since the last request.
   */
  async waitForSlot(domain: string): Promise<void> {
    const delay = this.getDelay(domain);
    const lastTime = this.lastRequestTime.get(domain);

    if (lastTime !== undefined) {
      const elapsed = Date.now() - lastTime;
      const remaining = delay - elapsed;

      if (remaining > 0) {
        await new Promise<void>((resolve) => setTimeout(resolve, remaining));
      }
    }

    this.lastRequestTime.set(domain, Date.now());
  }

  /**
   * Set the delay for a specific domain.
   * The value is clamped to [1000ms, 60000ms].
   *
   * Typically called with:
   * - Crawl-delay from robots.txt (converted to ms): values between 1-60s are respected
   * - Backoff from 429 responses
   */
  setDelay(domain: string, delayMs: number): void {
    this.delays.set(domain, clampDelay(delayMs));
  }

  /**
   * Get the current resolved delay for a domain.
   * Returns the configured delay if set, otherwise the default (1000ms).
   */
  getDelay(domain: string): number {
    return this.delays.get(domain) ?? DEFAULT_DELAY_MS;
  }
}
