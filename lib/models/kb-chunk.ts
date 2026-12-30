import mongoose, { Schema, Document } from "mongoose";

export interface IKBChunk extends Document {
  projectId: mongoose.Types.ObjectId;
  documentId: string;
  content: string;
  embedding: number[]; // as long as SYNCAGENT_EMBEDDINGS makes them; 1536 by default
  metadata: {
    documentTitle: string;
    chunkIndex: number;
    pageNumber?: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const KBChunkSchema = new Schema<IKBChunk>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    documentId: { type: String, required: true },
    content: { type: String, required: true },
    embedding: { type: [Number], required: true },
    metadata: {
      documentTitle: { type: String, required: true },
      chunkIndex: { type: Number, required: true },
      pageNumber: { type: Number },
    },
  },
  { timestamps: true }
);

// Compound index for chunk lookups by project and document
KBChunkSchema.index({ projectId: 1, documentId: 1 });

/**
 * Atlas Vector Search Index Configuration
 *
 * This index must be created in MongoDB Atlas (not via Mongoose) using the
 * Atlas UI or Atlas Admin API. The configuration below documents the required
 * index definition:
 *
 * Index Name: "vector_index"
 * Collection: "kbchunks"
 * Definition:
 * {
 *   "fields": [
 *     {
 *       "type": "vector",
 *       "path": "embedding",
 *       "numDimensions": 1536,
 *       "similarity": "cosine"
 *     },
 *     {
 *       "type": "filter",
 *       "path": "projectId"
 *     },
 *     {
 *       "type": "filter",
 *       "path": "documentId"
 *     }
 *   ]
 * }
 */

export default mongoose.models.KBChunk ||
  mongoose.model<IKBChunk>("KBChunk", KBChunkSchema);
