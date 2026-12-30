import { describe, it, expect, vi, beforeEach } from "vitest";
import { withTimeout } from "./loader";

// ─── withTimeout utility ────────────────────────────────────────────────────

describe("withTimeout", () => {
  it("resolves if promise completes before timeout", async () => {
    const result = await withTimeout(Promise.resolve("done"), 1000);
    expect(result).toBe("done");
  });

  it("rejects if promise takes longer than timeout", async () => {
    const slowPromise = new Promise((resolve) => setTimeout(() => resolve("slow"), 200));
    await expect(withTimeout(slowPromise, 50)).rejects.toThrow("Query timeout");
  });

  it("propagates rejection from the original promise", async () => {
    const failPromise = Promise.reject(new Error("original error"));
    await expect(withTimeout(failPromise, 1000)).rejects.toThrow("original error");
  });
});

// ─── loadSuggestionsForPrompt (unit logic) ──────────────────────────────────

describe("loadSuggestionsForPrompt - anonymous user short-circuit", () => {
  it("returns empty suggestions when externalUserId is null", async () => {
    // We test the anonymous user logic by importing the actual function
    // and passing null externalUserId. It should short-circuit before any DB calls.
    const { loadSuggestionsForPrompt } = await import("./loader");

    const mockConnector = {
      connect: vi.fn(),
      disconnect: vi.fn(),
      discoverSchema: vi.fn(),
      query: vi.fn(),
      aggregate: vi.fn(),
      count: vi.fn(),
      insertOne: vi.fn(),
      updateOne: vi.fn(),
      deleteOne: vi.fn(),
    } as any;

    const result = await loadSuggestionsForPrompt({
      projectId: "proj-123",
      externalUserId: null,
      connector: mockConnector,
    });

    expect(result).toEqual({ suggestions: [] });
    // Connector should never be called for anonymous users
    expect(mockConnector.query).not.toHaveBeenCalled();
  });
});
