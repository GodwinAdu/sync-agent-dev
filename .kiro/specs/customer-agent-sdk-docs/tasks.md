# Implementation Plan: Customer Agent SDK Documentation

## Overview

Add comprehensive customer agent mode documentation across all 5 SyncAgent SDK README files and the frontend documentation page. Each task adds a new markdown or JSX section to an existing file, documenting configuration, methods, interfaces, and integration patterns for the customer agent feature.

## Tasks

- [x] 1. Document customer agent mode in SDK READMEs
  - [x] 1.1 Add "Customer Agent Mode" section to JS SDK README
    - Add section after "Tools-only Mode" in `packages/js/README.md`
    - Document `customerMode` and `externalUserId` config options with types and descriptions
    - Add code example showing `SyncAgentClient` instantiation with `customerMode: true`
    - Document `client.customerChat(message, options?)` method signature, parameters, and return type
    - Document `client.rateConversation(conversationId, rating)` method with validation rules (rating 1-5)
    - Add `CustomerChatOptions` interface fields table (`conversationId`, `metadata`, `onEscalated`, `onResolved`)
    - Add `CustomerChatResult` interface fields table (`conversationId`, `response`, `escalated`, `autoReply`, `flowActive`, `resolved`, `welcomeMessage`, `sources`, `flowSession`)
    - Update the TypeScript Types export list to include `CustomerChatResult` and `CustomerChatOptions`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7_

  - [x] 1.2 Add "Customer Agent Mode" section to React SDK README
    - Add section after "Tools-only Mode" in `packages/react/README.md`
    - Document the `useCustomerChat` hook introduction
    - Add complete code example showing `useCustomerChat` within a `SyncAgentProvider` with `customerMode: true`
    - Add return values table (`messages`, `conversationId`, `isLoading`, `isEscalated`, `isResolved`, `error`, `welcomeMessage`, `sendMessage`, `rateConversation`, `reset`)
    - Document `UseCustomerChatOptions` interface (`client`, `onEscalated`, `onResolved`)
    - Add note about client resolution (context provider vs. directly passed client)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

  - [x] 1.3 Add "Customer Agent Mode" section to Vue SDK README
    - Add section after "Tools-only Mode" in `packages/vue/README.md`
    - Document the `useCustomerChat` composable introduction
    - Add `<script setup>` code example with `SyncAgentClient` in customer mode
    - Add return values table with all values typed as Vue `Ref` types
    - Document `UseCustomerChatOptions` interface (`client`, `onEscalated`, `onResolved`)
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

  - [x] 1.4 Add "Customer Agent Mode" section to Angular SDK README
    - Add section after "Tools-only Mode" in `packages/angular/README.md`
    - Document the `CustomerChatService` introduction
    - Add complete component code example showing injection, `configure()`, `sendMessage()`, and `rateConversation()`
    - Add Angular signals table (`messages`, `conversationId`, `isLoading`, `isEscalated`, `isResolved`, `error`, `welcomeMessage`, `isConfigured`)
    - Add RxJS observables table (`messages$`, `isLoading$`, `error$`, `escalated$`, `resolved$`)
    - Document `CustomerChatServiceConfig` interface and `configure()`, `sendMessage()`, `rateConversation()`, `reset()` methods
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

  - [x] 1.5 Add "Customer Agent Mode" section to Next.js SDK README
    - Add section after "Tools-only Mode" in `packages/nextjs/README.md`
    - Document the `createCustomerServerConfig` server helper
    - Add Server Component code example with `externalUserId` from session
    - Add Client Component code example using `useCustomerChat` with server config
    - Document that `externalUserId` is required and omitting it throws an error
    - Add note that `useCustomerChat` is re-exported from `@syncagent/nextjs`
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

- [x] 2. Checkpoint - Verify SDK READMEs
  - Ensure all 5 README files are syntactically valid markdown
  - Cross-reference documented types against source: `packages/js/src/types.ts`, `packages/react/src/use-customer-chat.ts`, `packages/vue/src/customer-chat.ts`, `packages/angular/src/customer-chat.service.ts`, `packages/nextjs/src/server.ts`
  - Ensure all tests pass, ask the user if questions arise.

- [x] 3. Add Customer Agent Mode section to frontend docs page
  - [x] 3.1 Add navigation item and Customer Agent Mode overview section
    - Add `{ id: "customer-agent-mode", label: "Customer Agent Mode" }` to the NAV array after `angular-sdk` and before `custom-tools`
    - Add new `<Section id="customer-agent-mode" title="Customer Agent Mode">` block
    - Add overview `<Sub>` explaining what customer agent mode does (persona, flows, knowledge base, escalation, AI fallback pipeline)
    - Add configuration `<Sub>` showing `customerMode` and `externalUserId` config options with JS SDK code example
    - _Requirements: 6.1, 6.2, 6.3_

  - [x] 3.2 Add framework-specific subsections to docs page
    - Add React `<Sub>` with `useCustomerChat` hook code example
    - Add Vue `<Sub>` with `useCustomerChat` composable code example
    - Add Angular `<Sub>` with `CustomerChatService` code example
    - Add Next.js `<Sub>` with `createCustomerServerConfig` code example
    - _Requirements: 6.4_

  - [x] 3.3 Add response shape, rating, and callbacks subsections
    - Add Response Shape `<Sub>` with `PropTable` documenting `CustomerChatResult` fields (`escalated`, `autoReply`, `flowActive`, `resolved`, `welcomeMessage`, `sources`, `flowSession`)
    - Add Rating `<Sub>` with `rateConversation()` code example
    - Add Callbacks `<Sub>` documenting `onEscalated` and `onResolved` events with usage examples
    - _Requirements: 6.5, 6.6, 6.7_

  - [x] 3.4 Add integration guide subsection to docs page
    - Add Integration Guide `<Sub>` with step-by-step guide covering: project setup, SDK installation, configuration, building chat UI, handling escalation, adding rating
    - Include complete working React example showing minimal customer support chat component
    - Document escalation flow and recommend UI patterns for notifying the user
    - Document conversation lifecycle (new → messages → resolution/escalation → rating)
    - Include security note about `externalUserId` scoping and authenticated sessions
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

- [x] 4. Add REST API endpoint documentation to docs page
  - [x] 4.1 Document customer chat and rating endpoints in REST API section
    - Add `POST /api/v1/customer-chat` documentation within the existing `rest-api` section
    - Document request body schema (`message`, `connectionString`, `conversationId`, `externalUserId`, `filter`, `metadata`)
    - Document response schema matching `CustomerChatResult` interface
    - Add `POST /api/v1/conversations/[id]/rate` documentation with request body (`rating`: integer 1-5) and path parameter
    - Document authentication requirements (Bearer token with API key) for both endpoints
    - Include curl/fetch examples for both endpoints
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_

- [x] 5. Final checkpoint - Build verification
  - Run `next build` to confirm the docs page compiles without errors after JSX changes
  - Verify the `customer-agent-mode` anchor link resolves correctly in the NAV
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- All changes are additions to existing files — no new files are created
- The "Customer Agent Mode" section in each README goes after "Tools-only Mode" and before "Security"/"Plans & Pricing"
- The docs page NAV item goes after `angular-sdk` and before `custom-tools`
- REST API docs are added within the existing `rest-api` section, not as a standalone section
- Cross-reference all documented types/signatures against source implementations for accuracy
- No property-based tests apply — this is purely documentation content

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5"] },
    { "id": 1, "tasks": ["3.1", "4.1"] },
    { "id": 2, "tasks": ["3.2", "3.3"] },
    { "id": 3, "tasks": ["3.4"] }
  ]
}
```
