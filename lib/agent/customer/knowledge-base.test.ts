import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  KnowledgeBaseService,
  KnowledgeBaseError,
  chunkText,
  IEmbeddingProvider,
  IDocumentParser,
} from "./knowledge-base";

// Mock the models
vi.mock("@/lib/models/knowledge-base", () => {
  const mockKB = {
    findOne: vi.fn(),
    create: vi.fn(),
  };
  return { default: mockKB };
});

vi.mock("@/lib/models/kb-chunk", () => {
  const mockChunk = {
    findOne: vi.fn(),
    insertMany: vi.fn(),
    deleteMany: vi.fn(),
    aggregate: vi.fn(),
  };
  return { default: mockChunk };
});

// Mock embedding provider for testing
function createMockEmbeddingProvider(): IEmbeddingProvider {
  return {
    generateEmbeddings: vi.fn(async (texts: string[]) =>
      texts.map(() => new Array(1536).fill(0.1))
    ),
    generateEmbedding: vi.fn(async () => new Array(1536).fill(0.1)),
  };
}

// Mock document parser for testing
function createMockDocumentParser(): IDocumentParser {
  return {
    parsePdf: vi.fn(async () => "Extracted PDF text content for testing purposes."),
    crawlUrl: vi.fn(async () => "Crawled URL text content for testing purposes."),
  };
}

describe("chunkText", () => {
  it("returns empty array for empty input", () => {
    expect(chunkText("")).toEqual([]);
    expect(chunkText("", 100, 20)).toEqual([]);
  });

  it("returns single chunk for text shorter than chunk size", () => {
    const text = "Hello, world!";
    const chunks = chunkText(text, 100, 20);
    expect(chunks).toEqual([text]);
  });

  it("splits text into multiple chunks with overlap", () => {
    const text = "A".repeat(500);
    const chunks = chunkText(text, 200, 50);
    expect(chunks.length).toBeGreaterThan(1);
    // Each chunk should be at most chunkSize
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(200);
    }
  });

  it("preserves all content when chunks are concatenated (no data loss)", () => {
    const text = "The quick brown fox jumps over the lazy dog. " +
      "Pack my box with five dozen liquor jugs. " +
      "How vexingly quick daft zebras jump. " +
      "The five boxing wizards jump quickly.";
    const chunks = chunkText(text, 50, 0);
    // With no overlap, concatenation should equal original
    const reconstructed = chunks.join("");
    expect(reconstructed).toBe(text);
  });

  it("prefers breaking at paragraph boundaries", () => {
    const text = "First paragraph content here.\n\nSecond paragraph content here.\n\nThird paragraph.";
    const chunks = chunkText(text, 50, 0);
    // Should break at paragraph boundaries when possible
    expect(chunks.length).toBeGreaterThan(1);
  });

  it("handles text with no natural break points", () => {
    const text = "A".repeat(300);
    const chunks = chunkText(text, 100, 0);
    expect(chunks.length).toBe(3);
    expect(chunks.join("")).toBe(text);
  });
});

describe("KnowledgeBaseService", () => {
  let service: KnowledgeBaseService;
  let mockEmbedding: IEmbeddingProvider;
  let mockParser: IDocumentParser;

  beforeEach(() => {
    vi.clearAllMocks();
    mockEmbedding = createMockEmbeddingProvider();
    mockParser = createMockDocumentParser();
    service = new KnowledgeBaseService({
      embeddingProvider: mockEmbedding,
      documentParser: mockParser,
    });
  });

  describe("ingestDocument", () => {
    it("rejects PDF files exceeding 50MB", async () => {
      const largeBuffer = Buffer.alloc(51 * 1024 * 1024); // 51 MB

      await expect(
        service.ingestDocument("project1", {
          type: "pdf",
          content: largeBuffer,
          title: "Large PDF",
        })
      ).rejects.toThrow(KnowledgeBaseError);

      await expect(
        service.ingestDocument("project1", {
          type: "pdf",
          content: largeBuffer,
          title: "Large PDF",
        })
      ).rejects.toThrow(/exceeds the maximum size of 50MB/);
    });

    it("rejects markdown files exceeding 10MB", async () => {
      const largeMarkdown = "x".repeat(11 * 1024 * 1024); // 11 MB

      await expect(
        service.ingestDocument("project1", {
          type: "markdown",
          content: largeMarkdown,
          title: "Large Markdown",
        })
      ).rejects.toThrow(KnowledgeBaseError);

      await expect(
        service.ingestDocument("project1", {
          type: "markdown",
          content: largeMarkdown,
          title: "Large Markdown",
        })
      ).rejects.toThrow(/exceeds the maximum size of 10MB/);
    });

    it("does not validate file size for URL type", async () => {
      // URL type should not throw for size validation
      // (it will fail at the KB creation step since we're mocking)
      const KnowledgeBase = (await import("@/lib/models/knowledge-base")).default;
      const KBChunk = (await import("@/lib/models/kb-chunk")).default;

      const mockKbDoc = {
        documents: [],
        totalChunks: 0,
        save: vi.fn(),
      };
      (KnowledgeBase.findOne as any).mockResolvedValue(null);
      (KnowledgeBase.create as any).mockResolvedValue(mockKbDoc);
      (KBChunk.insertMany as any).mockResolvedValue([]);

      await service.ingestDocument("project1", {
        type: "url",
        content: "https://example.com/docs",
        title: "Example Docs",
      });

      expect(mockParser.crawlUrl).toHaveBeenCalledWith("https://example.com/docs");
    });

    it("rejects scanned PDFs with no extractable text", async () => {
      const KnowledgeBase = (await import("@/lib/models/knowledge-base")).default;

      const mockKbDoc = {
        documents: [] as any[],
        totalChunks: 0,
        save: vi.fn(),
      };
      (KnowledgeBase.findOne as any).mockResolvedValue(null);
      (KnowledgeBase.create as any).mockResolvedValue(mockKbDoc);

      // Mock parser to throw for scanned PDF
      (mockParser.parsePdf as any).mockRejectedValue(
        new KnowledgeBaseError(
          "SCANNED_PDF",
          "The uploaded PDF appears to be scanned or image-based with no extractable text."
        )
      );

      await expect(
        service.ingestDocument("project1", {
          type: "pdf",
          content: Buffer.from("fake pdf"),
          title: "Scanned PDF",
        })
      ).rejects.toThrow(/scanned or image-based/);
    });

    it("processes markdown content and generates embeddings", async () => {
      const KnowledgeBase = (await import("@/lib/models/knowledge-base")).default;
      const KBChunk = (await import("@/lib/models/kb-chunk")).default;

      const mockKbDoc = {
        documents: [] as any[],
        totalChunks: 0,
        save: vi.fn(),
      };
      (KnowledgeBase.findOne as any).mockResolvedValue(null);
      (KnowledgeBase.create as any).mockResolvedValue(mockKbDoc);
      (KBChunk.findOne as any).mockResolvedValue(null);
      (KBChunk.insertMany as any).mockResolvedValue([]);

      const markdownContent = "# Hello World\n\nThis is a test document with some content.";

      await service.ingestDocument("project1", {
        type: "markdown",
        content: markdownContent,
        title: "Test Doc",
      });

      expect(mockEmbedding.generateEmbeddings).toHaveBeenCalled();
      expect(KBChunk.insertMany).toHaveBeenCalled();
    });

    it("rejects PDF content provided as string", async () => {
      const KnowledgeBase = (await import("@/lib/models/knowledge-base")).default;

      const mockKbDoc = {
        documents: [] as any[],
        totalChunks: 0,
        save: vi.fn(),
      };
      (KnowledgeBase.findOne as any).mockResolvedValue(null);
      (KnowledgeBase.create as any).mockResolvedValue(mockKbDoc);

      await expect(
        service.ingestDocument("project1", {
          type: "pdf",
          content: "not a buffer",
          title: "Bad PDF",
        })
      ).rejects.toThrow(/PDF content must be provided as a Buffer/);
    });
  });

  describe("deleteDocument", () => {
    it("throws when Knowledge Base not found", async () => {
      const KnowledgeBase = (await import("@/lib/models/knowledge-base")).default;
      (KnowledgeBase.findOne as any).mockResolvedValue(null);

      await expect(
        service.deleteDocument("project1", "doc1")
      ).rejects.toThrow(/Knowledge Base not found/);
    });

    it("throws when document not found", async () => {
      const KnowledgeBase = (await import("@/lib/models/knowledge-base")).default;
      (KnowledgeBase.findOne as any).mockResolvedValue({
        documents: [{ id: "other-doc", title: "Other", chunkCount: 5 }],
        totalChunks: 5,
        save: vi.fn(),
      });

      await expect(
        service.deleteDocument("project1", "nonexistent")
      ).rejects.toThrow(/Document not found/);
    });

    it("removes document and its chunks", async () => {
      const KnowledgeBase = (await import("@/lib/models/knowledge-base")).default;
      const KBChunk = (await import("@/lib/models/kb-chunk")).default;

      const mockKb = {
        documents: [{ id: "doc1", title: "Test", chunkCount: 3 }],
        totalChunks: 3,
        save: vi.fn(),
      };
      (KnowledgeBase.findOne as any).mockResolvedValue(mockKb);
      (KBChunk.deleteMany as any).mockResolvedValue({ deletedCount: 3 });

      await service.deleteDocument("project1", "doc1");

      expect(KBChunk.deleteMany).toHaveBeenCalledWith({
        projectId: "project1",
        documentId: "doc1",
      });
      expect(mockKb.documents).toEqual([]);
      expect(mockKb.totalChunks).toBe(0);
      expect(mockKb.save).toHaveBeenCalled();
    });
  });

  describe("search", () => {
    it("generates query embedding and runs vector search", async () => {
      const KBChunk = (await import("@/lib/models/kb-chunk")).default;

      const mockResults = [
        {
          content: "Chunk 1 content",
          documentId: "doc1",
          metadata: { documentTitle: "Doc 1" },
          score: 0.95,
        },
        {
          content: "Chunk 2 content",
          documentId: "doc1",
          metadata: { documentTitle: "Doc 1" },
          score: 0.87,
        },
      ];
      (KBChunk.aggregate as any).mockResolvedValue(mockResults);

      const results = await service.search("65f000000000000000000001", "How do I reset my password?");

      expect(mockEmbedding.generateEmbedding).toHaveBeenCalledWith(
        "How do I reset my password?"
      );
      expect(KBChunk.aggregate).toHaveBeenCalled();
      expect(results).toHaveLength(2);
      expect(results[0]).toEqual({
        content: "Chunk 1 content",
        documentTitle: "Doc 1",
        documentId: "doc1",
        score: 0.95,
      });
    });

    it("defaults to top 5 results", async () => {
      const KBChunk = (await import("@/lib/models/kb-chunk")).default;
      (KBChunk.aggregate as any).mockResolvedValue([]);

      await service.search("65f000000000000000000001", "test query");

      const aggregateCall = (KBChunk.aggregate as any).mock.calls[0][0];
      expect(aggregateCall[0].$vectorSearch.limit).toBe(5);
    });

    it("respects custom topK parameter", async () => {
      const KBChunk = (await import("@/lib/models/kb-chunk")).default;
      (KBChunk.aggregate as any).mockResolvedValue([]);

      await service.search("65f000000000000000000001", "test query", 3);

      const aggregateCall = (KBChunk.aggregate as any).mock.calls[0][0];
      expect(aggregateCall[0].$vectorSearch.limit).toBe(3);
    });
  });
});
