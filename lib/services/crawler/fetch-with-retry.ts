/**
 * Fetch with retry logic for the KB Site Crawler.
 *
 * Provides retry handling for network errors, 5xx responses, and 429 rate limiting.
 * Also includes job-level abort checks and structured error recording.
 *
 * Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 5.4, 5.5
 */

import { IRateLimiter } from "./rate-limiter";

// --- Types ---

export interface PageError {
  url: string;
  type: string;
  description: string;
  timestamp: Date;
}

export interface FetchWithRetryOptions {
  /** Timeout per request in milliseconds (default: 30000) */
  timeoutMs?: number;
  /** Delay before retry in milliseconds (default: 5000) */
  retryDelayMs?: number;
  /** User-Agent header to send */
  userAgent?: string;
  /** Custom fetch function (for testing) */
  fetchFn?: typeof fetch;
  /** Custom delay function (for testing) */
  delayFn?: (ms: number) => Promise<void>;
}

export interface Handle429Options {
  /** Maximum pause duration in milliseconds (default: 300000) */
  maxPauseMs?: number;
  /** Default pause when no Retry-After header (default: 60000) */
  defaultPauseMs?: number;
  /** Maximum consecutive 429 retries (default: 3) */
  maxRetries?: number;
  /** Custom delay function (for testing) */
  delayFn?: (ms: number) => Promise<void>;
  /** Custom fetch function (for testing) */
  fetchFn?: typeof fetch;
  /** Request init options to use on retry */
  requestInit?: RequestInit;
}

export interface FetchResult {
  response: Response | null;
  error: PageError | null;
}

// --- Helpers ---

const DEFAULT_TIMEOUT_MS = 30000;
const DEFAULT_RETRY_DELAY_MS = 5000;
const DEFAULT_USER_AGENT = "SyncAgent-KnowledgeBase/1.0";
const DEFAULT_429_MAX_PAUSE_MS = 300000;
const DEFAULT_429_PAUSE_MS = 60000;
const DEFAULT_429_MAX_RETRIES = 3;

function defaultDelay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isNetworkError(error: unknown): boolean {
  return (
    error instanceof TypeError ||
    (error instanceof Error &&
      (error.message.includes("fetch") ||
        error.message.includes("network") ||
        error.message.includes("ECONNREFUSED") ||
        error.message.includes("ENOTFOUND") ||
        error.message.includes("ETIMEDOUT") ||
        error.name === "AbortError"))
  );
}

function is5xx(status: number): boolean {
  return status >= 500 && status < 600;
}

/**
 * Parse the Retry-After header value.
 * Supports both seconds (integer) and HTTP-date formats.
 * Returns the delay in milliseconds, or null if unparseable.
 */
function parseRetryAfter(headerValue: string | null): number | null {
  if (!headerValue) return null;

  // Try parsing as integer (seconds)
  const seconds = parseInt(headerValue, 10);
  if (!isNaN(seconds) && seconds >= 0) {
    return seconds * 1000;
  }

  // Try parsing as HTTP-date
  const date = new Date(headerValue);
  if (!isNaN(date.getTime())) {
    const delayMs = date.getTime() - Date.now();
    return delayMs > 0 ? delayMs : 0;
  }

  return null;
}

// --- Exported Functions ---

/**
 * Fetch a URL with retry logic for network errors and 5xx responses.
 *
 * - On network error or 5xx response, retries once after a 5-second delay.
 * - Applies a 30-second timeout per request.
 * - Returns the response on success, or a structured error on failure.
 *
 * Requirements: 9.4, 9.6
 */
export async function fetchWithRetry(
  url: string,
  options: FetchWithRetryOptions = {}
): Promise<FetchResult> {
  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    retryDelayMs = DEFAULT_RETRY_DELAY_MS,
    userAgent = DEFAULT_USER_AGENT,
    fetchFn = fetch,
    delayFn = defaultDelay,
  } = options;

  const requestInit: RequestInit = {
    headers: { "User-Agent": userAgent },
    signal: AbortSignal.timeout(timeoutMs),
  };

  // First attempt
  let firstError: unknown = null;
  let firstResponse: Response | null = null;

  try {
    firstResponse = await fetchFn(url, requestInit);

    // If 429, return it for handle429 to deal with
    if (firstResponse.status === 429) {
      return { response: firstResponse, error: null };
    }

    // If not 5xx, return as-is (success or 4xx)
    if (!is5xx(firstResponse.status)) {
      return { response: firstResponse, error: null };
    }

    // 5xx — will retry
    firstError = new Error(`HTTP ${firstResponse.status}`);
  } catch (err) {
    firstError = err;
  }

  // Retry once after delay for network errors and 5xx
  await delayFn(retryDelayMs);

  try {
    const retryInit: RequestInit = {
      headers: { "User-Agent": userAgent },
      signal: AbortSignal.timeout(timeoutMs),
    };
    const retryResponse = await fetchFn(url, retryInit);

    // Return whatever we get on retry (including 429 for handle429)
    return { response: retryResponse, error: null };
  } catch (retryErr) {
    // Both attempts failed — create error
    const description =
      retryErr instanceof Error ? retryErr.message : String(retryErr);
    const errorType =
      retryErr instanceof Error && retryErr.name === "AbortError"
        ? "TIMEOUT"
        : "NETWORK_ERROR";

    return {
      response: null,
      error: createPageError(url, errorType, description),
    };
  }
}

/**
 * Handle a 429 (Too Many Requests) response with backoff and retry.
 *
 * - Pauses for the Retry-After duration (max 300s) or 60s default.
 * - Retries up to 3 times.
 * - After 3 consecutive 429s, returns a RATE_LIMITED error.
 *
 * Requirements: 5.4, 5.5
 */
export async function handle429(
  url: string,
  initialResponse: Response,
  rateLimiter: IRateLimiter,
  domain: string,
  options: Handle429Options = {}
): Promise<FetchResult> {
  const {
    maxPauseMs = DEFAULT_429_MAX_PAUSE_MS,
    defaultPauseMs = DEFAULT_429_PAUSE_MS,
    maxRetries = DEFAULT_429_MAX_RETRIES,
    delayFn = defaultDelay,
    fetchFn = fetch,
    requestInit = {},
  } = options;

  let lastResponse: Response = initialResponse;
  let attempts = 1; // The initial 429 counts as the first attempt

  while (attempts < maxRetries) {
    // Determine pause duration from Retry-After header
    const retryAfterHeader = lastResponse.headers.get("Retry-After");
    let pauseMs = parseRetryAfter(retryAfterHeader) ?? defaultPauseMs;

    // Cap at max pause
    if (pauseMs > maxPauseMs) {
      pauseMs = maxPauseMs;
    }

    // Update rate limiter with the backoff delay
    rateLimiter.setDelay(domain, pauseMs);

    // Wait
    await delayFn(pauseMs);

    // Retry
    try {
      const response = await fetchFn(url, requestInit);

      if (response.status !== 429) {
        // Success (or other error that fetchWithRetry will handle)
        return { response, error: null };
      }

      lastResponse = response;
      attempts++;
    } catch (err) {
      // Network error during retry — treat as failure
      const description = err instanceof Error ? err.message : String(err);
      return {
        response: null,
        error: createPageError(url, "NETWORK_ERROR", description),
      };
    }
  }

  // 3 consecutive 429s — skip URL and record as failed
  return {
    response: null,
    error: createPageError(
      url,
      "RATE_LIMITED",
      `Received 429 Too Many Requests ${maxRetries} consecutive times`
    ),
  };
}

/**
 * Check whether the crawl job should be aborted based on failure rate.
 *
 * Aborts if more than 50% of pages have failed AND at least `minAttempted`
 * pages have been attempted.
 *
 * Requirements: 9.3
 */
export function shouldAbortJob(
  pagesProcessed: number,
  pagesFailed: number,
  minAttempted: number = 5
): boolean {
  const totalAttempted = pagesProcessed + pagesFailed;

  if (totalAttempted < minAttempted) {
    return false;
  }

  return pagesFailed / totalAttempted > 0.5;
}

/**
 * Create a structured error record for a page.
 *
 * Requirements: 9.2
 */
export function createPageError(
  url: string,
  type: string,
  description: string
): PageError {
  return {
    url,
    type,
    description,
    timestamp: new Date(),
  };
}
