/**
 * Document Ingestion for the KB Site Crawler.
 *
 * Integrates crawled pages with the existing KnowledgeBaseService pipeline.
 * After a page is successfully fetched, this module:
 * 1. Creates a KBDocumentEntry with type "url", sourceUrl, title, and crawlJobId
 * 2. Extracts text from the HTML content
 * 3. Chunks, embeds, and stores the content using the existing pipeline
 * 4. Tracks totalChunksCreated on the CrawlJob
 *
 * Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6
 */

import KnowledgeBase, { IKBDocument } from "@/lib/models/knowledge-base";
import KBChunk from "@/lib/models/kb-chunk";
import CrawlJob from "@/lib/models/crawl-job";
import { nanoid } from "nanoid";
import {
  KnowledgeBaseService,
  IEmbeddingProvider,
  chunkText,
} from "@/lib/agent/customer/knowledge-base";
import { TitleExtractor } from "./title-extractor";

/**
 * Options for ingesting a crawled page into the knowledge base.
 */
export interface IngestCrawledPageOptions {
  projectId: string;
  crawlJobId: string;
  url: string;
  html: string;
  title?: string;
}

/**
 * Result of a successful page ingestion.
 */
export interface IngestCrawledPageResult {
  documentId: string;
  chunkCount: number;
}

/**
 * Options for creating a document entry without full ingestion.
 */
export interface CreateDocumentEntryOptions {
  projectId: string;
  crawlJobId: string;
  url: string;
  title: string;
}

/**
 * Dependencies for the DocumentIngestionService (allows testing via DI).
 */
export interface DocumentIngestionDeps {
  embeddingProvider?: IEmbeddingProvider;
  titleExtractor?: { extractTitle(html: string, pageUrl: string): string };
}

/**
 * Extract text content from HTML, stripping tags and normalizing whitespace.
 * Mirrors the logic in KnowledgeBaseService for consistency.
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
 * Create a KBDocument entry for a crawled page.
 *
 * Creates the subdocument in the KnowledgeBase collection with:
 * - type: "url"
 * - sourceUrl: the page URL
 * - title: extracted or provided title
 * - crawlJobId: the associated crawl job
 * - status: "processing" (will be updated after chunking/embedding)
 *
 * Requirements: 6.1, 6.6
 */
export async function createDocumentEntry(
  options: CreateDocumentEntryOptions
): Promise<IKBDocument> {
  const { projectId, crawlJobId, url, title } = options;

  const documentId = nanoid();

  const document: IKBDocument = {
    id: documentId,
    title,
    type: "url",
    sourceUrl: url,
    sizeBytes: 0,
    chunkCount: 0,
    status: "processing",
    uploadedAt: new Date(),
    crawlJobId,
  };

  // Get or create the Knowledge Base for this project
  let kb = await KnowledgeBase.findOne({ projectId });
  if (!kb) {
    kb = await KnowledgeBase.create({ projectId, documents: [], totalChunks: 0 });
  }

  kb.documents.push(document);
  await kb.save();

  return document;
}

/**
 * Ingest a crawled page into the knowledge base.
 *
 * This function:
 * 1. Extracts the title from HTML (or uses the provided title)
 * 2. Creates a KBDocumentEntry with type "url", sourceUrl, title, and crawlJobId
 * 3. Extracts text from the HTML
 * 4. Chunks the text using the same pipeline as single-URL ingestion
 * 5. Generates embeddings for each chunk
 * 6. Stores chunks in the KBChunk collection
 * 7. Updates the document status to "ready"
 * 8. Increments totalChunksCreated on the CrawlJob
 *
 * On failure, marks the document with error status and throws.
 *
 * Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6
 */
export async function ingestCrawledPage(
  options: IngestCrawledPageOptions,
  deps: DocumentIngestionDeps = {}
): Promise<IngestCrawledPageResult> {
  const { projectId, crawlJobId, url, html } = options;

  const titleExtractor = deps.titleExtractor ?? new TitleExtractor();

  // 1. Extract title from HTML or use provided title (Req 6.2, 6.3)
  const title = options.title ?? titleExtractor.extractTitle(html, url);

  // 2. Create document entry (Req 6.1, 6.6)
  const document = await createDocumentEntry({
    projectId,
    crawlJobId,
    url,
    title,
  });

  try {
    // 3. Extract text from HTML (Req 6.4 — same pipeline as single-URL ingestion)
    const text = extractTextFromHtml(html);

    if (!text || text.trim().length === 0) {
      throw new Error("No text content could be extracted from the page.");
    }

    // Update sizeBytes now that we have the text
    const sizeBytes = Buffer.byteLength(text, "utf-8");

    // 4. Chunk the text (same chunking as KnowledgeBaseService)
    const chunks = chunkText(text);

    // 5. Generate embeddings
    let embeddings: number[][];
    if (deps.embeddingProvider) {
      embeddings = await deps.embeddingProvider.generateEmbeddings(
        chunks.map((c) => c.slice(0, 8000))
      );
    } else {
      // Use the default KnowledgeBaseService embedding provider
      const kbService = new KnowledgeBaseService();
      // Access the embedding provider through a fresh instance
      // We need to generate embeddings directly
      const { embedMany } = await import("ai");
      const { openai } = await import("@ai-sdk/openai");
      const { embeddings: generated } = await embedMany({
        model: openai.embedding("text-embedding-3-small"),
        values: chunks.map((c) => c.slice(0, 8000)),
      });
      embeddings = generated;
    }

    // 6. Store chunks in KBChunk collection
    const chunkDocs = chunks.map((chunkContent, index) => ({
      projectId,
      documentId: document.id,
      content: chunkContent,
      embedding: embeddings[index],
      metadata: {
        documentTitle: title,
        chunkIndex: index,
      },
    }));

    if (chunkDocs.length > 0) {
      await KBChunk.insertMany(chunkDocs);
    }

    // 7. Update document status to "ready"
    const kb = await KnowledgeBase.findOne({ projectId });
    if (kb) {
      const docIndex = kb.documents.findIndex(
        (d: IKBDocument) => d.id === document.id
      );
      if (docIndex !== -1) {
        kb.documents[docIndex].status = "ready";
        kb.documents[docIndex].chunkCount = chunks.length;
        kb.documents[docIndex].sizeBytes = sizeBytes;
      }
      kb.totalChunks += chunks.length;
      await kb.save();
    }

    // 8. Increment totalChunksCreated on the CrawlJob (Req 6.4)
    await CrawlJob.findByIdAndUpdate(crawlJobId, {
      $inc: { totalChunksCreated: chunks.length },
    });

    return {
      documentId: document.id,
      chunkCount: chunks.length,
    };
  } catch (error) {
    // Mark document with error status (Req 6.5)
    const kb = await KnowledgeBase.findOne({ projectId });
    if (kb) {
      const docIndex = kb.documents.findIndex(
        (d: IKBDocument) => d.id === document.id
      );
      if (docIndex !== -1) {
        kb.documents[docIndex].status = "error";
        kb.documents[docIndex].error =
          error instanceof Error ? error.message : "Unknown ingestion error";
      }
      await kb.save();
    }

    throw error;
  }
}
