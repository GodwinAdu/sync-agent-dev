/**
 * Unit tests for CancellationToken
 *
 * Tests the cancellation logic used by the CrawlerService to check
 * job status before each page fetch and transition from "cancelling"
 * to "cancelled" after in-flight work completes.
 *
 * **Validates: Requirements 9.5**
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { CancellationToken } from "@/lib/services/crawler/cancellation";

// Mock the CrawlJob model
vi.mock("@/lib/models/crawl-job", () => ({
  default: {
    findById: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
}));

import CrawlJob from "@/lib/models/crawl-job";

const mockFindById = CrawlJob.findById as ReturnType<typeof vi.fn>;
const mockFindOneAndUpdate = CrawlJob.findOneAndUpdate as ReturnType<typeof vi.fn>;

describe("CancellationToken", () => {
  let token: CancellationToken;

  beforeEach(() => {
    token = new CancellationToken();
    vi.clearAllMocks();
  });

  describe("checkCancelled", () => {
    it("returns false when job status is 'crawling'", async () => {
      mockFindById.mockReturnValue({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue({ status: "crawling" }),
        }),
      });

      const result = await token.checkCancelled("job-123");

      expect(result).toBe(false);
      expect(token.isCancelled()).toBe(false);
    });

    it("returns true when job status is 'cancelling'", async () => {
      mockFindById.mockReturnValue({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue({ status: "cancelling" }),
        }),
      });

      const result = await token.checkCancelled("job-123");

      expect(result).toBe(true);
      expect(token.isCancelled()).toBe(true);
    });

    it("returns false when job is not found", async () => {
      mockFindById.mockReturnValue({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue(null),
        }),
      });

      const result = await token.checkCancelled("nonexistent-job");

      expect(result).toBe(false);
      expect(token.isCancelled()).toBe(false);
    });

    it("remains cancelled once set (sticky state)", async () => {
      // First check: job is cancelling
      mockFindById.mockReturnValue({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue({ status: "cancelling" }),
        }),
      });
      await token.checkCancelled("job-123");

      // Second check: even if job status changed, token stays cancelled
      mockFindById.mockReturnValue({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue({ status: "crawling" }),
        }),
      });
      const result = await token.checkCancelled("job-123");

      expect(result).toBe(true);
      expect(token.isCancelled()).toBe(true);
    });

    it("queries the database with the correct jobId", async () => {
      mockFindById.mockReturnValue({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue({ status: "crawling" }),
        }),
      });

      await token.checkCancelled("abc-def-456");

      expect(mockFindById).toHaveBeenCalledWith("abc-def-456");
    });

    it("only selects the status field for efficiency", async () => {
      const mockSelect = vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({ status: "crawling" }),
      });
      mockFindById.mockReturnValue({ select: mockSelect });

      await token.checkCancelled("job-123");

      expect(mockSelect).toHaveBeenCalledWith("status");
    });
  });

  describe("isCancelled", () => {
    it("returns false initially", () => {
      expect(token.isCancelled()).toBe(false);
    });

    it("returns true after checkCancelled detects cancelling status", async () => {
      mockFindById.mockReturnValue({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue({ status: "cancelling" }),
        }),
      });

      await token.checkCancelled("job-123");

      expect(token.isCancelled()).toBe(true);
    });

    it("returns true after markCancelled is called", async () => {
      mockFindOneAndUpdate.mockResolvedValue({});

      await token.markCancelled("job-123");

      expect(token.isCancelled()).toBe(true);
    });
  });

  describe("markCancelled", () => {
    it("transitions job from 'cancelling' to 'cancelled'", async () => {
      mockFindOneAndUpdate.mockResolvedValue({});

      await token.markCancelled("job-123");

      expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
        { _id: "job-123", status: "cancelling" },
        expect.objectContaining({ status: "cancelled" })
      );
    });

    it("sets completedAt timestamp", async () => {
      mockFindOneAndUpdate.mockResolvedValue({});
      const before = new Date();

      await token.markCancelled("job-123");

      const call = mockFindOneAndUpdate.mock.calls[0];
      const updatePayload = call[1];
      expect(updatePayload.completedAt).toBeInstanceOf(Date);
      expect(updatePayload.completedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    });

    it("only updates if current status is 'cancelling' (atomic guard)", async () => {
      mockFindOneAndUpdate.mockResolvedValue(null);

      await token.markCancelled("job-123");

      // The query filter ensures only "cancelling" jobs are updated
      expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
        { _id: "job-123", status: "cancelling" },
        expect.any(Object)
      );
    });

    it("sets internal cancelled state to true", async () => {
      mockFindOneAndUpdate.mockResolvedValue({});

      expect(token.isCancelled()).toBe(false);
      await token.markCancelled("job-123");
      expect(token.isCancelled()).toBe(true);
    });
  });
});
