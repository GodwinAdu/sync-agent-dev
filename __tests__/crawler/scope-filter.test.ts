import { describe, it, expect } from "vitest";
import { ScopeFilter } from "@/lib/services/crawler/scope-filter";

describe("ScopeFilter", () => {
  const filter = new ScopeFilter();

  describe("isInScope", () => {
    it("returns true for URLs on the same host and path prefix", () => {
      expect(
        filter.isInScope("https://example.com/docs/intro", "https://example.com/docs/")
      ).toBe(true);
    });

    it("returns true for the root URL itself", () => {
      expect(
        filter.isInScope("https://example.com/docs/", "https://example.com/docs/")
      ).toBe(true);
    });

    it("returns true for deeper paths under the root prefix", () => {
      expect(
        filter.isInScope(
          "https://example.com/blog/2024/post",
          "https://example.com/blog/"
        )
      ).toBe(true);
    });

    it("returns false for a different hostname", () => {
      expect(
        filter.isInScope("https://other.com/docs/page", "https://example.com/docs/")
      ).toBe(false);
    });

    it("returns false for a subdomain mismatch", () => {
      expect(
        filter.isInScope(
          "https://sub.example.com/docs/page",
          "https://example.com/docs/"
        )
      ).toBe(false);
    });

    it("returns false for a path outside the root prefix", () => {
      expect(
        filter.isInScope("https://example.com/other/page", "https://example.com/docs/")
      ).toBe(false);
    });

    it("handles hostname comparison case-insensitively", () => {
      expect(
        filter.isInScope(
          "https://EXAMPLE.COM/docs/page",
          "https://example.com/docs/"
        )
      ).toBe(true);
    });

    it("handles root URL without trailing slash (uses directory prefix)", () => {
      // Root is /docs/index.html → prefix becomes /docs/
      expect(
        filter.isInScope(
          "https://example.com/docs/other",
          "https://example.com/docs/index.html"
        )
      ).toBe(true);
    });

    it("returns true for root URL at site root", () => {
      expect(
        filter.isInScope("https://example.com/any-page", "https://example.com/")
      ).toBe(true);
    });

    it("returns false for malformed URL input", () => {
      expect(filter.isInScope("not-a-url", "https://example.com/")).toBe(false);
    });

    it("returns false for malformed root URL", () => {
      expect(filter.isInScope("https://example.com/page", "not-a-url")).toBe(false);
    });

    it("returns false when path only partially matches prefix", () => {
      // /docs-extra should NOT match prefix /docs/
      expect(
        filter.isInScope(
          "https://example.com/docs-extra/page",
          "https://example.com/docs/"
        )
      ).toBe(false);
    });

    it("handles root URL with no path (just domain)", () => {
      expect(
        filter.isInScope("https://example.com/anything", "https://example.com")
      ).toBe(true);
    });
  });
});
