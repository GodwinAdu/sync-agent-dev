# Implementation Plan: Customer Chat Component

## Overview

Implement the `<SyncAgentCustomerChat>` React component in `@syncagent/react` as a pre-built, fully-styled customer support chat widget. The component delegates state to the existing `useCustomerChat` hook and renders sub-components for guest identification, messaging, escalation, satisfaction rating, and theming. It supports floating and inline modes, CSS-in-JS styling, Pusher real-time messaging, and re-exports from `@syncagent/nextjs`.

## Tasks

- [x] 1. Create theme utilities and internal types
  - [x] 1.1 Create `packages/react/src/customer-chat-theme.ts` with `computeTheme` function and `ThemeColors` interface
    - Implement color computation from `accentColor` + `darkMode` props
    - Generate all theme tokens: background, surface, text, textSecondary, border, accent, accentHover, userBubble, userBubbleText, assistantBubble, assistantBubbleText, inputBackground, inputBorder
    - Ensure WCAG AA 4.5:1 contrast ratio for text colors in both light and dark modes
    - Ensure 3:1 contrast ratio for focus indicators
    - Export `ThemeColors` type and `computeTheme` function
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 10.4, 10.5_

  - [x] 1.2 Write unit tests for `computeTheme`
    - Test light mode color generation with default accent
    - Test dark mode color generation with custom accent
    - Test contrast ratio compliance for text/background pairs
    - Test fallback to default accent when invalid color provided
    - _Requirements: 7.2, 7.3, 10.4, 10.5_

- [x] 2. Implement internal sub-components
  - [x] 2.1 Create `packages/react/src/customer-chat-components.tsx` with `ChatHeader` sub-component
    - Render title, subtitle, and optional close button (floating mode)
    - Apply theme colors via inline styles
    - Use semantic HTML with appropriate ARIA labels
    - _Requirements: 1.1, 7.7, 10.1_

  - [x] 2.2 Implement `ChatPanel` sub-component in the same file
    - Render messages array in chronological order with auto-scroll to bottom
    - Display welcome message as first item when present
    - Show loading indicator (animated dots) when `isLoading` is true
    - Use ARIA `role="log"` and `aria-live="polite"` for screen reader announcements
    - Render system messages for escalation/resolution events
    - _Requirements: 3.1, 3.2, 3.3, 3.6, 3.7, 10.1, 10.3_

  - [x] 2.3 Implement `MessageInput` sub-component
    - Text input with send button, placeholder text from props
    - Prevent empty/whitespace-only message submission
    - Disable submit while `isLoading` is true
    - Use `role="form"` with ARIA label
    - Support Enter key to submit, visible focus indicators (2px outline, 3:1 contrast)
    - _Requirements: 3.1, 3.4, 3.8, 10.1, 10.2, 10.4_

  - [x] 2.4 Implement `EscalationBanner` sub-component
    - Persistent banner displayed above MessageInput during escalation
    - Removed when conversation transitions to resolved
    - Themed with accent color
    - _Requirements: 4.1, 4.2, 4.3_

  - [x] 2.5 Implement `SatisfactionRating` sub-component
    - 1-5 star rating widget with keyboard arrow key navigation
    - Submit rating on selection, show confirmation text on success
    - Disable controls after successful submission
    - Show inline error with retry on failure
    - Prevent submission of values outside 1-5 range
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 10.2_

  - [x] 2.6 Implement `ToggleButton` (FAB) sub-component
    - Fixed-position button at specified corner (bottom-right or bottom-left)
    - Toggles chat panel open/closed
    - Themed with accent color, accessible focus indicator
    - _Requirements: 1.2, 1.5, 10.4_

  - [x] 2.7 Write unit tests for sub-components
    - Test ChatPanel renders messages in order, shows loading indicator, announces via ARIA live
    - Test MessageInput prevents empty submission, disables during loading
    - Test SatisfactionRating disables after submit, handles error retry
    - Test EscalationBanner visibility tied to escalation state
    - _Requirements: 3.1, 3.3, 3.4, 3.8, 4.2, 6.3, 6.4_

- [x] 3. Implement Pusher real-time messaging hook
  - [x] 3.1 Create `packages/react/src/use-pusher-messages.ts` internal hook
    - Subscribe to Pusher channel when escalated and `pusherKey` is provided
    - Deduplicate incoming messages by ID against existing message set
    - Append new messages via `onMessage` callback
    - Track connection status via `onConnectionChange` callback
    - Fall back to 5-second polling when Pusher connection fails or disconnects
    - Stop polling when Pusher reconnects
    - Cleanup subscriptions on unmount or conversation resolution
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

  - [x] 3.2 Write unit tests for `usePusherMessages` hook
    - Test subscription/unsubscription lifecycle
    - Test message deduplication by ID
    - Test polling fallback on connection failure
    - Test cleanup on unmount
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [x] 4. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Implement main `SyncAgentCustomerChat` component
  - [x] 5.1 Create `packages/react/src/customer-chat.tsx` with props interface and config resolution
    - Define `SyncAgentCustomerChatProps` interface matching the design
    - Implement config resolution: `config` prop → Provider context → `apiKey`/`connectionString` individual props
    - Throw descriptive errors for missing/invalid configuration
    - When `config` prop is provided, ignore individual `apiKey`/`connectionString` props
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 9.1, 9.2, 9.3, 9.4, 11.5, 11.6_

  - [x] 5.2 Implement view routing and guest identification gate
    - Render `GuestIdentificationForm` when `isIdentified === false` (no `externalUserId`, no stored identity)
    - Render Chat UI when `isIdentified === true`
    - Skip guest form when `externalUserId` prop is provided
    - Skip guest form when stored identity exists in localStorage
    - Clear corrupted localStorage entries and show guest form
    - Pass `guestForm` config to `GuestIdentificationForm`
    - Invoke `onGuestIdentified` callback after successful identification
    - Move focus to MessageInput within 100ms after guest form → chat transition
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 9.5, 9.11, 10.6, 11.4_

  - [x] 5.3 Implement floating and inline mode rendering
    - Floating mode: fixed-position toggle button + expandable panel at specified corner
    - Inline mode: block-level element filling parent width/height, always visible
    - Respect `defaultOpen` prop for floating mode initial state
    - Ignore `position` and `defaultOpen` when mode is "inline"
    - Default to "floating" mode when no `mode` prop provided
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.6, 1.7_

  - [x] 5.4 Wire up messaging, escalation, and rating flows
    - Connect `sendMessage` from `useCustomerChat` to MessageInput
    - Display welcome message (prop takes precedence over API-returned)
    - Show EscalationBanner when `isEscalated` is true, remove on resolution
    - Fire `onEscalated` callback exactly once per escalation (use ref guard)
    - Fire `onResolved` callback with conversationId on resolution
    - Show SatisfactionRating widget when `isResolved` is true
    - Track `ratingSubmitted` state to prevent duplicate submissions
    - Display API errors inline below last user message
    - _Requirements: 3.1, 3.2, 3.5, 3.6, 3.9, 4.1, 4.2, 4.3, 4.4, 6.1, 6.2, 6.3, 9.9, 9.10_

  - [x] 5.5 Integrate Pusher real-time hook
    - Connect `usePusherMessages` when escalated and `pusherKey` provided
    - Pass existing message IDs for deduplication
    - Append Pusher messages to chat panel in chronological order
    - Handle connection status changes (silent fallback to polling)
    - Cleanup on unmount or resolution
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

  - [x] 5.6 Apply theming and styling
    - Use `computeTheme` for all color decisions
    - Apply CSS-in-JS inline styles (no external stylesheet)
    - Support `className` prop on root container for CSS override
    - Support `style` prop merged with developer styles taking precedence
    - Inject keyframe animations via `<style>` tag scoped to component
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7_

  - [x] 5.7 Write unit tests for `SyncAgentCustomerChat` component
    - Test floating mode renders toggle button, inline mode does not
    - Test config validation throws correct errors
    - Test guest form displayed when not identified, chat UI when identified
    - Test `externalUserId` skips guest form
    - Test `onEscalated` fires exactly once
    - Test rating submission disables controls
    - Test `welcomeMessage` prop precedence over API welcome
    - _Requirements: 1.2, 1.3, 2.1, 2.4, 4.4, 6.3, 3.9, 8.3_

- [x] 6. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Package exports and integration
  - [x] 7.1 Update `packages/react/src/index.ts` to export `SyncAgentCustomerChat` and `SyncAgentCustomerChatProps`
    - Add named export for the component and its props type
    - _Requirements: 11.1_

  - [x] 7.2 Update `packages/nextjs/src/index.ts` to re-export `SyncAgentCustomerChat` and `SyncAgentCustomerChatProps`
    - Add re-export from `@syncagent/react`
    - _Requirements: 11.2_

  - [x] 7.3 Write integration tests for full component lifecycle
    - Test guest → chat → escalation → resolution → rating flow end-to-end
    - Test Provider context usage (no config prop)
    - Test server config pattern acceptance
    - Test floating mode open/close toggle
    - _Requirements: 11.3, 11.4, 11.5, 8.2_

- [x] 8. Accessibility compliance
  - [x] 8.1 Add ARIA attributes and keyboard navigation
    - Ensure `role="region"` on chat container with ARIA label
    - Ensure `role="log"` on ChatPanel with `aria-live="polite"`
    - Ensure `role="form"` on MessageInput area with ARIA label
    - Tab order through all interactive elements
    - Enter/Space activates buttons and submits input
    - Arrow keys navigate rating stars
    - Visible focus indicators: 2px outline, 3:1 contrast ratio
    - _Requirements: 10.1, 10.2, 10.3, 10.4_

  - [x] 8.2 Write accessibility tests
    - Run axe-core automated scan on rendered component
    - Assert ARIA roles and labels present
    - Assert focus management on view transitions
    - Assert keyboard navigation order
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6_

- [x] 9. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- The component follows the same CSS-in-JS inline style pattern as the existing `<SyncAgentChat>` component
- The `useCustomerChat` hook already exists and handles core state management — the component is primarily a UI shell
- The `GuestIdentificationForm` component already exists and is reused directly
- Pusher is used for real-time human agent messages with polling as fallback
- Property-based tests are not included as the design's correctness properties are best validated through unit/integration tests given the UI-centric nature of this component

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "3.1"] },
    { "id": 2, "tasks": ["2.7", "3.2"] },
    { "id": 3, "tasks": ["5.1"] },
    { "id": 4, "tasks": ["5.2", "5.3"] },
    { "id": 5, "tasks": ["5.4", "5.5", "5.6"] },
    { "id": 6, "tasks": ["5.7", "7.1", "7.2"] },
    { "id": 7, "tasks": ["7.3", "8.1"] },
    { "id": 8, "tasks": ["8.2"] }
  ]
}
```
