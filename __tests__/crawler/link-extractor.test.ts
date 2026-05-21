import { describe, it, expect } from "vitest";
import { LinkExtractor } from "@/lib/services/crawler/link-extractor";

describe("LinkExtractor", () => {
  const extractor = new LinkExtractor();
  const baseUrl = "https://example.com/docs/";

  describe("extractLinks", () => {
    it("extracts href values from anchor elements", () => {
      const html = `
        <html><body>
          <a href="https://example.com/page1">Page 1</a>
          <a href="https://example.com/page2">Page 2</a>
        </body></html>
      `;
      const links = extractor.extractLinks(html, baseUrl);
      expect(links).toEqual([
        "https://example.com/page1",
        "https://example.com/page2",
      ]);
    });

    it("resolves relative URLs against the base URL", () => {
      const html = `
        <html><body>
          <a href="../intro">Intro</a>
          <a href="./guide">Guide</a>
          <a href="/about">About</a>
          <a href="page">Page</a>
        </body></html>
      `;
      const links = extractor.extractLinks(html, baseUrl);
      expect(links).toEqual([
        "https://example.com/intro",
        "https://example.com/docs/guide",
        "https://example.com/about",
        "https://example.com/docs/page",
      ]);
    });

    it("filters out javascript: scheme links", () => {
      const html = `
        <html><body>
          <a href="javascript:void(0)">Click</a>
          <a href="JavaScript:alert('hi')">Alert</a>
          <a href="https://example.com/real">Real</a>
        </body></html>
      `;
      const links = extractor.extractLinks(html, baseUrl);
      expect(links).toEqual(["https://example.com/real"]);
    });

    it("filters out mailto: scheme links", () => {
      const html = `
        <html><body>
          <a href="mailto:user@example.com">Email</a>
          <a href="MAILTO:admin@test.com">Admin</a>
          <a href="https://example.com/contact">Contact</a>
        </body></html>
      `;
      const links = extractor.extractLinks(html, baseUrl);
      expect(links).toEqual(["https://example.com/contact"]);
    });

    it("filters out tel: scheme links", () => {
      const html = `
        <html><body>
          <a href="tel:+1234567890">Call</a>
          <a href="Tel:555-0100">Phone</a>
          <a href="https://example.com/support">Support</a>
        </body></html>
      `;
      const links = extractor.extractLinks(html, baseUrl);
      expect(links).toEqual(["https://example.com/support"]);
    });

    it("skips anchors without href attribute", () => {
      const html = `
        <html><body>
          <a name="section1">Section</a>
          <a href="https://example.com/page">Page</a>
        </body></html>
      `;
      const links = extractor.extractLinks(html, baseUrl);
      expect(links).toEqual(["https://example.com/page"]);
    });

    it("skips anchors with empty href", () => {
      const html = `
        <html><body>
          <a href="">Empty</a>
          <a href="   ">Whitespace</a>
          <a href="https://example.com/page">Page</a>
        </body></html>
      `;
      const links = extractor.extractLinks(html, baseUrl);
      expect(links).toEqual(["https://example.com/page"]);
    });

    it("returns empty array for HTML with no anchors", () => {
      const html = `<html><body><p>No links here</p></body></html>`;
      const links = extractor.extractLinks(html, baseUrl);
      expect(links).toEqual([]);
    });

    it("handles anchors nested inside other elements", () => {
      const html = `
        <html><body>
          <nav>
            <ul>
              <li><a href="/nav1">Nav 1</a></li>
              <li><a href="/nav2">Nav 2</a></li>
            </ul>
          </nav>
          <div class="content">
            <p>Text with <a href="/inline">inline link</a></p>
          </div>
        </body></html>
      `;
      const links = extractor.extractLinks(html, baseUrl);
      expect(links).toEqual([
        "https://example.com/nav1",
        "https://example.com/nav2",
        "https://example.com/inline",
      ]);
    });

    it("does not extract href from non-anchor elements", () => {
      const html = `
        <html><body>
          <link href="/style.css" rel="stylesheet">
          <base href="https://other.com/">
          <a href="https://example.com/page">Page</a>
        </body></html>
      `;
      const links = extractor.extractLinks(html, baseUrl);
      expect(links).toEqual(["https://example.com/page"]);
    });

    it("trims whitespace from href values", () => {
      const html = `
        <html><body>
          <a href="  https://example.com/page  ">Page</a>
        </body></html>
      `;
      const links = extractor.extractLinks(html, baseUrl);
      expect(links).toEqual(["https://example.com/page"]);
    });

    it("handles fragment-only hrefs by resolving against base", () => {
      const html = `
        <html><body>
          <a href="#section">Section</a>
        </body></html>
      `;
      const links = extractor.extractLinks(html, baseUrl);
      // Fragment-only resolves to baseUrl with fragment
      expect(links).toEqual(["https://example.com/docs/#section"]);
    });
  });
});
