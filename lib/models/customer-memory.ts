import mongoose, { Schema, Document } from "mongoose";

export type MemoryCategory = "preference" | "past_issue" | "interaction_note";

export interface ICustomerMemory extends Document {
  projectId: mongoose.Types.ObjectId;
  externalUserId: string;
  category: MemoryCategory;
  key: string | null;
  value: string | null;
  summary: string | null;
  resolution: string | null;
  content: string | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const CustomerMemorySchema = new Schema<ICustomerMemory>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    externalUserId: { type: String, required: true },
    category: {
      type: String,
      enum: ["preference", "past_issue", "interaction_note"],
      required: true,
    },
    key: { type: String, default: null },
    value: { type: String, default: null },
    summary: { type: String, default: null },
    resolution: { type: String, default: null },
    content: { type: String, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// Compound index for efficient per-category queries
CustomerMemorySchema.index({ projectId: 1, externalUserId: 1, category: 1 });

// Unique constraint for preference upsert (one key per user per project)
CustomerMemorySchema.index(
  { projectId: 1, externalUserId: 1, category: 1, key: 1 },
  { unique: true, partialFilterExpression: { category: "preference", key: { $ne: null } } }
);

// TTL index — MongoDB auto-deletes documents when expiresAt is reached
CustomerMemorySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Custom validation based on category
CustomerMemorySchema.pre("validate", function () {
  if (this.category === "preference") {
    if (!this.key) this.invalidate("key", "key is required for preference memories");
    if (!this.value) this.invalidate("value", "value is required for preference memories");
  }
  if (this.category === "past_issue") {
    if (!this.summary) this.invalidate("summary", "summary is required for past_issue memories");
    if (!this.resolution) this.invalidate("resolution", "resolution is required for past_issue memories");
  }
  if (this.category === "interaction_note") {
    if (!this.content) this.invalidate("content", "content is required for interaction_note memories");
  }
});

export default mongoose.models.CustomerMemory ||
  mongoose.model<ICustomerMemory>("CustomerMemory", CustomerMemorySchema);
