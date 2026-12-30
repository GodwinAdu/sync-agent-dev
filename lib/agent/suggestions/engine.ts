import type { ConditionOperator, ISuggestionRule } from "@/lib/models/suggestion-rule";

export interface EvaluatedSuggestion {
  ruleName: string;
  text: string;
  priority: number;
}

/**
 * Resolves a dot-notation path from an object.
 * e.g., getNestedValue({ a: { b: 1 } }, "a.b") → 1
 */
export function getNestedValue(obj: Record<string, any>, path: string): any {
  return path.split(".").reduce((acc, key) => acc?.[key], obj);
}

/**
 * Evaluates a condition operator against a field value.
 * Temporal operators (before, after) compare against the provided `now` timestamp.
 */
export function evaluateCondition(
  fieldValue: any,
  operator: ConditionOperator,
  conditionValue: any,
  now: Date = new Date()
): boolean {
  switch (operator) {
    case "equals":
      return fieldValue === conditionValue;
    case "notEquals":
      return fieldValue !== conditionValue;
    case "greaterThan":
      return fieldValue > conditionValue;
    case "lessThan":
      return fieldValue < conditionValue;
    case "greaterThanOrEqual":
      return fieldValue >= conditionValue;
    case "lessThanOrEqual":
      return fieldValue <= conditionValue;
    case "exists":
      return fieldValue !== undefined && fieldValue !== null;
    case "notExists":
      return fieldValue === undefined || fieldValue === null;
    case "contains":
      if (typeof fieldValue === "string") return fieldValue.includes(conditionValue);
      if (Array.isArray(fieldValue)) return fieldValue.includes(conditionValue);
      return false;
    case "before":
      return new Date(fieldValue).getTime() < now.getTime();
    case "after":
      return new Date(fieldValue).getTime() > now.getTime();
    default:
      return false;
  }
}

/**
 * Renders a suggestion template by replacing {{placeholder}} tokens
 * with values from the matched document. Supports dot notation for nested fields.
 * Missing fields are replaced with empty string.
 */
export function renderTemplate(
  template: string,
  document: Record<string, any>
): string {
  return template.replace(/\{\{(\s*[\w.]+\s*)\}\}/g, (_, path) => {
    const value = getNestedValue(document, path.trim());
    if (value === undefined || value === null) return "";
    return String(value);
  });
}

/**
 * Evaluates a single rule against its query results.
 * Returns an EvaluatedSuggestion if the rule triggers, or null if not.
 * Condition is evaluated against the first document only.
 */
export function evaluateRule(
  rule: ISuggestionRule,
  documents: Record<string, any>[],
  now: Date = new Date()
): EvaluatedSuggestion | null {
  if (!rule.enabled) return null;
  if (documents.length === 0) return null;

  const firstDoc = documents[0];
  const fieldValue = getNestedValue(firstDoc, rule.condition.field);
  const triggered = evaluateCondition(
    fieldValue,
    rule.condition.operator,
    rule.condition.value,
    now
  );

  if (!triggered) return null;

  return {
    ruleName: rule.name,
    text: renderTemplate(rule.suggestionTemplate, firstDoc),
    priority: rule.priority,
  };
}

/**
 * Sorts suggestions by priority descending (stable sort preserves input order
 * for equal priorities), then limits to maxCount.
 */
export function prioritizeAndLimit(
  suggestions: EvaluatedSuggestion[],
  maxCount: number = 5
): EvaluatedSuggestion[] {
  const sorted = [...suggestions].sort((a, b) => b.priority - a.priority);
  return sorted.slice(0, maxCount);
}
