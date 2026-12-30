# Implementation Plan: Agent Multi-Step Reasoning/Planning

## Overview

Add `create_plan` and `update_plan_step` tools to the customer agent using the existing factory pattern. Persist plans to `conversation.metadata.plans[]`, surface progress indicators to customers, and extend the system prompt with planning guidelines. All work stays within the existing `maxSteps: 10` budget.

## Tasks

- [ ] 1. Create planning tools factory
  - [ ] 1.1 Create `lib/agent/tools/planning.ts` with types and factory function
    - Define `PlanStep`, `Plan`, and `PlanningToolContext` interfaces
    - Implement `createPlanningTools(context)` returning `Record<string, any>`
    - Implement `create_plan` tool with Zod schema: `title` (string, min 1), `steps` (array of strings, min 1)
    - Generate UUID `planId`, ISO `createdAt`, initialize all steps to `"pending"`
    - Initialize `conversation.metadata` and `conversation.metadata.plans` if absent
    - Persist plan via `conversation.markModified("metadata")` + `conversation.save()`
    - Return `{ success, planId, stepCount, message }`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 5.1, 5.4, 6.1, 6.3_

  - [ ] 1.2 Implement `update_plan_step` tool in the same factory
    - Zod schema: `planId` (string), `stepIndex` (number, int, min 0), `status` (enum: "in_progress" | "completed"), `result` (optional string)
    - Look up plan by `planId` in `conversation.metadata.plans[]`
    - Return error if plan not found or step index out of bounds
    - Set step status; if `"completed"`, store `result` and `completedAt` ISO timestamp
    - Persist via `markModified` + `save()`
    - Return progress indicator: `"Step {i+1}/{total}: {description}..."` for in_progress
    - Return `{ planComplete: true }` when all steps are completed
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 3.1, 3.2, 3.3, 5.2, 5.3, 6.4_

  - [ ]* 1.3 Write property tests for plan creation (Property 1)
    - **Property 1: Plan creation produces a well-formed persisted plan**
    - Use fast-check to generate random valid titles and step arrays
    - Assert persisted plan has correct structure: non-empty planId, matching title, valid ISO createdAt, all steps pending with matching descriptions, no result/completedAt
    - **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 5.1, 5.4**

  - [ ]* 1.4 Write property tests for step update persistence (Property 2)
    - **Property 2: Step update persistence and timestamp recording**
    - Generate random plans, then apply random in_progress/completed updates
    - Assert in_progress sets status without completedAt; completed sets status, stores exact result, records valid ISO completedAt
    - **Validates: Requirements 2.2, 2.3, 5.2, 5.3**

  - [ ]* 1.5 Write property tests for progress indicator format (Property 3)
    - **Property 3: Progress indicator formatting**
    - Generate plans with N steps, call update with in_progress for random index I
    - Assert returned progressIndicator matches `"Step {I+1}/{N}: {description}..."`
    - **Validates: Requirements 3.1, 3.3**

  - [ ]* 1.6 Write property tests for invalid input rejection (Property 4)
    - **Property 4: Invalid input rejection**
    - Generate random non-existent planIds → assert error contains "not found"
    - Generate valid plans then use out-of-bounds indices → assert error contains "invalid step index" (case-insensitive)
    - **Validates: Requirements 2.4, 2.5**

  - [ ]* 1.7 Write property tests for completion detection (Property 5)
    - **Property 5: Plan completion detection**
    - Generate random plans, mark all steps completed, assert final call returns `{ planComplete: true }` with progress indicator containing total count
    - **Validates: Requirements 3.2**

- [ ] 2. Extend system prompt with planning instructions
  - [ ] 2.1 Add `buildPlanningInstructions()` helper to `lib/agent/system-prompt.ts`
    - Return planning guidelines string with: when to use (3+ tool calls), self-narration for simple tasks (1-2 calls), how to use the tools, step budget awareness (10 max steps)
    - Include narration examples: "Let me look up your order...", "Checking your account details..."
    - _Requirements: 4.1, 4.2, 4.3, 7.3_

  - [ ] 2.2 Add `planningToolsEnabled` option to `CustomerAgentPromptOptions` interface
    - Add optional boolean field `planningToolsEnabled?: boolean`
    - Conditionally append `buildPlanningInstructions()` output to the system prompt when `planningToolsEnabled` is true
    - _Requirements: 4.1, 4.2, 6.2_

  - [ ]* 2.3 Write unit tests for system prompt planning section
    - Verify `buildPlanningInstructions()` output includes threshold guidance, narration examples, and budget instructions
    - Verify planning section is present when `planningToolsEnabled: true` and absent when false/undefined
    - _Requirements: 4.1, 4.2, 4.3, 7.3_

- [ ] 3. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 4. Integrate planning tools into customer agent
  - [ ] 4.1 Wire `createPlanningTools` into `customer-agent.ts` `generateResponse()`
    - Import `createPlanningTools` from `@/lib/agent/tools/planning`
    - Create planning tools: `createPlanningTools({ conversation })`
    - Merge into `allTools`: `allTools = { ...allTools, ...planningTools }`
    - Pass `planningToolsEnabled: true` to `buildCustomerAgentSystemPrompt()`
    - Do NOT modify `maxSteps: 10` in `generateText()` call
    - _Requirements: 6.1, 6.2, 6.5, 7.1, 7.2_

  - [ ]* 4.2 Write integration tests for planning tools in agent
    - Test that `allTools` record contains `create_plan` and `update_plan_step` keys
    - Test end-to-end: create plan → update all steps → verify final `conversation.metadata.plans[]` structure
    - _Requirements: 6.5, 5.1, 5.2_

- [ ] 5. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- The `maxSteps: 10` constraint is unchanged — planning overhead is handled via system prompt budget guidance
- Planning tools use the same `conversation.markModified("metadata") + save()` pattern already used in the codebase

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1"] },
    { "id": 1, "tasks": ["1.2", "2.2"] },
    { "id": 2, "tasks": ["1.3", "1.4", "1.5", "1.6", "1.7", "2.3"] },
    { "id": 3, "tasks": ["4.1"] },
    { "id": 4, "tasks": ["4.2"] }
  ]
}
```
