# Design Document: SDK Docs Update

## Overview

This design covers updating all SyncAgent SDK documentation to reflect the dual-mode SDK simplification feature. The updates span two categories:

1. **Package READMEs** (5 files): JS, React, Vue, Angular, and Next.js — each gets a new "Unified Dual Mode" section, deprecation notices for `createDual()`, simplified config examples, and updated type references.
2. **Frontend docs page** (`app/docs/page.tsx`): A new "Unified Dual Mode" nav item and section, plus updates to the existing "Customer Agent Mode" section with deprecation notices and simplified config patterns.

The goal is to present the unified client pattern (single `SyncAgentClient` with `externalUserId`) as the primary approach across all documentation surfaces, while preserving legacy `createDual()` examples behind clear deprecation callouts.

## Architecture

```mermaid
graph TD
    subgraph "Documentation Surfaces"
        A[packages/js/README.md]
        B[packages/react/README.md]
        C[packages/vue/README.md]
        D[packages/angular/README.md]
        E[packages/nextjs/README.md]
        F[app/docs/page.tsx]
    end

    subgraph "Changes Per README"
        G[New: Unified Dual Mode section]
        H[Updated: Customer Agent Mode config]
        I[Updated: createDual deprecation notice]
        J[Updated: TypeScript Types]
    end

    subgraph "Changes to Docs Page"
        K[New NAV item: unified-dual-mode]
        L[New Section: Unified Dual Mode]
        M[Updated: Customer Agent Mode config examples]
        N[Updated: Dual Mode subsections with deprecation]
    end

    A --> G
    A --> H
    A --> I
    A --> J
    B --> G
    B --> H
    B --> I
    B --> J
    C --> G
    C --> H
    C --> I
    D --> G
    D --> H
    D --> I
    E --> G
    E --> H
    E --> I
    E --> J
    F --> K
    F --> L
    F --> M
    F --> N
```

### Design Decisions

1. **Section placement**: The "Unified Dual Mode" section is placed immediately after "Customer Agent Mode" in each README and in the docs page NAV. This creates a natural reading flow: learn about customer mode first, then discover the unified pattern that combines both modes.

2. **Deprecation format consistency**: All 5 READMEs use identical blockquote callout wording (`> ⚠️ **Deprecated:**`) with only the replacement API name varying per package. This ensures developers get the same migration signal regardless of which package they start with.

3. **Preserve legacy examples**: Existing `createDual()` code examples remain in each README under a `**Legacy pattern (deprecated):**` label. This helps developers currently using the old API understand what to migrate from.

4. **Before/after migration pattern**: Each deprecation notice includes exactly 2 code blocks — a "before" showing `createDual()` and an "after" showing the package-specific replacement. This makes migration mechanical and clear.

5. **Docs page uses existing components**: The new "Unified Dual Mode" section in `app/docs/page.tsx` uses the same `Section`, `Sub`, `Note`, `PropTable`, and `Code` helper components already in use. No new components are needed.

6. **NAV ordering**: The `unified-dual-mode` nav item is inserted after `customer-agent-mode` in the NAV array, making it the logical next step after understanding customer mode.

## Components and Interfaces

### 1. JS SDK README Updates (`packages/js/README.md`)

#### New Section: "Unified Dual Mode" (after Customer Agent Mode)

Content structure:
- Prose explanation: passing `externalUserId` enables both `chat()` and `customerChat()` on the same instance
- Code example: single constructor with `apiKey`, `connectionString`, `externalUserId`, then both `chat()` and `customerChat()` calls

#### Modified: Customer Agent Mode Configuration

- Remove `customerMode: true` from the constructor example
- Add note: "customerMode is automatically enabled when externalUserId is provided"
- Update Configuration table `externalUserId` row description

#### Modified: `createDual()` Subsection

- Prepend blockquote deprecation notice
- Add `**Legacy pattern (deprecated):**` label above existing code
- Add before/after migration code blocks

#### Modified: TypeScript Types Section

- Add `DualChatReturn`, `DualChatOptions`, `UnifiedConfig` to the import example

#### Modified: Error Messages

- `customerChat()`: "SyncAgent: customerChat() requires externalUserId in config (or customerMode: true)"
- `rateConversation()`: "SyncAgent: rateConversation() requires externalUserId in config"

### 2. React SDK README Updates (`packages/react/README.md`)

#### New Section: "Unified Dual Mode"

Content structure:
- `useDualChat()` hook usage within `<SyncAgentProvider>`
- Accessing `db` and `support` namespaces
- `DualChatReturn` type reference table (all `db` and `support` properties)
- `UseDualChatOptions` interface reference table
- Error documentation: throws if used outside provider

#### Modified: Existing "Dual Mode" Subsection

- Prepend deprecation notice directing to `useDualChat()`
- Preserve existing `createDual()` code example below notice

#### Modified: Customer Agent Mode

- Remove `customerMode: true` from config example

#### New: TypeScript Types

- Add `DualChatReturn` and `UseDualChatOptions` with import statements

### 3. Vue SDK README Updates (`packages/vue/README.md`)

#### New Section: "Unified Dual Mode"

Content structure:
- `useDualChat()` composable with `<script setup>` example
- `DualChatReturn` type table (all reactive refs)
- `UseDualChatOptions` interface table
- Error documentation: throws with invalid client

#### Modified: Existing "Dual Mode" Section

- Blockquote deprecation callout
- Before/after migration snippet

#### Modified: Customer Agent Mode

- Remove `customerMode: true` from config

### 4. Angular SDK README Updates (`packages/angular/README.md`)

#### New Section: "Unified Dual Mode"

Content structure:
- `DualChatService` component example with `providers`, `configure()`, template usage
- Angular Signals table (all signal names, types, descriptions)
- RxJS Observables table
- `DualChatServiceConfig` interface table
- Methods table (`configure`, `sendDbMessage`, `sendSupportMessage`, `stop`, `reset`)
- Error documentation: throws before `configure()`, throws without `externalUserId`

#### Modified: Existing "Dual Mode" Section

- Blockquote deprecation callout directing to `DualChatService`
- Preserve existing code

#### Modified: Customer Agent Mode

- Remove `customerMode: true` from `configure()` example

### 5. Next.js SDK README Updates (`packages/nextjs/README.md`)

#### New Section: "Unified Dual Mode"

Content structure:
- `createDualServerConfig()` Server Component example
- `DualServerConfig` return type interface
- Validation rules documentation
- `useDualChat` re-export documentation with import example

#### Modified: Existing "Dual Mode" Section

- Blockquote deprecation callout
- Before/after migration from `createDual()` to `createDualServerConfig()`

#### Modified: Customer Agent Mode

- Remove `customerMode: true` from `createCustomerServerConfig` example

#### Modified: API Reference Table

- Add `createDualServerConfig(options)` row

#### New: TypeScript Types

- Add `useDualChat`, `DualChatReturn`, `UseDualChatOptions` re-export documentation

### 6. Frontend Docs Page Updates (`app/docs/page.tsx`)

#### Modified: NAV Array

Insert after `customer-agent-mode`:
```typescript
{ id: "unified-dual-mode", label: "Unified Dual Mode" },
```

#### New Section: "Unified Dual Mode"

Uses existing `Section`, `Sub`, `Code`, `Note`, `PropTable` components:

- **Sub: Overview** — Explains the unified pattern (single client, `externalUserId` enables both modes)
- **Sub: JavaScript** — Code example with `SyncAgentClient` constructor + both `chat()` and `customerChat()`
- **Sub: React — useDualChat** — Hook usage within provider, accessing `db`/`support` namespaces
- **Sub: Vue — useDualChat** — Composable usage in `<script setup>`
- **Sub: Angular — DualChatService** — Service injection and usage
- **Sub: Next.js — createDualServerConfig** — Server Component helper usage

#### Modified: Customer Agent Mode Section — Configuration Sub

- Update the `Code` block to remove `customerMode: true` from the constructor
- Add a `Note` explaining that `customerMode` is automatically enabled when `externalUserId` is present

#### Modified: Customer Agent Mode Section — Framework Subsections

For each framework subsection (React, Vue, Angular, Next.js) that shows `customerMode: true` in config:
- Remove `customerMode: true` from the code examples
- Add a `Note type="info"` explaining the simplified pattern

#### New: Deprecation Notices in Dual Mode References

If the existing docs page has any "Dual Mode" subsections within Customer Agent Mode:
- Add `Note type="warning"` with deprecation text for `createDual()`
- Direct users to the new "Unified Dual Mode" section

## Data Models

No new data models are introduced. This feature is purely a documentation update — all changes are to markdown files and a React page component. The types referenced (`DualChatReturn`, `DualChatOptions`, `UnifiedConfig`, `UseDualChatOptions`, `DualServerConfig`, `DualChatServiceConfig`) are defined in the dual-mode-sdk-simplification spec and already exist in the codebase.

### Content Templates

#### Deprecation Callout (identical across all 5 READMEs)

```markdown
> ⚠️ **Deprecated:** `createDual()` will be removed in a future major version. Use [REPLACEMENT_API] instead — pass `externalUserId` directly to enable both modes on a single instance.
```

Where `[REPLACEMENT_API]` varies per package:
- JS: "the unified `SyncAgentClient` constructor"
- React: "`useDualChat()`"
- Vue: "`useDualChat()`"
- Angular: "`DualChatService`"
- Next.js: "`createDualServerConfig()`"

#### Migration Code Block Pattern

```markdown
**Before (deprecated):**
```[lang]
// createDual() usage
```

**After (recommended):**
```[lang]
// Package-specific unified API usage
```
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Cross-README deprecation consistency

*For any* pair of package READMEs in the set {JS, React, Vue, Angular, Next.js}, the deprecation callout text SHALL be identical except for the package-specific replacement API name.

**Validates: Requirements 6.4**

### Property 2: Config examples exclude deprecated customerMode flag

*For any* configuration code example in the updated documentation (READMEs and docs page), the example SHALL NOT contain `customerMode: true` as a constructor or configure parameter.

**Validates: Requirements 1.3, 2.3, 3.3, 4.5, 5.5**

## Error Handling

This feature does not introduce runtime error handling — it documents existing error messages from the dual-mode-sdk-simplification feature. The design ensures all documented error messages match the actual implementation:

| Error Context | Documented Message |
|---------------|-------------------|
| `customerChat()` without config | "SyncAgent: customerChat() requires externalUserId in config (or customerMode: true)" |
| `rateConversation()` without config | "SyncAgent: rateConversation() requires externalUserId in config" |
| `useDualChat()` outside provider | "useDualChat must be used within a \<SyncAgentProvider\>" |
| Vue `useDualChat()` invalid client | "useDualChat: a valid DualClient instance is required" |
| Angular before `configure()` | "DualChatService: call configure() first" |
| Angular without `externalUserId` | "DualChatService: externalUserId is required for customer chat" |
| Next.js missing `apiKey` | "@syncagent/nextjs: apiKey is required" |
| Next.js missing `externalUserId` | "@syncagent/nextjs: externalUserId is required for dual mode" |
| Next.js missing `connectionString` | "@syncagent/nextjs: connectionString is required (or set toolsOnly: true)" |

## Testing Strategy

### Why Property-Based Testing Does Not Apply

This feature is a **documentation update** — it modifies markdown README files and a React page component. There are no pure functions, parsers, serializers, or business logic being implemented. The acceptance criteria are about content presence, formatting consistency, and structural placement within documentation files.

PBT is not appropriate because:
- There is no input/output function to test across a range of inputs
- The "correctness" of documentation is about specific content being present in specific locations
- There is no universal property that holds "for all inputs"

### Recommended Testing Approach

#### Content Verification Tests (example-based)

For each README, write tests that verify:
- The "Unified Dual Mode" section exists and contains required code examples
- The deprecation callout uses the exact blockquote format (`> ⚠️ **Deprecated:**`)
- The `customerMode: true` property is NOT present in updated config examples
- TypeScript type imports include the new types
- Error messages match the documented strings exactly

#### Docs Page Tests (example-based + snapshot)

- Verify the NAV array contains `unified-dual-mode` after `customer-agent-mode`
- Verify the new `Section` with `id="unified-dual-mode"` renders
- Verify each framework `Sub` section exists within the unified dual mode section
- Snapshot test the rendered docs page to catch unintended regressions

#### Cross-README Consistency Tests

- Verify all 5 READMEs use identical deprecation callout wording (varying only the replacement API name)
- Verify all 5 READMEs have the `**Legacy pattern (deprecated):**` label
- Verify all 5 READMEs include before/after migration code blocks

#### Implementation Checklist

| Test | Type | Validates |
|------|------|-----------|
| JS README has "Unified Dual Mode" section | Content check | Req 1.1 |
| JS README config table updated | Content check | Req 1.3 |
| JS README deprecation notice format | Content check | Req 1.4, 6.1 |
| JS README TypeScript types updated | Content check | Req 1.5, 7.1 |
| React README has `useDualChat()` docs | Content check | Req 2.1 |
| React README `DualChatReturn` table | Content check | Req 2.2 |
| React README deprecation notice | Content check | Req 2.4, 6.1 |
| Vue README has `useDualChat()` docs | Content check | Req 3.1 |
| Vue README migration snippet | Content check | Req 3.4, 6.3 |
| Angular README has `DualChatService` docs | Content check | Req 4.1 |
| Angular README signals table | Content check | Req 4.2 |
| Angular README observables table | Content check | Req 4.3 |
| Next.js README has `createDualServerConfig` | Content check | Req 5.1 |
| Next.js README `useDualChat` re-export | Content check | Req 5.7, 7.3 |
| All READMEs identical deprecation wording | Cross-check | Req 6.4 |
| Docs page NAV includes unified-dual-mode | Render check | Docs update |
| Docs page new section renders all frameworks | Render check | Docs update |
| Docs page customer-agent-mode config simplified | Content check | Docs update |
