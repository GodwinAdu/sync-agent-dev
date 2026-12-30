# Implementation Plan: Agent External API Calling

## Overview

Implement dynamic external API tool generation for the customer agent. Admins define integrations (endpoint, auth, request templates, response mappings) via a Mongoose model. At runtime, a tool factory converts enabled integrations into Vercel AI SDK `tool()` instances with Zod-validated parameters. The service handles template interpolation, HTTP execution with auth, response field extraction, per-conversation rate limiting, and short-lived caching.

## Tasks

- [ ] 1. Create Mongoose model and template utilities
  - [ ] 1.1 Create the ExternalApiConfiguration Mongoose model
    - Create `lib/models/external-api-configuration.ts`
    - Define types: `ExternalApiHttpMethod`, `ExternalApiAuthMethod`, `IResponseMapping`, `IExternalApiIntegration`, `IExternalApiConfiguration`
    - Define the Mongoose schema with all fields, subdocuments, validators (name regex, URL prefix, enum constraints, conditional auth credentials)
    - Add unique index on `projectId`
    - Set defaults: `rateLimit: 10`, `cacheTtl: 60`, `enabled: false`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10_

  - [ ] 1.2 Implement template interpolation module
    - Create `lib/agent/tools/external-api-template.ts`
    - Implement `extractPlaceholders(template: string): string[]` using regex `/\{\{(\w+)\}\}/g`
    - Implement `interpolateTemplate(template, values, urlEncode)` with `encodeURIComponent` for GET, raw for POST
    - Implement `validatePlaceholderValues(placeholders, values)` returning `{ valid, missing }`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

  - [ ] 1.3 Implement response mapping module
    - Create `lib/agent/tools/external-api-response.ts`
    - Implement `resolveDotPath(obj, path)` for dot-notation traversal, returns `undefined` for missing segments
    - Implement `extractResponseFields(responseBody, mappings)` returning flat object with alias keys and null for unresolved paths
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

  - [ ]* 1.4 Write property tests for template interpolation
    - **Property 3: Template interpolation round-trip**
    - **Property 4: Missing placeholder detection**
    - **Property 5: URL encoding of interpolated GET values**
    - **Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5**

  - [ ]* 1.5 Write property tests for response mapping
    - **Property 6: Response mapping extraction**
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**

  - [ ]* 1.6 Write property test for name validation
    - **Property 1: Integration name validation**
    - **Validates: Requirements 1.4**

- [ ] 2. Implement ExternalApiService
  - [ ] 2.1 Create the ExternalApiService class
    - Create `lib/agent/tools/external-api-service.ts`
    - Implement constructor accepting `ExternalApiServiceContext` (projectId, conversationId)
    - Implement private rate-limit tracking via `Map<string, number>`
    - Implement private cache via `Map<string, { data, expiresAt }>`
    - Implement `execute(integration, params)` with the full execution flow:
      1. Check rate limit → reject if exceeded
      2. Build cache key → return cached if valid (skip rate counter)
      3. Validate placeholders → error if missing
      4. Interpolate template (URL for GET, body for POST)
      5. Build headers with authentication (bearer/header/apiKey)
      6. Execute HTTP with `fetch` + `AbortSignal.timeout(10_000)`
      7. On success: extract response fields → store cache → increment rate counter → return
      8. On failure: return generic error (no URL/body leakage)
    - Include `X-SyncAgent-ExternalApi` header on all outbound requests
    - Expose `getRateCount(name)` and `clearCache()` for testing
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 3.1, 3.2, 3.3, 3.4, 3.5, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 5.1, 5.2, 5.3, 5.4, 6.1, 6.2, 6.3, 6.4, 6.5_

  - [ ]* 2.2 Write property tests for rate limiting
    - **Property 9: Rate limiting enforcement**
    - **Validates: Requirements 5.1, 5.2**

  - [ ]* 2.3 Write property tests for caching
    - **Property 10: Cache hit avoids HTTP request**
    - **Property 11: Cache hit does not increment rate counter**
    - **Validates: Requirements 6.1, 6.4**

  - [ ]* 2.4 Write unit tests for authentication and error sanitization
    - Test bearer token header application
    - Test custom header application
    - Test apiKey query parameter append
    - Test error messages do not leak endpoint URL, response body, or credentials
    - **Property 7: Authentication header application**
    - **Property 8: Error sanitization**
    - _Requirements: 4.1, 4.2, 4.3, 4.5, 4.6_

- [ ] 3. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 4. Implement tool factory and agent integration
  - [ ] 4.1 Create the external API tool factory
    - Create `lib/agent/tools/external-api.ts`
    - Implement `createExternalApiTools(context: ExternalApiToolContext): Promise<Record<string, any>>`
    - Load `ExternalApiConfiguration` for `context.projectId`
    - Return `{}` if no config or no integrations
    - Create one `ExternalApiService` instance per invocation (scoped to conversation)
    - For each enabled integration: extract placeholders from templates → build Zod schema (each placeholder → `z.string().describe(name)`) → create `tool({ description, parameters, execute })`
    - Return `Record<string, any>` matching existing tool merge pattern
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 8.1, 8.2, 8.3_

  - [ ]* 4.2 Write property test for tool generation
    - **Property 12: Tool generation from integrations**
    - **Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5**

  - [ ] 4.3 Integrate external API tools into the customer agent
    - Modify `lib/agent/customer/customer-agent.ts` in `generateResponse()`
    - Import `createExternalApiTools` from `@/lib/agent/tools/external-api`
    - After action tools are merged, call `createExternalApiTools({ projectId, conversationId })` and merge result into `allTools`
    - _Requirements: 7.6, 8.2_

  - [ ] 4.4 Extend the system prompt with external API tool instructions
    - Modify `lib/agent/system-prompt.ts`
    - Add `externalApiToolsEnabled?: string[]` to `CustomerAgentPromptOptions`
    - When external API tools are present, inject the EXTERNAL API TOOLS instruction block into the prompt
    - Pass enabled integration names from the customer agent to the prompt builder
    - _Requirements: 7.1, 7.3_

- [ ] 5. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 6. Integration tests and final wiring
  - [ ]* 6.1 Write integration tests for the full tool execution flow
    - Test: tool factory loads config → creates tools → execute calls service → mock HTTP → response mapping → returns result
    - Test: disabled integrations are excluded
    - Test: missing config returns empty tools
    - Test: project isolation (config only loads for matching projectId)
    - **Property 13: Project-scoped configuration loading**
    - **Property 14: Project and conversation isolation**
    - _Requirements: 7.1, 7.5, 8.1, 8.2, 8.3_

  - [ ]* 6.2 Write integration test for customer agent tool merge
    - Test: external API tools appear in merged allTools alongside DB and action tools
    - Test: system prompt includes external API instructions when integrations are enabled
    - _Requirements: 7.6_

- [ ] 7. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- The implementation follows the existing `createActionTools` pattern: factory function → Record<string, any> → merged into allTools
- The `ExternalApiService` is instantiated per-call (lives for the duration of the agent response), so in-memory cache and rate counters naturally reset per conversation turn boundary

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3"] },
    { "id": 1, "tasks": ["1.4", "1.5", "1.6", "2.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4"] },
    { "id": 3, "tasks": ["4.1"] },
    { "id": 4, "tasks": ["4.2", "4.3", "4.4"] },
    { "id": 5, "tasks": ["6.1", "6.2"] }
  ]
}
```
