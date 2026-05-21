import mongoose, { Schema, Document } from "mongoose";

export interface IFlowNode {
  id: string;
  type: "decision" | "response" | "terminal";
  content: string;
  options?: { label: string; nextNodeId: string }[];
  terminalAction?: "resolve" | "escalate";
  isEntry?: boolean;
}

export interface IConversationFlow extends Document {
  projectId: mongoose.Types.ObjectId;
  name: string;
  triggerPhrases: string[];
  priority: number;
  isActive: boolean;
  nodes: IFlowNode[];
  createdAt: Date;
  updatedAt: Date;
}

const FlowNodeSchema = new Schema<IFlowNode>(
  {
    id: { type: String, required: true },
    type: { type: String, enum: ["decision", "response", "terminal"], required: true },
    content: { type: String, required: true },
    options: [
      {
        label: { type: String, required: true },
        nextNodeId: { type: String, required: true },
      },
    ],
    terminalAction: { type: String, enum: ["resolve", "escalate"] },
    isEntry: { type: Boolean, default: false },
  },
  { _id: false }
);

const ConversationFlowSchema = new Schema<IConversationFlow>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    name: { type: String, required: true },
    triggerPhrases: { type: [String], required: true },
    priority: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    nodes: { type: [FlowNodeSchema], required: true },
  },
  { timestamps: true }
);

// Index for looking up active flows by project
ConversationFlowSchema.index({ projectId: 1, isActive: 1 });

export default mongoose.models.ConversationFlow ||
  mongoose.model<IConversationFlow>("ConversationFlow", ConversationFlowSchema);
