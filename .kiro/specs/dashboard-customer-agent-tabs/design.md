# Design Document

## Overview

This feature wires four existing, fully-implemented customer-agent panel components into the SyncAgent project dashboard navigation. The panels — `CustomerAgentPanel`, `KnowledgeBasePanel`, `FlowsPanel`, and `ChannelsPanel` — already exist at `app/dashboard/_components/panels/` but are not yet imported or rendered in the project detail page (`app/dashboard/[projectId]/_components/project-detail.tsx`).

The change is purely additive: extend the `Tab` type union, add entries to the `TABS` array, import the four components, and render them conditionally based on the active tab. No new components are created, no APIs are added, and no data models change.

## Architecture

The project detail page uses a simple tab-based navigation pattern:

```mermaid
graph TD
    A[project-detail.tsx] -->|imports| B[CustomerAgentPanel]
    A -->|imports| C[KnowledgeBasePanel]
    A -->|imports| D[FlowsPanel]
    A -->|imports| E[ChannelsPanel]
    A -->|state: tab| F[Tab Sidebar]
    F -->|onClick sets tab| A
    A -->|conditional render| G[Active Panel Content]
```

The existing architecture follows this pattern:
1. A `Tab` type union defines all valid tab identifiers
2. A `TABS` constant array drives the sidebar rendering (id, label, icon)
3. A `useState<Tab>` hook tracks the active tab
4. Conditional rendering (`{tab === "x" && <Panel />}`) displays the correct panel

The four new tabs slot into this existing pattern with zero architectural changes.

## Components and Interfaces

### Modified File

**`app/dashboard/[projectId]/_components/project-detail.tsx`**

This is the only file that needs modification.

### Type Changes

```typescript
// Before
type Tab = "overview" | "playground" | "schema" | "keys" | "analytics" | "team" | "webhooks" | "billing" | "setup" | "settings";

// After
type Tab = "overview" | "playground" | "schema" | "keys" | "analytics" | "team" | "webhooks" | "customer-agent" | "knowledge-base" | "flows" | "channels" | "billing" | "setup" | "settings";
```

### New Imports

```typescript
import { CustomerAgentPanel } from "../../_components/panels/customer-agent-panel";
import { KnowledgeBasePanel } from "../../_components/panels/knowledge-base-panel";
import { FlowsPanel } from "../../_components/panels/flows-panel";
import { ChannelsPanel } from "../../_components/panels/channels-panel";
```

### TABS Array Additions

Four new entries inserted after "webhooks" and before "billing":

| id | label | icon |
|---|---|---|
| `customer-agent` | Customer Agent | 🤖 |
| `knowledge-base` | Knowledge Base | 📚 |
| `flows` | Flows | 🔀 |
| `channels` | Channels | 📡 |

### Panel Component Interfaces

All four panels accept a single prop:

```typescript
interface PanelProps {
  projectId: string;
}
```

- `CustomerAgentPanel({ projectId })` — persona, business hours, escalation rules, database access
- `KnowledgeBasePanel({ projectId })` — document upload and management
- `FlowsPanel({ projectId })` — conversation flow builder
- `ChannelsPanel({ projectId })` — WhatsApp, email, SMS, Slack, Discord channel management

### Conditional Rendering

New render blocks follow the existing pattern:

```tsx
{tab === "customer-agent" && (
  <div>
    <h2 className="text-xl font-bold mb-4">Customer Agent</h2>
    <CustomerAgentPanel projectId={project.id} />
  </div>
)}
{tab === "knowledge-base" && (
  <div>
    <h2 className="text-xl font-bold mb-4">Knowledge Base</h2>
    <KnowledgeBasePanel projectId={project.id} />
  </div>
)}
{tab === "flows" && (
  <div>
    <h2 className="text-xl font-bold mb-4">Flows</h2>
    <FlowsPanel projectId={project.id} />
  </div>
)}
{tab === "channels" && (
  <div>
    <h2 className="text-xl font-bold mb-4">Channels</h2>
    <ChannelsPanel projectId={project.id} />
  </div>
)}
```

## Data Models

No data model changes. The panels already have their own server actions and data fetching logic. The dashboard simply passes `projectId` and each panel handles its own state.

## Error Handling

No new error handling is required. Each panel component already manages its own loading states, error messages, and API error responses internally. The dashboard's responsibility is limited to rendering the correct panel — if a panel fails to load its data, it displays its own error UI.

## Testing Strategy

**Why Property-Based Testing does NOT apply:**

This feature is purely UI wiring — extending a type, adding array entries, adding imports, and adding conditional JSX rendering. There are no pure functions, no data transformations, no algorithms, and no meaningful input variation. The changes are declarative configuration that either compiles correctly or doesn't.

**Recommended testing approach:**

1. **TypeScript compilation** — The extended `Tab` type ensures type safety at compile time. If the type union is wrong, the build fails.

2. **Example-based unit tests** (using Vitest + @testing-library/react):
   - Verify the `TABS` array contains all expected entries in the correct order
   - Verify that clicking each new tab renders the corresponding panel component
   - Verify that existing tabs continue to render their content unchanged
   - Verify the default tab remains "overview"

3. **Build verification** — Running `next build` confirms no import errors, no type mismatches, and no missing modules.

**Test structure:**

```
__tests__/
  project-detail-tabs.test.tsx   # Tab rendering and navigation tests
```

Each test should:
- Render `ProjectDetail` with mock project data
- Simulate tab clicks
- Assert the correct panel component is rendered
- Assert other panels are not rendered simultaneously
