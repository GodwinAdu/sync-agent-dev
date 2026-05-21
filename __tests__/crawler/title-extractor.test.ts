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

    it("returns the page URL when no title element exists", () => {
      const html = "<html><head></head><body><h1>Hello</h1></body></html>";
      expect(extractor.extractTitle(html, fallbackUrl)).toBe(fallbackUrl);
    });

    it("returns the page URL when the title element is empty", () => {
      const html = "<html><head><title></title></head><body></body></html>";
      expect(extractor.extractTitle(html, fallbackUrl)).toBe(fallbackUrl);
    });

    it("returns the page URL when the title contains only whitespace", () => {
      const html = "<html><head><title>   \n\t  </title></head><body></body></html>";
      expect(extractor.extractTitle(html, fallbackUrl)).toBe(fallbackUrl);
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
      expect(extractor.extractTitle("", fallbackUrl)).toBe(fallbackUrl);
    });

    it("handles HTML with no head section", () => {
      const html = "<html><body><p>Content</p></body></html>";
      expect(extractor.extractTitle(html, fallbackUrl)).toBe(fallbackUrl);
    });

    it("extracts title from a minimal HTML fragment", () => {
      const html = "<title>Fragment Title</title><p>Content</p>";
      expect(extractor.extractTitle(html, fallbackUrl)).toBe("Fragment Title");
    });
  });
});
