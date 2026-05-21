import { describe, it, expect } from "vitest";
import {
  validateCrawlConfig,
  clampConfig,
} from "@/lib/services/crawler/validate-config";

describe("validateCrawlConfig", () => {
  describe("Root URL validation", () => {
    it("accepts a valid HTTPS URL", () => {
      const result = validateCrawlConfig({
        rootUrl: "https://example.com/docs",
        maxPages: 50,
        maxDepth: 3,
      });
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("rejects HTTP URLs", () => {
      const result = validateCrawlConfig({
        rootUrl: "http://example.com",
        maxPages: 50,
        maxDepth: 3,
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual({
        field: "rootUrl",
        message: "Root URL must use HTTPS protocol",
      });
    });

    it("rejects malformed URLs", () => {
      const result = validateCrawlConfig({
        rootUrl: "not-a-url",
        maxPages: 50,
        maxDepth: 3,
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual({
        field: "rootUrl",
        message: "URL is malformed",
      });
    });

    it("rejects empty Root URL", () => {
      const result = validateCrawlConfig({
        rootUrl: "",
        maxPages: 50,
        maxDepth: 3,
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual({
        field: "rootUrl",
        message: "Root URL is required",
      });
    });

    it("rejects URLs exceeding 2048 characters", () => {
      const longUrl = "https://example.com/" + "a".repeat(2030);
      const result = validateCrawlConfig({
        rootUrl: longUrl,
        maxPages: 50,
        maxDepth: 3,
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual({
        field: "rootUrl",
        message: "Root URL must not exceed 2048 characters",
      });
    });

    it("rejects URLs with invalid hostnames (no TLD)", () => {
      const result = validateCrawlConfig({
        rootUrl: "https://localhost/path",
        maxPages: 50,
        maxDepth: 3,
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual({
        field: "rootUrl",
        message: "Root URL must contain a valid hostname",
      });
    });

    it("accepts URLs with subdomains", () => {
      const result = validateCrawlConfig({
        rootUrl: "https://docs.example.com/guide",
        maxPages: 50,
        maxDepth: 3,
      });
      expect(result.valid).toBe(true);
    });
  });

  describe("Max Pages validation", () => {
    it("accepts valid integer within range", () => {
      const result = validateCrawlConfig({
        rootUrl: "https://example.com",
        maxPages: 100,
        maxDepth: 3,
      });
      expect(result.valid).toBe(true);
    });

    it("accepts boundary value 1", () => {
      const result = validateCrawlConfig({
        rootUrl: "https://example.com",
        maxPages: 1,
        maxDepth: 3,
      });
      expect(result.valid).toBe(true);
    });

    it("accepts boundary value 200", () => {
      const result = validateCrawlConfig({
        rootUrl: "https://example.com",
        maxPages: 200,
        maxDepth: 3,
      });
      expect(result.valid).toBe(true);
    });

    it("rejects value below 1", () => {
      const result = validateCrawlConfig({
        rootUrl: "https://example.com",
        maxPages: 0,
        maxDepth: 3,
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual({
        field: "maxPages",
        message: "Max Pages must be between 1 and 200",
      });
    });

    it("rejects value above 200", () => {
      const result = validateCrawlConfig({
        rootUrl: "https://example.com",
        maxPages: 201,
        maxDepth: 3,
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual({
        field: "maxPages",
        message: "Max Pages must be between 1 and 200",
      });
    });

    it("rejects non-integer values", () => {
      const result = validateCrawlConfig({
        rootUrl: "https://example.com",
        maxPages: 50.5,
        maxDepth: 3,
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual({
        field: "maxPages",
        message: "Max Pages must be a whole number",
      });
    });
  });

  describe("Max Depth validation", () => {
    it("accepts valid integer within range", () => {
      const result = validateCrawlConfig({
        rootUrl: "https://example.com",
        maxPages: 50,
        maxDepth: 3,
      });
      expect(result.valid).toBe(true);
    });

    it("accepts boundary value 1", () => {
      const result = validateCrawlConfig({
        rootUrl: "https://example.com",
        maxPages: 50,
        maxDepth: 1,
      });
      expect(result.valid).toBe(true);
    });

    it("accepts boundary value 5", () => {
      const result = validateCrawlConfig({
        rootUrl: "https://example.com",
        maxPages: 50,
        maxDepth: 5,
      });
      expect(result.valid).toBe(true);
    });

    it("rejects value below 1", () => {
      const result = validateCrawlConfig({
        rootUrl: "https://example.com",
        maxPages: 50,
        maxDepth: 0,
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual({
        field: "maxDepth",
        message: "Max Depth must be between 1 and 5",
      });
    });

    it("rejects value above 5", () => {
      const result = validateCrawlConfig({
        rootUrl: "https://example.com",
        maxPages: 50,
        maxDepth: 6,
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual({
        field: "maxDepth",
        message: "Max Depth must be between 1 and 5",
      });
    });

    it("rejects non-integer values", () => {
      const result = validateCrawlConfig({
        rootUrl: "https://example.com",
        maxPages: 50,
        maxDepth: 2.7,
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual({
        field: "maxDepth",
        message: "Max Depth must be a whole number",
      });
    });
  });

  describe("multiple validation errors", () => {
    it("reports errors for all invalid fields", () => {
      const result = validateCrawlConfig({
        rootUrl: "http://example.com",
        maxPages: 0,
        maxDepth: 10,
      });
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThanOrEqual(3);
    });
  });
});

describe("clampConfig", () => {
  it("does not modify values within range", () => {
    const result = clampConfig({
      rootUrl: "https://example.com",
      maxPages: 50,
      maxDepth: 3,
    });
    expect(result.maxPages).toBe(50);
    expect(result.maxDepth).toBe(3);
    expect(result.rootUrl).toBe("https://example.com");
  });

  it("caps maxPages to 200", () => {
    const result = clampConfig({
      rootUrl: "https://example.com",
      maxPages: 500,
      maxDepth: 3,
    });
    expect(result.maxPages).toBe(200);
  });

  it("caps maxDepth to 5", () => {
    const result = clampConfig({
      rootUrl: "https://example.com",
      maxPages: 50,
      maxDepth: 10,
    });
    expect(result.maxDepth).toBe(5);
  });

  it("clamps maxPages minimum to 1", () => {
    const result = clampConfig({
      rootUrl: "https://example.com",
      maxPages: -5,
      maxDepth: 3,
    });
    expect(result.maxPages).toBe(1);
  });

  it("clamps maxDepth minimum to 1", () => {
    const result = clampConfig({
      rootUrl: "https://example.com",
      maxPages: 50,
      maxDepth: 0,
    });
    expect(result.maxDepth).toBe(1);
  });

  it("preserves rootUrl unchanged", () => {
    const result = clampConfig({
      rootUrl: "https://example.com/path",
      maxPages: 999,
      maxDepth: 99,
    });
    expect(result.rootUrl).toBe("https://example.com/path");
  });

  it("handles boundary values correctly", () => {
    const result = clampConfig({
      rootUrl: "https://example.com",
      maxPages: 200,
      maxDepth: 5,
    });
    expect(result.maxPages).toBe(200);
    expect(result.maxDepth).toBe(5);
  });
});
