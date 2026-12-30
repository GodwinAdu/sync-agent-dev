# Implementation Plan: Agent Proactive Suggestions

## Overview

This plan implements the proactive suggestions feature following the existing loadMemoriesForPrompt pattern. The suggestion engine is a set of pure functions (easy to test), the loader orchestrates data fetching, and integration adds a single new field to the system prompt options. Property-based tests validate all core engine logic.

## Tasks

- [ ] 1. Create `lib/models/suggestion-rule.ts` with `ISuggestionRule` interface, `ConditionOperator` type union (11 operators), Mongoose schema with `timestamps: true`, unique compound index `{ projectId: 1, name: 1 }`, and query index `{ projectId: 1, enabled: 1 }`
- [ ] 2. Create `lib/agent/suggestions/validator.ts` with Zod schema for `SuggestionRuleInput`, implement `validateSuggestionRule(input, allowedCollections)` that validates shape, operator enum, and collection accessibility
- [ ] 3. Write property test: invalid operators are rejected — for any string not in the valid operator set, validation returns failure (Property 2) `[pbt]`
- [ ] 4. Write property test: invalid collection references are rejected — for any collection not in allowed list and not "customerMemories", validation returns failure (Property 3) `[pbt]`
- [ ] 5. Create `lib/agent/suggestions/engine.ts` with `getNestedValue(obj, dotPath)` utility function
- [ ] 6. Implement `evaluateCondition(fieldValue, operator, conditionValue, now)` for all 11 operators in engine.ts
- [ ] 7. Implement `renderTemplate(template, document)` with `{{placeholder}}` regex replacement and dot-notation support in engine.ts
- [ ] 8. Implement `evaluateRule(rule, documents, now)` that applies condition to first document and returns suggestion or null in engine.ts
- [ ] 9. Implement `prioritizeAndLimit(suggestions, maxCount)` with stable descending sort and max-5 cap in engine.ts
- [ ] 10. Write property test: condition operator correctness — for any field value and operator, evaluateCondition produces same result as native JS equivalent (Property 1) `[pbt]`
- [ ] 11. Write property test: temporal operator correctness — for any date value and now timestamp, before/after operators produce correct boolean (Property 9) `[pbt]`
- [ ] 12. Write property test: template rendering — for any template with placeholders and document, all placeholders replaced correctly including nested dot-notation and missing fields yield empty string (Property 10) `[pbt]`
- [ ] 13. Write property test: first-document condition evaluation — for any rule with multiple query results, condition is evaluated against only documents[0] (Property 8) `[pbt]`
- [ ] 14. Write property test: priority sort stability and limit — for any suggestions list, output is sorted descending by priority, stable for equal priorities, and length ≤ 5 (Property 11) `[pbt]`
- [ ] 15. Create `lib/agent/suggestions/loader.ts` with `SuggestionLoaderOptions` interface and `withTimeout(promise, ms)` utility
- [ ] 16. Implement `fetchRuleData(rule, options)` routing to CustomerMemory or DBConnector based on collection name
- [ ] 17. Implement `loadSuggestionsForPrompt(options)` main orchestrator with concurrent evaluation, error handling, and anonymous user short-circuit
- [ ] 18. Write property test: disabled rules are never evaluated — for any rule set with mixed enabled states, no disabled rule produces a suggestion (Property 5) `[pbt]`
- [ ] 19. Write property test: data source routing — for any rule, "customerMemories" routes to memory model, all others route to DBConnector (Property 6) `[pbt]`
- [ ] 20. Write property test: error resilience — for any rule set where some queries fail, successful rules still produce suggestions (Property 7) `[pbt]`
- [ ] 21. Write property test: multi-tenant data scoping — for any rule evaluation, all queries include projectId and externalUserId scope (Property 4) `[pbt]`
- [ ] 22. Write property test: anonymous user always returns empty suggestions regardless of rules (Property 14) `[pbt]`
- [ ] 23. Add `suggestions?: string[]` field to `CustomerAgentPromptOptions` in `lib/agent/system-prompt.ts`
- [ ] 24. Implement `buildSuggestionsBlock(suggestions)` helper that returns empty string for absent/empty suggestions, and formatted block otherwise
- [ ] 25. Include `buildSuggestionsBlock` output in `buildCustomerAgentSystemPrompt()` return value
- [ ] 26. Write property test: suggestions section conditional inclusion — empty/undefined suggestions produce no section, non-empty produces section (Property 12) `[pbt]`
- [ ] 27. Import `loadSuggestionsForPrompt` in `lib/agent/customer/customer-agent.ts` and call it in `generateResponse()` after memory loading
- [ ] 28. Pass `suggestions` texts array to `buildCustomerAgentSystemPrompt()` options
- [ ] 29. Add `suggestionChips?: { text: string; priority: number }[]` to `CustomerAgentResponse.metadata` and populate from loaded suggestions
- [ ] 30. Create `lib/agent/suggestions/index.ts` barrel export for engine, loader, and validator
- [ ] 31. Verify the integration compiles cleanly with `tsc --noEmit`

## Task Dependency Graph

```json
{
  "waves": [
    [1, 5, 23],
    [2, 6, 7, 8, 9, 24],
    [3, 4, 10, 11, 12, 13, 14, 15, 25],
    [16, 17, 26],
    [18, 19, 20, 21, 22, 27],
    [28],
    [29, 30],
    [31]
  ]
}
```

- Wave 1: Foundation — model schema, engine file, prompt interface change (independent)
- Wave 2: Core implementations — validator, engine functions, prompt helper
- Wave 3: Engine property tests + loader scaffolding + prompt integration
- Wave 4: Loader implementation + prompt property test
- Wave 5: Loader property tests + customer-agent import
- Wave 6: Pass suggestions to prompt builder
- Wave 7: Response metadata + barrel export
- Wave 8: Final compilation check

## Notes

- All property tests use `fast-check` with minimum 100 iterations
- The engine functions are intentionally pure (no I/O) so they can be tested exhaustively without mocks
- The loader tests use mocked DBConnector and CustomerMemory to isolate orchestration logic
- `[pbt]` tag marks property-based test tasks
