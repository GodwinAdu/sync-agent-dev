import mongoose, { Schema, Document } from "mongoose";

export interface IRequestLog extends Document {
  projectId: mongoose.Types.ObjectId;
  timestamp: Date;
  status: number;
  latencyMs: number;
  toolsUsed: string[];
  error: string | null;
  tokensUsed: number;
}

const RequestLogSchema = new Schema<IRequestLog>({
  projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
  timestamp: { type: Date, default: Date.now, index: true },
  status: { type: Number, required: true },
  latencyMs: { type: Number, default: 0 },
  toolsUsed: { type: [String], default: [] },
  error: { type: String, default: null },
  tokensUsed: { type: Number, default: 0 },
});

// TTL index — auto-delete logs older than 90 days
RequestLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });
// Compound index for project + time range queries
RequestLogSchema.index({ projectId: 1, timestamp: -1 });

export default mongoose.models.RequestLog || mongoose.model<IRequestLog>("RequestLog", RequestLogSchema);
