import mongoose from "mongoose";
import CustomerMemory, { ICustomerMemory, MemoryCategory } from "@/lib/models/customer-memory";

export interface MemoryScope {
  projectId: string;
  externalUserId: string;
}

export interface SavePreferenceInput {
  category: "preference";
  key: string;
  value: string;
}

export interface SavePastIssueInput {
  category: "past_issue";
  summary: string;
  resolution: string;
}

export interface SaveInteractionNoteInput {
  category: "interaction_note";
  content: string;
}

export type SaveMemoryInput = SavePreferenceInput | SavePastIssueInput | SaveInteractionNoteInput;

export interface UpdateMemoryInput {
  memoryId: string;
  fields: Partial<{
    key: string;
    value: string;
    summary: string;
    resolution: string;
    content: string;
  }>;
}

export interface MemoryServiceResult<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

export class MemoryService {
  private scope: MemoryScope;
  private ttlDays: number;

  constructor(scope: MemoryScope, ttlDays: number = 90) {
    this.scope = scope;
    this.ttlDays = ttlDays;
  }

  private computeExpiresAt(): Date {
    const expires = new Date();
    expires.setDate(expires.getDate() + this.ttlDays);
    return expires;
  }

  async save(input: SaveMemoryInput): Promise<MemoryServiceResult<ICustomerMemory>> {
    try {
      if (input.category === "preference") {
        const result = await CustomerMemory.findOneAndUpdate(
          {
            projectId: this.scope.projectId,
            externalUserId: this.scope.externalUserId,
            category: "preference",
            key: input.key,
          },
          {
            $set: { value: input.value, expiresAt: this.computeExpiresAt() },
            $setOnInsert: {
              projectId: this.scope.projectId,
              externalUserId: this.scope.externalUserId,
              category: "preference",
              key: input.key,
            },
          },
          { upsert: true, new: true, runValidators: true }
        );
        return { success: true, data: result };
      }

      const doc = new CustomerMemory({
        projectId: this.scope.projectId,
        externalUserId: this.scope.externalUserId,
        category: input.category,
        ...(input.category === "past_issue"
          ? { summary: input.summary, resolution: input.resolution }
          : { content: input.content }),
        expiresAt: this.computeExpiresAt(),
      });
      await doc.save();
      return { success: true, data: doc };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async update(input: UpdateMemoryInput): Promise<MemoryServiceResult<ICustomerMemory>> {
    if (!mongoose.Types.ObjectId.isValid(input.memoryId)) {
      return { success: false, error: "Invalid memory ID format" };
    }
    try {
      const record = await CustomerMemory.findOneAndUpdate(
        {
          _id: input.memoryId,
          projectId: this.scope.projectId,
          externalUserId: this.scope.externalUserId,
        },
        { $set: input.fields },
        { new: true, runValidators: true }
      );
      if (!record) return { success: false, error: "Memory not found or access denied" };
      return { success: true, data: record };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async delete(memoryId: string): Promise<MemoryServiceResult> {
    if (!mongoose.Types.ObjectId.isValid(memoryId)) {
      return { success: false, error: "Invalid memory ID format" };
    }
    try {
      const result = await CustomerMemory.deleteOne({
        _id: memoryId,
        projectId: this.scope.projectId,
        externalUserId: this.scope.externalUserId,
      });
      if (result.deletedCount === 0) return { success: false, error: "Memory not found or access denied" };
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async getPreferences(): Promise<ICustomerMemory[]> {
    return CustomerMemory.find({
      projectId: this.scope.projectId,
      externalUserId: this.scope.externalUserId,
      category: "preference",
    }).lean();
  }

  async getRecentPastIssues(limit: number = 5): Promise<ICustomerMemory[]> {
    return CustomerMemory.find({
      projectId: this.scope.projectId,
      externalUserId: this.scope.externalUserId,
      category: "past_issue",
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
  }

  async getAll(): Promise<ICustomerMemory[]> {
    return CustomerMemory.find({
      projectId: this.scope.projectId,
      externalUserId: this.scope.externalUserId,
    })
      .sort({ createdAt: -1 })
      .lean();
  }
}
