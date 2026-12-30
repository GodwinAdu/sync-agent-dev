import SuggestionRule, { ISuggestionRule } from "@/lib/models/suggestion-rule";
import CustomerMemory from "@/lib/models/customer-memory";
import type { DBConnector } from "@/lib/agent/connectors";
import { evaluateRule, prioritizeAndLimit, EvaluatedSuggestion } from "./engine";

export interface SuggestionLoaderOptions {
  projectId: string;
  externalUserId: string | null;
  /** Must already be limited to the customer's own records */
  connector: Pick<DBConnector, "query">;
  mandatoryFilter?: Record<string, any>;
  timeoutMs?: number;
  ruleQueryTimeoutMs?: number;
}

export interface LoadedSuggestions {
  suggestions: EvaluatedSuggestion[];
}

/**
 * Wraps a promise with a timeout. Rejects if the timeout expires.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Query timeout")), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/**
 * Fetches data for a single rule from the appropriate data source.
 * Routes to CustomerMemory model for "customerMemories" collection,
 * or the project's DBConnector for all other collections.
 */
export async function fetchRuleData(
  rule: ISuggestionRule,
  options: SuggestionLoaderOptions
): Promise<Record<string, any>[]> {
  const { projectId, externalUserId, connector, mandatoryFilter } = options;
  const { collection, filter } = rule.triggerQuery;

  if (collection === "customerMemories") {
    const docs = await CustomerMemory.find({
      projectId,
      externalUserId,
      ...filter,
    }).lean();
    return docs as Record<string, any>[];
  }

  // Merge rule filter with mandatory multi-tenant scope
  const scopedFilter = {
    ...filter,
    ...mandatoryFilter,
  };

  const result = await connector.query(collection, scopedFilter, { limit: 1 });
  return result.success ? (result.data ?? []) : [];
}

/**
 * Loads proactive suggestions for a conversation start.
 * Follows the loadMemoriesForPrompt() pattern:
 * - Returns empty for anonymous users (null externalUserId)
 * - Fetches rules, queries data concurrently, evaluates conditions
 * - Returns prioritized suggestions (max 5)
 */
export async function loadSuggestionsForPrompt(
  options: SuggestionLoaderOptions
): Promise<LoadedSuggestions> {
  const {
    projectId,
    externalUserId,
    timeoutMs = 2000,
    ruleQueryTimeoutMs = 1500,
  } = options;

  // Anonymous users get no suggestions
  if (!externalUserId) {
    return { suggestions: [] };
  }

  // Fetch enabled rules for this project
  const rules: ISuggestionRule[] = await SuggestionRule.find({
    projectId,
    enabled: true,
  }).lean();

  if (rules.length === 0) {
    return { suggestions: [] };
  }

  // Evaluate all rules concurrently with per-rule timeout
  const now = new Date();
  const evaluationPromises = rules.map(
    async (rule): Promise<EvaluatedSuggestion | null> => {
      try {
        const documents = await withTimeout(
          fetchRuleData(rule, options),
          ruleQueryTimeoutMs
        );
        return evaluateRule(rule, documents, now);
      } catch (err) {
        // Skip failed rules silently
        console.debug(
          `[SuggestionLoader] Rule "${rule.name}" skipped: ${(err as Error).message}`
        );
        return null;
      }
    }
  );

  // Apply global timeout
  let results: (EvaluatedSuggestion | null)[];
  try {
    results = await withTimeout(Promise.all(evaluationPromises), timeoutMs);
  } catch {
    // If global timeout hit, return empty
    results = [];
  }

  const triggered = results.filter(
    (r): r is EvaluatedSuggestion => r !== null
  );
  return { suggestions: prioritizeAndLimit(triggered) };
}
