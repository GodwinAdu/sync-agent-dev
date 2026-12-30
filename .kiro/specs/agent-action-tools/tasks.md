# Implementation Plan: Agent Action Tools

## Overview

Extend the SyncAgent customer agent with four configurable action tools (send_email, trigger_webhook, create_ticket, schedule_callback) that perform external HTTP-based actions on behalf of customers. Implementation follows the existing `tool()` pattern from `database.ts` and `advanced.ts`, adds a Mongoose configuration model, guardrail evaluation, audit logging, and integrates into the customer agent pipeline.

## Tasks

- [ ] 1. Create ActionConfiguration Mongoose model and types
  - [ ] 1.1 Create `lib/models/action-configuration.ts` with the Mongoose schema and TypeScript interfaces
    - Define `ActionToolType`, `AuthMethod`, `IGuardrail`, `IActionToolConfig`, and `IActionConfiguration` interfaces
    - Create Mongoose schema with validation: `endpointUrl` must be HTTPS, `projectId` is unique and indexed
    - Export the model and all type interfaces
    - _Requirements: 1.1, 1.2, 1.3, 1.6_

  - [ ]* 1.2 Write property test for HTTPS URL validation (Property 1)
    - **Property 1: HTTPS URL Validation**
    - Generate arbitrary URL strings and verify the schema validation accepts if and only if the URL starts with `https://`
    - **Validates: Requirements 1.2, 8.1**

- [ ] 2. Implement audit logger and guardrail evaluator
  - [ ] 2.1 Create `lib/agent/tools/action-audit.ts` with audit logging utilities
    - Implement `logActionExecution()` that appends to `conversation.metadata.actionLogs`
    - Implement `countActionLogs()` that counts successful executions for a given tool type
    - Log entries contain only `toolType`, `success`, `timestamp`, optional `guardrailRejected` and `rejectionReason`
    - _Requirements: 3.7, 4.6, 5.7, 6.7, 7.4, 8.5_

  - [ ] 2.2 Create `lib/agent/tools/action-guardrails.ts` with guardrail evaluation logic
    - Implement `evaluateGuardrails()` function that checks all applicable guardrails before execution
    - Support `max_per_conversation`, `approved_domains`, `allowed_events`, and `scheduling_window` guardrail types
    - Return `{ passed: boolean, reason?: string }` with user-friendly non-technical rejection messages
    - _Requirements: 7.1, 7.2, 7.3, 7.5_

  - [ ]* 2.3 Write property test for guardrail domain enforcement (Property 4)
    - **Property 4: Guardrail Domain Enforcement**
    - Generate random email addresses and approved domain lists; verify `evaluateGuardrails()` returns `passed: false` iff the recipient domain is not in the approved list
    - **Validates: Requirements 3.3, 7.1, 7.5**

  - [ ]* 2.4 Write property test for guardrail rate limit enforcement (Property 5)
    - **Property 5: Guardrail Rate Limit Enforcement**
    - Generate random conversation states with N successful logs and a max M; verify rejection iff N >= M
    - **Validates: Requirements 3.4, 5.6, 7.1**

  - [ ]* 2.5 Write property test for guardrail event name enforcement (Property 6)
    - **Property 6: Guardrail Event Name Enforcement**
    - Generate random event names and allowed lists; verify rejection iff event name not in allowed list
    - **Validates: Requirements 4.3, 7.1**

  - [ ]* 2.6 Write property test for guardrail scheduling window enforcement (Property 7)
    - **Property 7: Guardrail Scheduling Window Enforcement**
    - Generate random ISO datetimes and scheduling window configurations; verify rejection iff time is outside the window
    - **Validates: Requirements 6.6, 7.1**

  - [ ]* 2.7 Write property test for audit logging completeness (Property 11)
    - **Property 11: Audit Logging Completeness**
    - For any action execution scenario (success, failure, guardrail-rejected), verify exactly one log entry is appended with only the allowed fields
    - **Validates: Requirements 3.7, 4.6, 5.7, 6.7, 7.4, 8.5**

- [ ] 3. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 4. Implement action executor with HTTP communication
  - [ ] 4.1 Create `lib/agent/tools/action-executor.ts` with shared HTTP execution logic
    - Implement `executeAction()` that sends HTTP POST to the configured endpoint
    - Apply authentication headers based on `authMethod` (bearer token or custom header)
    - Include `X-SyncAgent-Action` header, `projectId`, and `conversationId` in all requests
    - Set 10-second timeout via `AbortSignal.timeout(10_000)`
    - For `trigger_webhook`: compute HMAC-SHA256 signature and add as `X-SyncAgent-Signature` header
    - Return generic error messages on failure without exposing endpoint details
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_

  - [ ] 4.2 Implement webhook retry logic in action executor
    - For `trigger_webhook` only: retry up to 2 additional times on non-2xx or network error
    - Exponential backoff: 1 second, then 4 seconds between retries
    - Other action tool types get no retry (single attempt)
    - _Requirements: 4.5, 8.4_

  - [ ]* 4.3 Write property test for HMAC signature correctness (Property 8)
    - **Property 8: HMAC Signature Correctness**
    - Generate arbitrary body and secret strings; verify the computed signature matches `crypto.createHmac("sha256", secret).update(body).digest("hex")`
    - **Validates: Requirements 4.2**

  - [ ]* 4.4 Write property test for webhook retry behavior (Property 9)
    - **Property 9: Webhook Retry Behavior**
    - Mock the fetch function to always fail; verify trigger_webhook makes exactly 3 attempts and other tools make exactly 1
    - **Validates: Requirements 4.5, 8.4**

  - [ ]* 4.5 Write property test for error sanitization (Property 10)
    - **Property 10: Error Sanitization**
    - Generate random endpoint URLs, status codes, and response bodies; verify the returned error never contains the URL, status code, response body, or credentials
    - **Validates: Requirements 3.6, 5.5, 6.5**

  - [ ]* 4.6 Write property test for request construction (Property 12)
    - **Property 12: Request Construction Includes Required Headers and Identifiers**
    - Verify all outbound requests include `X-SyncAgent-Action`, authentication header, and `projectId`/`conversationId` in body
    - **Validates: Requirements 5.3, 6.3, 8.2, 8.6, 9.4**

- [ ] 5. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 6. Implement action tools factory
  - [ ] 6.1 Create `lib/agent/tools/actions.ts` with the action tools factory function
    - Implement `createActionTools()` that returns a Record of enabled action tools
    - Define each tool using `tool()` from `ai` package with Zod input schemas
    - Each tool's `execute` function: evaluate guardrails → execute HTTP request → log audit entry → return result
    - `send_email`: accepts recipient, subject, body; checks approved_domains and max_per_conversation guardrails
    - `trigger_webhook`: accepts eventName, optional payload; checks allowed_events guardrail; uses retry logic
    - `create_ticket`: accepts title, description, optional priority; includes projectId/conversationId in payload
    - `schedule_callback`: accepts dateTime (ISO 8601), contactMethod, optional notes; checks scheduling_window guardrail
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7_

  - [ ]* 6.2 Write property test for tool assembly reflects enabled state (Property 2)
    - **Property 2: Tool Assembly Reflects Enabled State**
    - Generate random configurations with various enabled/disabled combinations; verify the returned tool set contains exactly the enabled tools
    - **Validates: Requirements 1.4, 1.5**

- [ ] 7. Integrate action tools into customer agent and system prompt
  - [ ] 7.1 Extend `CustomerAgentPromptOptions` in `lib/agent/system-prompt.ts` with `actionToolsEnabled` field
    - Add the `ACTION TOOLS` section to `buildCustomerAgentSystemPrompt()` when action tools are present
    - The section describes the mandatory confirmation flow for all action tools regardless of `confirmWrites` setting
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

  - [ ] 7.2 Modify `lib/agent/customer/customer-agent.ts` to load and assemble action tools
    - In `generateResponse()`: query `ActionConfiguration` for the current project
    - Create action tools via `createActionTools()` if config exists and has enabled tools
    - Merge action tools with the existing instrumented DB tools before passing to the AI
    - If no ActionConfiguration exists, skip action tools entirely
    - _Requirements: 1.4, 1.5, 9.1, 9.3_

  - [ ]* 7.3 Write property test for action confirmation always in system prompt (Property 3)
    - **Property 3: Action Confirmation Always in System Prompt**
    - Generate random `confirmWrites` values; verify the system prompt always contains action confirmation instructions when action tools are enabled
    - **Validates: Requirements 2.4**

  - [ ]* 7.4 Write property test for multi-tenant configuration isolation (Property 13)
    - **Property 13: Multi-Tenant Configuration Isolation**
    - Verify that loading ActionConfiguration always filters by the current project's ID and never returns another project's config
    - **Validates: Requirements 1.6, 9.1, 9.3**

- [ ] 8. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- The implementation follows the existing `tool()` + Zod pattern in `database.ts` and `advanced.ts`
- All HTTP communication goes through the shared `executeAction()` function for consistent timeout, auth, and error handling
- Multi-tenant isolation is enforced by querying `ActionConfiguration` with `projectId` as a mandatory filter

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1"] },
    { "id": 1, "tasks": ["1.2", "2.2"] },
    { "id": 2, "tasks": ["2.3", "2.4", "2.5", "2.6", "2.7"] },
    { "id": 3, "tasks": ["4.1"] },
    { "id": 4, "tasks": ["4.2", "4.3"] },
    { "id": 5, "tasks": ["4.4", "4.5", "4.6"] },
    { "id": 6, "tasks": ["6.1"] },
    { "id": 7, "tasks": ["6.2", "7.1"] },
    { "id": 8, "tasks": ["7.2"] },
    { "id": 9, "tasks": ["7.3", "7.4"] }
  ]
}
```
