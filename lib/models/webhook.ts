import mongoose, { Schema, Document } from "mongoose";
import crypto from "crypto";

export interface IWebhook extends Document {
  projectId: mongoose.Types.ObjectId;
  url: string;
  events: string[];
  secret: string;
  isActive: boolean;
  createdAt: Date;
}

const WebhookSchema = new Schema<IWebhook>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    url: { type: String, required: true },
    events: {
      type: [String],
      enum: [
        "usage.50",
        "usage.80",
        "usage.100",
        "request.error",
        "conversation.created",
        "conversation.escalated",
        "conversation.resolved",
        "conversation.db_operation",
      ],
      default: ["usage.80", "usage.100"],
    },
    secret: { type: String, default: () => crypto.randomBytes(24).toString("hex") },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.models.Webhook || mongoose.model<IWebhook>("Webhook", WebhookSchema);
