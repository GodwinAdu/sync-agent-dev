import { describe, it, expect } from "vitest";
import { URLNormalizer } from "@/lib/services/crawler/url-normalizer";

describe("URLNormalizer", () => {
  const normalizer = new URLNormalizer();

  describe("normalize()", () => {
    it("removes fragments from URLs", () => {
      expect(normalizer.normalize("https://example.com/page#section")).toBe(
        "https://example.com/page"
      );
    });

    it("removes trailing slashes from paths", () => {
      expect(normalizer.normalize("https://example.com/page/")).toBe(
        "https://example.com/page"
      );
    });

    it("preserves root path slash", () => {
      expect(normalizer.normalize("https://example.com/")).toBe(
        "https://example.com/"
      );
    });

    it("lowercases scheme", () => {
      expect(normalizer.normalize("HTTPS://example.com/page")).toBe(
        "https://example.com/page"
      );
    });

    it("lowercases hostname", () => {
      expect(normalizer.normalize("https://EXAMPLE.COM/page")).toBe(
        "https://example.com/page"
      );
    });

    it("preserves path case", () => {
      expect(normalizer.normalize("https://example.com/Page/SubPage")).toBe(
        "https://example.com/Page/SubPage"
      );
    });

    it("resolves relative paths with a base URL", () => {
      expect(
        normalizer.normalize("../other", "https://example.com/docs/page")
      ).toBe("https://example.com/other");
    });

    it("resolves relative paths starting with ./", () => {
      expect(
        normalizer.normalize("./sub", "https://example.com/docs/")
      ).toBe("https://example.com/docs/sub");
    });

    it("resolves absolute paths with a base URL", () => {
      expect(
        normalizer.normalize("/about", "https://example.com/docs/page")
      ).toBe("https://example.com/about");
    });

    it("removes fragment and trailing slash together", () => {
      expect(normalizer.normalize("https://example.com/page/#top")).toBe(
        "https://example.com/page"
      );
    });

    it("preserves query parameters", () => {
      expect(normalizer.normalize("https://example.com/search?q=test")).toBe(
        "https://example.com/search?q=test"
      );
    });

    it("preserves port numbers", () => {
      expect(normalizer.normalize("https://example.com:8080/page")).toBe(
        "https://example.com:8080/page"
      );
    });

    it("handles URLs with no path", () => {
      expect(normalizer.normalize("https://example.com")).toBe(
        "https://example.com/"
      );
    });

    it("returns invalid URLs as-is", () => {
      expect(normalizer.normalize("not-a-url")).toBe("not-a-url");
    });

    it("resolves dot segments in paths", () => {
      expect(normalizer.normalize("https://example.com/a/b/../c")).toBe(
        "https://example.com/a/c"
      );
    });

    it("resolves multiple dot segments", () => {
      expect(normalizer.normalize("https://example.com/a/./b/./c")).toBe(
        "https://example.com/a/b/c"
      );
    });
  });

  describe("areEquivalent()", () => {
    it("returns true for URLs differing only by fragment", () => {
      expect(
        normalizer.areEquivalent(
          "https://example.com/page#section1",
          "https://example.com/page#section2"
        )
      ).toBe(true);
    });

    it("returns true for URLs differing only by trailing slash", () => {
      expect(
        normalizer.areEquivalent(
          "https://example.com/page/",
          "https://example.com/page"
        )
      ).toBe(true);
    });

    it("returns true for URLs differing only by scheme case", () => {
      expect(
        normalizer.areEquivalent(
          "HTTPS://example.com/page",
          "https://example.com/page"
        )
      ).toBe(true);
    });

    it("returns true for URLs differing only by hostname case", () => {
      expect(
        normalizer.areEquivalent(
          "https://EXAMPLE.COM/page",
          "https://example.com/page"
        )
      ).toBe(true);
    });

    it("returns false for URLs with different paths", () => {
      expect(
        normalizer.areEquivalent(
          "https://example.com/page1",
          "https://example.com/page2"
        )
      ).toBe(false);
    });

    it("returns false for URLs with different query params", () => {
      expect(
        normalizer.areEquivalent(
          "https://example.com/page?a=1",
          "https://example.com/page?a=2"
        )
      ).toBe(false);
    });

    it("returns true for URLs differing by fragment and trailing slash", () => {
      expect(
        normalizer.areEquivalent(
          "https://example.com/page/#top",
          "https://example.com/page"
        )
      ).toBe(true);
    });
  });
});
