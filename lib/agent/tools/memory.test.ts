import { describe, it, expect, vi, beforeEach } from "vitest";
import mongoose from "mongoose";
import { createMemoryTools, MemoryToolContext } from "./memory";

// Mock the memory service
vi.mock("./memory-service", () => {
  const mockSave = vi.fn();
  const mockUpdate = vi.fn();
  const mockDelete = vi.fn();

  class MockMemoryService {
    save = mockSave;
    update = mockUpdate;
    delete = mockDelete;
  }

  return {
    MemoryService: MockMemoryService,
    __mockSave: mockSave,
    __mockUpdate: mockUpdate,
    __mockDelete: mockDelete,
  };
});

const { __mockSave, __mockUpdate, __mockDelete } = await import("./memory-service") as any;

function makeContext(overrides: Partial<MemoryToolContext> = {}): MemoryToolContext {
  return {
    projectId: new mongoose.Types.ObjectId().toHexString(),
    externalUserId: "user-123",
    ttlDays: 90,
    ...overrides,
  };
}

describe("createMemoryTools", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("guard clause — missing externalUserId", () => {
    it("returns empty tools object when externalUserId is null", () => {
      const tools = createMemoryTools(makeContext({ externalUserId: null }));
      expect(Object.keys(tools)).toHaveLength(0);
    });

    it("returns empty tools object when externalUserId is empty string", () => {
      const tools = createMemoryTools(makeContext({ externalUserId: "" }));
      expect(Object.keys(tools)).toHaveLength(0);
    });
  });

  describe("tool creation", () => {
    it("returns save_memory, update_memory, and delete_memory when externalUserId is present", () => {
      const tools = createMemoryTools(makeContext());
      expect(tools.save_memory).toBeDefined();
      expect(tools.update_memory).toBeDefined();
      expect(tools.delete_memory).toBeDefined();
      expect(Object.keys(tools)).toHaveLength(3);
    });

    it("each tool has an execute function", () => {
      const tools = createMemoryTools(makeContext());
      expect(typeof tools.save_memory.execute).toBe("function");
      expect(typeof tools.update_memory.execute).toBe("function");
      expect(typeof tools.delete_memory.execute).toBe("function");
    });
  });

  describe("save_memory tool", () => {
    it("saves a preference and returns success with memoryId", async () => {
      const mockId = new mongoose.Types.ObjectId();
      __mockSave.mockResolvedValue({ success: true, data: { _id: mockId } });

      const tools = createMemoryTools(makeContext());
      const result = await tools.save_memory.execute({
        category: "preference",
        key: "language",
        value: "en",
      });

      expect(result.success).toBe(true);
      expect(result.message).toBe("Memory saved (preference)");
      expect(result.memoryId).toBe(mockId.toString());
      expect(__mockSave).toHaveBeenCalledWith({
        category: "preference",
        key: "language",
        value: "en",
      });
    });

    it("saves a past_issue and returns success", async () => {
      const mockId = new mongoose.Types.ObjectId();
      __mockSave.mockResolvedValue({ success: true, data: { _id: mockId } });

      const tools = createMemoryTools(makeContext());
      const result = await tools.save_memory.execute({
        category: "past_issue",
        summary: "Login failure",
        resolution: "Password reset",
      });

      expect(result.success).toBe(true);
      expect(result.message).toBe("Memory saved (past_issue)");
      expect(__mockSave).toHaveBeenCalledWith({
        category: "past_issue",
        summary: "Login failure",
        resolution: "Password reset",
      });
    });

    it("saves an interaction_note and returns success", async () => {
      const mockId = new mongoose.Types.ObjectId();
      __mockSave.mockResolvedValue({ success: true, data: { _id: mockId } });

      const tools = createMemoryTools(makeContext());
      const result = await tools.save_memory.execute({
        category: "interaction_note",
        content: "Customer prefers phone calls",
      });

      expect(result.success).toBe(true);
      expect(result.message).toBe("Memory saved (interaction_note)");
      expect(__mockSave).toHaveBeenCalledWith({
        category: "interaction_note",
        content: "Customer prefers phone calls",
      });
    });

    it("returns error when service save fails", async () => {
      __mockSave.mockResolvedValue({ success: false, error: "Validation failed" });

      const tools = createMemoryTools(makeContext());
      const result = await tools.save_memory.execute({
        category: "preference",
        key: "language",
        value: "en",
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe("Validation failed");
    });
  });

  describe("update_memory tool", () => {
    it("updates memory and returns success", async () => {
      __mockUpdate.mockResolvedValue({ success: true, data: {} });

      const tools = createMemoryTools(makeContext());
      const memoryId = new mongoose.Types.ObjectId().toHexString();
      const result = await tools.update_memory.execute({
        memoryId,
        fields: { value: "fr" },
      });

      expect(result.success).toBe(true);
      expect(result.message).toBe("Memory updated");
      expect(__mockUpdate).toHaveBeenCalledWith({
        memoryId,
        fields: { value: "fr" },
      });
    });

    it("returns error when service update fails", async () => {
      __mockUpdate.mockResolvedValue({ success: false, error: "Memory not found or access denied" });

      const tools = createMemoryTools(makeContext());
      const result = await tools.update_memory.execute({
        memoryId: new mongoose.Types.ObjectId().toHexString(),
        fields: { value: "new" },
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe("Memory not found or access denied");
    });

    it("returns error for invalid memoryId format", async () => {
      __mockUpdate.mockResolvedValue({ success: false, error: "Invalid memory ID format" });

      const tools = createMemoryTools(makeContext());
      const result = await tools.update_memory.execute({
        memoryId: "bad-id",
        fields: { value: "x" },
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe("Invalid memory ID format");
    });
  });

  describe("delete_memory tool", () => {
    it("deletes memory and returns success", async () => {
      __mockDelete.mockResolvedValue({ success: true });

      const tools = createMemoryTools(makeContext());
      const memoryId = new mongoose.Types.ObjectId().toHexString();
      const result = await tools.delete_memory.execute({ memoryId });

      expect(result.success).toBe(true);
      expect(result.message).toBe("Memory deleted");
      expect(__mockDelete).toHaveBeenCalledWith(memoryId);
    });

    it("returns error when service delete fails", async () => {
      __mockDelete.mockResolvedValue({ success: false, error: "Memory not found or access denied" });

      const tools = createMemoryTools(makeContext());
      const result = await tools.delete_memory.execute({
        memoryId: new mongoose.Types.ObjectId().toHexString(),
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe("Memory not found or access denied");
    });

    it("returns error for invalid memoryId format", async () => {
      __mockDelete.mockResolvedValue({ success: false, error: "Invalid memory ID format" });

      const tools = createMemoryTools(makeContext());
      const result = await tools.delete_memory.execute({ memoryId: "not-valid" });

      expect(result.success).toBe(false);
      expect(result.error).toBe("Invalid memory ID format");
    });
  });
});
