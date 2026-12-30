import { Types } from "mongoose";
import { readLimited, safeFetch } from "@/lib/net/safe-fetch";
import { openai } from "@ai-sdk/openai";
import { embedMany, embed } from "ai";
import KnowledgeBase, { IKnowledgeBase, IKBDocument } from "@/lib/models/knowledge-base";
import KBChunk from "@/lib/models/kb-chunk";
import { nanoid } from "nanoid";

/**
 * Maximum file sizes for document uploads.
 */
const MAX_PDF_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_MARKDOWN_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Chunking configuration.
 * ~500 tokens per chunk with 50-token overlap.
 * Approximation: 1 token ≈ 4 characters for English text.
 */
const CHUNK_SIZE_CHARS = 2000; // ~500 tokens
const CHUNK_OVERLAP_CHARS = 200; // ~50 tokens overlap

/**
 * Embedding model configuration.
 */
const EMBEDDING_MODEL = "text-embedding-3-small"; // 1536 dimensions

/**
 * Interface for the Knowledge Base service.
 */
export interface IKnowledgeBaseService {
  /** Upload and process a document (PDF, URL, or Markdown) */
  ingestDocument(
    projectId: string,
    input: { type: "pdf" | "url" | "markdown"; content: Buffer | string; title: string }
  ): Promise<IKBDocument>;

  /** Delete a document and its chunks */
  deleteDocument(projectId: string, documentId: string): Promise<void>;

  /** Retrieve top-k similar chunks for a query */
  search(
    projectId: string,
    query: string,
    topK?: number
  ): Promise<{ content: string; documentTitle: string; documentId: string; score: number }[]>;
}

/**
 * Options for constructing the KnowledgeBaseService.
 * Allows dependency injection for testing.
 */
export interface KnowledgeBaseServiceOptions {
  embeddingProvider?: IEmbeddingProvider;
  documentParser?: IDocumentParser;
}

/**
 * Interface for embedding generation (allows mocking in tests).
 */
export interface IEmbeddingProvider {
  generateEmbeddings(texts: string[]): Promise<number[][]>;
  generateEmbedding(text: string): Promise<number[]>;
}

/**
 * Interface for document parsing (allows mocking in tests).
 */
export interface IDocumentParser {
  parsePdf(content: Buffer): Promise<string>;
  crawlUrl(url: string): Promise<string>;
}

/**
 * Default embedding provider using OpenAI text-embedding-3-small.
 */
class OpenAIEmbeddingProvider implements IEmbeddingProvider {
  async generateEmbeddings(texts: string[]): Promise<number[][]> {
    const { embeddings } = await embedMany({
      model: openai.embedding(EMBEDDING_MODEL),
      values: texts,
    });
    return embeddings;
  }

  async generateEmbedding(text: string): Promise<number[]> {
    const { embedding } = await embed({
      model: openai.embedding(EMBEDDING_MODEL),
      value: text,
    });
    return embedding;
  }
}

/**
 * Default document parser for PDF and URL content.
 */
class DefaultDocumentParser implements IDocumentParser {
  /**
   * Extract text from a PDF buffer.
   * Uses a lightweight approach to extract text content from PDF files.
   * Rejects scanned/image PDFs that yield no extractable text.
   */
  async parsePdf(content: Buffer): Promise<string> {
    // Extract text from PDF using basic text stream extraction
    const text = extractTextFromPdf(content);

    if (!text || text.trim().length === 0) {
      throw new KnowledgeBaseError(
        "SCANNED_PDF",
        "The uploaded PDF appears to be scanned or image-based with no extractable text. Only text-based PDFs are supported."
      );
    }

    return text;
  }

  /**
   * Crawl a single URL page and extract text content.
   * Does not follow outbound links.
   */
  async crawlUrl(url: string): Promise<string> {
    const response = await safeFetch(url, {
      headers: {
        "User-Agent": "SyncAgent-KnowledgeBase/1.0",
        Accept: "text/html,application/xhtml+xml,text/plain,text/markdown",
      },
      signal: AbortSignal.timeout(30000), // 30 second timeout
    });

    if (!response.ok) {
      throw new KnowledgeBaseError(
        "URL_FETCH_FAILED",
        `Failed to fetch URL: ${response.status} ${response.statusText}`
      );
    }

    const contentType = response.headers.get("content-type") || "";
    const body = (await readLimited(response, 10 * 1024 * 1024)).toString("utf8");

    if (contentType.includes("text/html") || contentType.includes("application/xhtml")) {
      return extractTextFromHtml(body);
    }

    // Plain text or markdown
    return body;
  }
}

/**
 * Custom error class for Knowledge Base operations.
 */
export class KnowledgeBaseError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "KnowledgeBaseError";
  }
}

/**
 * Split text into chunks of approximately CHUNK_SIZE_CHARS characters
 * with CHUNK_OVERLAP_CHARS overlap between consecutive chunks.
 *
 * Chunks are split at paragraph or sentence boundaries when possible
 * to preserve semantic coherence.
 */
export function chunkText(
  text: string,
  chunkSize: number = CHUNK_SIZE_CHARS,
  overlap: number = CHUNK_OVERLAP_CHARS
): string[] {
  if (!text || text.length === 0) {
    return [];
  }

  if (text.length <= chunkSize) {
    return [text];
  }

  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = start + chunkSize;

    if (end >= text.length) {
      // Last chunk — take everything remaining
      chunks.push(text.slice(start));
      break;
    }

    // Try to find a good break point (paragraph, then sentence, then word)
    const breakPoint = findBreakPoint(text, start, end);
    chunks.push(text.slice(start, breakPoint));

    // Move start forward, accounting for overlap
    start = breakPoint - overlap;
    if (start <= (chunks.length > 1 ? start : 0)) {
      // Prevent infinite loop if overlap is too large
      start = breakPoint;
    }
  }

  return chunks;
}

/**
 * Find the best break point near the target end position.
 * Prefers paragraph breaks (\n\n), then line breaks (\n), then sentence endings, then word boundaries.
 */
function findBreakPoint(text: string, start: number, targetEnd: number): number {
  // Look back from targetEnd to find a good break point
  const searchStart = Math.max(start + Math.floor((targetEnd - start) * 0.7), start);
  const segment = text.slice(searchStart, targetEnd);

  // Try paragraph break
  const lastParagraph = segment.lastIndexOf("\n\n");
  if (lastParagraph !== -1) {
    return searchStart + lastParagraph + 2;
  }

  // Try line break
  const lastLine = segment.lastIndexOf("\n");
  if (lastLine !== -1) {
    return searchStart + lastLine + 1;
  }

  // Try sentence ending (. ! ?)
  const sentenceMatch = segment.match(/[\s\S]*[.!?]\s/);
  if (sentenceMatch) {
    return searchStart + sentenceMatch[0].length;
  }

  // Try word boundary (space)
  const lastSpace = segment.lastIndexOf(" ");
  if (lastSpace !== -1) {
    return searchStart + lastSpace + 1;
  }

  // No good break point found — break at target
  return targetEnd;
}

/**
 * Extract text content from a PDF buffer.
 *
 * This uses a basic approach to extract text streams from PDF content.
 * It handles common PDF text encodings and stream formats.
 */
function extractTextFromPdf(buffer: Buffer): string {
  const content = buffer.toString("latin1");
  const textParts: string[] = [];

  // Extract text between BT (Begin Text) and ET (End Text) operators
  const btEtRegex = /BT\s([\s\S]*?)ET/g;
  let match: RegExpExecArray | null;

  while ((match = btEtRegex.exec(content)) !== null) {
    const textBlock = match[1];

    // Extract text from Tj (show text) and TJ (show text array) operators
    const tjRegex = /\(([^)]*)\)\s*Tj/g;
    let tjMatch: RegExpExecArray | null;
    while ((tjMatch = tjRegex.exec(textBlock)) !== null) {
      textParts.push(decodePdfString(tjMatch[1]));
    }

    // Extract text from TJ arrays
    const tjArrayRegex = /\[(.*?)\]\s*TJ/g;
    let tjArrayMatch: RegExpExecArray | null;
    while ((tjArrayMatch = tjArrayRegex.exec(textBlock)) !== null) {
      const arrayContent = tjArrayMatch[1];
      const stringRegex = /\(([^)]*)\)/g;
      let strMatch: RegExpExecArray | null;
      while ((strMatch = stringRegex.exec(arrayContent)) !== null) {
        textParts.push(decodePdfString(strMatch[1]));
      }
    }
  }

  // Also try to extract from stream objects (for compressed content)
  // Look for plain text patterns that might indicate readable content
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  while ((match = streamRegex.exec(content)) !== null) {
    const streamContent = match[1];
    // Only process if it looks like it contains text operators
    if (streamContent.includes("Tj") || streamContent.includes("TJ")) {
      const innerBtEt = /BT\s([\s\S]*?)ET/g;
      let innerMatch: RegExpExecArray | null;
      while ((innerMatch = innerBtEt.exec(streamContent)) !== null) {
        const innerBlock = innerMatch[1];
        const innerTj = /\(([^)]*)\)\s*Tj/g;
        let innerTjMatch: RegExpExecArray | null;
        while ((innerTjMatch = innerTj.exec(innerBlock)) !== null) {
          textParts.push(decodePdfString(innerTjMatch[1]));
        }
      }
    }
  }

  return textParts.join(" ").replace(/\s+/g, " ").trim();
}

/**
 * Decode a PDF string, handling common escape sequences.
 */
function decodePdfString(str: string): string {
  return str
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\\\/g, "\\")
    .replace(/\\([()])/g, "$1");
}

/**
 * Extract text content from HTML, stripping tags and normalizing whitespace.
 */
function extractTextFromHtml(html: string): string {
  // Remove script and style elements
  let text = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "");
  text = text.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "");

  // Remove HTML comments
  text = text.replace(/<!--[\s\S]*?-->/g, "");

  // Replace block-level elements with newlines
  text = text.replace(/<\/(p|div|h[1-6]|li|tr|br|hr)[^>]*>/gi, "\n");
  text = text.replace(/<br[^>]*\/?>/gi, "\n");

  // Remove all remaining HTML tags
  text = text.replace(/<[^>]+>/g, " ");

  // Decode common HTML entities
  text = text.replace(/&nbsp;/g, " ");
  text = text.replace(/&amp;/g, "&");
  text = text.replace(/&lt;/g, "<");
  text = text.replace(/&gt;/g, ">");
  text = text.replace(/&quot;/g, '"');
  text = text.replace(/&#39;/g, "'");
  text = text.replace(/&#x27;/g, "'");

  // Normalize whitespace
  text = text.replace(/[ \t]+/g, " ");
  text = text.replace(/\n\s*\n/g, "\n\n");

  return text.trim();
}

/**
 * Compute a simple content hash for incremental update detection.
 * Uses a fast string hash to detect changes without re-processing unchanged documents.
 */
function computeContentHash(content: string | Buffer): string {
  const str = typeof content === "string" ? content : content.toString("base64").slice(0, 10000);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash + char) | 0;
  }
  return hash.toString(36);
}

/**
 * KnowledgeBaseService implementation.
 *
 * Handles document ingestion (PDF, URL, Markdown), text chunking,
 * embedding generation, vector storage, and semantic search.
 */
export class KnowledgeBaseService implements IKnowledgeBaseService {
  private embeddingProvider: IEmbeddingProvider;
  private documentParser: IDocumentParser;

  constructor(options: KnowledgeBaseServiceOptions = {}) {
    this.embeddingProvider = options.embeddingProvider ?? new OpenAIEmbeddingProvider();
    this.documentParser = options.documentParser ?? new DefaultDocumentParser();
  }

  /**
   * Ingest a document into the Knowledge Base.
   *
   * Validates file size, extracts text, chunks it, generates embeddings,
   * and stores chunks in the kbchunks collection.
   *
   * Supports incremental updates — if a document with the same title already
   * exists and content hasn't changed, it skips re-indexing.
   *
   * Requirements: 3.1, 3.2, 3.3, 3.6, 3.7, 3.8
   */
  async ingestDocument(
    projectId: string,
    input: { type: "pdf" | "url" | "markdown"; content: Buffer | string; title: string }
  ): Promise<IKBDocument> {
    const { type, content, title } = input;

    // Validate file size
    this.validateFileSize(type, content);

    // Get or create the Knowledge Base for this project
    let kb = await KnowledgeBase.findOne({ projectId });
    if (!kb) {
      kb = await KnowledgeBase.create({ projectId, documents: [], totalChunks: 0 });
    }

    // Check for incremental update — if document with same title exists
    const contentHash = computeContentHash(content);
    const existingDoc = kb.documents.find((d: IKBDocument) => d.title === title);
    if (existingDoc && existingDoc.status === "ready") {
      // Check if content has changed by comparing hash stored in metadata
      const existingChunk = await KBChunk.findOne({
        projectId,
        documentId: existingDoc.id,
      }).lean();

      if (existingChunk) {
        // If document exists and is ready, check if we need to re-index
        // For simplicity, we use the content hash approach
        const existingHash = (existingChunk as any).metadata?.contentHash;
        if (existingHash === contentHash) {
          // Content hasn't changed — skip re-indexing
          return existingDoc;
        }
      }

      // Content changed — delete old chunks and re-index
      await this.removeDocumentChunks(projectId, existingDoc.id);
      kb.documents = kb.documents.filter((d: IKBDocument) => d.id !== existingDoc.id);
      kb.totalChunks -= existingDoc.chunkCount;
    }

    // Create document entry
    const documentId = nanoid();
    const sizeBytes =
      typeof content === "string" ? Buffer.byteLength(content, "utf-8") : content.length;

    const document: IKBDocument = {
      id: documentId,
      title,
      type,
      sizeBytes,
      chunkCount: 0,
      status: "processing",
      uploadedAt: new Date(),
    };

    kb.documents.push(document);
    await kb.save();

    try {
      // Extract text based on document type
      const text = await this.extractText(type, content);

      if (!text || text.trim().length === 0) {
        throw new KnowledgeBaseError(
          "NO_CONTENT",
          "No text content could be extracted from the document."
        );
      }

      // Chunk the text
      const chunks = chunkText(text);

      // Generate embeddings for all chunks
      const embeddings = await this.embeddingProvider.generateEmbeddings(
        chunks.map((c) => c.slice(0, 8000)) // Limit input to avoid token limits
      );

      // Store chunks with embeddings
      const chunkDocs = chunks.map((chunkContent, index) => ({
        projectId,
        documentId,
        content: chunkContent,
        embedding: embeddings[index],
        metadata: {
          documentTitle: title,
          chunkIndex: index,
          contentHash,
        },
      }));

      await KBChunk.insertMany(chunkDocs);

      // Update document status
      const docIndex = kb.documents.findIndex((d: IKBDocument) => d.id === documentId);
      if (docIndex !== -1) {
        kb.documents[docIndex].status = "ready";
        kb.documents[docIndex].chunkCount = chunks.length;
      }
      kb.totalChunks += chunks.length;
      await kb.save();

      return kb.documents[docIndex];
    } catch (error) {
      // Update document status to error
      const docIndex = kb.documents.findIndex((d: IKBDocument) => d.id === documentId);
      if (docIndex !== -1) {
        kb.documents[docIndex].status = "error";
        kb.documents[docIndex].error =
          error instanceof Error ? error.message : "Unknown error during ingestion";
      }
      await kb.save();

      if (error instanceof KnowledgeBaseError) {
        throw error;
      }

      throw new KnowledgeBaseError(
        "INGESTION_FAILED",
        `Failed to ingest document: ${error instanceof Error ? error.message : "Unknown error"}. Supported formats: PDF, URL, Markdown.`
      );
    }
  }

  /**
   * Delete a document and all its associated chunks.
   *
   * Requirements: 3.1
   */
  async deleteDocument(projectId: string, documentId: string): Promise<void> {
    const kb = await KnowledgeBase.findOne({ projectId });
    if (!kb) {
      throw new KnowledgeBaseError("NOT_FOUND", "Knowledge Base not found for this project.");
    }

    const document = kb.documents.find((d: IKBDocument) => d.id === documentId);
    if (!document) {
      throw new KnowledgeBaseError("NOT_FOUND", "Document not found.");
    }

    // Remove all chunks for this document
    await this.removeDocumentChunks(projectId, documentId);

    // Remove document from KB metadata
    kb.documents = kb.documents.filter((d: IKBDocument) => d.id !== documentId);
    kb.totalChunks -= document.chunkCount;
    if (kb.totalChunks < 0) kb.totalChunks = 0;
    await kb.save();
  }

  /**
   * Search the Knowledge Base using Atlas Vector Search.
   * Returns the top-k most similar chunks by cosine similarity.
   *
   * Requirements: 3.4, 3.5
   */
  async search(
    projectId: string,
    query: string,
    topK: number = 5
  ): Promise<{ content: string; documentTitle: string; documentId: string; score: number }[]> {
    // Generate embedding for the query
    const queryEmbedding = await this.embeddingProvider.generateEmbedding(query);

    // Convert projectId string to ObjectId for the filter
    const projectObjectId = new Types.ObjectId(projectId);

    // Use Atlas Vector Search aggregation pipeline
    const results = await KBChunk.aggregate([
      {
        $vectorSearch: {
          index: "vector_index",
          path: "embedding",
          queryVector: queryEmbedding,
          numCandidates: topK * 10,
          limit: topK,
          filter: {
            projectId: { $eq: projectObjectId },
          },
        },
      },
      {
        $project: {
          content: 1,
          documentId: 1,
          "metadata.documentTitle": 1,
          score: { $meta: "vectorSearchScore" },
        },
      },
    ]);

    return results.map((result: any) => ({
      content: result.content,
      documentTitle: result.metadata.documentTitle,
      documentId: result.documentId,
      score: result.score,
    }));
  }

  /**
   * Validate file size based on document type.
   */
  private validateFileSize(type: "pdf" | "url" | "markdown", content: Buffer | string): void {
    if (type === "url") {
      // URL type doesn't have a file size to validate at upload time
      return;
    }

    const sizeBytes =
      typeof content === "string" ? Buffer.byteLength(content, "utf-8") : content.length;

    if (type === "pdf" && sizeBytes > MAX_PDF_SIZE_BYTES) {
      throw new KnowledgeBaseError(
        "FILE_TOO_LARGE",
        `PDF file exceeds the maximum size of 50MB. Uploaded file is ${(sizeBytes / (1024 * 1024)).toFixed(1)}MB.`
      );
    }

    if (type === "markdown" && sizeBytes > MAX_MARKDOWN_SIZE_BYTES) {
      throw new KnowledgeBaseError(
        "FILE_TOO_LARGE",
        `Markdown file exceeds the maximum size of 10MB. Uploaded file is ${(sizeBytes / (1024 * 1024)).toFixed(1)}MB.`
      );
    }
  }

  /**
   * Extract text from content based on document type.
   */
  private async extractText(type: "pdf" | "url" | "markdown", content: Buffer | string): Promise<string> {
    switch (type) {
      case "pdf": {
        if (typeof content === "string") {
          throw new KnowledgeBaseError(
            "INVALID_INPUT",
            "PDF content must be provided as a Buffer."
          );
        }
        return this.documentParser.parsePdf(content);
      }

      case "url": {
        if (typeof content !== "string") {
          throw new KnowledgeBaseError(
            "INVALID_INPUT",
            "URL must be provided as a string."
          );
        }
        return this.documentParser.crawlUrl(content);
      }

      case "markdown": {
        if (typeof content !== "string") {
          throw new KnowledgeBaseError(
            "INVALID_INPUT",
            "Markdown content must be provided as a string."
          );
        }
        return content;
      }

      default:
        throw new KnowledgeBaseError(
          "UNSUPPORTED_FORMAT",
          `Unsupported document type: ${type}. Supported formats: PDF, URL, Markdown.`
        );
    }
  }

  /**
   * Remove all chunks for a specific document.
   */
  private async removeDocumentChunks(projectId: string, documentId: string): Promise<void> {
    await KBChunk.deleteMany({ projectId, documentId });
  }
}

/**
 * Create a KnowledgeBaseService instance with default configuration.
 */
export function createKnowledgeBaseService(
  options?: KnowledgeBaseServiceOptions
): KnowledgeBaseService {
  return new KnowledgeBaseService(options);
}
