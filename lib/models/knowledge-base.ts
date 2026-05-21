import mongoose, { Schema, Document } from "mongoose";

export interface IKBDocument {
  id: string;
  title: string;
  type: "pdf" | "url" | "markdown";
  sourceUrl?: string;
  sizeBytes: number;
  chunkCount: number;
  status: "processing" | "ready" | "error";
  error?: string;
  uploadedAt: Date;
  crawlJobId?: string;
}

export interface IKnowledgeBase extends Document {
  projectId: mongoose.Types.ObjectId;
  documents: IKBDocument[];
  totalChunks: number;
  createdAt: Date;
  updatedAt: Date;
}

const KBDocumentSchema = new Schema<IKBDocument>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    type: { type: String, enum: ["pdf", "url", "markdown"], required: true },
    sourceUrl: { type: String },
    sizeBytes: { type: Number, required: true },
    chunkCount: { type: Number, default: 0 },
    status: { type: String, enum: ["processing", "ready", "error"], default: "processing" },
    error: { type: String },
    uploadedAt: { type: Date, default: Date.now },
    crawlJobId: { type: String },
  },
  { _id: false }
);

const KnowledgeBaseSchema = new Schema<IKnowledgeBase>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    documents: { type: [KBDocumentSchema], default: [] },
    totalChunks: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.models.KnowledgeBase ||
  mongoose.model<IKnowledgeBase>("KnowledgeBase", KnowledgeBaseSchema);
