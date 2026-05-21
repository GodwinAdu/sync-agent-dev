# Design Document: Customer Agent SDK Documentation

## Overview

This design covers the documentation updates required to expose the new customer agent mode functionality across all 5 SyncAgent SDK packages and the frontend documentation page. The work is purely content-authoring — adding new markdown sections to README files and new JSX sections to the docs page component.

The customer agent mode is already implemented in source code. This feature bridges the gap between implementation and developer discoverability by documenting:
- Configuration (`customerMode`, `externalUserId`)
- Core JS SDK methods (`customerChat`, `rateConversation`)
- Framework wrappers (React hook, Vue composable, Angular service, Next.js server helper)
- REST API endpoints for custom integrations
- An end-to-end integration guide

### Design Decisions

1. **Single docs page section vs. per-SDK sections**: The frontend docs page will get one dedicated "Customer Agent Mode" section that covers all frameworks in subsections, rather than scattering customer mode info into each existing SDK section. This keeps the feature discoverable as a cohesive unit. Each SDK README still gets its own section for standalone package documentation.

2. **Section placement in READMEs**: The "Customer Agent Mode" section will be inserted after the existing "Custom Tools" or "Tools-only Mode" section in each README, before "Security" and "Plans & Pricing". This positions it as an advanced feature alongside other mode-switching capabilities.

3. **Nav item placement on docs page**: The `customer-agent-mode` nav item will be inserted after `angular-sdk` and before `custom-tools`, grouping it with the SDK sections since it spans all of them.

4. **REST API docs placement**: The customer chat endpoints will be added as a subsection within the existing `rest-api` section on the docs page, keeping all API reference material together.

## Architecture

```mermaid
graph TD
    A[Documentation Updates] --> B[SDK READMEs x5]
    A --> C[Frontend Docs Page]
    
    B --> B1[packages/js/README.md]
    B --> B2[packages/react/README.md]
    B --> B3[packages/vue/README.md]
    B --> B4[packages/angular/README.md]
    B --> B5[packages/nextjs/README.md]
    
    C --> C1[NAV array - new item]
    C --> C2[Customer Agent Mode Section]
    C --> C3[REST API Section - new subsection]
    
    C2 --> C2a[Overview subsection]
    C2 --> C2b[Configuration subsection]
    C2 --> C2c[React subsection]
    C2 --> C2d[Vue subsection]
    C2 --> C2e[Angular subsection]
    C2 --> C2f[Next.js subsection]
    C2 --> C2g[Rating subsection]
    C2 --> C2h[Callbacks subsection]
    C2 --> C2i[Integration Guide subsection]
```

## Components and Interfaces

### SDK README Sections

Each SDK README will receive a new "Customer Agent Mode" markdown section with the following structure:

**JS SDK (`packages/js/README.md`)**:
- Section heading: `## Customer Agent Mode`
- Config options table: `customerMode`, `externalUserId`
- Instantiation code example
- `client.customerChat(message, options?)` method documentation
- `client.rateConversation(conversationId, rating)` method documentation
- `CustomerChatOptions` interface table
- `CustomerChatResult` interface table
- Updated TypeScript Types export list

**React SDK (`packages/react/README.md`)**:
- Section heading: `## Customer Agent Mode`
- `useCustomerChat` hook introduction
- Full code example with `SyncAgentProvider` configured in customer mode
- Return values table (messages, conversationId, isLoading, isEscalated, isResolved, error, welcomeMessage, sendMessage, rateConversation, reset)
- `UseCustomerChatOptions` interface documentation
- Note about client resolution (context vs. direct)

**Vue SDK (`packages/vue/README.md`)**:
- Section heading: `## Customer Agent Mode`
- `useCustomerChat` composable introduction
- `<script setup>` code example
- Return values table (all as Vue `Ref` types)
- `UseCustomerChatOptions` interface documentation

**Angular SDK (`packages/angular/README.md`)**:
- Section heading: `## Customer Agent Mode`
- `CustomerChatService` introduction
- Component code example with injection, configure, sendMessage, rateConversation
- Angular signals table
- RxJS observables table
- `CustomerChatServiceConfig` interface and methods documentation

**Next.js SDK (`packages/nextjs/README.md`)**:
- Section heading: `## Customer Agent Mode`
- `createCustomerServerConfig` server helper documentation
- Server Component code example with session-based `externalUserId`
- Client Component code example using `useCustomerChat`
- Note about `externalUserId` requirement and error behavior
- Note about `useCustomerChat` re-export

### Docs Page Components

The docs page (`app/docs/page.tsx`) will be modified:

1. **NAV array**: Add `{ id: "customer-agent-mode", label: "Customer Agent Mode" }` after the `angular-sdk` entry.

2. **New Section component**: A `<Section id="customer-agent-mode" title="Customer Agent Mode">` block containing:
   - Overview `<Sub>` explaining the feature
   - Configuration `<Sub>` with JS SDK code example
   - React `<Sub>` with `useCustomerChat` example
   - Vue `<Sub>` with composable example
   - Angular `<Sub>` with service example
   - Next.js `<Sub>` with server config example
   - Response Shape `<Sub>` with `PropTable` for `CustomerChatResult`
   - Rating `<Sub>` with code example
   - Callbacks `<Sub>` for `onEscalated`/`onResolved`
   - Integration Guide `<Sub>` with step-by-step and complete React example

3. **REST API section update**: Add customer chat endpoint documentation within the existing `rest-api` section:
   - `POST /api/v1/customer-chat` — request/response schema, auth, curl example
   - `POST /api/v1/conversations/[id]/rate` — request schema, auth, curl example

## Data Models

### CustomerChatResult (documented interface)

| Field | Type | Description |
|-------|------|-------------|
| `conversationId` | `string` | Unique conversation identifier |
| `response` | `string` | AI assistant response text |
| `escalated` | `boolean` | Whether conversation was escalated to human agent |
| `autoReply` | `boolean` | Whether response was an auto-reply from flows |
| `flowActive` | `boolean` | Whether a conversation flow is currently active |
| `resolved` | `boolean` | Whether the conversation has been resolved |
| `welcomeMessage` | `string?` | Welcome message (first interaction only) |
| `sources` | `any[]?` | Knowledge base sources used for the response |
| `flowSession` | `{ flowId: string; currentNodeId: string }?` | Active flow session state |

### CustomerChatOptions (documented interface)

| Field | Type | Description |
|-------|------|-------------|
| `conversationId` | `string?` | Existing conversation ID to continue |
| `metadata` | `Record<string, any>?` | Additional metadata stored on the conversation |
| `onEscalated` | `() => void?` | Callback when escalated to human agent |
| `onResolved` | `(conversationId: string) => void?` | Callback when conversation is resolved |

### REST API Request/Response Schemas

**POST /api/v1/customer-chat**
- Request: `{ message: string, connectionString: string, conversationId?: string, externalUserId: string, filter?: object, metadata?: object }`
- Response: `CustomerChatResult`
- Auth: `Authorization: Bearer sa_your_api_key`

**POST /api/v1/conversations/[id]/rate**
- Request: `{ rating: number }` (integer 1-5)
- Path param: `id` — conversation ID
- Auth: `Authorization: Bearer sa_your_api_key`

## Error Handling

Not applicable — this feature is documentation-only. No runtime code is being added. Error scenarios are *documented* (e.g., "omitting `externalUserId` throws an error") but not implemented as part of this feature.

## Testing Strategy

**Why Property-Based Testing does not apply**: This feature consists entirely of documentation content updates (markdown files and JSX rendering). There are no pure functions, data transformations, parsers, or algorithms being implemented. The acceptance criteria are all of the form "document X SHALL contain Y" which are verifiable by human review or simple content-presence checks, not by generating random inputs.

**Verification approach**:
- **Manual review**: Each README section and docs page section will be reviewed for accuracy against the source implementations
- **Build verification**: Run the Next.js build (`next build`) to confirm the docs page compiles without errors after JSX changes
- **Link checking**: Verify internal anchor links (`#customer-agent-mode`) resolve correctly in the NAV
- **Content accuracy**: Cross-reference documented types/signatures against `packages/js/src/types.ts`, `packages/react/src/use-customer-chat.ts`, `packages/vue/src/customer-chat.ts`, `packages/angular/src/customer-chat.service.ts`, and `packages/nextjs/src/server.ts`

**Unit tests** (if desired):
- A simple test could render the docs page and assert the `customer-agent-mode` section exists in the DOM
- Snapshot tests for the docs page to catch unintended regressions

## File Modification Plan

### Files to Modify

| # | File | Change |
|---|------|--------|
| 1 | `packages/js/README.md` | Add "Customer Agent Mode" section after "Tools-only Mode" |
| 2 | `packages/react/README.md` | Add "Customer Agent Mode" section after "Tools-only Mode" |
| 3 | `packages/vue/README.md` | Add "Customer Agent Mode" section after "Tools-only Mode" |
| 4 | `packages/angular/README.md` | Add "Customer Agent Mode" section after "Tools-only Mode" |
| 5 | `packages/nextjs/README.md` | Add "Customer Agent Mode" section after "Tools-only Mode" |
| 6 | `app/docs/page.tsx` | Add NAV item, new Customer Agent Mode section, update REST API section |

### No New Files Created

All changes are additions to existing files. No new components, utilities, or modules are needed.
