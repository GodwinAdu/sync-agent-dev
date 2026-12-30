# Implementation Plan: Agent Memory/Context Tools

## Overview

Implement a memory system enabling the customer agent to persist, update, delete, and retrieve structured memories (preferences, past issues, interaction notes) scoped per customer and project. Memories are stored in MongoDB with TTL-based retention and automatically injected into the system prompt at conversation start.

## Tasks

- [ ] 1. Create CustomerMemory model and Memory Service
  - [ ] 1.1 Create the CustomerMemory Mongoose model
    - Create `lib/models/customer-memory.ts` with the `ICustomerMemory` interface and `CustomerMemorySchema`
    - Define fields: projectId, externalUserId, category (enum: preference, past_issue, interaction_note), key, value, summary, resolution, content, expiresAt
    - Add compound index on `{ projectId, externalUserId, category }`
    - Add unique partial index on `{ projectId, externalUserId, category, key }` for preference upsert
    - Add TTL index on `{ expiresAt }` with `expireAfterSeconds: 0`
    - Add pre-validate hook enforcing category-conditional required fields
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 6.1, 6.3_

  - [ ] 1.2 Extend the Project model with memoryTtlDays field
    - Add `memoryTtlDays: number` (default 90, min 1, max 365) to the `IProjectCustomerAgent` interface and schema in `lib/models/project.ts`
    - _Requirements: 6.2, 6.4_

  - [ ] 1.3 Implement the MemoryService class
    - Create `lib/agent/tools/memory-service.ts` with the `MemoryService` class
    - Implement constructor accepting `MemoryScope` (projectId, externalUserId) and `ttlDays`
    - Implement `save()` with preference upsert logic (findOneAndUpdate with upsert) and create-new for past_issue/interaction_note
    - Implement `update()` with scope validation and partial field update
    - Implement `delete()` with scope validation
    - Implement `getPreferences()`, `getRecentPastIssues(limit)`, and `getAll()` query methods
    - All operations must scope by both projectId and externalUserId
    - _Requirements: 2.2, 2.3, 3.2, 3.3, 3.4, 4.2, 4.3, 4.4, 8.1, 8.2, 8.3_

  - [ ]* 1.4 Write property tests for MemoryService
    - **Property 1: Category-conditional field validation** — verify save succeeds only when category-specific fields are present
    - **Property 2: Preference upsert idempotence** — verify saving same key yields exactly one record with latest value
    - **Property 4: Multi-tenant scope isolation** — verify update/delete rejects operations targeting records outside current scope
    - **Property 5: Partial update field preservation** — verify update modifies only specified fields
    - **Property 6: Delete removes record** — verify deleted memoryId is no longer queryable
    - **Validates: Requirements 1.2, 1.4, 1.5, 1.6, 2.3, 3.2, 3.3, 3.4, 4.2, 4.3, 4.4, 8.1, 8.2, 8.3**

- [ ] 2. Checkpoint - Ensure model and service tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 3. Implement Memory Tools factory
  - [ ] 3.1 Create the memory tools factory function
    - Create `lib/agent/tools/memory.ts` with `createMemoryTools(context: MemoryToolContext)` factory function
    - Implement `save_memory` tool with `z.discriminatedUnion` for category-specific parameters
    - Implement `update_memory` tool accepting memoryId and partial fields
    - Implement `delete_memory` tool accepting memoryId
    - Return empty tools object when `externalUserId` is null (guard clause)
    - Follow existing pattern from `createActionTools` — returns `Record<string, any>` with `tool()` + Zod schemas
    - _Requirements: 2.1, 2.4, 2.5, 3.1, 4.1, 8.1, 8.2_

  - [ ]* 3.2 Write property test for missing externalUserId rejection
    - **Property 3: Missing externalUserId rejection** — verify createMemoryTools returns empty object when externalUserId is null/empty
    - **Validates: Requirements 2.4**

  - [ ]* 3.3 Write unit tests for memory tools factory
    - Test save_memory creates records in each category
    - Test update_memory rejects invalid/out-of-scope memoryId
    - Test delete_memory rejects invalid/out-of-scope memoryId
    - _Requirements: 2.1, 3.1, 4.1_

- [ ] 4. Implement system prompt integration
  - [ ] 4.1 Create the memory loader module
    - Create `lib/agent/memory-loader.ts` with `loadMemoriesForPrompt(projectId, externalUserId, ttlDays)` function
    - Return all preferences and 5 most recent past_issues sorted by createdAt descending
    - Return empty arrays when externalUserId is null
    - _Requirements: 5.1, 5.2, 5.5_

  - [ ] 4.2 Extend system prompt builder with memory block and auto-capture instructions
    - Add `memories?: LoadedMemories` and `memoryToolsEnabled?: boolean` to `CustomerAgentPromptOptions` in `lib/agent/system-prompt.ts`
    - Implement `buildMemoryBlock()` formatting preferences as `key: value` and past issues with date/summary/resolution
    - Implement `buildMemoryInstructions()` appending auto-capture rules when memory tools are enabled
    - Skip memory section entirely when no memories exist
    - _Requirements: 5.3, 5.4, 7.1, 7.4_

  - [ ]* 4.3 Write property tests for memory retrieval and prompt injection
    - **Property 7: Memory retrieval completeness** — verify all preferences returned and at most 5 past_issues in descending createdAt order
    - **Property 8: Prompt injection round-trip** — verify generated prompt contains key/value of every preference and summary of every past issue
    - **Validates: Requirements 5.1, 5.2, 5.3**

- [ ] 5. Checkpoint - Ensure prompt integration tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 6. Integrate memory tools into CustomerAgent
  - [ ] 6.1 Wire memory loading and tools into CustomerAgent.generateResponse()
    - In `lib/agent/customer/customer-agent.ts`, import `loadMemoriesForPrompt` and `createMemoryTools`
    - Call `loadMemoriesForPrompt` before building the system prompt
    - Call `createMemoryTools` with projectId, externalUserId, and ttlDays from project config
    - Merge memory tools into `allTools` alongside existing DB and action tools
    - Pass `memories` and `memoryToolsEnabled` to `buildCustomerAgentSystemPrompt`
    - _Requirements: 5.1, 5.2, 5.3, 7.1, 7.2, 7.3, 7.4_

  - [ ]* 6.2 Write unit tests for CustomerAgent memory integration
    - Test that memory tools are included when externalUserId is present
    - Test that memory tools are excluded when externalUserId is null
    - Test that system prompt includes memory block when memories exist
    - Test that auto-capture instructions are present when tools are enabled
    - _Requirements: 5.4, 5.5, 7.1_

- [ ] 7. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- The existing tool factory pattern (Record<string, any> + tool() + Zod) is followed exactly
- Multi-tenant isolation is enforced at every layer: model indexes, service scope, and tool guards

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["1.3"] },
    { "id": 2, "tasks": ["1.4", "3.1"] },
    { "id": 3, "tasks": ["3.2", "3.3", "4.1"] },
    { "id": 4, "tasks": ["4.2"] },
    { "id": 5, "tasks": ["4.3", "6.1"] },
    { "id": 6, "tasks": ["6.2"] }
  ]
}
```
