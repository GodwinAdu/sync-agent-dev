# Requirements Document

## Introduction

Update all SyncAgent SDK documentation (JS, React, Vue, Angular, Next.js) to reflect the dual-mode SDK simplification feature. The documentation must present the new unified client pattern as the primary approach, deprecate `createDual()` references, document new framework-specific hooks/services/helpers, and ensure all code examples use the simplified API.

## Glossary

- **SDK_Docs**: The set of README.md files across all SyncAgent SDK packages (JS, React, Vue, Angular, Next.js)
- **Unified_Client**: The simplified pattern where a single `SyncAgentClient` instance enables both `chat()` and `customerChat()` when `externalUserId` is present in config
- **Dual_Mode**: The ability to use both database agent mode and customer agent mode from a single client instance
- **Deprecated_API**: The `SyncAgentClient.createDual()` static method which is now deprecated in favor of the Unified_Client pattern
- **JS_README**: The README.md file at `packages/js/README.md`
- **React_README**: The README.md file at `packages/react/README.md`
- **Vue_README**: The README.md file at `packages/vue/README.md`
- **Angular_README**: The README.md file at `packages/angular/README.md`
- **NextJS_README**: The README.md file at `packages/nextjs/README.md`

## Requirements

### Requirement 1: Update JS SDK README with Unified Client Pattern

**User Story:** As a developer using `@syncagent/js`, I want the README to show the simplified unified client pattern, so that I can use both database and customer modes from a single instance without needing `createDual()`.

#### Acceptance Criteria

1. THE JS_README SHALL add a "Unified Dual Mode" section (placed after the "Customer Agent Mode" section) containing: a prose explanation that passing `externalUserId` to the `SyncAgentClient` constructor enables both `chat()` and `customerChat()` on the same instance, and a code example showing a single constructor call with `apiKey`, `connectionString`, and `externalUserId`, followed by a `chat()` call and a `customerChat()` call on that same instance
2. THE JS_README SHALL update the Customer Agent Mode section's constructor code example to show only `apiKey` and `externalUserId` (without `customerMode: true`), and add a note stating that `customerMode` is automatically enabled when `externalUserId` is provided
3. THE JS_README SHALL update the Configuration table to add a description for the `externalUserId` row stating that when provided, `customerMode` is automatically enabled and both `chat()` and `customerChat()` become available on the same instance
4. THE JS_README SHALL mark the `createDual()` subsection with a blockquote deprecation notice (prefixed with "> ⚠️ **Deprecated:**") stating that developers should pass `externalUserId` directly to the `SyncAgentClient` constructor instead of using `createDual()`
5. THE JS_README SHALL add `DualChatReturn`, `DualChatOptions`, and `UnifiedConfig` to the TypeScript Types import example in the "TypeScript Types" section
6. THE JS_README SHALL update the `customerChat()` error message documentation to reflect the new message: "SyncAgent: customerChat() requires externalUserId in config (or customerMode: true)"
7. THE JS_README SHALL update the `rateConversation()` error message documentation to reflect the new message: "SyncAgent: rateConversation() requires externalUserId in config"

### Requirement 2: Update React SDK README with useDualChat Hook

**User Story:** As a React developer using `@syncagent/react`, I want the README to document the new `useDualChat()` hook, so that I can build interfaces that serve both admin and customer users from a single provider.

#### Acceptance Criteria

1. THE React_README SHALL add a new "Unified Dual Mode" section after the existing "Dual Mode" subsection, documenting the `useDualChat()` hook with a usage example that shows the hook called within a `<SyncAgentProvider>`, and demonstrates accessing both the `db` and `support` namespaces to send messages and read state
2. THE React_README SHALL document the `DualChatReturn` type in a reference table listing every property of the `db` sub-object (messages, isLoading, error, status, lastData, sendMessage, stop, reset) and every property of the `support` sub-object (messages, conversationId, isLoading, isEscalated, isResolved, error, welcomeMessage, sendMessage, rateConversation, reset) with their types and one-line descriptions
3. THE React_README SHALL document the `UseDualChatOptions` interface in a reference table listing all four supported options (context, onData, onEscalated, onResolved) with their types, optionality, and one-line descriptions
4. THE React_README SHALL update the existing "Dual Mode" subsection to prepend a deprecation notice stating that `createDual()` is deprecated, followed by a one-sentence migration instruction directing developers to use `useDualChat()` instead, while preserving the existing `createDual()` code example below the notice
5. THE React_README SHALL update the Customer Agent Mode section code example to remove the `customerMode: true` property from the config object, showing that only `externalUserId` is required to enable customer agent mode
6. IF `useDualChat()` is called outside a `<SyncAgentProvider>`, THEN THE React_README SHALL document that the hook throws an error with the message "useDualChat must be used within a \<SyncAgentProvider\>"

### Requirement 3: Update Vue SDK README with useDualChat Composable

**User Story:** As a Vue developer using `@syncagent/vue`, I want the README to document the new `useDualChat()` composable, so that I can manage both database and customer chat state reactively from a single setup.

#### Acceptance Criteria

1. THE Vue_README SHALL add a new "Unified Dual Mode" section documenting the `useDualChat()` composable with a `<script setup>` example that demonstrates creating a `DualClient` via `SyncAgentClient.createDual()`, calling `useDualChat()`, and invoking both `db.sendMessage()` and `support.sendMessage()`
2. THE Vue_README SHALL document the `DualChatReturn` type in a table listing all reactive refs: `db.messages`, `db.isLoading`, `db.error`, `db.status`, `db.lastData`, `db.sendMessage`, `db.stop`, `db.reset`, `support.messages`, `support.conversationId`, `support.isLoading`, `support.isEscalated`, `support.isResolved`, `support.error`, `support.welcomeMessage`, `support.sendMessage`, `support.rateConversation`, and `support.reset`
3. THE Vue_README SHALL document the `UseDualChatOptions` interface in a table listing all parameters: `client` (required, type `DualClient`), `context` (optional, type `Record<string, any>`), `onData` (optional callback), `onEscalated` (optional callback), and `onResolved` (optional callback receiving `conversationId: string`)
4. THE Vue_README SHALL update the existing "Dual Mode" section to mark `createDual()` as deprecated using a blockquote callout (e.g., `> ⚠️ **Deprecated**:`) and include a before/after code snippet showing migration from separate `useSyncAgent`/`useCustomerChat` calls to the unified `useDualChat()` composable
5. THE Vue_README SHALL update the Customer Agent Mode section to show the simplified config without requiring `customerMode: true` when `externalUserId` is present
6. IF `useDualChat()` is called without a valid `DualClient` instance, THEN THE Vue_README SHALL document that the composable throws an error with the message "useDualChat: a valid DualClient instance is required"

### Requirement 4: Update Angular SDK README with DualChatService

**User Story:** As an Angular developer using `@syncagent/angular`, I want the README to document the new `DualChatService`, so that I can inject a single service that manages both database and customer chat state with Angular Signals and RxJS.

#### Acceptance Criteria

1. THE Angular_README SHALL add a new "Unified Dual Mode" section documenting the `DualChatService` with a complete component example that shows injecting the service via `providers: [DualChatService]`, calling `configure()` in `ngOnInit`, and invoking both `sendDbMessage()` and `sendSupportMessage()` from the template
2. THE Angular_README SHALL document all Angular Signals exposed by `DualChatService` in a table with columns for signal name, type, and description, listing: `dbMessages` (`Message[]`), `dbIsLoading` (`boolean`), `dbError` (`Error | null`), `supportMessages` (`Message[]`), `supportIsLoading` (`boolean`), `supportError` (`Error | null`), `supportConversationId` (`string | null`), `supportIsEscalated` (`boolean`), `supportIsResolved` (`boolean`)
3. THE Angular_README SHALL document all RxJS Observables exposed by `DualChatService` in a table with columns for observable name, type, and description, listing: `dbMessages$` (`Observable<Message[]>`), `dbIsLoading$` (`Observable<boolean>`), `dbError$` (`Observable<Error | null>`), `supportMessages$` (`Observable<Message[]>`), `supportIsLoading$` (`Observable<boolean>`), `supportError$` (`Observable<Error | null>`)
4. THE Angular_README SHALL document the `DualChatServiceConfig` interface in a table showing all properties (`apiKey`, `connectionString`, `externalUserId`, `context`, `onData`, `onEscalated`, `onResolved`) with their types and descriptions, and SHALL document the methods `configure(config: DualChatServiceConfig): void`, `sendDbMessage(content: string): Promise<void>`, `sendSupportMessage(content: string, metadata?: Record<string, any>): Promise<void>`, `stop(): void`, and `reset(): void` in a separate methods table with signature and description columns
5. THE Angular_README SHALL update the existing "Dual Mode" section to include a deprecation callout using blockquote format (e.g., `> ⚠️ **Deprecated**:`) that states `createDual()` is deprecated and directs developers to use `DualChatService` instead, while preserving the existing `createDual()` code example for reference
6. THE Angular_README SHALL update the Customer Agent Mode `configure()` example to remove the `customerMode: true` property, showing that customer mode is automatically enabled when `externalUserId` is present in the config
7. IF `configure()` has not been called before invoking `sendDbMessage()`, `sendSupportMessage()`, `stop()`, or `reset()`, THEN THE Angular_README SHALL document that the service throws an error with the message "DualChatService: call configure() first"
8. IF `sendSupportMessage()` is called without `externalUserId` in the config, THEN THE Angular_README SHALL document that the service throws an error with the message "DualChatService: externalUserId is required for customer chat"

### Requirement 5: Update Next.js SDK README with createDualServerConfig

**User Story:** As a Next.js developer using `@syncagent/nextjs`, I want the README to document the new `createDualServerConfig()` server helper, so that I can create unified dual-mode configs from Server Components without exposing secrets.

#### Acceptance Criteria

1. THE NextJS_README SHALL add a new "Unified Dual Mode" section documenting `createDualServerConfig()` with a Server Component example that shows creating the config and passing both `db` and `support` config objects to separate Client Components
2. THE NextJS_README SHALL document the `DualServerConfig` return type showing `{ db, support }` as a TypeScript interface where both `db` and `support` are typed as `SyncAgentConfig`
3. THE NextJS_README SHALL document the validation rules for `createDualServerConfig()` specifying that it throws an error when `apiKey` is missing, when `externalUserId` is missing, or when `connectionString` is missing unless `toolsOnly` is set to `true`
4. THE NextJS_README SHALL update the existing "Dual Mode" section to mark `createDual()` as deprecated using a blockquote callout format (e.g., `> ⚠️ **Deprecated**:`) and include a before/after code snippet showing migration from `createDual()` to `createDualServerConfig()`
5. THE NextJS_README SHALL update the API Reference table to include `createDualServerConfig(options)` with return type `DualServerConfig`, context "Server only", and a description indicating it creates unified dual-mode config requiring `externalUserId`
6. THE NextJS_README SHALL update the Customer Agent Mode section to show that `createCustomerServerConfig` no longer requires explicitly setting `customerMode: true` when `externalUserId` is present in the options
7. THE NextJS_README SHALL document that `useDualChat` is re-exported from `@syncagent/nextjs` for client-side use, including an import statement example showing `import { useDualChat } from "@syncagent/nextjs"`

### Requirement 6: Consistent Deprecation Notices Across All READMEs

**User Story:** As a developer using any SyncAgent SDK, I want clear and consistent deprecation notices for `createDual()`, so that I understand the migration path regardless of which package README I read.

#### Acceptance Criteria

1. WHEN a README documents `createDual()`, THE SDK_Docs SHALL include a deprecation callout using a blockquote format starting with `> ⚠️ **Deprecated**:` followed by a statement that `createDual()` will be removed in a future major version and that developers should use the package's unified alternative instead
2. THE SDK_Docs SHALL preserve the existing `createDual()` code examples in each README within the deprecated section, preceded by a label line reading `**Legacy pattern (deprecated):**` immediately above the code block
3. THE SDK_Docs SHALL include a migration example in each deprecation notice containing no more than 2 code blocks (one "before" showing `createDual()` usage and one "after" showing the package-specific replacement), where the "after" block references the framework-specific unified API for that package (unified client constructor for JS, `useDualChat()` for React, `useDualChat()` for Vue, `DualChatService` for Angular, `createDualServerConfig()` for Next.js)
4. THE SDK_Docs SHALL use identical deprecation callout wording across all 5 package READMEs (JS, React, Vue, Angular, Next.js), varying only the name of the recommended replacement API and the corresponding code examples

### Requirement 7: Updated TypeScript Type References

**User Story:** As a TypeScript developer, I want the documentation to list all new exported types, so that I can import them correctly in my projects.

#### Acceptance Criteria

1. THE JS_README SHALL list `DualChatReturn`, `DualChatOptions`, and `UnifiedConfig` in the TypeScript Types section, including for each type its name, a one-line description, and the import statement from `@syncagent/js`
2. THE React_README SHALL list `DualChatReturn` and `UseDualChatOptions` in a TypeScript Types section, including for each type its name, a one-line description, and the import statement from `@syncagent/react`
3. THE NextJS_README SHALL list `useDualChat`, `DualChatReturn`, and `UseDualChatOptions` as re-exported from `@syncagent/nextjs`, including the import statement showing all three can be imported from the `@syncagent/nextjs` package path
