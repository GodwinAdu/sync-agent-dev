import mongoose, { Schema, Document } from "mongoose";

export interface IConversationMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

export interface IConversation extends Document {
  projectId: mongoose.Types.ObjectId;
  /** Optional external user ID from the client app (for multi-tenant tracking) */
  externalUserId: string | null;
  title: string;
  messages: IConversationMessage[];
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const ConversationSchema = new Schema<IConversation>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    externalUserId: { type: String, default: null, index: true },
    title: { type: String, default: "Untitled conversation" },
    messages: [
      {
        role: { type: String, enum: ["user", "assistant"], required: true },
        content: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

// Compound index for project + user lookups
ConversationSchema.index({ projectId: 1, externalUserId: 1, updatedAt: -1 });
// TTL: auto-delete conversations older than 30 days (configurable per plan later)
ConversationSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

export default mongoose.models.Conversation || mongoose.model<IConversation>("Conversation", ConversationSchema);
