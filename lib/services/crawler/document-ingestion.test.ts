/**
 * Unit tests for the document ingestion module.
 *
 * Tests the integration between the crawler and the KnowledgeBaseService pipeline.
 * Uses mocks for database operations and embedding generation.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  ingestCrawledPage,
  createDocumentEntry,
  IngestCrawledPageOptions,
  CreateDocumentEntryOptions,
  DocumentIngestionDeps,
} from "./document-ingestion";

// Mock the models
vi.mock("@/lib/models/knowledge-base", () => {
  const mockKb = {
    documents: [] as any[],
    totalChunks: 0,
    save: vi.fn().mockResolvedValue(undefined),
  };

  return {
    default: {
      findOne: vi.fn().mockResolvedValue(mockKb),
      create: vi.fn().mockResolvedValue(mockKb),
    },
    __mockKb: mockKb,
  };
});

vi.mock("@/lib/models/kb-chunk", () => ({
  default: {
    insertMany: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock("@/lib/models/crawl-job", () => ({
  default: {
    findByIdAndUpdate: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock("nanoid", () => ({
  nanoid: vi.fn(() => "test-doc-id-123"),
}));

// Import mocked modules
import KnowledgeBase from "@/lib/models/knowledge-base";
import KBChunk from "@/lib/models/kb-chunk";
import CrawlJob from "@/lib/models/crawl-job";

// Access the mock KB instance
const { __mockKb: mockKb } = await import("@/lib/models/knowledge-base") as any;

describe("document-ingestion", () => {
  const mockEmbeddingProvider = {
    generateEmbeddings: vi.fn().mockResolvedValue([[0.1, 0.2, 0.3]]),
    generateEmbedding: vi.fn().mockResolvedValue([0.1, 0.2, 0.3]),
  };

  const mockTitleExtractor = {
    extractTitle: vi.fn((html: string, url: string) => "Test Page Title"),
  };

  const deps: DocumentIngestionDeps = {
    embeddingProvider: mockEmbeddingProvider,
    titleExtractor: mockTitleExtractor,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockKb.documents = [];
    mockKb.totalChunks = 0;
    mockKb.save = vi.fn().mockResolvedValue(undefined);
    (KnowledgeBase.findOne as any).mockResolvedValue(mockKb);
  });

  describe("createDocumentEntry", () => {
    it("should create a document entry with type url, sourceUrl, title, and crawlJobId", async () => {
      const options: CreateDocumentEntryOptions = {
        projectId: "project-123",
        crawlJobId: "job-456",
        url: "https://example.com/page",
        title: "Example Page",
      };

      const result = await createDocumentEntry(options);

      expect(result.type).toBe("url");
      expect(result.sourceUrl).toBe("https://example.com/page");
      expect(result.title).toBe("Example Page");
      expect(result.crawlJobId).toBe("job-456");
      expect(result.status).toBe("processing");
      expect(result.id).toBe("test-doc-id-123");
    });

    it("should push the document to the KB documents array", async () => {
      const options: CreateDocumentEntryOptions = {
        projectId: "project-123",
        crawlJobId: "job-456",
        url: "https://example.com/page",
        title: "Example Page",
      };

      await createDocumentEntry(options);

      expect(mockKb.documents).toHaveLength(1);
      expect(mockKb.save).toHaveBeenCalled();
    });

    it("should create a new KB if one does not exist", async () => {
      (KnowledgeBase.findOne as any).mockResolvedValueOnce(null);
      const newKb = {
        documents: [] as any[],
        totalChunks: 0,
        save: vi.fn().mockResolvedValue(undefined),
      };
      (KnowledgeBase.create as any).mockResolvedValueOnce(newKb);

      const options: CreateDocumentEntryOptions = {
        projectId: "new-project",
        crawlJobId: "job-789",
        url: "https://example.com/new",
        title: "New Page",
      };

      await createDocumentEntry(options);

      expect(KnowledgeBase.create).toHaveBeenCalledWith({
        projectId: "new-project",
        documents: [],
        totalChunks: 0,
      });
    });
  });

  describe("ingestCrawledPage", () => {
    const sampleHtml = `
      <html>
        <head><title>Test Page Title</title></head>
        <body>
          <h1>Hello World</h1>
          <p>This is a test page with some content that should be extracted and chunked.</p>
        </body>
      </html>
    `;

    const baseOptions: IngestCrawledPageOptions = {
      projectId: "project-123",
      crawlJobId: "job-456",
      url: "https://example.com/page",
      html: sampleHtml,
    };

    it("should return documentId and chunkCount on success", async () => {
      const result = await ingestCrawledPage(baseOptions, deps);

      expect(result.documentId).toBe("test-doc-id-123");
      expect(result.chunkCount).toBeGreaterThan(0);
    });

    it("should use the title extractor to get the page title", async () => {
      await ingestCrawledPage(baseOptions, deps);

      expect(mockTitleExtractor.extractTitle).toHaveBeenCalledWith(
        sampleHtml,
        "https://example.com/page"
      );
    });

    it("should use the provided title if given", async () => {
      const optionsWithTitle: IngestCrawledPageOptions = {
        ...baseOptions,
        title: "Custom Title",
      };

      await ingestCrawledPage(optionsWithTitle, deps);

      // Title extractor should not be called when title is provided
      expect(mockTitleExtractor.extractTitle).not.toHaveBeenCalled();
    });

    it("should generate embeddings for the chunks", async () => {
      await ingestCrawledPage(baseOptions, deps);

      expect(mockEmbeddingProvider.generateEmbeddings).toHaveBeenCalled();
      const callArgs = mockEmbeddingProvider.generateEmbeddings.mock.calls[0][0];
      expect(callArgs.length).toBeGreaterThan(0);
    });

    it("should store chunks in the KBChunk collection", async () => {
      await ingestCrawledPage(baseOptions, deps);

      expect(KBChunk.insertMany).toHaveBeenCalled();
      const insertedChunks = (KBChunk.insertMany as any).mock.calls[0][0];
      expect(insertedChunks[0]).toMatchObject({
        projectId: "project-123",
        documentId: "test-doc-id-123",
        metadata: {
          documentTitle: "Test Page Title",
          chunkIndex: 0,
        },
      });
    });

    it("should update the document status to ready after successful ingestion", async () => {
      // Set up the mock to have the document already pushed
      mockKb.documents = [
        {
          id: "test-doc-id-123",
          status: "processing",
          chunkCount: 0,
          sizeBytes: 0,
        },
      ];

      // The first findOne call is for createDocumentEntry, the second is for updating status
      (KnowledgeBase.findOne as any)
        .mockResolvedValueOnce(mockKb) // createDocumentEntry
        .mockResolvedValueOnce(mockKb); // update status after ingestion

      await ingestCrawledPage(baseOptions, deps);

      // After ingestion, the document should be marked as ready
      expect(mockKb.documents[0].status).toBe("ready");
    });

    it("should increment totalChunksCreated on the CrawlJob", async () => {
      await ingestCrawledPage(baseOptions, deps);

      expect(CrawlJob.findByIdAndUpdate).toHaveBeenCalledWith(
        "job-456",
        { $inc: { totalChunksCreated: expect.any(Number) } }
      );
    });

    it("should mark document with error status on failure", async () => {
      // Make embedding generation fail
      const failingDeps: DocumentIngestionDeps = {
        embeddingProvider: {
          generateEmbeddings: vi.fn().mockRejectedValue(new Error("Embedding API error")),
          generateEmbedding: vi.fn().mockRejectedValue(new Error("Embedding API error")),
        },
        titleExtractor: mockTitleExtractor,
      };

      // Set up mock to have the document
      mockKb.documents = [];
      (KnowledgeBase.findOne as any)
        .mockResolvedValueOnce(mockKb) // createDocumentEntry
        .mockResolvedValueOnce(mockKb); // error handling

      await expect(
        ingestCrawledPage(baseOptions, failingDeps)
      ).rejects.toThrow("Embedding API error");

      // Document should be marked with error
      expect(mockKb.documents[0].status).toBe("error");
      expect(mockKb.documents[0].error).toBe("Embedding API error");
    });

    it("should throw when HTML has no extractable text content", async () => {
      const emptyHtml = "<html><head></head><body></body></html>";
      const emptyOptions: IngestCrawledPageOptions = {
        ...baseOptions,
        html: emptyHtml,
      };

      // Set up mock
      mockKb.documents = [];
      (KnowledgeBase.findOne as any)
        .mockResolvedValueOnce(mockKb) // createDocumentEntry
        .mockResolvedValueOnce(mockKb); // error handling

      await expect(
        ingestCrawledPage(emptyOptions, deps)
      ).rejects.toThrow("No text content could be extracted");
    });

    it("should handle HTML with only script and style tags as empty content", async () => {
      const scriptOnlyHtml = "<html><head></head><body><script>console.log('hello');</script><style>.foo { color: red; }</style></body></html>";
      const scriptOptions: IngestCrawledPageOptions = {
        ...baseOptions,
        html: scriptOnlyHtml,
      };

      mockKb.documents = [];
      (KnowledgeBase.findOne as any)
        .mockResolvedValueOnce(mockKb)
        .mockResolvedValueOnce(mockKb);

      await expect(
        ingestCrawledPage(scriptOptions, deps)
      ).rejects.toThrow("No text content could be extracted");
    });

    it("should set sourceUrl on the document entry", async () => {
      await ingestCrawledPage(baseOptions, deps);

      const doc = mockKb.documents[0];
      expect(doc.sourceUrl).toBe("https://example.com/page");
    });

    it("should set crawlJobId on the document entry", async () => {
      await ingestCrawledPage(baseOptions, deps);

      const doc = mockKb.documents[0];
      expect(doc.crawlJobId).toBe("job-456");
    });
  });
});
