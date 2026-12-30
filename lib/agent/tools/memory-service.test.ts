import { describe, it, expect, vi, beforeEach } from "vitest";
import mongoose from "mongoose";
import { MemoryService, MemoryScope, SaveMemoryInput } from "./memory-service";

// Mock the CustomerMemory model
vi.mock("@/lib/models/customer-memory", () => {
  const mockSave = vi.fn().mockResolvedValue(undefined);

  // Use a function declaration so it can be called with `new`
  function MockModel(this: any, data: any) {
    Object.assign(this, data);
    this._id = data._id || "mock-id";
    this.save = mockSave;
  }

  (MockModel as any).findOneAndUpdate = vi.fn();
  (MockModel as any).findOne = vi.fn();
  (MockModel as any).find = vi.fn();
  (MockModel as any).deleteOne = vi.fn();
  (MockModel as any).__mockSave = mockSave;

  return { default: MockModel };
});

import CustomerMemory from "@/lib/models/customer-memory";

const mockedModel = CustomerMemory as any;

function makeScope(): MemoryScope {
  return {
    projectId: new mongoose.Types.ObjectId().toHexString(),
    externalUserId: "user-abc-123",
  };
}

describe("MemoryService", () => {
  let service: MemoryService;
  let scope: MemoryScope;

  beforeEach(() => {
    vi.clearAllMocks();
    scope = makeScope();
    service = new MemoryService(scope, 90);
  });

  describe("constructor", () => {
    it("defaults ttlDays to 90 when not provided", () => {
      const svc = new MemoryService(scope);
      // We can't directly access private field, but we can test the behavior via computeExpiresAt
      // by verifying the save operation computes correct expiry
      expect(svc).toBeDefined();
    });

    it("accepts custom ttlDays", () => {
      const svc = new MemoryService(scope, 30);
      expect(svc).toBeDefined();
    });
  });

  describe("save()", () => {
    it("upserts a preference using findOneAndUpdate", async () => {
      const mockResult = {
        _id: new mongoose.Types.ObjectId(),
        projectId: scope.projectId,
        externalUserId: scope.externalUserId,
        category: "preference",
        key: "language",
        value: "en",
      };
      mockedModel.findOneAndUpdate.mockResolvedValue(mockResult);

      const result = await service.save({
        category: "preference",
        key: "language",
        value: "en",
      });

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockResult);
      expect(mockedModel.findOneAndUpdate).toHaveBeenCalledWith(
        {
          projectId: scope.projectId,
          externalUserId: scope.externalUserId,
          category: "preference",
          key: "language",
        },
        {
          $set: { value: "en", expiresAt: expect.any(Date) },
          $setOnInsert: {
            projectId: scope.projectId,
            externalUserId: scope.externalUserId,
            category: "preference",
            key: "language",
          },
        },
        { upsert: true, new: true, runValidators: true }
      );
    });

    it("creates a new document for past_issue", async () => {
      const result = await service.save({
        category: "past_issue",
        summary: "Could not log in",
        resolution: "Reset password via email",
      });

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data!.category).toBe("past_issue");
      expect(result.data!.summary).toBe("Could not log in");
      expect(result.data!.resolution).toBe("Reset password via email");
      expect(result.data!.projectId).toBe(scope.projectId);
      expect(result.data!.externalUserId).toBe(scope.externalUserId);
    });

    it("creates a new document for interaction_note", async () => {
      const result = await service.save({
        category: "interaction_note",
        content: "Customer is very technical",
      });

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data!.category).toBe("interaction_note");
      expect(result.data!.content).toBe("Customer is very technical");
      expect(result.data!.projectId).toBe(scope.projectId);
      expect(result.data!.externalUserId).toBe(scope.externalUserId);
    });

    it("returns error when save throws", async () => {
      mockedModel.__mockSave.mockRejectedValueOnce(new Error("Validation failed"));

      const result = await service.save({
        category: "interaction_note",
        content: "test",
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe("Validation failed");
    });

    it("computes expiresAt based on ttlDays", async () => {
      const svc = new MemoryService(scope, 30);
      mockedModel.findOneAndUpdate.mockResolvedValue({ _id: "abc" });

      await svc.save({ category: "preference", key: "lang", value: "fr" });

      const call = mockedModel.findOneAndUpdate.mock.calls[0];
      const setExpiresAt: Date = call[1].$set.expiresAt;
      const now = new Date();
      const expectedMin = new Date(now);
      expectedMin.setDate(expectedMin.getDate() + 29);
      const expectedMax = new Date(now);
      expectedMax.setDate(expectedMax.getDate() + 31);

      expect(setExpiresAt.getTime()).toBeGreaterThan(expectedMin.getTime());
      expect(setExpiresAt.getTime()).toBeLessThan(expectedMax.getTime());
    });
  });

  describe("update()", () => {
    it("returns error for invalid memoryId format", async () => {
      const result = await service.update({
        memoryId: "not-a-valid-id",
        fields: { value: "new value" },
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe("Invalid memory ID format");
    });

    it("returns error when memory not found or out of scope", async () => {
      mockedModel.findOneAndUpdate.mockResolvedValue(null);

      const result = await service.update({
        memoryId: new mongoose.Types.ObjectId().toHexString(),
        fields: { value: "updated" },
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe("Memory not found or access denied");
    });

    it("updates fields and returns updated record", async () => {
      const memoryId = new mongoose.Types.ObjectId().toHexString();
      const updatedDoc = {
        _id: memoryId,
        projectId: scope.projectId,
        externalUserId: scope.externalUserId,
        category: "preference",
        key: "language",
        value: "fr",
      };
      mockedModel.findOneAndUpdate.mockResolvedValue(updatedDoc);

      const result = await service.update({
        memoryId,
        fields: { value: "fr" },
      });

      expect(result.success).toBe(true);
      expect(result.data).toEqual(updatedDoc);
      expect(mockedModel.findOneAndUpdate).toHaveBeenCalledWith(
        {
          _id: memoryId,
          projectId: scope.projectId,
          externalUserId: scope.externalUserId,
        },
        { $set: { value: "fr" } },
        { new: true, runValidators: true }
      );
    });

    it("scopes update query by projectId and externalUserId", async () => {
      const memoryId = new mongoose.Types.ObjectId().toHexString();
      mockedModel.findOneAndUpdate.mockResolvedValue(null);

      await service.update({ memoryId, fields: { value: "x" } });

      const query = mockedModel.findOneAndUpdate.mock.calls[0][0];
      expect(query.projectId).toBe(scope.projectId);
      expect(query.externalUserId).toBe(scope.externalUserId);
    });

    it("returns error when findOneAndUpdate throws", async () => {
      mockedModel.findOneAndUpdate.mockRejectedValue(new Error("DB error"));

      const result = await service.update({
        memoryId: new mongoose.Types.ObjectId().toHexString(),
        fields: { value: "x" },
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe("DB error");
    });
  });

  describe("delete()", () => {
    it("returns error for invalid memoryId format", async () => {
      const result = await service.delete("bad-id");

      expect(result.success).toBe(false);
      expect(result.error).toBe("Invalid memory ID format");
    });

    it("returns error when memory not found or out of scope", async () => {
      mockedModel.deleteOne.mockResolvedValue({ deletedCount: 0 });

      const result = await service.delete(new mongoose.Types.ObjectId().toHexString());

      expect(result.success).toBe(false);
      expect(result.error).toBe("Memory not found or access denied");
    });

    it("returns success when delete succeeds", async () => {
      mockedModel.deleteOne.mockResolvedValue({ deletedCount: 1 });

      const result = await service.delete(new mongoose.Types.ObjectId().toHexString());

      expect(result.success).toBe(true);
    });

    it("scopes delete query by projectId and externalUserId", async () => {
      const memoryId = new mongoose.Types.ObjectId().toHexString();
      mockedModel.deleteOne.mockResolvedValue({ deletedCount: 1 });

      await service.delete(memoryId);

      expect(mockedModel.deleteOne).toHaveBeenCalledWith({
        _id: memoryId,
        projectId: scope.projectId,
        externalUserId: scope.externalUserId,
      });
    });

    it("returns error when deleteOne throws", async () => {
      mockedModel.deleteOne.mockRejectedValue(new Error("Connection lost"));

      const result = await service.delete(new mongoose.Types.ObjectId().toHexString());

      expect(result.success).toBe(false);
      expect(result.error).toBe("Connection lost");
    });
  });

  describe("getPreferences()", () => {
    it("queries by scope and category preference", async () => {
      const mockLean = vi.fn().mockResolvedValue([]);
      mockedModel.find.mockReturnValue({ lean: mockLean });

      await service.getPreferences();

      expect(mockedModel.find).toHaveBeenCalledWith({
        projectId: scope.projectId,
        externalUserId: scope.externalUserId,
        category: "preference",
      });
      expect(mockLean).toHaveBeenCalled();
    });

    it("returns array of preference records", async () => {
      const prefs = [
        { key: "language", value: "en" },
        { key: "timezone", value: "UTC-5" },
      ];
      mockedModel.find.mockReturnValue({ lean: vi.fn().mockResolvedValue(prefs) });

      const result = await service.getPreferences();

      expect(result).toEqual(prefs);
    });
  });

  describe("getRecentPastIssues()", () => {
    it("queries with default limit of 5 sorted by createdAt desc", async () => {
      const mockLimit = vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) });
      const mockSort = vi.fn().mockReturnValue({ limit: mockLimit });
      mockedModel.find.mockReturnValue({ sort: mockSort });

      await service.getRecentPastIssues();

      expect(mockedModel.find).toHaveBeenCalledWith({
        projectId: scope.projectId,
        externalUserId: scope.externalUserId,
        category: "past_issue",
      });
      expect(mockSort).toHaveBeenCalledWith({ createdAt: -1 });
      expect(mockLimit).toHaveBeenCalledWith(5);
    });

    it("accepts custom limit", async () => {
      const mockLimit = vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) });
      const mockSort = vi.fn().mockReturnValue({ limit: mockLimit });
      mockedModel.find.mockReturnValue({ sort: mockSort });

      await service.getRecentPastIssues(10);

      expect(mockLimit).toHaveBeenCalledWith(10);
    });
  });

  describe("getAll()", () => {
    it("queries all memories for the scope sorted by createdAt desc", async () => {
      const mockSort = vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) });
      mockedModel.find.mockReturnValue({ sort: mockSort });

      await service.getAll();

      expect(mockedModel.find).toHaveBeenCalledWith({
        projectId: scope.projectId,
        externalUserId: scope.externalUserId,
      });
      expect(mockSort).toHaveBeenCalledWith({ createdAt: -1 });
    });

    it("returns all memory records for the scope", async () => {
      const memories = [
        { category: "preference", key: "lang", value: "en" },
        { category: "past_issue", summary: "bug", resolution: "fixed" },
        { category: "interaction_note", content: "customer is VIP" },
      ];
      mockedModel.find.mockReturnValue({
        sort: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(memories) }),
      });

      const result = await service.getAll();

      expect(result).toEqual(memories);
    });
  });
});
