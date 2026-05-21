/**
 * Unit tests for crawl-events module.
 *
 * Tests that each crawl lifecycle event is emitted to the correct
 * Pusher channel with the expected payload.
 *
 * **Validates: Requirements 7.1, 7.2**
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  emitCrawlStarted,
  emitCrawlProgress,
  emitCrawlCompleted,
  emitCrawlFailed,
  emitCrawlCancelled,
} from "@/lib/services/crawler/crawl-events";
import { IPusherService } from "@/lib/realtime/pusher-server";

describe("crawl-events", () => {
  let mockPusher: IPusherService;

  beforeEach(() => {
    mockPusher = {
      trigger: vi.fn().mockResolvedValue(undefined),
    };
  });

  describe("emitCrawlStarted", () => {
    it("emits crawl:started on the correct channel", async () => {
      await emitCrawlStarted("proj-123", "job-456", undefined, mockPusher);

      expect(mockPusher.trigger).toHaveBeenCalledWith(
        "private-project-proj-123",
        "crawl:started",
        expect.objectContaining({ jobId: "job-456" })
      );
    });

    it("uses private-project-{projectId} channel format", async () => {
      await emitCrawlStarted("abc-def", "job-1", undefined, mockPusher);

      const [channel] = (mockPusher.trigger as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(channel).toBe("private-project-abc-def");
    });

    it("includes rootUrl in payload when provided", async () => {
      await emitCrawlStarted(
        "proj-123",
        "job-456",
        "https://example.com",
        mockPusher
      );

      expect(mockPusher.trigger).toHaveBeenCalledWith(
        "private-project-proj-123",
        "crawl:started",
        { jobId: "job-456", rootUrl: "https://example.com" }
      );
    });
  });

  describe("emitCrawlProgress", () => {
    it("emits crawl:progress with counters and currentDepth", async () => {
      await emitCrawlProgress(
        "proj-123",
        "job-456",
        {
          pagesDiscovered: 10,
          pagesProcessed: 5,
          pagesFailed: 1,
          currentDepth: 2,
        },
        mockPusher
      );

      expect(mockPusher.trigger).toHaveBeenCalledWith(
        "private-project-proj-123",
        "crawl:progress",
        {
          jobId: "job-456",
          pagesDiscovered: 10,
          pagesProcessed: 5,
          pagesFailed: 1,
          currentDepth: 2,
        }
      );
    });

    it("uses the correct channel for the project", async () => {
      await emitCrawlProgress(
        "my-project-id",
        "job-1",
        { pagesDiscovered: 1, pagesProcessed: 0, pagesFailed: 0, currentDepth: 0 },
        mockPusher
      );

      const [channel] = (mockPusher.trigger as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(channel).toBe("private-project-my-project-id");
    });
  });

  describe("emitCrawlCompleted", () => {
    it("emits crawl:completed with final stats", async () => {
      await emitCrawlCompleted(
        "proj-123",
        "job-456",
        {
          status: "completed",
          pagesProcessed: 25,
          totalChunksCreated: 150,
        },
        mockPusher
      );

      expect(mockPusher.trigger).toHaveBeenCalledWith(
        "private-project-proj-123",
        "crawl:completed",
        {
          jobId: "job-456",
          status: "completed",
          pagesProcessed: 25,
          totalChunksCreated: 150,
        }
      );
    });

    it("supports limit-reached status", async () => {
      await emitCrawlCompleted(
        "proj-123",
        "job-456",
        {
          status: "limit-reached",
          pagesProcessed: 200,
          totalChunksCreated: 1000,
        },
        mockPusher
      );

      expect(mockPusher.trigger).toHaveBeenCalledWith(
        "private-project-proj-123",
        "crawl:completed",
        {
          jobId: "job-456",
          status: "limit-reached",
          pagesProcessed: 200,
          totalChunksCreated: 1000,
        }
      );
    });
  });

  describe("emitCrawlFailed", () => {
    it("emits crawl:failed with error info", async () => {
      await emitCrawlFailed(
        "proj-123",
        "job-456",
        {
          error: "Root URL returned 404",
          errorType: "ROOT_URL_FAILED",
        },
        mockPusher
      );

      expect(mockPusher.trigger).toHaveBeenCalledWith(
        "private-project-proj-123",
        "crawl:failed",
        {
          jobId: "job-456",
          error: "Root URL returned 404",
          errorType: "ROOT_URL_FAILED",
        }
      );
    });

    it("handles missing errorType gracefully", async () => {
      await emitCrawlFailed(
        "proj-123",
        "job-456",
        {
          error: "Unknown error occurred",
        },
        mockPusher
      );

      expect(mockPusher.trigger).toHaveBeenCalledWith(
        "private-project-proj-123",
        "crawl:failed",
        {
          jobId: "job-456",
          error: "Unknown error occurred",
          errorType: undefined,
        }
      );
    });
  });

  describe("emitCrawlCancelled", () => {
    it("emits crawl:cancelled with jobId", async () => {
      await emitCrawlCancelled("proj-123", "job-456", mockPusher);

      expect(mockPusher.trigger).toHaveBeenCalledWith(
        "private-project-proj-123",
        "crawl:cancelled",
        { jobId: "job-456" }
      );
    });

    it("uses the correct channel format", async () => {
      await emitCrawlCancelled("project-xyz", "job-abc", mockPusher);

      const [channel] = (mockPusher.trigger as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(channel).toBe("private-project-project-xyz");
    });
  });

  describe("channel format", () => {
    it("all events use private-project-{projectId} channel", async () => {
      const projectId = "test-project-42";

      await emitCrawlStarted(projectId, "j1", undefined, mockPusher);
      await emitCrawlProgress(projectId, "j2", { pagesDiscovered: 0, pagesProcessed: 0, pagesFailed: 0, currentDepth: 0 }, mockPusher);
      await emitCrawlCompleted(projectId, "j3", { status: "completed", pagesProcessed: 0, totalChunksCreated: 0 }, mockPusher);
      await emitCrawlFailed(projectId, "j4", { error: "err" }, mockPusher);
      await emitCrawlCancelled(projectId, "j5", mockPusher);

      const calls = (mockPusher.trigger as ReturnType<typeof vi.fn>).mock.calls;
      const expectedChannel = `private-project-${projectId}`;

      for (const call of calls) {
        expect(call[0]).toBe(expectedChannel);
      }
    });
  });
});
