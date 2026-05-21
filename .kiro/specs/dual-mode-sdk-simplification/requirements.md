# Requirements Document

## Introduction

This feature simplifies the SyncAgent SDK developer experience when using both database agent mode and customer agent mode together. Currently, developers must call `SyncAgentClient.createDual()` to obtain two separate client instances, pass each to different hooks/services, and manage two independent sets of state. The goal is to provide a unified client that handles both modes internally, allowing developers to switch between database queries and customer support with a simple flag per call — eliminating boilerplate and reducing configuration to a single setup step across all framework SDKs (JS, React, Vue, Angular, Next.js).

## Glossary

- **Unified_Client**: A single `SyncAgentClient` instance that can perform both database agent operations and customer agent operations without requiring separate client instances.
- **Mode**: The operational context for a given call — either `"db"` (database agent for direct queries) or `"support"` (customer agent for end-user support pipeline).
- **Unified_Config**: A single configuration object that contains all settings needed for both database agent and customer agent modes, including the `externalUserId` for customer scoping.
- **Auto_Mode_Detection**: The ability of the Unified_Client to automatically determine which mode to use based on the calling method or an explicit mode parameter.
- **Unified_Provider**: A single React context provider (or equivalent in other frameworks) that exposes both database and customer chat capabilities to child components.
- **Dual_Hook**: A single React hook (or Vue composable, Angular service) that provides access to both database chat and customer chat state and methods.
- **SDK**: The SyncAgent client libraries published as `@syncagent/js`, `@syncagent/react`, `@syncagent/vue`, `@syncagent/angular`, and `@syncagent/nextjs`.

## Requirements

### Requirement 1: Unified Client Configuration

**User Story:** As a developer, I want to configure a single client instance for both modes, so that I do not need to create and manage two separate clients.

#### Acceptance Criteria

1. WHEN a developer provides a non-empty `externalUserId` string in the `SyncAgentConfig`, THE Unified_Client SHALL enable both database agent and customer agent capabilities on the same instance, allowing `chat()` and `customerChat()` calls without requiring `customerMode: true` or `createDual()`.
2. WHEN a developer omits `externalUserId` from the config or provides an empty string, THE Unified_Client SHALL operate in database-agent-only mode and reject calls to `customerChat()` and `rateConversation()` by throwing an error indicating that `externalUserId` is required for customer agent methods.
3. THE Unified_Client SHALL accept all existing `SyncAgentConfig` fields (apiKey, connectionString, filter, operations, tools, systemInstruction, language, maxResults, sensitiveFields, confirmWrites, toolsOnly, onBeforeToolCall, onAfterToolCall) in a single configuration object.
4. WHEN a developer migrates from `createDual()` to the Unified_Client, THE SDK SHALL require changing only the client instantiation call — existing `chat()` and `customerChat()` method calls SHALL continue to work without modification to their arguments or return types.
5. IF a developer provides `customerMode: true` in the config alongside `externalUserId`, THEN THE Unified_Client SHALL ignore the `customerMode` field and enable customer agent capabilities based solely on the presence of `externalUserId`.

### Requirement 2: Per-Call Mode Selection

**User Story:** As a developer, I want to choose the mode per call without reconfiguring the client, so that I can mix database queries and customer support in the same component.

#### Acceptance Criteria

1. WHEN a developer calls `chat()` with a messages array on the Unified_Client, THE Unified_Client SHALL send the request to the `/api/v1/chat` endpoint and return a `ChatResult` containing the assistant's text response within 30 seconds.
2. WHEN a developer calls `customerChat()` with a message string on the Unified_Client, THE Unified_Client SHALL send the request to the `/api/v1/customer-chat` endpoint and return a `CustomerChatResult` containing the conversation ID, response text, and status flags (escalated, resolved, flowActive).
3. IF a developer calls `customerChat()` on a Unified_Client instance that was not configured with `customerMode: true`, THEN THE Unified_Client SHALL throw an error indicating that customerChat requires customerMode to be enabled in the config.
4. IF a developer calls `createDual()` without providing an `externalUserId`, THEN THE Unified_Client SHALL throw an error indicating that externalUserId is required.
5. THE Unified_Client SHALL maintain separate conversation contexts for `chat()` and `customerChat()` calls within the same instance, where `chat()` uses a caller-managed messages array and `customerChat()` uses a server-managed conversation ID.
6. WHEN a developer calls `chat()` followed by `customerChat()` on the same Unified_Client instance, THE Unified_Client SHALL process each call independently without the conversation state of one method affecting the other.

### Requirement 3: Unified React Provider and Hook

**User Story:** As a React developer, I want a single provider and hook that gives me access to both modes, so that I do not need to set up multiple providers or pass multiple clients.

#### Acceptance Criteria

1. WHEN a developer wraps components in `<SyncAgentProvider>` with a config containing `externalUserId`, THE Unified_Provider SHALL make both `useSyncAgent()` and `useCustomerChat()` return their full state objects (messages, isLoading, error, sendMessage, and all mode-specific fields) for child components without additional provider nesting or separate client instantiation.
2. THE SDK SHALL provide a `useDualChat()` hook that returns an object with two keys: `db` (containing the full `useSyncAgent` return type including messages, isLoading, error, status, lastData, sendMessage, stop, and reset) and `support` (containing the full `useCustomerChat` return type including messages, isLoading, error, conversationId, isEscalated, isResolved, sendMessage, rateConversation, and reset).
3. WHEN a developer calls `sendMessage` on the `db` property of `useDualChat()`, THE Dual_Hook SHALL update only the `db` state (messages, isLoading, error) without modifying the `support` state, and vice versa.
4. WHEN a developer uses `useDualChat()`, THE Dual_Hook SHALL use the single `SyncAgentClient` instance provided by the enclosing `<SyncAgentProvider>`, so that apiKey, connectionString, filter, and all other config fields are specified once in the provider config.
5. IF `useDualChat()` is called outside of a `<SyncAgentProvider>`, THEN THE Dual_Hook SHALL throw an error indicating that the hook must be used within a `<SyncAgentProvider>`.
6. THE existing `useSyncAgent()` and `useCustomerChat()` hooks SHALL continue to accept the same options interfaces and return the same return types as before the introduction of `useDualChat()`, so that developers using only one mode require no code changes.

### Requirement 4: Unified Vue Composable

**User Story:** As a Vue developer, I want a single composable that provides both modes, so that I can use database queries and customer support in the same component with minimal setup.

#### Acceptance Criteria

1. THE SDK SHALL provide a `useDualChat()` composable that accepts a `DualClient` instance (as returned by `SyncAgentClient.createDual()`) and returns reactive state for both the database chat mode and the customer chat mode.
2. WHEN a developer calls `useDualChat()`, THE composable SHALL return an object with two namespaced properties: `db` containing reactive `messages`, `isLoading`, `error`, `status`, `lastData`, `sendMessage`, `stop`, and `reset`; and `support` containing reactive `messages`, `conversationId`, `isLoading`, `isEscalated`, `isResolved`, `error`, `welcomeMessage`, `sendMessage`, `rateConversation`, and `reset`.
3. WHEN a developer calls `sendMessage` on one mode, THE composable SHALL NOT modify the reactive state of the other mode.
4. IF the `DualClient` argument passed to `useDualChat()` is undefined or null, THEN THE composable SHALL throw an error indicating that a valid `DualClient` instance is required.
5. THE existing `useSyncAgent()` and `useCustomerChat()` composables SHALL continue to work independently for developers who only need one mode.

### Requirement 5: Unified Angular Service

**User Story:** As an Angular developer, I want a single service that handles both modes, so that I do not need to inject and configure two separate services.

#### Acceptance Criteria

1. THE SDK SHALL provide an `@Injectable()` `DualChatService` that exposes both database agent and customer agent functionality through a single service, including `sendDbMessage()`, `sendSupportMessage()`, `stop()`, and `reset()` methods.
2. WHEN a developer calls `configure()` on the `DualChatService` with a config containing `externalUserId`, THE service SHALL enable both `sendDbMessage()` and `sendSupportMessage()` methods to be called without error.
3. THE `DualChatService` SHALL expose separate Angular signals and RxJS observables for database chat state (`dbMessages`, `dbIsLoading`, `dbError`) and customer chat state (`supportMessages`, `supportIsLoading`, `supportError`).
4. IF a developer calls `sendDbMessage()` or `sendSupportMessage()` before calling `configure()`, THEN THE `DualChatService` SHALL throw an error indicating that configuration is required.
5. IF a developer calls `sendSupportMessage()` on a `DualChatService` configured without `externalUserId`, THEN THE `DualChatService` SHALL throw an error indicating that `externalUserId` is required for customer chat.
6. THE existing `SyncAgentService` and `CustomerChatService` SHALL continue to work independently for developers who only need one mode.

### Requirement 6: Unified Next.js Server Configuration

**User Story:** As a Next.js developer, I want a single server config helper that sets up both modes, so that I can pass one config to my client components for dual-mode usage.

#### Acceptance Criteria

1. THE SDK SHALL provide a `createDualServerConfig()` function that accepts `apiKey`, `connectionString`, `externalUserId`, and all other `SyncAgentConfig` options in a single call.
2. WHEN a developer calls `createDualServerConfig()`, THE function SHALL return a config object containing both a database agent config (with `customerMode` unset) and a customer agent config (with `customerMode: true` and the provided `externalUserId`), enabling both modes when consumed by client components.
3. THE existing `createServerConfig()` and `createCustomerServerConfig()` functions SHALL remain available with unchanged signatures and behavior, producing no deprecation warnings.
4. IF `apiKey` or `externalUserId` is missing or empty when calling `createDualServerConfig()`, THEN THE function SHALL throw an error indicating which required parameter is missing.
5. IF `connectionString` is not provided and `toolsOnly` is not set to `true` when calling `createDualServerConfig()`, THEN THE function SHALL throw an error indicating that `connectionString` is required.

### Requirement 7: Backward Compatibility

**User Story:** As a developer with an existing integration, I want the new unified API to be additive, so that my current code continues to work without changes.

#### Acceptance Criteria

1. THE SDK SHALL maintain the existing `createDual()` static method with the same `DualClientConfig` parameter type and `DualClient` return type, accepting the same required and optional fields, and returning an object with `db` and `support` properties that behave identically to the current implementation.
2. THE SDK SHALL maintain the existing `customerMode` config flag in `SyncAgentConfig` such that passing `customerMode: true` produces a client instance that routes messages through `customerChat()` identically to the current behavior.
3. WHEN a developer calls the deprecated `createDual()` static method, THE SDK SHALL emit a single console warning per call indicating that `createDual()` is deprecated and recommending migration to the Unified_Client pattern.
4. THE SDK SHALL preserve the existing parameter types and return types of `chat(messages: Message[], options?: ChatOptions): Promise<ChatResult>`, `customerChat(message: string, options?: CustomerChatOptions): Promise<CustomerChatResult>`, and `rateConversation(conversationId: string, rating: number): Promise<void>` without adding new required parameters or removing existing optional parameters.
5. THE SDK SHALL continue to export the `DualClientConfig`, `DualClient`, `SyncAgentConfig`, `ChatOptions`, `ChatResult`, `CustomerChatOptions`, and `CustomerChatResult` TypeScript types so that existing code referencing these types compiles without modification.

### Requirement 8: TypeScript Type Safety

**User Story:** As a TypeScript developer, I want the unified API to provide strong type inference, so that I get autocomplete and compile-time errors for mode-specific operations.

#### Acceptance Criteria

1. WHEN a developer creates a `SyncAgentClient` with a config where `externalUserId` is not provided, THE TypeScript compiler SHALL report a type error if `customerChat()` is invoked on that instance, by typing the method's return as `never` or omitting it from the resolved type via conditional types or overloads.
2. WHEN a developer creates a `SyncAgentClient` with a config where `customerMode` is not `true`, THE TypeScript compiler SHALL report a type error if `customerChat()` is invoked on that instance.
3. THE `useDualChat()` hook return type SHALL expose a `db` sub-object typed with `chat()` but not `customerChat()`, and a `support` sub-object typed with `customerChat()` but not `chat()`, so that calling the wrong method on either sub-object produces a compile-time type error.
4. THE SDK SHALL export all new public types (`DualChatReturn`, `DualChatOptions`, `UnifiedConfig`) from both the `@syncagent/js` and `@syncagent/react` package entry points, verifiable by importing each type name without a compiler error.
