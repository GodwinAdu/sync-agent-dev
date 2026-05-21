# Implementation Plan: SDK Docs Update

## Overview

Update all SyncAgent SDK documentation (JS, React, Vue, Angular, Next.js READMEs and the frontend docs page) to reflect the dual-mode SDK simplification feature. Each documentation surface gets a new "Unified Dual Mode" section, deprecation notices for `createDual()`, simplified config examples removing `customerMode: true`, and updated TypeScript type references.

## Tasks

- [x] 1. Update JS SDK README (`packages/js/README.md`)
  - [x] 1.1 Add "Unified Dual Mode" section after Customer Agent Mode
    - Add prose explaining that passing `externalUserId` to the constructor enables both `chat()` and `customerChat()` on the same instance
    - Add code example showing single constructor with `apiKey`, `connectionString`, `externalUserId`, then both `chat()` and `customerChat()` calls
    - _Requirements: 1.1_

  - [x] 1.2 Update Customer Agent Mode section configuration
    - Remove `customerMode: true` from the constructor code example, showing only `apiKey` and `externalUserId`
    - Add a note stating that `customerMode` is automatically enabled when `externalUserId` is provided
    - Update the Configuration table `externalUserId` row description to state that when provided, `customerMode` is automatically enabled and both `chat()` and `customerChat()` become available
    - _Requirements: 1.2, 1.3_

  - [x] 1.3 Add deprecation notice to `createDual()` subsection
    - Prepend blockquote deprecation notice: `> ⚠️ **Deprecated:** \`createDual()\` will be removed in a future major version. Use the unified \`SyncAgentClient\` constructor instead — pass \`externalUserId\` directly to enable both modes on a single instance.`
    - Add `**Legacy pattern (deprecated):**` label above existing code example
    - Add before/after migration code blocks (before: `createDual()` usage, after: unified constructor)
    - _Requirements: 1.4, 6.1, 6.2, 6.3, 6.4_

  - [x] 1.4 Update TypeScript Types section and error messages
    - Add `DualChatReturn`, `DualChatOptions`, and `UnifiedConfig` to the import example
    - Add a reference listing each new type with name, one-line description, and import statement from `@syncagent/js`
    - Update `customerChat()` error message to: "SyncAgent: customerChat() requires externalUserId in config (or customerMode: true)"
    - Update `rateConversation()` error message to: "SyncAgent: rateConversation() requires externalUserId in config"
    - _Requirements: 1.5, 1.6, 1.7, 7.1_

- [x] 2. Update React SDK README (`packages/react/README.md`)
  - [x] 2.1 Add "Unified Dual Mode" section with `useDualChat()` hook documentation
    - Document `useDualChat()` hook with usage example within `<SyncAgentProvider>`
    - Show accessing both `db` and `support` namespaces to send messages and read state
    - Document error: throws "useDualChat must be used within a \<SyncAgentProvider\>" if used outside provider
    - _Requirements: 2.1, 2.6_

  - [x] 2.2 Add `DualChatReturn` and `UseDualChatOptions` reference tables
    - Add `DualChatReturn` table listing all `db` properties (messages, isLoading, error, status, lastData, sendMessage, stop, reset) and all `support` properties (messages, conversationId, isLoading, isEscalated, isResolved, error, welcomeMessage, sendMessage, rateConversation, reset) with types and descriptions
    - Add `UseDualChatOptions` table listing all options (context, onData, onEscalated, onResolved) with types, optionality, and descriptions
    - _Requirements: 2.2, 2.3_

  - [x] 2.3 Update existing Dual Mode subsection and Customer Agent Mode
    - Prepend deprecation notice to existing "Dual Mode" subsection directing to `useDualChat()`
    - Preserve existing `createDual()` code example below the notice with `**Legacy pattern (deprecated):**` label
    - Add before/after migration code blocks
    - Remove `customerMode: true` from Customer Agent Mode config example
    - _Requirements: 2.4, 2.5, 6.1, 6.2, 6.3, 6.4_

  - [x] 2.4 Add TypeScript Types section for React SDK
    - List `DualChatReturn` and `UseDualChatOptions` with name, description, and import statement from `@syncagent/react`
    - _Requirements: 7.2_

- [x] 3. Update Vue SDK README (`packages/vue/README.md`)
  - [x] 3.1 Add "Unified Dual Mode" section with `useDualChat()` composable documentation
    - Document `useDualChat()` composable with `<script setup>` example showing `DualClient` creation, calling `useDualChat()`, and invoking both `db.sendMessage()` and `support.sendMessage()`
    - Document error: throws "useDualChat: a valid DualClient instance is required" if called without valid client
    - _Requirements: 3.1, 3.6_

  - [x] 3.2 Add `DualChatReturn` and `UseDualChatOptions` reference tables for Vue
    - Add `DualChatReturn` table listing all reactive refs for `db` and `support` namespaces
    - Add `UseDualChatOptions` table listing `client` (required), `context`, `onData`, `onEscalated`, `onResolved` with types and descriptions
    - _Requirements: 3.2, 3.3_

  - [x] 3.3 Update existing Dual Mode section and Customer Agent Mode
    - Add blockquote deprecation callout (`> ⚠️ **Deprecated**:`) to existing "Dual Mode" section
    - Include before/after migration snippet (from separate `useSyncAgent`/`useCustomerChat` to unified `useDualChat()`)
    - Remove `customerMode: true` from Customer Agent Mode config
    - _Requirements: 3.4, 3.5, 6.1, 6.2, 6.3, 6.4_

- [x] 4. Update Angular SDK README (`packages/angular/README.md`)
  - [x] 4.1 Add "Unified Dual Mode" section with `DualChatService` documentation
    - Document `DualChatService` with complete component example showing injection via `providers`, `configure()` in `ngOnInit`, and template usage of `sendDbMessage()` and `sendSupportMessage()`
    - Document errors: "DualChatService: call configure() first" and "DualChatService: externalUserId is required for customer chat"
    - _Requirements: 4.1, 4.7, 4.8_

  - [x] 4.2 Add Angular Signals, Observables, Config, and Methods reference tables
    - Add Signals table: `dbMessages`, `dbIsLoading`, `dbError`, `supportMessages`, `supportIsLoading`, `supportError`, `supportConversationId`, `supportIsEscalated`, `supportIsResolved`
    - Add RxJS Observables table: `dbMessages$`, `dbIsLoading$`, `dbError$`, `supportMessages$`, `supportIsLoading$`, `supportError$`
    - Add `DualChatServiceConfig` interface table with all properties
    - Add Methods table: `configure`, `sendDbMessage`, `sendSupportMessage`, `stop`, `reset`
    - _Requirements: 4.2, 4.3, 4.4_

  - [x] 4.3 Update existing Dual Mode section and Customer Agent Mode
    - Add blockquote deprecation callout directing to `DualChatService`
    - Preserve existing `createDual()` code with `**Legacy pattern (deprecated):**` label
    - Add before/after migration code blocks
    - Remove `customerMode: true` from Customer Agent Mode `configure()` example
    - _Requirements: 4.5, 4.6, 6.1, 6.2, 6.3, 6.4_

- [x] 5. Checkpoint - Verify README consistency
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Update Next.js SDK README (`packages/nextjs/README.md`)
  - [x] 6.1 Add "Unified Dual Mode" section with `createDualServerConfig()` documentation
    - Document `createDualServerConfig()` with Server Component example showing config creation and passing `db`/`support` configs to Client Components
    - Document `DualServerConfig` return type as `{ db: SyncAgentConfig, support: SyncAgentConfig }`
    - Document validation rules (throws on missing `apiKey`, `externalUserId`, or `connectionString` unless `toolsOnly: true`)
    - Document `useDualChat` re-export from `@syncagent/nextjs` with import example
    - _Requirements: 5.1, 5.2, 5.3, 5.7_

  - [x] 6.2 Update existing Dual Mode section, Customer Agent Mode, and API Reference
    - Add blockquote deprecation callout with before/after migration from `createDual()` to `createDualServerConfig()`
    - Update Customer Agent Mode to remove `customerMode: true` from `createCustomerServerConfig` example
    - Add `createDualServerConfig(options)` row to API Reference table with return type `DualServerConfig`, context "Server only"
    - _Requirements: 5.4, 5.5, 5.6, 6.1, 6.2, 6.3, 6.4_

  - [x] 6.3 Add TypeScript Types section for Next.js SDK
    - List `useDualChat`, `DualChatReturn`, and `UseDualChatOptions` as re-exported from `@syncagent/nextjs`
    - Include import statement showing all three imported from `@syncagent/nextjs`
    - _Requirements: 7.3_

- [x] 7. Update Frontend Docs Page (`app/docs/page.tsx`)
  - [x] 7.1 Add "Unified Dual Mode" NAV item and new Section
    - Insert `{ id: "unified-dual-mode", label: "Unified Dual Mode" }` after `customer-agent-mode` in NAV array
    - Add new `Section` with `id="unified-dual-mode"` containing Sub sections: Overview, JavaScript, React (useDualChat), Vue (useDualChat), Angular (DualChatService), Next.js (createDualServerConfig)
    - Use existing `Section`, `Sub`, `Code`, `Note`, `PropTable` components
    - _Requirements: 1.1, 2.1, 3.1, 4.1, 5.1_

  - [x] 7.2 Update Customer Agent Mode section in docs page
    - Remove `customerMode: true` from the configuration `Code` block
    - Add `Note` explaining `customerMode` is automatically enabled when `externalUserId` is present
    - Update framework subsections (React, Vue, Angular, Next.js) to remove `customerMode: true` from code examples
    - Add `Note type="warning"` deprecation notices for any "Dual Mode" subsections directing to "Unified Dual Mode" section
    - _Requirements: 1.2, 2.5, 3.5, 4.6, 5.6_

- [x] 8. Checkpoint - Final verification
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 9. Write verification tests
  - [ ]* 9.1 Write content verification tests for README updates
    - Test that each README contains the "Unified Dual Mode" section
    - Test that deprecation callouts use exact blockquote format (`> ⚠️ **Deprecated:**`)
    - Test that `customerMode: true` is NOT present in updated config examples
    - Test that TypeScript type imports include new types
    - Test that error messages match documented strings exactly
    - _Requirements: 1.1, 1.4, 1.5, 2.1, 3.1, 4.1, 5.1, 6.1_

  - [ ]* 9.2 Write cross-README consistency tests
    - **Property 1: Cross-README deprecation consistency**
    - **Validates: Requirements 6.4**
    - Verify all 5 READMEs use identical deprecation callout wording (varying only the replacement API name)
    - Verify all 5 READMEs have the `**Legacy pattern (deprecated):**` label
    - Verify all 5 READMEs include before/after migration code blocks

  - [ ]* 9.3 Write property test for config example correctness
    - **Property 2: Config examples exclude deprecated customerMode flag**
    - **Validates: Requirements 1.3, 2.5, 3.5, 4.6, 5.6**
    - Verify no configuration code example in any updated documentation contains `customerMode: true`

  - [ ]* 9.4 Write docs page render tests
    - Test NAV array contains `unified-dual-mode` after `customer-agent-mode`
    - Test new `Section` with `id="unified-dual-mode"` renders
    - Test each framework `Sub` section exists within the unified dual mode section
    - _Requirements: 1.1, 2.1, 3.1, 4.1, 5.1_

- [x] 10. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- The design uses TypeScript throughout — all code examples use TypeScript
- No new runtime components are created; this is purely a documentation update
- All referenced types (`DualChatReturn`, `DualChatOptions`, `UnifiedConfig`, etc.) already exist in the codebase from the dual-mode-sdk-simplification feature

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1", "3.1", "4.1", "6.1"] },
    { "id": 1, "tasks": ["1.2", "2.2", "3.2", "4.2", "6.2"] },
    { "id": 2, "tasks": ["1.3", "2.3", "3.3", "4.3", "6.3"] },
    { "id": 3, "tasks": ["1.4", "2.4"] },
    { "id": 4, "tasks": ["7.1"] },
    { "id": 5, "tasks": ["7.2"] },
    { "id": 6, "tasks": ["9.1", "9.2", "9.3", "9.4"] }
  ]
}
```
