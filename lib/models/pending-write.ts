import mongoose, { Schema, Document } from "mongoose";

/** A change the agent has proposed and the user has not confirmed yet. */
export interface IPendingWrite extends Document<string> {
  _id: string;
  projectId: string;
  /** Who and what the proposal belongs to: the user, their data scope and the database. */
  scope: string;
  /** The request that proposed it. It can only be confirmed by a later one. */
  requestId: string;
  tool: string;
  /** JSON text, because field names such as "$set" and "a.b" don't store well as keys. */
  args: string;
  expiresAt: Date;
}

const PendingWriteSchema = new Schema<IPendingWrite>({
  _id: { type: String, required: true },
  projectId: { type: String, required: true },
  scope: { type: String, required: true },
  requestId: { type: String, required: true },
  tool: { type: String, required: true },
  args: { type: String, required: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

export default (mongoose.models.PendingWrite as mongoose.Model<IPendingWrite>) ||
  mongoose.model<IPendingWrite>("PendingWrite", PendingWriteSchema);
