import { describe, it, expect } from "vitest";
import {
  getNestedValue,
  evaluateCondition,
  renderTemplate,
  evaluateRule,
  prioritizeAndLimit,
  EvaluatedSuggestion,
} from "./engine";
import type { ISuggestionRule } from "@/lib/models/suggestion-rule";

// ─── getNestedValue ─────────────────────────────────────────────────────────

describe("getNestedValue", () => {
  it("resolves top-level keys", () => {
    expect(getNestedValue({ name: "Alice" }, "name")).toBe("Alice");
  });

  it("resolves nested dot-notation paths", () => {
    expect(getNestedValue({ a: { b: { c: 42 } } }, "a.b.c")).toBe(42);
  });

  it("returns undefined for missing paths", () => {
    expect(getNestedValue({ a: 1 }, "b")).toBeUndefined();
    expect(getNestedValue({ a: { b: 1 } }, "a.c")).toBeUndefined();
  });

  it("returns undefined when traversing null", () => {
    expect(getNestedValue({ a: null }, "a.b")).toBeUndefined();
  });
});

// ─── evaluateCondition ──────────────────────────────────────────────────────

describe("evaluateCondition", () => {
  const now = new Date("2024-06-15T12:00:00.000Z");

  it("equals: true when values match", () => {
    expect(evaluateCondition("active", "equals", "active")).toBe(true);
    expect(evaluateCondition(42, "equals", 42)).toBe(true);
  });

  it("equals: false when values differ", () => {
    expect(evaluateCondition("active", "equals", "inactive")).toBe(false);
  });

  it("notEquals: true when values differ", () => {
    expect(evaluateCondition("a", "notEquals", "b")).toBe(true);
  });

  it("notEquals: false when values match", () => {
    expect(evaluateCondition(1, "notEquals", 1)).toBe(false);
  });

  it("greaterThan", () => {
    expect(evaluateCondition(10, "greaterThan", 5)).toBe(true);
    expect(evaluateCondition(5, "greaterThan", 10)).toBe(false);
    expect(evaluateCondition(5, "greaterThan", 5)).toBe(false);
  });

  it("lessThan", () => {
    expect(evaluateCondition(3, "lessThan", 7)).toBe(true);
    expect(evaluateCondition(7, "lessThan", 3)).toBe(false);
  });

  it("greaterThanOrEqual", () => {
    expect(evaluateCondition(5, "greaterThanOrEqual", 5)).toBe(true);
    expect(evaluateCondition(6, "greaterThanOrEqual", 5)).toBe(true);
    expect(evaluateCondition(4, "greaterThanOrEqual", 5)).toBe(false);
  });

  it("lessThanOrEqual", () => {
    expect(evaluateCondition(5, "lessThanOrEqual", 5)).toBe(true);
    expect(evaluateCondition(4, "lessThanOrEqual", 5)).toBe(true);
    expect(evaluateCondition(6, "lessThanOrEqual", 5)).toBe(false);
  });

  it("exists: true for defined non-null values", () => {
    expect(evaluateCondition("hello", "exists", undefined)).toBe(true);
    expect(evaluateCondition(0, "exists", undefined)).toBe(true);
    expect(evaluateCondition(false, "exists", undefined)).toBe(true);
  });

  it("exists: false for null/undefined", () => {
    expect(evaluateCondition(null, "exists", undefined)).toBe(false);
    expect(evaluateCondition(undefined, "exists", undefined)).toBe(false);
  });

  it("notExists: true for null/undefined", () => {
    expect(evaluateCondition(null, "notExists", undefined)).toBe(true);
    expect(evaluateCondition(undefined, "notExists", undefined)).toBe(true);
  });

  it("notExists: false for defined values", () => {
    expect(evaluateCondition("x", "notExists", undefined)).toBe(false);
  });

  it("contains: works for strings", () => {
    expect(evaluateCondition("hello world", "contains", "world")).toBe(true);
    expect(evaluateCondition("hello", "contains", "xyz")).toBe(false);
  });

  it("contains: works for arrays", () => {
    expect(evaluateCondition(["a", "b", "c"], "contains", "b")).toBe(true);
    expect(evaluateCondition(["a", "b"], "contains", "z")).toBe(false);
  });

  it("contains: false for non-string non-array", () => {
    expect(evaluateCondition(123, "contains", "1")).toBe(false);
  });

  it("before: true when date is before now", () => {
    expect(evaluateCondition("2024-01-01T00:00:00.000Z", "before", undefined, now)).toBe(true);
  });

  it("before: false when date is after now", () => {
    expect(evaluateCondition("2025-01-01T00:00:00.000Z", "before", undefined, now)).toBe(false);
  });

  it("after: true when date is after now", () => {
    expect(evaluateCondition("2025-01-01T00:00:00.000Z", "after", undefined, now)).toBe(true);
  });

  it("after: false when date is before now", () => {
    expect(evaluateCondition("2024-01-01T00:00:00.000Z", "after", undefined, now)).toBe(false);
  });

  it("unknown operator returns false", () => {
    expect(evaluateCondition("x", "unknownOp" as any, "x")).toBe(false);
  });
});

// ─── renderTemplate ─────────────────────────────────────────────────────────

describe("renderTemplate", () => {
  it("replaces simple placeholders", () => {
    expect(renderTemplate("Hello {{name}}", { name: "Alice" })).toBe("Hello Alice");
  });

  it("replaces multiple placeholders", () => {
    expect(
      renderTemplate("{{greeting}} {{name}}!", { greeting: "Hi", name: "Bob" })
    ).toBe("Hi Bob!");
  });

  it("supports dot-notation placeholders", () => {
    expect(
      renderTemplate("Plan: {{subscription.planName}}", {
        subscription: { planName: "Pro" },
      })
    ).toBe("Plan: Pro");
  });

  it("replaces missing fields with empty string", () => {
    expect(renderTemplate("Value: {{missing}}", {})).toBe("Value: ");
  });

  it("replaces null fields with empty string", () => {
    expect(renderTemplate("Value: {{field}}", { field: null })).toBe("Value: ");
  });

  it("handles placeholders with spaces around the name", () => {
    expect(renderTemplate("{{ name }}", { name: "Test" })).toBe("Test");
  });

  it("converts non-string values to string", () => {
    expect(renderTemplate("Count: {{count}}", { count: 42 })).toBe("Count: 42");
    expect(renderTemplate("Active: {{active}}", { active: true })).toBe("Active: true");
  });
});

// ─── evaluateRule ───────────────────────────────────────────────────────────

describe("evaluateRule", () => {
  const now = new Date("2024-06-15T12:00:00.000Z");

  function makeRule(overrides: Partial<ISuggestionRule> = {}): ISuggestionRule {
    return {
      name: "test-rule",
      enabled: true,
      triggerQuery: { collection: "orders", filter: {} },
      condition: { field: "status", operator: "equals", value: "pending" },
      suggestionTemplate: "You have a pending order: {{orderId}}",
      priority: 5,
      ...overrides,
    } as ISuggestionRule;
  }

  it("returns suggestion when condition is triggered", () => {
    const rule = makeRule();
    const docs = [{ status: "pending", orderId: "ORD-123" }];
    const result = evaluateRule(rule, docs, now);

    expect(result).toEqual({
      ruleName: "test-rule",
      text: "You have a pending order: ORD-123",
      priority: 5,
    });
  });

  it("returns null when condition is not triggered", () => {
    const rule = makeRule();
    const docs = [{ status: "shipped", orderId: "ORD-123" }];
    expect(evaluateRule(rule, docs, now)).toBeNull();
  });

  it("returns null for disabled rules", () => {
    const rule = makeRule({ enabled: false });
    const docs = [{ status: "pending", orderId: "ORD-123" }];
    expect(evaluateRule(rule, docs, now)).toBeNull();
  });

  it("returns null for empty documents array", () => {
    const rule = makeRule();
    expect(evaluateRule(rule, [], now)).toBeNull();
  });

  it("evaluates condition against first document only", () => {
    const rule = makeRule();
    const docs = [
      { status: "pending", orderId: "FIRST" },
      { status: "shipped", orderId: "SECOND" },
    ];
    const result = evaluateRule(rule, docs, now);
    expect(result?.text).toBe("You have a pending order: FIRST");
  });
});

// ─── prioritizeAndLimit ─────────────────────────────────────────────────────

describe("prioritizeAndLimit", () => {
  it("sorts by priority descending", () => {
    const suggestions: EvaluatedSuggestion[] = [
      { ruleName: "low", text: "Low", priority: 1 },
      { ruleName: "high", text: "High", priority: 10 },
      { ruleName: "mid", text: "Mid", priority: 5 },
    ];
    const result = prioritizeAndLimit(suggestions);
    expect(result.map((s) => s.priority)).toEqual([10, 5, 1]);
  });

  it("limits to maxCount (default 5)", () => {
    const suggestions: EvaluatedSuggestion[] = Array.from({ length: 8 }, (_, i) => ({
      ruleName: `rule-${i}`,
      text: `Suggestion ${i}`,
      priority: i,
    }));
    const result = prioritizeAndLimit(suggestions);
    expect(result.length).toBe(5);
  });

  it("respects custom maxCount", () => {
    const suggestions: EvaluatedSuggestion[] = Array.from({ length: 8 }, (_, i) => ({
      ruleName: `rule-${i}`,
      text: `Suggestion ${i}`,
      priority: i,
    }));
    const result = prioritizeAndLimit(suggestions, 3);
    expect(result.length).toBe(3);
  });

  it("preserves input order for equal priorities (stable sort)", () => {
    const suggestions: EvaluatedSuggestion[] = [
      { ruleName: "first", text: "First", priority: 5 },
      { ruleName: "second", text: "Second", priority: 5 },
      { ruleName: "third", text: "Third", priority: 5 },
    ];
    const result = prioritizeAndLimit(suggestions);
    expect(result.map((s) => s.ruleName)).toEqual(["first", "second", "third"]);
  });

  it("returns empty for empty input", () => {
    expect(prioritizeAndLimit([])).toEqual([]);
  });
});
