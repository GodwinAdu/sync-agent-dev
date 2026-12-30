import { describe, it, expect } from "vitest";

import { TitleExtractor } from "@/lib/services/crawler/title-extractor";

describe("TitleExtractor", () => {
  const extractor = new TitleExtractor();
  const fallbackUrl = "https://example.com/page";

  describe("extractTitle()", () => {
    it("extracts the title from a simple HTML document", () => {
      const html = "<html><head><title>My Page Title</title></head><body></body></html>";
      expect(extractor.extractTitle(html, fallbackUrl)).toBe("My Page Title");
    });

    it("uses the main heading when no title element exists", () => {
      const html = "<html><head></head><body><h1>Hello</h1></body></html>";
      expect(extractor.extractTitle(html, fallbackUrl)).toBe("Hello");
    });

    it("makes a readable title from the path", () => {
      expect(extractor.extractTitle("", "https://example.com/docs/getting-started")).toBe("Docs - Getting Started");
    });

    it.each(["https://example.com", "https://example.com/", "https://example.com//"])("uses the site name for %s", (url) => {
      expect(extractor.extractTitle("", url)).toBe("example.com");
    });

    it("makes a title from the URL when the title element is empty", () => {
      const html = "<html><head><title></title></head><body></body></html>";
      expect(extractor.extractTitle(html, fallbackUrl)).toBe("Page");
    });

    it("makes a title from the URL when the title contains only whitespace", () => {
      const html = "<html><head><title>   \n\t  </title></head><body></body></html>";
      expect(extractor.extractTitle(html, fallbackUrl)).toBe("Page");
    });

    it("trims whitespace from the title", () => {
      const html = "<html><head><title>  Hello World  </title></head><body></body></html>";
      expect(extractor.extractTitle(html, fallbackUrl)).toBe("Hello World");
    });

    it("truncates titles longer than 200 characters", () => {
      const longTitle = "A".repeat(250);
      const html = `<html><head><title>${longTitle}</title></head><body></body></html>`;
      const result = extractor.extractTitle(html, fallbackUrl);
      expect(result.length).toBe(200);
      expect(result).toBe("A".repeat(200));
    });

    it("does not truncate titles exactly 200 characters", () => {
      const exactTitle = "B".repeat(200);
      const html = `<html><head><title>${exactTitle}</title></head><body></body></html>`;
      expect(extractor.extractTitle(html, fallbackUrl)).toBe(exactTitle);
    });

    it("uses the first title element when multiple exist", () => {
      const html = `<html><head><title>First Title</title><title>Second Title</title></head><body></body></html>`;
      expect(extractor.extractTitle(html, fallbackUrl)).toBe("First Title");
    });

    it("handles title with HTML entities", () => {
      const html = "<html><head><title>Page &amp; More</title></head><body></body></html>";
      expect(extractor.extractTitle(html, fallbackUrl)).toBe("Page & More");
    });

    it("handles empty HTML string", () => {
      expect(extractor.extractTitle("", fallbackUrl)).toBe("Page");
    });

    it("handles HTML with no head section", () => {
      const html = "<html><body><p>Content</p></body></html>";
      expect(extractor.extractTitle(html, fallbackUrl)).toBe("Page");
    });

    it("extracts title from a minimal HTML fragment", () => {
      const html = "<title>Fragment Title</title><p>Content</p>";
      expect(extractor.extractTitle(html, fallbackUrl)).toBe("Fragment Title");
    });
  });
});
