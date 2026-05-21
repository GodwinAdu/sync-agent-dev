# Implementation Plan: Dual-Mode SDK Simplification

## Overview

This plan implements a unified client pattern across all SyncAgent SDK packages (JS, React, Vue, Angular, Next.js) that allows developers to use both database agent mode and customer agent mode from a single client instance. The implementation modifies the core JS client constructor to enable `customerChat()` based on `externalUserId` presence, adds deprecation warnings to `createDual()`, and introduces new `useDualChat()` hooks/composables/services across framework packages. All existing APIs remain unchanged and functional.

## Tasks

- [x] 1. Modify core JS client for unified dual-mode support
  - [x] 1.1 Update `SyncAgentClient` constructor to enable customer mode when `externalUserId` is present
    - In `packages/js/src/client.ts`, change the constructor to set `this.customerMode = !!(config.customerMode || config.externalUserId)`
    - This enables `customerChat()` when `externalUserId` is provided, regardless of `customerMode` flag
    - _Requirements: 1.1, 1.5_

  - [x] 1.2 Update `customerChat()` error guard to reference `externalUserId`
    - Modify the error message in `customerChat()` to: `"SyncAgent: customerChat() requires externalUserId in config (or customerMode: true)"`
    - Add a second guard: if `customerMode` is true but `externalUserId` is null, throw `"SyncAgent: customerChat() requires externalUserId to be set in config"`
    - _Requirements: 1.2, 2.3_

  - [x] 1.3 Add `rateConversation()` guard for customer mode
    - Add a check at the top of `rateConversation()`: if `!this.customerMode`, throw `"SyncAgent: rateConversation() requires externalUserId in config"`
    - _Requirements: 1.2_

  - [x] 1.4 Add deprecation warning to `createDual()` static method
    - Add `console.warn("[SyncAgent] createDual() is deprecated. Pass externalUserId directly to new SyncAgentClient() to enable both modes on a single instance.")` at the start of `createDual()`
    - Existing logic remains unchanged
    - _Requirements: 7.1, 7.3_

  - [x] 1.5 Add new types to `packages/js/src/types.ts` and export from `packages/js/src/index.ts`
    - Add `DualChatReturn`, `DualChatOptions`, and `UnifiedConfig` type definitions
    - Export all three new types from `packages/js/src/index.ts`
    - _Requirements: 8.4_

  - [x] 1.6 Write property test: Config with externalUserId enables dual mode
    - **Property 1: Config with externalUserId enables dual mode**
    - Generate random non-empty strings for `externalUserId`, construct client with `toolsOnly: true`, verify `customerChat()` does not throw a config error (mock fetch)
    - **Validates: Requirements 1.1, 1.5**

  - [x] 1.7 Write property test: Missing externalUserId rejects customer mode
    - **Property 2: Missing externalUserId rejects customer mode**
    - Generate configs with `externalUserId` as `undefined` or empty string (and `customerMode` not `true`), verify `customerChat()` throws an error containing "externalUserId" or "customerMode"
    - **Validates: Requirements 1.2, 2.3**

  - [x] 1.8 Write property test: Config field acceptance
    - **Property 3: Config field acceptance**
    - Generate random valid configs with all supported fields populated (using `toolsOnly: true` to skip connectionString validation), verify constructor does not throw
    - **Validates: Requirements 1.3**

- [x] 2. Checkpoint - Ensure core JS changes are solid
  - Ensure all tests pass, ask the user if questions arise.

- [x] 3. Implement React `useDualChat()` hook
  - [x] 3.1 Create `packages/react/src/use-dual-chat.ts` with the `useDualChat()` hook
    - Import `useSyncAgent` and `useCustomerChat` from existing hooks
    - Import `useSyncAgentClient` from provider to get the shared client instance
    - Accept `UseDualChatOptions` (context, onData, onEscalated, onResolved)
    - Return `{ db: UseSyncAgentReturn, support: UseCustomerChatReturn }`
    - Throw error if called outside `<SyncAgentProvider>`: `"useDualChat must be used within a <SyncAgentProvider>"`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

  - [x] 3.2 Export `useDualChat` and its types from `packages/react/src/index.ts`
    - Export `useDualChat`, `UseDualChatOptions`, and `DualChatReturn` types
    - Ensure existing exports (`useSyncAgent`, `useCustomerChat`, `SyncAgentProvider`) remain unchanged
    - _Requirements: 3.6, 8.4_

  - [x] 3.3 Write unit tests for React `useDualChat()` hook
    - Test that `useDualChat()` returns an object with `db` and `support` keys
    - Test that `useDualChat()` throws when called outside `<SyncAgentProvider>`
    - Test that `db.sendMessage` does not affect `support` state and vice versa
    - _Requirements: 3.2, 3.3, 3.5_

- [x] 4. Implement Vue `useDualChat()` composable
  - [x] 4.1 Create `packages/vue/src/dual-chat.ts` with the `useDualChat()` composable
    - Accept a `DualClient` instance and options (context, onData, onEscalated, onResolved)
    - Throw error if client is null/undefined: `"useDualChat: a valid DualClient instance is required"`
    - Compose `useSyncAgent` for `db` and `useCustomerChat` for `support`
    - Return `{ db, support }` with reactive state for both modes
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

  - [x] 4.2 Export `useDualChat` and its types from `packages/vue/src/index.ts`
    - Export `useDualChat`, `UseDualChatOptions`, and `DualChatReturn` from the Vue package
    - Ensure existing exports (`useSyncAgent`, `useCustomerChat`) remain unchanged
    - _Requirements: 4.5_

  - [x] 4.3 Write unit tests for Vue `useDualChat()` composable
    - Test that `useDualChat()` returns reactive `db` and `support` objects
    - Test that `useDualChat()` throws with null/undefined client
    - Test that calling `sendMessage` on one mode does not modify the other mode's state
    - _Requirements: 4.2, 4.3, 4.4_

- [x] 5. Implement Angular `DualChatService`
  - [x] 5.1 Create `packages/angular/src/dual-chat.service.ts` with the `DualChatService`
    - Create an `@Injectable()` service with `configure()`, `sendDbMessage()`, `sendSupportMessage()`, `stop()`, and `reset()` methods
    - Expose Angular signals: `dbMessages`, `dbIsLoading`, `dbError`, `supportMessages`, `supportIsLoading`, `supportError`, `supportConversationId`, `supportIsEscalated`, `supportIsResolved`
    - Expose RxJS observables: `dbMessages$`, `dbIsLoading$`, `dbError$`, `supportMessages$`, `supportIsLoading$`, `supportError$`
    - Throw `"DualChatService: call configure() first"` if methods called before `configure()`
    - Throw `"DualChatService: externalUserId is required for customer chat"` if `sendSupportMessage()` called without `externalUserId`
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

  - [x] 5.2 Export `DualChatService` and its types from `packages/angular/src/index.ts`
    - Export `DualChatService` and `DualChatServiceConfig` interface
    - Ensure existing exports (`SyncAgentService`, `CustomerChatService`) remain unchanged
    - _Requirements: 5.6_

  - [x] 5.3 Write unit tests for Angular `DualChatService`
    - Test that `sendDbMessage()` throws before `configure()` is called
    - Test that `sendSupportMessage()` throws without `externalUserId` in config
    - Test that signals and observables update correctly for each mode independently
    - _Requirements: 5.3, 5.4, 5.5_

- [x] 6. Checkpoint - Ensure framework hooks/services work correctly
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Implement Next.js `createDualServerConfig()`
  - [x] 7.1 Add `createDualServerConfig()` function to `packages/nextjs/src/server.ts`
    - Accept `ServerConfigOptions & { externalUserId: string }`
    - Validate: throw if `apiKey` is missing, throw if `externalUserId` is missing/empty, throw if `connectionString` is missing and `toolsOnly` is not true
    - Return `{ db: SyncAgentConfig, support: SyncAgentConfig }` where `db` has no `customerMode` and `support` has `customerMode: true` with `externalUserId`
    - _Requirements: 6.1, 6.2, 6.4, 6.5_

  - [x] 7.2 Export `createDualServerConfig` and `DualServerConfig` type from `packages/nextjs/src/index.ts`
    - Ensure existing exports (`createServerConfig`, `createCustomerServerConfig`, `createServerConfigFromEnv`) remain unchanged
    - _Requirements: 6.3_

  - [x] 7.3 Write property test: createDualServerConfig output structure
    - **Property 5: createDualServerConfig output structure**
    - Generate random valid inputs (non-empty apiKey, connectionString, externalUserId), verify returned object has `db` without `customerMode: true` and `support` with `customerMode: true` and the provided `externalUserId`
    - **Validates: Requirements 6.2**

  - [x] 7.4 Write property test: createDualServerConfig validation
    - **Property 6: createDualServerConfig validation**
    - Generate inputs with missing/empty `apiKey` or `externalUserId`, verify the function throws an error whose message identifies the missing parameter
    - **Validates: Requirements 6.4**

- [x] 8. Verify backward compatibility and type exports
  - [x] 8.1 Verify `createDual()` still works and emits deprecation warning
    - Write a test that calls `SyncAgentClient.createDual()` with valid config, asserts it returns `{ db, support }` with correct types, and asserts `console.warn` was called with the deprecation message
    - _Requirements: 7.1, 7.3_

  - [x] 8.2 Verify existing type exports compile without modification
    - Create a type-check file that imports `DualClientConfig`, `DualClient`, `SyncAgentConfig`, `ChatOptions`, `ChatResult`, `CustomerChatOptions`, `CustomerChatResult`, `DualChatReturn`, `DualChatOptions`, `UnifiedConfig` from `@syncagent/js` and verifies they resolve
    - _Requirements: 7.5, 8.4_

  - [x] 8.3 Write property test: Mode state isolation
    - **Property 4: Mode state isolation**
    - Generate random interleaved sequences of `chat()` and `customerChat()` calls on a single client instance (with mocked fetch), verify that the messages array passed to `chat()` is never modified by `customerChat()` calls and vice versa
    - **Validates: Requirements 2.5, 2.6, 3.3, 4.3**

- [x] 9. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document using fast-check
- Unit tests validate specific examples and edge cases
- All existing APIs (`createDual()`, `useSyncAgent()`, `useCustomerChat()`, `SyncAgentService`, `CustomerChatService`, `createServerConfig()`, `createCustomerServerConfig()`) remain unchanged and functional
- The implementation language is TypeScript across all packages

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.5"] },
    { "id": 1, "tasks": ["1.2", "1.3", "1.4"] },
    { "id": 2, "tasks": ["1.6", "1.7", "1.8"] },
    { "id": 3, "tasks": ["3.1", "4.1", "5.1", "7.1"] },
    { "id": 4, "tasks": ["3.2", "4.2", "5.2", "7.2"] },
    { "id": 5, "tasks": ["3.3", "4.3", "5.3", "7.3", "7.4"] },
    { "id": 6, "tasks": ["8.1", "8.2", "8.3"] }
  ]
}
```
