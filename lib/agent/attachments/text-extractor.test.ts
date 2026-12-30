/**
 * Unit tests for TextExtractor
 *
 * **Validates: Requirements 3.1, 3.2, 3.3, 3.4**
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { extractText } from "./text-extractor";

// Mock global fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("TextExtractor", () => {
  describe("text/plain extraction", () => {
    it("extracts text from plain text files", async () => {
      const content = "Hello, this is a plain text file.";
      mockFetch.mockResolvedValueOnce({
        ok: true,
        arrayBuffer: () => Promise.resolve(Buffer.from(content)),
      });

      const result = await extractText("https://example.com/file.txt", "text/plain", "file.txt");
      expect(result.success).toBe(true);
      expect(result.text).toBe(content);
      expect(result.filename).toBe("file.txt");
    });
  });

  describe("text/csv extraction", () => {
    it("extracts text from CSV files", async () => {
      const content = "name,age\nAlice,30\nBob,25";
      mockFetch.mockResolvedValueOnce({
        ok: true,
        arrayBuffer: () => Promise.resolve(Buffer.from(content)),
      });

      const result = await extractText("https://example.com/data.csv", "text/csv", "data.csv");
      expect(result.success).toBe(true);
      expect(result.text).toBe(content);
      expect(result.filename).toBe("data.csv");
    });
  });

  describe("error handling", () => {
    it("handles network failure (non-OK response)", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
      });

      const result = await extractText("https://example.com/missing.pdf", "application/pdf", "missing.pdf");
      expect(result.success).toBe(false);
      expect(result.error).toContain("Failed to download");
      expect(result.error).toContain("404");
      expect(result.filename).toBe("missing.pdf");
    });

    it("handles fetch throwing an error", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      const result = await extractText("https://example.com/file.pdf", "application/pdf", "file.pdf");
      expect(result.success).toBe(false);
      expect(result.error).toContain("Network error");
      expect(result.filename).toBe("file.pdf");
    });

    it("handles unsupported extraction type", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        arrayBuffer: () => Promise.resolve(Buffer.from("data")),
      });

      const result = await extractText("https://example.com/file.xyz", "application/unknown", "file.xyz");
      expect(result.success).toBe(false);
      expect(result.error).toContain("Unsupported extraction type");
      expect(result.filename).toBe("file.xyz");
    });

    it("handles empty buffer for text/plain", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        arrayBuffer: () => Promise.resolve(Buffer.from("")),
      });

      const result = await extractText("https://example.com/empty.txt", "text/plain", "empty.txt");
      expect(result.success).toBe(true);
      expect(result.text).toBe("");
      expect(result.filename).toBe("empty.txt");
    });
  });

  describe("dispatcher routing", () => {
    it("routes text/plain to text extraction", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        arrayBuffer: () => Promise.resolve(Buffer.from("hello")),
      });
      const result = await extractText("https://example.com/f.txt", "text/plain", "f.txt");
      expect(result.success).toBe(true);
      expect(result.text).toBe("hello");
    });

    it("routes text/csv to text extraction", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        arrayBuffer: () => Promise.resolve(Buffer.from("a,b\n1,2")),
      });
      const result = await extractText("https://example.com/f.csv", "text/csv", "f.csv");
      expect(result.success).toBe(true);
      expect(result.text).toBe("a,b\n1,2");
    });
  });
});
