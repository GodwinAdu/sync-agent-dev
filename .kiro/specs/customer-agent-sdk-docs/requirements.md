# Requirements Document

## Introduction

This feature covers the documentation updates required after adding customer agent mode support to all 5 SyncAgent SDK packages (JS, React, Vue, Angular, Next.js). The documentation must be updated across SDK README files, the frontend documentation page, and API reference sections to cover the new `customerMode` configuration, `customerChat()` method, `rateConversation()` method, and framework-specific wrappers (`useCustomerChat` hook, `useCustomerChat` composable, `CustomerChatService`, `createCustomerServerConfig`).

## Glossary

- **SDK_README**: The README.md file in each SDK package directory (`packages/js/README.md`, `packages/react/README.md`, etc.)
- **Docs_Page**: The frontend documentation page at `app/docs/page.tsx` that renders the public-facing developer documentation
- **Customer_Agent_Mode**: The SDK operating mode enabled by setting `customerMode: true` in config, which routes messages through the customer support pipeline instead of the direct database agent
- **JS_SDK**: The `@syncagent/js` core package containing `SyncAgentClient`, `customerChat()`, and `rateConversation()`
- **React_SDK**: The `@syncagent/react` package containing the `useCustomerChat` hook
- **Vue_SDK**: The `@syncagent/vue` package containing the `useCustomerChat` composable
- **Angular_SDK**: The `@syncagent/angular` package containing the `CustomerChatService`
- **NextJS_SDK**: The `@syncagent/nextjs` package containing `createCustomerServerConfig` server helper
- **Customer_Chat_Endpoint**: The `/api/v1/customer-chat` REST endpoint that processes customer agent messages
- **Rate_Endpoint**: The `/api/v1/conversations/[id]/rate` REST endpoint that accepts satisfaction ratings

## Requirements

### Requirement 1: JS SDK README Customer Mode Documentation

**User Story:** As a developer using @syncagent/js, I want the README to document customer agent mode configuration and methods, so that I can integrate customer chat without reading source code.

#### Acceptance Criteria

1. WHEN a developer reads the JS SDK README, THE SDK_README SHALL contain a "Customer Agent Mode" section documenting the `customerMode` and `externalUserId` config options with descriptions and types
2. WHEN a developer reads the JS SDK README, THE SDK_README SHALL contain a code example showing `SyncAgentClient` instantiation with `customerMode: true` and `externalUserId` set
3. WHEN a developer reads the JS SDK README, THE SDK_README SHALL document the `client.customerChat(message, options?)` method signature, parameters, and return type (`CustomerChatResult`)
4. WHEN a developer reads the JS SDK README, THE SDK_README SHALL document the `client.rateConversation(conversationId, rating)` method signature, parameters, and validation rules (rating must be integer 1-5)
5. WHEN a developer reads the JS SDK README, THE SDK_README SHALL include the `CustomerChatOptions` interface fields (`conversationId`, `metadata`, `onEscalated`, `onResolved`) in a table or list
6. WHEN a developer reads the JS SDK README, THE SDK_README SHALL include the `CustomerChatResult` interface fields (`conversationId`, `response`, `escalated`, `autoReply`, `flowActive`, `resolved`, `welcomeMessage`, `sources`, `flowSession`) in a table or list
7. WHEN a developer reads the JS SDK README, THE SDK_README SHALL include the `CustomerChatResult` and `CustomerChatOptions` types in the TypeScript Types export list

### Requirement 2: React SDK README Customer Mode Documentation

**User Story:** As a React developer, I want the React SDK README to document the `useCustomerChat` hook, so that I can build customer support interfaces with React state management.

#### Acceptance Criteria

1. WHEN a developer reads the React SDK README, THE SDK_README SHALL contain a "Customer Agent Mode" section documenting the `useCustomerChat` hook
2. WHEN a developer reads the React SDK README, THE SDK_README SHALL include a complete code example showing `useCustomerChat` usage within a `SyncAgentProvider` that has `customerMode: true` configured
3. WHEN a developer reads the React SDK README, THE SDK_README SHALL document all return values of `useCustomerChat` (`messages`, `conversationId`, `isLoading`, `isEscalated`, `isResolved`, `error`, `welcomeMessage`, `sendMessage`, `rateConversation`, `reset`) in a table
4. WHEN a developer reads the React SDK README, THE SDK_README SHALL document the `UseCustomerChatOptions` interface (`client`, `onEscalated`, `onResolved`)
5. WHEN a developer reads the React SDK README, THE SDK_README SHALL show that `useCustomerChat` can use either a directly passed client or the context client from `SyncAgentProvider`

### Requirement 3: Vue SDK README Customer Mode Documentation

**User Story:** As a Vue developer, I want the Vue SDK README to document the `useCustomerChat` composable, so that I can build customer support interfaces with Vue reactive state.

#### Acceptance Criteria

1. WHEN a developer reads the Vue SDK README, THE SDK_README SHALL contain a "Customer Agent Mode" section documenting the `useCustomerChat` composable
2. WHEN a developer reads the Vue SDK README, THE SDK_README SHALL include a complete `<script setup>` code example showing `useCustomerChat` usage with a `SyncAgentClient` configured in customer mode
3. WHEN a developer reads the Vue SDK README, THE SDK_README SHALL document all return values of `useCustomerChat` (`messages`, `conversationId`, `isLoading`, `isEscalated`, `isResolved`, `error`, `welcomeMessage`, `sendMessage`, `rateConversation`, `reset`) as Vue `Ref` types in a table
4. WHEN a developer reads the Vue SDK README, THE SDK_README SHALL document the `UseCustomerChatOptions` interface (`client`, `onEscalated`, `onResolved`)

### Requirement 4: Angular SDK README Customer Mode Documentation

**User Story:** As an Angular developer, I want the Angular SDK README to document the `CustomerChatService`, so that I can build customer support interfaces using Angular signals and RxJS observables.

#### Acceptance Criteria

1. WHEN a developer reads the Angular SDK README, THE SDK_README SHALL contain a "Customer Agent Mode" section documenting the `CustomerChatService`
2. WHEN a developer reads the Angular SDK README, THE SDK_README SHALL include a complete component code example showing `CustomerChatService` injection, configuration with `customerMode: true`, and usage of `sendMessage` and `rateConversation`
3. WHEN a developer reads the Angular SDK README, THE SDK_README SHALL document all Angular signal properties (`messages`, `conversationId`, `isLoading`, `isEscalated`, `isResolved`, `error`, `welcomeMessage`, `isConfigured`) in a table
4. WHEN a developer reads the Angular SDK README, THE SDK_README SHALL document all RxJS observable properties (`messages$`, `isLoading$`, `error$`, `escalated$`, `resolved$`) in a table
5. WHEN a developer reads the Angular SDK README, THE SDK_README SHALL document the `CustomerChatServiceConfig` interface and the `configure()`, `sendMessage()`, `rateConversation()`, and `reset()` methods

### Requirement 5: Next.js SDK README Customer Mode Documentation

**User Story:** As a Next.js developer, I want the Next.js SDK README to document the `createCustomerServerConfig` helper, so that I can securely configure customer agent mode from Server Components.

#### Acceptance Criteria

1. WHEN a developer reads the Next.js SDK README, THE SDK_README SHALL contain a "Customer Agent Mode" section documenting the `createCustomerServerConfig` server helper
2. WHEN a developer reads the Next.js SDK README, THE SDK_README SHALL include a complete Server Component code example showing `createCustomerServerConfig` usage with `externalUserId` from a session
3. WHEN a developer reads the Next.js SDK README, THE SDK_README SHALL document that `externalUserId` is required when using `createCustomerServerConfig` and that omitting it throws an error
4. WHEN a developer reads the Next.js SDK README, THE SDK_README SHALL include a Client Component code example showing how to use the server config with `useCustomerChat` hook
5. WHEN a developer reads the Next.js SDK README, THE SDK_README SHALL note that `useCustomerChat` is re-exported from `@syncagent/nextjs` for convenience

### Requirement 6: Frontend Documentation Page Customer Mode Section

**User Story:** As a developer visiting the SyncAgent docs website, I want a dedicated Customer Agent Mode section on the documentation page, so that I can understand the feature across all frameworks from one place.

#### Acceptance Criteria

1. WHEN a developer visits the documentation page, THE Docs_Page SHALL include a "Customer Agent Mode" navigation item in the sidebar
2. WHEN a developer visits the documentation page, THE Docs_Page SHALL contain an overview explaining what customer agent mode does (persona, flows, knowledge base, escalation, AI fallback pipeline)
3. WHEN a developer visits the documentation page, THE Docs_Page SHALL contain a configuration subsection showing the `customerMode` and `externalUserId` config options with a JS SDK code example
4. WHEN a developer visits the documentation page, THE Docs_Page SHALL contain framework-specific subsections for React (`useCustomerChat`), Vue (`useCustomerChat`), Angular (`CustomerChatService`), and Next.js (`createCustomerServerConfig`) with code examples
5. WHEN a developer visits the documentation page, THE Docs_Page SHALL document the `CustomerChatResult` response shape and explain each field (`escalated`, `autoReply`, `flowActive`, `resolved`, `welcomeMessage`, `sources`, `flowSession`)
6. WHEN a developer visits the documentation page, THE Docs_Page SHALL document the conversation rating feature with a code example showing `rateConversation()` usage
7. WHEN a developer visits the documentation page, THE Docs_Page SHALL include callback documentation for `onEscalated` and `onResolved` events with usage examples

### Requirement 7: REST API Reference Documentation for Customer Chat Endpoint

**User Story:** As a developer building a custom integration, I want API reference documentation for the customer chat endpoint, so that I can call it directly without using an SDK.

#### Acceptance Criteria

1. WHEN a developer reads the API reference section, THE Docs_Page SHALL document the `POST /api/v1/customer-chat` endpoint with request body schema (`message`, `connectionString`, `conversationId`, `externalUserId`, `filter`, `metadata`)
2. WHEN a developer reads the API reference section, THE Docs_Page SHALL document the response schema for the Customer_Chat_Endpoint matching the `CustomerChatResult` interface
3. WHEN a developer reads the API reference section, THE Docs_Page SHALL document the `POST /api/v1/conversations/[id]/rate` endpoint with request body schema (`rating`: integer 1-5) and path parameter (`id`: conversation ID)
4. WHEN a developer reads the API reference section, THE Docs_Page SHALL include authentication requirements (Bearer token with API key) for both endpoints
5. WHEN a developer reads the API reference section, THE Docs_Page SHALL include curl or fetch examples for both endpoints

### Requirement 8: Integration Guide for Customer Agent Widget Embedding

**User Story:** As a developer embedding SyncAgent in a customer-facing product, I want a step-by-step integration guide, so that I can go from zero to a working customer support widget.

#### Acceptance Criteria

1. WHEN a developer reads the integration guide, THE Docs_Page SHALL include a step-by-step guide covering: project setup, SDK installation, configuration with customer mode, building a chat UI, handling escalation events, and adding conversation rating
2. WHEN a developer reads the integration guide, THE Docs_Page SHALL include a complete working example for React showing a minimal customer support chat component from import to render
3. WHEN a developer reads the integration guide, THE Docs_Page SHALL document the escalation flow (what happens when `isEscalated` becomes true) and recommend UI patterns for notifying the user
4. WHEN a developer reads the integration guide, THE Docs_Page SHALL document the conversation lifecycle (new conversation → messages → resolution/escalation → rating)
5. WHEN a developer reads the integration guide, THE Docs_Page SHALL include a security note explaining that `externalUserId` scopes conversations to a specific customer and should come from an authenticated session
