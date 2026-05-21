import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { RateLimiter } from "@/lib/services/crawler/rate-limiter";

describe("RateLimiter", () => {
  let limiter: RateLimiter;

  beforeEach(() => {
    limiter = new RateLimiter();
  });

  describe("getDelay", () => {
    it("returns default 1000ms for unknown domains", () => {
      expect(limiter.getDelay("example.com")).toBe(1000);
    });

    it("returns configured delay for a domain", () => {
      limiter.setDelay("example.com", 3000);
      expect(limiter.getDelay("example.com")).toBe(3000);
    });
  });

  describe("setDelay", () => {
    it("clamps delay below minimum to 1000ms", () => {
      limiter.setDelay("example.com", 500);
      expect(limiter.getDelay("example.com")).toBe(1000);
    });

    it("clamps delay above maximum to 60000ms", () => {
      limiter.setDelay("example.com", 120000);
      expect(limiter.getDelay("example.com")).toBe(60000);
    });

    it("accepts delay within valid range", () => {
      limiter.setDelay("example.com", 5000);
      expect(limiter.getDelay("example.com")).toBe(5000);
    });

    it("accepts minimum boundary value", () => {
      limiter.setDelay("example.com", 1000);
      expect(limiter.getDelay("example.com")).toBe(1000);
    });

    it("accepts maximum boundary value", () => {
      limiter.setDelay("example.com", 60000);
      expect(limiter.getDelay("example.com")).toBe(60000);
    });

    it("handles per-domain delays independently", () => {
      limiter.setDelay("a.com", 2000);
      limiter.setDelay("b.com", 5000);
      expect(limiter.getDelay("a.com")).toBe(2000);
      expect(limiter.getDelay("b.com")).toBe(5000);
    });
  });

  describe("waitForSlot", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("resolves immediately on first call for a domain", async () => {
      const promise = limiter.waitForSlot("example.com");
      await vi.runAllTimersAsync();
      await expect(promise).resolves.toBeUndefined();
    });

    it("waits the configured delay between consecutive calls", async () => {
      // First call — no wait
      const first = limiter.waitForSlot("example.com");
      await vi.runAllTimersAsync();
      await first;

      // Second call — should wait ~1000ms (default)
      const second = limiter.waitForSlot("example.com");
      await vi.advanceTimersByTimeAsync(1000);
      await second;
    });

    it("uses custom delay when set", async () => {
      limiter.setDelay("example.com", 3000);

      const first = limiter.waitForSlot("example.com");
      await vi.runAllTimersAsync();
      await first;

      const second = limiter.waitForSlot("example.com");
      await vi.advanceTimersByTimeAsync(3000);
      await second;
    });

    it("resolves immediately if enough time has already elapsed", async () => {
      const first = limiter.waitForSlot("example.com");
      await vi.runAllTimersAsync();
      await first;

      // Advance time past the delay
      vi.advanceTimersByTime(2000);

      // Should resolve immediately since 2000ms > 1000ms default delay
      const second = limiter.waitForSlot("example.com");
      await vi.runAllTimersAsync();
      await second;
    });

    it("tracks domains independently", async () => {
      const first = limiter.waitForSlot("a.com");
      await vi.runAllTimersAsync();
      await first;

      // b.com has never been called, should resolve immediately (no timer needed)
      const second = limiter.waitForSlot("b.com");
      await vi.runAllTimersAsync();
      await second;
    });
  });
});
