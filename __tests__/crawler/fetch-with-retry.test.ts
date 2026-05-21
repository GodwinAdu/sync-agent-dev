import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  fetchWithRetry,
  handle429,
  shouldAbortJob,
  createPageError,
} from "@/lib/services/crawler/fetch-with-retry";
import { RateLimiter } from "@/lib/services/crawler/rate-limiter";

// Helper to create a mock Response
function mockResponse(status: number, headers: Record<string, string> = {}): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: new Headers(headers),
    statusText: `Status ${status}`,
  } as unknown as Response;
}

describe("fetchWithRetry", () => {
  const noDelay = () => Promise.resolve();

  describe("successful fetch", () => {
    it("returns response on 200", async () => {
      const mockFetch = vi.fn().mockResolvedValue(mockResponse(200));

      const result = await fetchWithRetry("https://example.com/page", {
        fetchFn: mockFetch,
        delayFn: noDelay,
      });

      expect(result.response?.status).toBe(200);
      expect(result.error).toBeNull();
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it("returns 4xx response without retrying", async () => {
      const mockFetch = vi.fn().mockResolvedValue(mockResponse(404));

      const result = await fetchWithRetry("https://example.com/missing", {
        fetchFn: mockFetch,
        delayFn: noDelay,
      });

      expect(result.response?.status).toBe(404);
      expect(result.error).toBeNull();
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it("returns 429 response without retrying (for handle429)", async () => {
      const mockFetch = vi.fn().mockResolvedValue(mockResponse(429));

      const result = await fetchWithRetry("https://example.com/limited", {
        fetchFn: mockFetch,
        delayFn: noDelay,
      });

      expect(result.response?.status).toBe(429);
      expect(result.error).toBeNull();
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });

  describe("retry on 5xx", () => {
    it("retries once on 5xx and returns success on retry", async () => {
      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce(mockResponse(503))
        .mockResolvedValueOnce(mockResponse(200));

      const delayFn = vi.fn().mockResolvedValue(undefined);

      const result = await fetchWithRetry("https://example.com/page", {
        fetchFn: mockFetch,
        delayFn,
        retryDelayMs: 5000,
      });

      expect(result.response?.status).toBe(200);
      expect(result.error).toBeNull();
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(delayFn).toHaveBeenCalledWith(5000);
    });

    it("returns error when both attempts get 5xx", async () => {
      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce(mockResponse(500))
        .mockRejectedValueOnce(new Error("Connection reset"));

      const result = await fetchWithRetry("https://example.com/page", {
        fetchFn: mockFetch,
        delayFn: noDelay,
      });

      expect(result.response).toBeNull();
      expect(result.error).not.toBeNull();
      expect(result.error!.type).toBe("NETWORK_ERROR");
      expect(result.error!.url).toBe("https://example.com/page");
    });

    it("returns retry response even if it is 5xx", async () => {
      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce(mockResponse(502))
        .mockResolvedValueOnce(mockResponse(503));

      const result = await fetchWithRetry("https://example.com/page", {
        fetchFn: mockFetch,
        delayFn: noDelay,
      });

      // The retry response is returned as-is (even if 5xx)
      expect(result.response?.status).toBe(503);
      expect(result.error).toBeNull();
    });
  });

  describe("retry on network error", () => {
    it("retries once on network error and returns success on retry", async () => {
      const mockFetch = vi
        .fn()
        .mockRejectedValueOnce(new TypeError("Failed to fetch"))
        .mockResolvedValueOnce(mockResponse(200));

      const delayFn = vi.fn().mockResolvedValue(undefined);

      const result = await fetchWithRetry("https://example.com/page", {
        fetchFn: mockFetch,
        delayFn,
        retryDelayMs: 5000,
      });

      expect(result.response?.status).toBe(200);
      expect(result.error).toBeNull();
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(delayFn).toHaveBeenCalledWith(5000);
    });

    it("returns NETWORK_ERROR when both attempts fail with network error", async () => {
      const mockFetch = vi
        .fn()
        .mockRejectedValueOnce(new TypeError("Failed to fetch"))
        .mockRejectedValueOnce(new Error("ECONNREFUSED"));

      const result = await fetchWithRetry("https://example.com/page", {
        fetchFn: mockFetch,
        delayFn: noDelay,
      });

      expect(result.response).toBeNull();
      expect(result.error).not.toBeNull();
      expect(result.error!.type).toBe("NETWORK_ERROR");
      expect(result.error!.description).toContain("ECONNREFUSED");
    });

    it("returns TIMEOUT error when retry times out", async () => {
      const abortError = new Error("The operation was aborted");
      abortError.name = "AbortError";

      const mockFetch = vi
        .fn()
        .mockRejectedValueOnce(new TypeError("Failed to fetch"))
        .mockRejectedValueOnce(abortError);

      const result = await fetchWithRetry("https://example.com/page", {
        fetchFn: mockFetch,
        delayFn: noDelay,
      });

      expect(result.response).toBeNull();
      expect(result.error).not.toBeNull();
      expect(result.error!.type).toBe("TIMEOUT");
    });
  });

  describe("user-agent header", () => {
    it("sends the configured user-agent", async () => {
      const mockFetch = vi.fn().mockResolvedValue(mockResponse(200));

      await fetchWithRetry("https://example.com/page", {
        fetchFn: mockFetch,
        userAgent: "TestBot/1.0",
        delayFn: noDelay,
      });

      const callArgs = mockFetch.mock.calls[0];
      const headers = callArgs[1]?.headers;
      expect(headers).toEqual({ "User-Agent": "TestBot/1.0" });
    });

    it("uses default SyncAgent user-agent when not specified", async () => {
      const mockFetch = vi.fn().mockResolvedValue(mockResponse(200));

      await fetchWithRetry("https://example.com/page", {
        fetchFn: mockFetch,
        delayFn: noDelay,
      });

      const callArgs = mockFetch.mock.calls[0];
      const headers = callArgs[1]?.headers;
      expect(headers).toEqual({ "User-Agent": "SyncAgent-KnowledgeBase/1.0" });
    });
  });
});

describe("handle429", () => {
  const noDelay = () => Promise.resolve();
  let rateLimiter: RateLimiter;

  beforeEach(() => {
    rateLimiter = new RateLimiter();
  });

  it("retries and returns success when server stops returning 429", async () => {
    const initialResponse = mockResponse(429, { "Retry-After": "10" });
    const mockFetch = vi.fn().mockResolvedValue(mockResponse(200));
    const delayFn = vi.fn().mockResolvedValue(undefined);

    const result = await handle429(
      "https://example.com/page",
      initialResponse,
      rateLimiter,
      "example.com",
      { delayFn, fetchFn: mockFetch }
    );

    expect(result.response?.status).toBe(200);
    expect(result.error).toBeNull();
    expect(delayFn).toHaveBeenCalledWith(10000); // 10 seconds
  });

  it("uses default 60s pause when no Retry-After header", async () => {
    const initialResponse = mockResponse(429);
    const mockFetch = vi.fn().mockResolvedValue(mockResponse(200));
    const delayFn = vi.fn().mockResolvedValue(undefined);

    await handle429(
      "https://example.com/page",
      initialResponse,
      rateLimiter,
      "example.com",
      { delayFn, fetchFn: mockFetch }
    );

    expect(delayFn).toHaveBeenCalledWith(60000);
  });

  it("caps Retry-After at maxPauseMs (300s)", async () => {
    const initialResponse = mockResponse(429, { "Retry-After": "600" });
    const mockFetch = vi.fn().mockResolvedValue(mockResponse(200));
    const delayFn = vi.fn().mockResolvedValue(undefined);

    await handle429(
      "https://example.com/page",
      initialResponse,
      rateLimiter,
      "example.com",
      { delayFn, fetchFn: mockFetch, maxPauseMs: 300000 }
    );

    expect(delayFn).toHaveBeenCalledWith(300000);
  });

  it("returns RATE_LIMITED error after 3 consecutive 429s", async () => {
    const initialResponse = mockResponse(429, { "Retry-After": "1" });
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(mockResponse(429, { "Retry-After": "1" }))
      .mockResolvedValueOnce(mockResponse(429, { "Retry-After": "1" }));

    const result = await handle429(
      "https://example.com/page",
      initialResponse,
      rateLimiter,
      "example.com",
      { delayFn: noDelay, fetchFn: mockFetch, maxRetries: 3 }
    );

    expect(result.response).toBeNull();
    expect(result.error).not.toBeNull();
    expect(result.error!.type).toBe("RATE_LIMITED");
    expect(result.error!.description).toContain("3 consecutive times");
  });

  it("updates rate limiter with backoff delay", async () => {
    const initialResponse = mockResponse(429, { "Retry-After": "15" });
    const mockFetch = vi.fn().mockResolvedValue(mockResponse(200));

    await handle429(
      "https://example.com/page",
      initialResponse,
      rateLimiter,
      "example.com",
      { delayFn: noDelay, fetchFn: mockFetch }
    );

    // Rate limiter should have been updated with the pause duration
    expect(rateLimiter.getDelay("example.com")).toBe(15000);
  });

  it("returns NETWORK_ERROR if retry fetch throws", async () => {
    const initialResponse = mockResponse(429, { "Retry-After": "1" });
    const mockFetch = vi.fn().mockRejectedValue(new Error("Connection lost"));

    const result = await handle429(
      "https://example.com/page",
      initialResponse,
      rateLimiter,
      "example.com",
      { delayFn: noDelay, fetchFn: mockFetch }
    );

    expect(result.response).toBeNull();
    expect(result.error).not.toBeNull();
    expect(result.error!.type).toBe("NETWORK_ERROR");
    expect(result.error!.description).toContain("Connection lost");
  });

  it("succeeds on second retry after first retry still returns 429", async () => {
    const initialResponse = mockResponse(429, { "Retry-After": "1" });
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(mockResponse(429, { "Retry-After": "2" }))
      .mockResolvedValueOnce(mockResponse(200));

    const delayFn = vi.fn().mockResolvedValue(undefined);

    const result = await handle429(
      "https://example.com/page",
      initialResponse,
      rateLimiter,
      "example.com",
      { delayFn, fetchFn: mockFetch, maxRetries: 3 }
    );

    expect(result.response?.status).toBe(200);
    expect(result.error).toBeNull();
    // First pause: 1s from initial, second pause: 2s from first retry
    expect(delayFn).toHaveBeenCalledTimes(2);
    expect(delayFn).toHaveBeenNthCalledWith(1, 1000);
    expect(delayFn).toHaveBeenNthCalledWith(2, 2000);
  });
});

describe("shouldAbortJob", () => {
  it("returns false when fewer than minAttempted pages attempted", () => {
    expect(shouldAbortJob(2, 2, 5)).toBe(false);
    expect(shouldAbortJob(1, 3, 5)).toBe(false);
    expect(shouldAbortJob(0, 4, 5)).toBe(false);
  });

  it("returns false when exactly at minAttempted but failure rate <= 50%", () => {
    // 3 processed + 2 failed = 5 attempted, 2/5 = 40%
    expect(shouldAbortJob(3, 2, 5)).toBe(false);
  });

  it("returns true when failure rate exceeds 50% with enough attempts", () => {
    // 2 processed + 4 failed = 6 attempted, 4/6 = 66.7%
    expect(shouldAbortJob(2, 4, 5)).toBe(true);
  });

  it("returns false when failure rate is exactly 50%", () => {
    // 3 processed + 3 failed = 6 attempted, 3/6 = 50% (not > 50%)
    expect(shouldAbortJob(3, 3, 5)).toBe(false);
  });

  it("returns true when all pages fail and minimum met", () => {
    // 0 processed + 5 failed = 5 attempted, 5/5 = 100%
    expect(shouldAbortJob(0, 5, 5)).toBe(true);
  });

  it("uses default minAttempted of 5", () => {
    // 1 processed + 3 failed = 4 attempted (< 5 default)
    expect(shouldAbortJob(1, 3)).toBe(false);
    // 1 processed + 4 failed = 5 attempted, 4/5 = 80%
    expect(shouldAbortJob(1, 4)).toBe(true);
  });

  it("handles edge case of 0 processed and 0 failed", () => {
    expect(shouldAbortJob(0, 0, 5)).toBe(false);
  });

  it("handles large numbers correctly", () => {
    // 40 processed + 60 failed = 100 attempted, 60/100 = 60%
    expect(shouldAbortJob(40, 60, 5)).toBe(true);
    // 50 processed + 50 failed = 100 attempted, 50/100 = 50% (not > 50%)
    expect(shouldAbortJob(50, 50, 5)).toBe(false);
  });
});

describe("createPageError", () => {
  it("creates a structured error with url, type, description, and timestamp", () => {
    const before = new Date();
    const error = createPageError(
      "https://example.com/broken",
      "TIMEOUT",
      "Request timed out after 30s"
    );
    const after = new Date();

    expect(error.url).toBe("https://example.com/broken");
    expect(error.type).toBe("TIMEOUT");
    expect(error.description).toBe("Request timed out after 30s");
    expect(error.timestamp.getTime()).toBeGreaterThanOrEqual(before.getTime());
    expect(error.timestamp.getTime()).toBeLessThanOrEqual(after.getTime());
  });

  it("creates errors with different types", () => {
    const networkError = createPageError(
      "https://example.com/a",
      "NETWORK_ERROR",
      "ECONNREFUSED"
    );
    const httpError = createPageError(
      "https://example.com/b",
      "HTTP_ERROR",
      "HTTP 503 Service Unavailable"
    );
    const rateLimited = createPageError(
      "https://example.com/c",
      "RATE_LIMITED",
      "3 consecutive 429s"
    );

    expect(networkError.type).toBe("NETWORK_ERROR");
    expect(httpError.type).toBe("HTTP_ERROR");
    expect(rateLimited.type).toBe("RATE_LIMITED");
  });
});
