# Requirements Document

## Introduction

Wire up four existing customer-agent panel components into the SyncAgent project dashboard navigation. The panels (CustomerAgentPanel, KnowledgeBasePanel, FlowsPanel, ChannelsPanel) are fully implemented but not yet imported or rendered in the project detail page. This feature adds new tabs so users can configure the customer agent directly from the project dashboard.

## Glossary

- **Dashboard**: The SyncAgent project detail page located at `app/dashboard/[projectId]/_components/project-detail.tsx`
- **Tab**: A navigation entry in the Dashboard consisting of an id, label, and icon that controls which panel content is displayed
- **TABS_Array**: The constant array of tab configuration objects that drives the Dashboard tab bar rendering
- **Tab_Type**: The TypeScript union type that enumerates all valid tab identifiers
- **CustomerAgentPanel**: The existing panel component for persona configuration, business hours, escalation rules, and database access settings
- **KnowledgeBasePanel**: The existing panel component for uploading and managing knowledge base documents
- **FlowsPanel**: The existing panel component for building and managing conversation flows
- **ChannelsPanel**: The existing panel component for managing communication channels (WhatsApp, email, SMS, Slack, Discord)
- **ProjectId**: The unique identifier for a SyncAgent project, passed as a prop to each panel component

## Requirements

### Requirement 1: Extend Tab Type with Customer Agent Tab Identifiers

**User Story:** As a developer, I want the Tab type union to include the new tab identifiers, so that TypeScript enforces valid tab usage throughout the Dashboard.

#### Acceptance Criteria

1. THE Tab_Type SHALL include the literal values "customer-agent", "knowledge-base", "flows", and "channels" in addition to all existing tab identifiers
2. THE Dashboard SHALL compile without TypeScript errors after the Tab_Type is extended

### Requirement 2: Add Tab Entries to the TABS Array

**User Story:** As a user, I want to see Customer Agent, Knowledge Base, Flows, and Channels tabs in the Dashboard navigation, so that I can access those configuration panels.

#### Acceptance Criteria

1. THE TABS_Array SHALL contain an entry with id "customer-agent", label "Customer Agent", and an appropriate icon
2. THE TABS_Array SHALL contain an entry with id "knowledge-base", label "Knowledge Base", and an appropriate icon
3. THE TABS_Array SHALL contain an entry with id "flows", label "Flows", and an appropriate icon
4. THE TABS_Array SHALL contain an entry with id "channels", label "Channels", and an appropriate icon
5. THE TABS_Array SHALL place the four new entries after the existing "webhooks" entry and before the "billing" entry

### Requirement 3: Import Panel Components

**User Story:** As a developer, I want the four panel components imported into the project detail file, so that they can be rendered when their respective tabs are active.

#### Acceptance Criteria

1. THE Dashboard SHALL import CustomerAgentPanel from the relative path "../../_components/panels/customer-agent-panel"
2. THE Dashboard SHALL import KnowledgeBasePanel from the relative path "../../_components/panels/knowledge-base-panel"
3. THE Dashboard SHALL import FlowsPanel from the relative path "../../_components/panels/flows-panel"
4. THE Dashboard SHALL import ChannelsPanel from the relative path "../../_components/panels/channels-panel"

### Requirement 4: Render Panel Components for Active Tabs

**User Story:** As a user, I want to see the correct panel content when I click on a Customer Agent, Knowledge Base, Flows, or Channels tab, so that I can configure those features.

#### Acceptance Criteria

1. WHEN the active tab is "customer-agent", THE Dashboard SHALL render the CustomerAgentPanel component with the current ProjectId
2. WHEN the active tab is "knowledge-base", THE Dashboard SHALL render the KnowledgeBasePanel component with the current ProjectId
3. WHEN the active tab is "flows", THE Dashboard SHALL render the FlowsPanel component with the current ProjectId
4. WHEN the active tab is "channels", THE Dashboard SHALL render the ChannelsPanel component with the current ProjectId
5. WHEN the active tab is not one of the four new tabs, THE Dashboard SHALL continue to render the existing tab content without changes

### Requirement 5: Maintain Existing Tab Functionality

**User Story:** As a user, I want all previously existing tabs to continue working as before, so that adding new tabs does not break existing functionality.

#### Acceptance Criteria

1. THE Dashboard SHALL preserve the rendering behavior of all existing tabs (overview, playground, schema, keys, analytics, team, webhooks, billing, setup, settings)
2. THE Dashboard SHALL default to the "overview" tab on initial load
