import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockGetPreferences, mockGetRecentPastIssues, MockMemoryService } = vi.hoisted(() => {
  const mockGetPreferences = vi.fn();
  const mockGetRecentPastIssues = vi.fn();
  const MockMemoryService = vi.fn(function (this: any) {
    this.getPreferences = mockGetPreferences;
    this.getRecentPastIssues = mockGetRecentPastIssues;
  });
  return { mockGetPreferences, mockGetRecentPastIssues, MockMemoryService };
});

vi.mock("./tools/memory-service", () => ({
  MemoryService: MockMemoryService,
}));

import { loadMemoriesForPrompt } from "./memory-loader";

describe("loadMemoriesForPrompt", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns empty arrays when externalUserId is null", async () => {
    const result = await loadMemoriesForPrompt("project-123", null);

    expect(result).toEqual({ preferences: [], pastIssues: [] });
    expect(MockMemoryService).not.toHaveBeenCalled();
  });

  it("returns empty arrays when externalUserId is empty string", async () => {
    const result = await loadMemoriesForPrompt("project-123", "");

    expect(result).toEqual({ preferences: [], pastIssues: [] });
    expect(MockMemoryService).not.toHaveBeenCalled();
  });

  it("fetches preferences and past issues when externalUserId is provided", async () => {
    const mockPreferences = [
      { key: "language", value: "Spanish", category: "preference" },
      { key: "timezone", value: "EST", category: "preference" },
    ];
    const mockPastIssues = [
      { summary: "Login issue", resolution: "Reset password", category: "past_issue" },
    ];

    mockGetPreferences.mockResolvedValue(mockPreferences);
    mockGetRecentPastIssues.mockResolvedValue(mockPastIssues);

    const result = await loadMemoriesForPrompt("project-123", "user-456");

    expect(result.preferences).toEqual(mockPreferences);
    expect(result.pastIssues).toEqual(mockPastIssues);
  });

  it("constructs MemoryService with correct scope and ttlDays", async () => {
    mockGetPreferences.mockResolvedValue([]);
    mockGetRecentPastIssues.mockResolvedValue([]);

    await loadMemoriesForPrompt("project-789", "user-abc", 120);

    expect(MockMemoryService).toHaveBeenCalledWith(
      { projectId: "project-789", externalUserId: "user-abc" },
      120
    );
  });

  it("uses default ttlDays of 90 when not specified", async () => {
    mockGetPreferences.mockResolvedValue([]);
    mockGetRecentPastIssues.mockResolvedValue([]);

    await loadMemoriesForPrompt("project-789", "user-abc");

    expect(MockMemoryService).toHaveBeenCalledWith(
      { projectId: "project-789", externalUserId: "user-abc" },
      90
    );
  });

  it("requests exactly 5 recent past issues", async () => {
    mockGetPreferences.mockResolvedValue([]);
    mockGetRecentPastIssues.mockResolvedValue([]);

    await loadMemoriesForPrompt("project-123", "user-456");

    expect(mockGetRecentPastIssues).toHaveBeenCalledWith(5);
  });
});
