import mongoose, { Schema, Document } from "mongoose";

export type CrawlJobStatus =
  | "queued"
  | "crawling"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled"
  | "cancelling"
  | "limit-reached";

export interface ICrawlPageResult {
  url: string;
  status: "success" | "failed" | "skipped";
  documentId?: string;
  error?: string;
  errorType?: string;
  fingerprint?: string;
  fetchedAt?: Date;
  depth: number;
}

export interface ICrawlJob extends Document {
  projectId: mongoose.Types.ObjectId;
  rootUrl: string;
  maxPages: number;
  maxDepth: number;
  status: CrawlJobStatus;
  // Progress counters
  pagesDiscovered: number;
  pagesProcessed: number;
  pagesFailed: number;
  totalChunksCreated: number;
  // Crawl state
  currentDepth: number;
  // Results
  pageResults: ICrawlPageResult[];
  // Rate limiting
  crawlDelay: number;
  // Error info
  error?: string;
  errorType?: string;
  // Timing
  startedAt?: Date;
  completedAt?: Date;
  // Re-crawl reference
  previousJobId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CrawlPageResultSchema = new Schema<ICrawlPageResult>(
  {
    url: { type: String, required: true },
    status: { type: String, enum: ["success", "failed", "skipped"], required: true },
    documentId: { type: String },
    error: { type: String },
    errorType: { type: String },
    fingerprint: { type: String },
    fetchedAt: { type: Date },
    depth: { type: Number, required: true },
  },
  { _id: false }
);

const CrawlJobSchema = new Schema<ICrawlJob>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    rootUrl: { type: String, required: true },
    maxPages: { type: Number, required: true, default: 50 },
    maxDepth: { type: Number, required: true, default: 3 },
    status: {
      type: String,
      enum: ["queued", "crawling", "processing", "completed", "failed", "cancelled", "cancelling", "limit-reached"],
      default: "queued",
    },
    pagesDiscovered: { type: Number, default: 0 },
    pagesProcessed: { type: Number, default: 0 },
    pagesFailed: { type: Number, default: 0 },
    totalChunksCreated: { type: Number, default: 0 },
    currentDepth: { type: Number, default: 0 },
    pageResults: { type: [CrawlPageResultSchema], default: [] },
    crawlDelay: { type: Number, default: 1000 },
    error: { type: String },
    errorType: { type: String },
    startedAt: { type: Date },
    completedAt: { type: Date },
    previousJobId: { type: Schema.Types.ObjectId, ref: "CrawlJob" },
  },
  { timestamps: true }
);

CrawlJobSchema.index({ projectId: 1, status: 1 });
CrawlJobSchema.index({ projectId: 1, createdAt: -1 });

export default mongoose.models.CrawlJob ||
  mongoose.model<ICrawlJob>("CrawlJob", CrawlJobSchema);
