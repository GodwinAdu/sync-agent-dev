import mongoose, { Schema, Document } from "mongoose";

export interface IDbOperationLog {
  type: "read" | "create" | "update" | "delete";
  collection: string;
  success: boolean;
  timestamp: Date;
}

export interface IConversationMessage {
  role: "user" | "assistant" | "human_agent" | "system";
  content: string;
  timestamp: Date;
  channel?: string;
  /** The provider's id of a message that came in, to notice one that is sent twice. */
  externalId?: string;
  attachments?: { type: string; url: string; placeholder: string; size?: number }[];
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

  // Customer agent mode fields
  status: "open" | "pending_handoff" | "human_assigned" | "resolved" | "closed";
  channel: "widget" | "whatsapp" | "email" | "sms" | "slack" | "discord";
  assignedTo: mongoose.Types.ObjectId | null;
  escalationReason: string | null;
  sentimentScore: number | null;
  satisfactionRating: number | null;
  resolvedAt: Date | null;
  resolvedBy: "ai" | "human" | null;
  dbOperations: IDbOperationLog[];
  deliveryStatus: "ok" | "failed" | null;
  deliveryError: string | null;
}

const ConversationSchema = new Schema<IConversation>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    externalUserId: { type: String, default: null, index: true },
    title: { type: String, default: "Untitled conversation" },
    messages: [
      {
        role: { type: String, enum: ["user", "assistant", "human_agent", "system"], required: true },
        content: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        channel: { type: String },
        externalId: { type: String },
        attachments: [
          {
            type: { type: String, required: true },
            url: { type: String, required: true },
            placeholder: { type: String, required: true },
            size: { type: Number },
          },
        ],
      },
    ],
    metadata: { type: Schema.Types.Mixed, default: {} },

    // Customer agent mode fields
    status: {
      type: String,
      enum: ["open", "pending_handoff", "human_assigned", "resolved", "closed"],
      default: "open",
    },
    channel: {
      type: String,
      enum: ["widget", "whatsapp", "email", "sms", "slack", "discord"],
      default: "widget",
    },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User", default: null },
    escalationReason: { type: String, default: null },
    sentimentScore: { type: Number, default: null, min: -1, max: 1 },
    satisfactionRating: { type: Number, default: null, min: 1, max: 5 },
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: String, enum: ["ai", "human", null], default: null },
    dbOperations: [
      {
        type: { type: String, enum: ["read", "create", "update", "delete"], required: true },
        collection: { type: String, required: true },
        success: { type: Boolean, required: true },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    deliveryStatus: { type: String, enum: ["ok", "failed", null], default: null },
    deliveryError: { type: String, default: null },
  },
  { timestamps: true }
);

// Compound index for project + user lookups
ConversationSchema.index({ projectId: 1, externalUserId: 1, updatedAt: -1 });
// TTL: auto-delete conversations older than 30 days (configurable later)
ConversationSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });
// Index for inbox queries (pending/assigned conversations)
ConversationSchema.index({ projectId: 1, status: 1, updatedAt: -1 });

export default mongoose.models.Conversation || mongoose.model<IConversation>("Conversation", ConversationSchema);
