import { describe, it, expect } from "vitest";
import {
  extractPlaceholders,
  interpolateTemplate,
  validatePlaceholderValues,
} from "./external-api-template";

describe("external-api-template", () => {
  describe("extractPlaceholders", () => {
    it("extracts a single placeholder", () => {
      expect(extractPlaceholders("https://api.example.com/{{id}}")).toEqual([
        "id",
      ]);
    });

    it("extracts multiple distinct placeholders", () => {
      const result = extractPlaceholders(
        "https://api.example.com/{{userId}}/orders/{{orderId}}"
      );
      expect(result).toEqual(["userId", "orderId"]);
    });

    it("returns unique names when a placeholder appears multiple times", () => {
      const result = extractPlaceholders(
        "{{name}} and {{name}} and {{other}}"
      );
      expect(result).toContain("name");
      expect(result).toContain("other");
      expect(result).toHaveLength(2);
    });

    it("returns an empty array for templates with no placeholders", () => {
      expect(extractPlaceholders("https://api.example.com/static")).toEqual([]);
    });

    it("returns an empty array for an empty string", () => {
      expect(extractPlaceholders("")).toEqual([]);
    });

    it("handles placeholders with underscores and numbers", () => {
      const result = extractPlaceholders("{{order_id}} {{item2}}");
      expect(result).toEqual(["order_id", "item2"]);
    });

    it("does not extract malformed placeholders", () => {
      expect(extractPlaceholders("{name}")).toEqual([]);
      expect(extractPlaceholders("{{}}")).toEqual([]);
      expect(extractPlaceholders("{{ name }}")).toEqual([]);
    });
  });

  describe("interpolateTemplate", () => {
    it("replaces a single placeholder with the value", () => {
      const result = interpolateTemplate(
        "https://api.example.com/{{id}}",
        { id: "123" },
        false
      );
      expect(result).toBe("https://api.example.com/123");
    });

    it("replaces multiple placeholders", () => {
      const result = interpolateTemplate(
        "{{greeting}}, {{name}}!",
        { greeting: "Hello", name: "World" },
        false
      );
      expect(result).toBe("Hello, World!");
    });

    it("URL-encodes values when urlEncode is true", () => {
      const result = interpolateTemplate(
        "https://api.example.com/search?q={{query}}",
        { query: "hello world" },
        true
      );
      expect(result).toBe("https://api.example.com/search?q=hello%20world");
    });

    it("URL-encodes special characters for GET requests", () => {
      const result = interpolateTemplate(
        "https://api.example.com/{{param}}",
        { param: "a&b=c?d#e" },
        true
      );
      expect(result).toBe(
        `https://api.example.com/${encodeURIComponent("a&b=c?d#e")}`
      );
    });

    it("does not URL-encode values when urlEncode is false", () => {
      const result = interpolateTemplate(
        '{"query": "{{value}}"}',
        { value: "hello world" },
        false
      );
      expect(result).toBe('{"query": "hello world"}');
    });

    it("leaves unmatched placeholders intact when value is missing", () => {
      const result = interpolateTemplate(
        "{{exists}} and {{missing}}",
        { exists: "yes" },
        false
      );
      expect(result).toBe("yes and {{missing}}");
    });

    it("handles template with no placeholders", () => {
      const result = interpolateTemplate(
        "https://api.example.com/static",
        {},
        false
      );
      expect(result).toBe("https://api.example.com/static");
    });

    it("handles empty values", () => {
      const result = interpolateTemplate(
        "https://api.example.com/{{id}}",
        { id: "" },
        false
      );
      expect(result).toBe("https://api.example.com/");
    });
  });

  describe("validatePlaceholderValues", () => {
    it("returns valid when all placeholders have values", () => {
      const result = validatePlaceholderValues(
        ["name", "age"],
        { name: "Alice", age: "30" }
      );
      expect(result).toEqual({ valid: true, missing: [] });
    });

    it("returns invalid with missing placeholders", () => {
      const result = validatePlaceholderValues(
        ["name", "age", "email"],
        { name: "Alice" }
      );
      expect(result.valid).toBe(false);
      expect(result.missing).toContain("age");
      expect(result.missing).toContain("email");
      expect(result.missing).toHaveLength(2);
    });

    it("returns valid for empty placeholders list", () => {
      const result = validatePlaceholderValues([], {});
      expect(result).toEqual({ valid: true, missing: [] });
    });

    it("returns invalid when all placeholders are missing", () => {
      const result = validatePlaceholderValues(["x", "y", "z"], {});
      expect(result.valid).toBe(false);
      expect(result.missing).toEqual(["x", "y", "z"]);
    });

    it("considers empty string as a valid value", () => {
      const result = validatePlaceholderValues(["name"], { name: "" });
      expect(result).toEqual({ valid: true, missing: [] });
    });

    it("ignores extra values not in placeholders", () => {
      const result = validatePlaceholderValues(
        ["name"],
        { name: "Alice", extra: "value" }
      );
      expect(result).toEqual({ valid: true, missing: [] });
    });
  });
});
