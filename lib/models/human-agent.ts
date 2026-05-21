import mongoose, { Schema, Document } from "mongoose";

export interface IHumanAgent extends Document {
  projectId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  status: "online" | "away" | "offline";
  skills: string[];
  maxConcurrent: number;
  activeConversations: number;
  lastActiveAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const HumanAgentSchema = new Schema<IHumanAgent>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: ["online", "away", "offline"],
      default: "offline",
    },
    skills: { type: [String], default: [] },
    maxConcurrent: { type: Number, default: 5, min: 1 },
    activeConversations: { type: Number, default: 0, min: 0 },
    lastActiveAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Compound index for project + user lookups (unique per project-user pair)
HumanAgentSchema.index({ projectId: 1, userId: 1 }, { unique: true });

export default mongoose.models.HumanAgent ||
  mongoose.model<IHumanAgent>("HumanAgent", HumanAgentSchema);
