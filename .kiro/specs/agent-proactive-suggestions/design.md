# Technical Design: Agent Proactive Suggestions

## Overview

The Agent Proactive Suggestions feature adds a rule-based suggestion engine that evaluates admin-configured rules against customer data at conversation start. Suggestions are injected as static context into the system prompt and exposed as metadata chips in the response. The architecture follows the existing `loadMemoriesForPrompt()` pattern — an async loader that runs once, fetches data, evaluates rules, and returns structured results for prompt injection.

## Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                    CustomerAgent.generateResponse()                │
│                                                                    │
│  1. loadMemoriesForPrompt(...)          ← existing                │
│  2. loadSuggestionsForPrompt(...)       ← NEW                     │
│  3. buildCustomerAgentSystemPrompt({    ← adds suggestions field  │
│       ...options,                                                  │
│       suggestions: string[]                                        │
│     })                                                             │
│  4. AI generates response                                          │
│  5. Return { content, metadata: { suggestionChips } }             │
└──────────────────────────────────────────────────────────────────┘
         │                       │
         ▼                       ▼
┌─────────────────┐   ┌──────────────────────────────┐
│ SuggestionLoader │   │   SuggestionEngine (pure)     │
│ (orchestrator)   │   │                              │
│                  │   │  evaluateRules(rules, data)  │
│  - fetch rules   │   │  evaluateCondition(cond,doc) │
│  - query data    │   │  renderTemplate(tpl, doc)    │
│  - call engine   │   │  prioritizeAndLimit(results) │
└─────────────────┘   └──────────────────────────────┘
         │
         ▼
┌────────────────────────┐
│  Data Sources           │
│  - CustomerMemory model │
│  - DBConnector.query()  │
└────────────────────────┘
```

## Components and Interfaces

### 1. SuggestionRule Mongoose Model

**File:** `lib/models/suggestion-rule.ts`

```typescript
import mongoose, { Schema, Document } from "mongoose";

export type ConditionOperator =
  | "equals"
  | "notEquals"
  | "greaterThan"
  | "lessThan"
  | "greaterThanOrEqual"
  | "lessThanOrEqual"
  | "exists"
  | "notExists"
  | "contains"
  | "before"
  | "after";

export interface ISuggestionRule extends Document {
  projectId: string;
  name: string;
  triggerQuery: {
    collection: string;
    filter: Record<string, any>;
  };
  condition: {
    field: string;
    operator: ConditionOperator;
    value?: any;
  };
  suggestionTemplate: string;
  priority: number;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SuggestionRuleSchema = new Schema<ISuggestionRule>(
  {
    projectId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    triggerQuery: {
      collection: { type: String, required: true },
      filter: { type: Schema.Types.Mixed, default: {} },
    },
    condition: {
      field: { type: String, required: true },
      operator: { type: String, required: true, enum: [
        "equals", "notEquals", "greaterThan", "lessThan",
        "greaterThanOrEqual", "lessThanOrEqual",
        "exists", "notExists", "contains", "before", "after",
      ]},
      value: { type: Schema.Types.Mixed },
    },
    suggestionTemplate: { type: String, required: true },
    priority: { type: Number, required: true, default: 0 },
    enabled: { type: Boolean, required: true, default: true },
  },
  { timestamps: true }
);

SuggestionRuleSchema.index({ projectId: 1, name: 1 }, { unique: true });

export default mongoose.models.SuggestionRule ||
  mongoose.model<ISuggestionRule>("SuggestionRule", SuggestionRuleSchema);
```

### 2. Suggestion Engine (Pure Functions)

**File:** `lib/agent/suggestions/engine.ts`

The engine is a collection of pure functions with no side effects. It takes data and rules as input and produces suggestions as output.

```typescript
import { ConditionOperator, ISuggestionRule } from "@/lib/models/suggestion-rule";

export interface EvaluatedSuggestion {
  ruleName: string;
  text: string;
  priority: number;
}

export interface RuleEvaluationInput {
  rule: ISuggestionRule;
  documents: Record<string, any>[];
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
 * Temporal operators (before, after) compare against current UTC time.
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
```

### 3. Suggestion Rule Validator

**File:** `lib/agent/suggestions/validator.ts`

```typescript
import { z } from "zod";

export const VALID_OPERATORS = [
  "equals", "notEquals", "greaterThan", "lessThan",
  "greaterThanOrEqual", "lessThanOrEqual",
  "exists", "notExists", "contains", "before", "after",
] as const;

export const SuggestionRuleSchema = z.object({
  name: z.string().min(1).max(100),
  triggerQuery: z.object({
    collection: z.string().min(1),
    filter: z.record(z.any()).default({}),
  }),
  condition: z.object({
    field: z.string().min(1),
    operator: z.enum(VALID_OPERATORS),
    value: z.any().optional(),
  }),
  suggestionTemplate: z.string().min(1),
  priority: z.number().int().default(0),
  enabled: z.boolean().default(true),
});

export type SuggestionRuleInput = z.infer<typeof SuggestionRuleSchema>;

export interface ValidationResult {
  success: boolean;
  data?: SuggestionRuleInput;
  error?: string;
}

/**
 * Validates a suggestion rule input, checking that:
 * - All required fields are present and correctly typed
 * - The operator is in the allowed set
 * - The triggerQuery.collection is in the list of allowed collections
 */
export function validateSuggestionRule(
  input: unknown,
  allowedCollections: string[]
): ValidationResult {
  const parsed = SuggestionRuleSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid rule" };
  }

  const { collection } = parsed.data.triggerQuery;
  // "customerMemories" is always a valid virtual collection
  if (collection !== "customerMemories" && !allowedCollections.includes(collection)) {
    return {
      success: false,
      error: `Collection "${collection}" is not accessible within this project scope. Allowed: ${allowedCollections.join(", ")}`,
    };
  }

  return { success: true, data: parsed.data };
}
```

### 4. Suggestion Loader (Orchestrator)

**File:** `lib/agent/suggestions/loader.ts`

```typescript
import SuggestionRule, { ISuggestionRule } from "@/lib/models/suggestion-rule";
import CustomerMemory from "@/lib/models/customer-memory";
import { DBConnector } from "@/lib/agent/connectors";
import { evaluateRule, prioritizeAndLimit, EvaluatedSuggestion } from "./engine";

export interface SuggestionLoaderOptions {
  projectId: string;
  externalUserId: string | null;
  connector: DBConnector;
  mandatoryFilter?: Record<string, any>;
  timeoutMs?: number;
  ruleQueryTimeoutMs?: number;
}

export interface LoadedSuggestions {
  suggestions: EvaluatedSuggestion[];
}

/**
 * Fetches data for a single rule from the appropriate data source.
 * Routes to CustomerMemory model for "customerMemories" collection,
 * or the project's DBConnector for all other collections.
 */
async function fetchRuleData(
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
 * Wraps a promise with a timeout. Rejects if the timeout expires.
 */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Query timeout")), ms);
    promise.then(
      (val) => { clearTimeout(timer); resolve(val); },
      (err) => { clearTimeout(timer); reject(err); }
    );
  });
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
  const evaluationPromises = rules.map(async (rule): Promise<EvaluatedSuggestion | null> => {
    try {
      const documents = await withTimeout(
        fetchRuleData(rule, options),
        ruleQueryTimeoutMs
      );
      return evaluateRule(rule, documents, now);
    } catch (err) {
      // Skip failed rules silently (logged at debug level)
      console.debug(
        `[SuggestionLoader] Rule "${rule.name}" skipped: ${(err as Error).message}`
      );
      return null;
    }
  });

  // Apply global timeout
  let results: (EvaluatedSuggestion | null)[];
  try {
    results = await withTimeout(Promise.all(evaluationPromises), timeoutMs);
  } catch {
    // If global timeout hit, return whatever is available
    results = [];
  }

  const triggered = results.filter((r): r is EvaluatedSuggestion => r !== null);
  return { suggestions: prioritizeAndLimit(triggered) };
}
```

### 5. System Prompt Integration

**File:** `lib/agent/system-prompt.ts` (modification)

Add `suggestions?: string[]` to `CustomerAgentPromptOptions`:

```typescript
export interface CustomerAgentPromptOptions {
  // ... existing fields ...
  suggestions?: string[];
}
```

Add a helper function to build the suggestions prompt block:

```typescript
function buildSuggestionsBlock(suggestions?: string[]): string {
  if (!suggestions || suggestions.length === 0) return "";

  return `
PROACTIVE SUGGESTIONS
The following suggestions are relevant to this customer based on their data and history. Weave them naturally into the conversation when contextually appropriate. Do NOT present all suggestions at once — reveal them one at a time as the conversation flows naturally. Only mention a suggestion when it's relevant to what the customer is discussing.

${suggestions.map((s, i) => `${i + 1}. ${s}`).join("\n")}

Rules for suggestions:
- Introduce suggestions conversationally, not as a list
- If the customer asks what you can help with, you may summarize available suggestions
- Do not force a suggestion if the customer is focused on a different topic
`;
}
```

Include `${buildSuggestionsBlock(suggestions)}` in the `buildCustomerAgentSystemPrompt` return string.

### 6. CustomerAgent Integration

**File:** `lib/agent/customer/customer-agent.ts` (modification)

In `generateResponse()`, after loading memories and before building the system prompt:

```typescript
// Load proactive suggestions for conversation start
import { loadSuggestionsForPrompt } from "@/lib/agent/suggestions/loader";

// Inside generateResponse():
const loadedSuggestions = await loadSuggestionsForPrompt({
  projectId: this.project._id.toString(),
  externalUserId: conversation.externalUserId,
  connector: this.connector,
  mandatoryFilter,
});

const suggestionTexts = loadedSuggestions.suggestions.map((s) => s.text);

// Pass to system prompt builder
const systemPrompt = buildCustomerAgentSystemPrompt({
  ...options,
  suggestions: suggestionTexts.length > 0 ? suggestionTexts : undefined,
});
```

Add `suggestionChips` to the response metadata:

```typescript
export interface CustomerAgentResponse {
  content: string;
  escalated: boolean;
  autoReply: boolean;
  flowActive: boolean;
  metadata: {
    ragSources?: { documentTitle: string; documentId: string }[];
    dbOperations?: IDbOperationLog[];
    flowSession?: FlowSession | null;
    suggestionChips?: { text: string; priority: number }[];
  };
}
```

## Data Models

### SuggestionRule (MongoDB)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| projectId | String | Yes | Project scope |
| name | String | Yes | Unique rule name per project |
| triggerQuery.collection | String | Yes | Target collection or "customerMemories" |
| triggerQuery.filter | Object | No | Query filter (merged with mandatory scope) |
| condition.field | String | Yes | Dot-notation path to evaluate |
| condition.operator | Enum | Yes | One of 11 supported operators |
| condition.value | Any | No | Comparison value (not needed for exists/notExists) |
| suggestionTemplate | String | Yes | Template with `{{field}}` placeholders |
| priority | Number | Yes | Higher = more important |
| enabled | Boolean | Yes | Whether rule is active |
| createdAt | Date | Auto | Timestamp |
| updatedAt | Date | Auto | Timestamp |

**Indexes:**
- `{ projectId: 1, name: 1 }` — unique
- `{ projectId: 1, enabled: 1 }` — query optimization

## Error Handling

| Scenario | Behavior |
|----------|----------|
| Anonymous user (null externalUserId) | Return empty suggestions immediately |
| Rule query fails | Skip rule, log error, continue with remaining rules |
| Rule query exceeds 1500ms | Abort query, skip rule, continue |
| All evaluations exceed 2000ms global timeout | Return empty suggestions |
| Template placeholder references missing field | Replace with empty string |
| Invalid operator in stored rule | evaluateCondition returns false, rule skipped |
| No enabled rules for project | Return empty suggestions immediately |
| DB connector unavailable | fetchRuleData throws, caught by per-rule error handler |

## Testing Strategy

### Unit Tests
- Validator: specific examples for valid/invalid rules, boundary cases for operators
- Engine: concrete examples for each operator, edge cases (null values, empty arrays, nested objects)
- Template: examples with multiple placeholders, special characters, missing fields
- Loader: integration test with mocked connector and CustomerMemory model

### Property-Based Tests (fast-check, min 100 iterations)
- **Engine operators**: Model-based testing against native JS equivalents
- **Template rendering**: Round-trip property for placeholder replacement
- **Priority sorting**: Invariant — output is always sorted descending, length ≤ 5, stable
- **Loader resilience**: For random failure patterns, successful rules always produce results
- **Validator**: For any invalid operator string, validation always fails
- **Data scoping**: For any rule evaluation, scope fields always present in queries

### Integration Tests
- Mongoose model: unique constraint enforcement, timestamp auto-population
- Loader + real CustomerMemory model: end-to-end rule evaluation
- Timeout behavior: verify slow queries are aborted

## Performance Considerations

- Rules are fetched in a single query per project (indexed on projectId + enabled)
- All rule data queries execute concurrently via `Promise.all`
- Per-rule timeout (1500ms) prevents a single slow query from blocking others
- Global timeout (2000ms) ensures conversation start latency stays bounded
- Maximum 5 suggestions limits prompt token overhead
- The loader runs exactly once per conversation (first message only)

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Condition Operator Correctness

*For any* field value, condition operator, and comparison value, `evaluateCondition(fieldValue, operator, conditionValue)` SHALL produce the same boolean result as the equivalent native JavaScript comparison (e.g., `equals` ↔ `===`, `greaterThan` ↔ `>`, `contains` ↔ `String.includes`/`Array.includes`).

**Validates: Requirements 1.4, 4.2, 4.3**

### Property 2: Invalid Operator Rejection

*For any* string that is not in the set of 11 valid condition operators, `validateSuggestionRule()` SHALL return `{ success: false }` with a descriptive error message.

**Validates: Requirements 1.3**

### Property 3: Collection Access Validation

*For any* rule input where `triggerQuery.collection` is not "customerMemories" and is not in the allowed collections list, `validateSuggestionRule()` SHALL return `{ success: false }` with an error referencing the invalid collection name.

**Validates: Requirements 1.2**

### Property 4: Multi-Tenant Data Scoping

*For any* rule evaluation with a given projectId and externalUserId, all queries to the CustomerMemory model SHALL include both projectId and externalUserId in the filter, and all queries to the DBConnector SHALL include the mandatory multi-tenant filter.

**Validates: Requirements 1.5**

### Property 5: Disabled Rules Exclusion

*For any* set of suggestion rules where some have `enabled: false`, the loader SHALL never produce a suggestion from a disabled rule.

**Validates: Requirements 1.6**

### Property 6: Data Source Routing

*For any* rule with `triggerQuery.collection === "customerMemories"`, the loader SHALL query the CustomerMemory model. *For any* rule with any other collection name, the loader SHALL query the DBConnector.

**Validates: Requirements 3.1, 3.2**

### Property 7: Error Resilience

*For any* set of rules where a subset of data queries throw errors, the loader SHALL still return suggestions from the successful rules and skip only the failed ones.

**Validates: Requirements 3.3**

### Property 8: First-Document Condition Evaluation

*For any* rule whose query returns multiple documents, the condition SHALL be evaluated against only the first document in the result array.

**Validates: Requirements 4.1**

### Property 9: Temporal Operator Correctness

*For any* date field value and reference timestamp `now`, the `before` operator SHALL return true iff `Date(fieldValue) < now`, and the `after` operator SHALL return true iff `Date(fieldValue) > now`.

**Validates: Requirements 4.5**

### Property 10: Template Rendering Round-Trip

*For any* template string containing `{{fieldName}}` placeholders and a document containing those field names as keys, `renderTemplate(template, document)` SHALL produce a string where every placeholder is replaced by the string representation of the corresponding document value (including nested dot-notation paths), and missing fields are replaced with empty string.

**Validates: Requirements 5.1, 5.2, 5.3**

### Property 11: Priority Sort Stability and Limit

*For any* list of evaluated suggestions, `prioritizeAndLimit(suggestions)` SHALL return at most 5 items sorted in descending order of priority, and for items with equal priority, their relative order from the input SHALL be preserved.

**Validates: Requirements 6.1, 6.2, 6.3**

### Property 12: Suggestions Section Conditional Inclusion

*For any* `CustomerAgentPromptOptions` where `suggestions` is undefined or empty, the output of `buildCustomerAgentSystemPrompt()` SHALL NOT contain the "PROACTIVE SUGGESTIONS" section. When `suggestions` contains at least one item, the output SHALL contain that section.

**Validates: Requirements 7.3, 9.2**

### Property 13: Suggestion Chips Metadata Completeness

*For any* set of loaded suggestions passed into the agent response, the `metadata.suggestionChips` array SHALL contain one entry per suggestion with matching `text` and `priority` values.

**Validates: Requirements 8.3**

### Property 14: Anonymous User Empty Result

*For any* call to `loadSuggestionsForPrompt` where `externalUserId` is null, the result SHALL be `{ suggestions: [] }` regardless of rules configured for the project.

**Validates: Requirements 9.1, 9.2**
