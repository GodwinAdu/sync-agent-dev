# Implementation Plan: Dashboard Customer Agent Tabs

## Overview

Wire up four existing customer-agent panel components (CustomerAgentPanel, KnowledgeBasePanel, FlowsPanel, ChannelsPanel) into the SyncAgent project dashboard navigation by extending the Tab type, adding TABS array entries, importing the components, and rendering them conditionally. All changes are in a single file: `app/dashboard/[projectId]/_components/project-detail.tsx`.

## Tasks

- [x] 1. Extend Tab type and TABS array with new tab identifiers
  - [x] 1.1 Add new tab identifiers to the Tab type union
    - Add `"customer-agent" | "knowledge-base" | "flows" | "channels"` to the existing `Tab` type union after `"webhooks"` and before `"billing"`
    - Ensure the file still compiles with no TypeScript errors
    - _Requirements: 1.1, 1.2_

  - [x] 1.2 Add four new entries to the TABS array
    - Insert `{ id: "customer-agent", label: "Customer Agent", icon: "🤖" }` after the "webhooks" entry
    - Insert `{ id: "knowledge-base", label: "Knowledge Base", icon: "📚" }` after "customer-agent"
    - Insert `{ id: "flows", label: "Flows", icon: "🔀" }` after "knowledge-base"
    - Insert `{ id: "channels", label: "Channels", icon: "📡" }` after "flows"
    - All four entries must appear before the "billing" entry
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

- [x] 2. Import panel components and add conditional rendering
  - [x] 2.1 Import the four panel components
    - Add `import { CustomerAgentPanel } from "../../_components/panels/customer-agent-panel";`
    - Add `import { KnowledgeBasePanel } from "../../_components/panels/knowledge-base-panel";`
    - Add `import { FlowsPanel } from "../../_components/panels/flows-panel";`
    - Add `import { ChannelsPanel } from "../../_components/panels/channels-panel";`
    - Place imports alongside the existing panel imports (AnalyticsPanel, TeamPanel, etc.)
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

  - [x] 2.2 Add conditional rendering blocks for each new tab
    - Add rendering block: `{tab === "customer-agent" && (<div><h2 className="text-xl font-bold mb-4">Customer Agent</h2><CustomerAgentPanel projectId={project.id} /></div>)}`
    - Add rendering block: `{tab === "knowledge-base" && (<div><h2 className="text-xl font-bold mb-4">Knowledge Base</h2><KnowledgeBasePanel projectId={project.id} /></div>)}`
    - Add rendering block: `{tab === "flows" && (<div><h2 className="text-xl font-bold mb-4">Flows</h2><FlowsPanel projectId={project.id} /></div>)}`
    - Add rendering block: `{tab === "channels" && (<div><h2 className="text-xl font-bold mb-4">Channels</h2><ChannelsPanel projectId={project.id} /></div>)}`
    - Place the new blocks after the existing `{tab === "webhooks" && ...}` block and before `{tab === "billing" && ...}`
    - Follow the same pattern used by existing panels (AnalyticsPanel, TeamPanel, WebhooksPanel)
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 5.1_

- [x] 3. Checkpoint - Verify build and existing functionality
  - Ensure all tests pass, ask the user if questions arise.
  - Run `next build` or TypeScript compilation to confirm no import errors, type mismatches, or missing modules
  - Verify the default tab remains "overview" on initial load
  - _Requirements: 1.2, 5.1, 5.2_

- [x] 4. Write tests for tab navigation
  - [x] 4.1 Write unit tests for TABS array and tab rendering
    - Create `__tests__/project-detail-tabs.test.tsx`
    - Verify the TABS array contains all 14 entries in the correct order
    - Verify the four new entries appear after "webhooks" and before "billing"
    - Verify clicking each new tab renders the corresponding panel component
    - Verify existing tabs continue to render their content unchanged
    - Verify the default tab is "overview"
    - _Requirements: 2.5, 4.1, 4.2, 4.3, 4.4, 4.5, 5.1, 5.2_

- [x] 5. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- All changes are confined to a single file (`app/dashboard/[projectId]/_components/project-detail.tsx`) plus an optional test file
- The four panel components already exist and are fully implemented — no new components need to be created
- Each panel accepts a single `projectId: string` prop and handles its own data fetching and error states
- The existing tab pattern (type union → TABS array → useState → conditional render) is preserved exactly

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "2.1"] },
    { "id": 2, "tasks": ["2.2"] },
    { "id": 3, "tasks": ["4.1"] }
  ]
}
```
