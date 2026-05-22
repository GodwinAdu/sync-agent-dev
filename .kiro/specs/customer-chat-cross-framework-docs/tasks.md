# Implementation Plan: Customer Chat Cross-Framework & Documentation

## Overview

This plan implements the cross-framework customer chat component by first migrating the theme engine to `@syncagent/js`, then building the Angular standalone component and Vue SFC component, and finally writing comprehensive documentation for all five SDK packages. Each step builds incrementally on the previous, ensuring no orphaned code.

## Tasks

- [x] 1. Migrate theme engine to `@syncagent/js` core
  - [x] 1.1 Copy theme engine to `@syncagent/js` and export from barrel
    - Copy `packages/react/src/customer-chat-theme.ts` to `packages/js/src/theme.ts`
    - Export `computeTheme`, `ThemeColors`, `relativeLuminance`, `contrastRatio` from `packages/js/src/index.ts`
    - _Requirements: 11.1_

  - [x] 1.2 Replace React theme file with re-export from `@syncagent/js`
    - Replace contents of `packages/react/src/customer-chat-theme.ts` with: `export { computeTheme, relativeLuminance, contrastRatio, type ThemeColors } from "@syncagent/js";`
    - Verify existing React component imports still resolve correctly
    - _Requirements: 11.1, 11.3_

  - [x]* 1.3 Write property test: Theme Engine Determinism
    - **Property 1: Theme Engine Determinism**
    - Create `packages/js/src/__tests__/theme.property.test.ts`
    - Use `fast-check` to generate arbitrary valid CSS color strings (hex 3/6-digit, rgb(), hsl()) and boolean dark mode flags
    - Assert that calling `computeTheme(color, darkMode)` twice with the same inputs produces a deeply equal `ThemeColors` object
    - Minimum 100 iterations
    - **Validates: Requirements 11.3**

  - [x]* 1.4 Write property test: Theme Engine WCAG Contrast Compliance
    - **Property 2: Theme Engine WCAG Contrast Compliance**
    - Create or extend `packages/js/src/__tests__/theme.property.test.ts`
    - Use `fast-check` to generate arbitrary valid CSS color strings and boolean dark mode flags
    - Parse each color in the returned `ThemeColors` and assert:
      - `contrastRatio(text, background) >= 4.5`
      - `contrastRatio(textSecondary, background) >= 4.5`
      - `contrastRatio(userBubbleText, userBubble) >= 4.5`
      - `contrastRatio(assistantBubbleText, assistantBubble) >= 4.5`
      - `contrastRatio(accent, background) >= 3.0`
    - Minimum 100 iterations
    - **Validates: Requirements 11.4, 11.5**

- [x] 2. Checkpoint - Theme engine migration
  - Ensure all tests pass, ask the user if questions arise.

- [x] 3. Implement Angular standalone component
  - [x] 3.1 Create Angular Pusher service (internal)
    - Create `packages/angular/src/pusher.service.ts`
    - Implement `PusherService` as an `@Injectable()` with `connect()`, `disconnect()`, `ngOnDestroy()`, `isConnected` signal, and `newMessage$` Subject
    - Handle Pusher subscription lifecycle, deduplication by message ID, and polling fallback
    - Do NOT export from barrel file (internal only)
    - _Requirements: 3.7, 17.5_

  - [x] 3.2 Create Angular customer chat component — structure and inputs
    - Create `packages/angular/src/customer-chat.component.ts`
    - Implement `SyncAgentCustomerChatComponent` as a standalone component with selector `syncagent-customer-chat`
    - Define all `@Input()` properties: `config`, `apiKey`, `connectionString`, `externalUserId`, `mode`, `position`, `defaultOpen`, `title`, `subtitle`, `placeholder`, `welcomeMessage`, `accentColor`, `darkMode`, `className`, `guestForm`, `pusherKey`, `pusherCluster`, `metadata`
    - Define all `@Output()` events: `escalated`, `resolved`, `guestIdentified`
    - Use `computed()` for theme via `computeTheme()` from `@syncagent/js`
    - Use `signal()` for local UI state (isOpen, messages, etc.)
    - Provide `CustomerChatService` and `PusherService` at component level
    - _Requirements: 1.1, 4.3, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

  - [x] 3.3 Implement Angular component template — modes, guest form, chat panel
    - Add inline template with floating mode (toggle button + panel) and inline mode (always-visible panel)
    - Implement guest identification form with name, email, phone fields and validation
    - Implement chat panel with message list, loading indicator, error display, escalation banner, satisfaction rating
    - Implement message input with send button
    - Apply inline styles via `[style]` bindings using computed theme colors
    - Use scoped CSS class prefixes (`syncagent-cc-*`) to avoid style leakage
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.8, 4.1, 4.2, 4.4_

  - [x] 3.4 Implement Angular component — accessibility
    - Add ARIA roles: `region` for container, `log` for chat panel
    - Add ARIA labels for all regions
    - Add ARIA live region (`aria-live="polite"`) for new messages
    - Implement keyboard navigation: Tab through interactive elements, Enter/Space for buttons, arrow keys for rating stars
    - Add visible focus indicators (2px outline, 3:1 contrast)
    - Implement focus management: move focus to Message_Input within 100ms after guest form → chat panel transition
    - _Requirements: 4.5, 4.6, 4.7, 4.8, 4.9_

  - [x] 3.5 Implement Angular component — config resolution and lifecycle
    - Implement config resolution: `config` input takes priority, then `apiKey` + `connectionString`, else throw error
    - Wire `CustomerChatService` initialization with resolved config
    - Wire Pusher subscription on escalation, disconnect on resolution/destroy
    - Implement `ngOnDestroy()` cleanup (Pusher disconnect, polling intervals)
    - _Requirements: 5.3, 5.4, 5.7, 17.2, 17.5_

  - [x] 3.6 Export Angular component from package barrel
    - Add `SyncAgentCustomerChatComponent` export to `packages/angular/src/index.ts`
    - Export `ThemeColors` type re-exported from `@syncagent/js`
    - _Requirements: 1.1, 5.8_

  - [x]* 3.7 Write unit tests for Angular component
    - Create `packages/angular/src/customer-chat.component.test.ts`
    - Test mode switching (floating vs inline), default values, DOM structure
    - Test guest form display/hide, validation errors, transition timing
    - Test message display, loading state, error handling
    - Test ARIA roles, keyboard navigation, focus management
    - Test config resolution priority and error cases
    - Use Jest + `@testing-library/angular`
    - _Requirements: 1.1–1.7, 2.1–2.6, 3.1–3.8, 4.1–4.9, 5.1–5.8_

- [x] 4. Checkpoint - Angular component
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Implement Vue SFC component
  - [x] 5.1 Create Vue Pusher composable (internal)
    - Create `packages/vue/src/use-pusher-messages.ts`
    - Implement `usePusherMessages()` composable with `connect`/`disconnect`, `isConnected` ref, and `onMessage` callback
    - Handle Pusher subscription lifecycle, deduplication by message ID, and polling fallback
    - Do NOT export from barrel file (internal only)
    - _Requirements: 8.7, 17.5_

  - [x] 5.2 Create Vue customer chat SFC — script setup with props and emits
    - Create `packages/vue/src/SyncAgentCustomerChat.vue`
    - Define all props with `defineProps` + `withDefaults`: `config`, `apiKey`, `connectionString`, `externalUserId`, `mode`, `position`, `defaultOpen`, `title`, `subtitle`, `placeholder`, `welcomeMessage`, `accentColor`, `darkMode`, `className`, `guestForm`, `pusherKey`, `pusherCluster`, `metadata`
    - Define emits with `defineEmits`: `escalated`, `resolved`, `guest-identified`
    - Use `computed()` for theme via `computeTheme()` from `@syncagent/js`
    - Use `ref()` for local UI state (isOpen, messages, etc.)
    - Wire `useCustomerChat` composable for chat state management
    - Implement config resolution logic
    - _Requirements: 6.1, 9.3, 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7_

  - [x] 5.3 Implement Vue component template — modes, guest form, chat panel
    - Add template with floating mode (toggle button + panel) and inline mode (always-visible panel)
    - Implement guest identification form with name, email, phone fields and validation
    - Implement chat panel with message list, loading indicator, error display, escalation banner, satisfaction rating
    - Implement message input with send button
    - Apply inline styles via `:style` bindings using computed theme colors
    - Use `<style scoped>` for animation-only styles
    - _Requirements: 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.8, 9.1, 9.2, 9.4_

  - [x] 5.4 Implement Vue component — accessibility
    - Add ARIA roles: `region` for container, `log` for chat panel
    - Add ARIA labels for all regions
    - Add ARIA live region (`aria-live="polite"`) for new messages
    - Implement keyboard navigation: Tab through interactive elements, Enter/Space for buttons, arrow keys for rating stars
    - Add visible focus indicators (2px outline, 3:1 contrast)
    - Implement focus management: move focus to Message_Input within 100ms after guest form → chat panel transition using `nextTick`
    - _Requirements: 9.5, 9.6, 9.7, 9.8, 9.9_

  - [x] 5.5 Implement Vue component — Pusher integration and lifecycle
    - Wire `usePusherMessages` composable: subscribe on escalation when `pusherKey` is provided
    - Deduplicate messages by ID
    - Disconnect on resolution or `onUnmounted`
    - Clean up all intervals and subscriptions in `onUnmounted`
    - _Requirements: 8.7, 17.5_

  - [x] 5.6 Export Vue component from package barrel
    - Add `SyncAgentCustomerChat` component export to `packages/vue/src/index.ts`
    - Export `ThemeColors` type re-exported from `@syncagent/js`
    - _Requirements: 6.1, 10.8_

  - [x]* 5.7 Write unit tests for Vue component
    - Create `packages/vue/src/__tests__/SyncAgentCustomerChat.test.ts`
    - Test mode switching (floating vs inline), default values, DOM structure
    - Test guest form display/hide, validation errors, transition timing
    - Test message display, loading state, error handling
    - Test ARIA roles, keyboard navigation, focus management
    - Test config resolution priority and error cases
    - Use Vitest + `@vue/test-utils`
    - _Requirements: 6.1–6.7, 7.1–7.6, 8.1–8.8, 9.1–9.9, 10.1–10.8_

- [x] 6. Checkpoint - Vue component
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Write documentation for all SDK packages
  - [x] 7.1 Write `@syncagent/js` customer chat documentation
    - Add "Customer Chat" section to `packages/js/README.md`
    - Document `SyncAgentClient.customerChat()` method signature, parameters, and return type
    - Add code examples: initialize client in customer mode, send messages, handle escalation, rate conversations
    - Document guest identification API: `getGuestIdentity()`, `setGuestIdentity()`, `validateGuestForm()`, `generateGuestIdentifier()`, `GuestIdentity` type
    - Document `computeTheme()` function, parameters, and `ThemeColors` return type
    - Document all exported TypeScript types: `CustomerChatResult`, `CustomerChatOptions`, `GuestIdentity`, `GuestFormConfig`, `FieldValidationResult`
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5_

  - [x] 7.2 Write `@syncagent/react` customer chat documentation
    - Add "Customer Chat Component" section to `packages/react/README.md`
    - Include complete props table (name, type, default, description) for `<SyncAgentCustomerChat>`
    - Add code examples: basic usage, config prop, floating mode, inline mode, dark mode + accent color, custom guest form
    - Add "useCustomerChat Hook" section with options, return values, and custom UI example
    - Add "Theming" section: accent color, dark mode, WCAG contrast guarantees
    - Add "Accessibility" section: ARIA roles, keyboard navigation, focus management, contrast requirements
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5_

  - [x] 7.3 Write `@syncagent/nextjs` customer chat documentation
    - Add "Customer Chat" section to `packages/nextjs/README.md`
    - Document server config pattern: `createCustomerServerConfig()` in Server Component → pass to client `<SyncAgentCustomerChat>`
    - Add complete code example with Server Component + Client Component
    - Document environment variable usage: `SYNCAGENT_API_KEY`, `SYNCAGENT_CONNECTION_STRING`, `createServerConfigFromEnv()`
    - Reference React package docs for full props table, theming, and accessibility
    - _Requirements: 14.1, 14.2, 14.3, 14.4_

  - [x] 7.4 Write `@syncagent/angular` customer chat documentation
    - Add "Customer Chat Component" section to `packages/angular/README.md`
    - Include complete inputs/outputs table (name, type, default, description) for `<syncagent-customer-chat>`
    - Add code examples: basic template usage, config object, floating mode, inline mode, dark mode + accent color, handling output events
    - Add "CustomerChatService" section: `configure()`, `sendMessage()`, `rateConversation()`, `identifyGuest()`, signals, observables
    - Add "Theming" section: accent color, dark mode, host element classes
    - Add "Accessibility" section: ARIA roles, keyboard navigation, focus management, contrast requirements
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5_

  - [x] 7.5 Write `@syncagent/vue` customer chat documentation
    - Add "Customer Chat Component" section to `packages/vue/README.md`
    - Include complete props/emits table (name, type, default, description) for `<SyncAgentCustomerChat>`
    - Add code examples: basic template usage, config object, floating mode, inline mode, dark mode + accent color, handling emitted events
    - Add "useCustomerChat Composable" section: options, return values (refs and methods), custom UI example
    - Add "Theming" section: accent color, dark mode, class/style props
    - Add "Accessibility" section: ARIA roles, keyboard navigation, focus management, contrast requirements
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5_

  - [x] 7.6 Ensure cross-framework documentation consistency
    - Review all five README files for consistent terminology, section structure, and example patterns
    - Verify default values documented match implementation: mode "floating", position "bottom-right", defaultOpen false, title "Customer Support", subtitle "How can we help you?", placeholder "Type your message...", accent color "#6366f1"
    - Ensure code examples compile by running `tsc --noEmit` on example snippets where applicable
    - _Requirements: 17.3, 17.4_

- [x] 8. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- The theme engine migration (tasks 1.1–1.2) must complete before Angular/Vue components can import `computeTheme`
- Angular and Vue components can be developed in parallel after the theme engine is migrated
- Documentation tasks (7.x) can be partially parallelized but 7.6 depends on all others completing first

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "1.4"] },
    { "id": 2, "tasks": ["3.1", "5.1"] },
    { "id": 3, "tasks": ["3.2", "5.2"] },
    { "id": 4, "tasks": ["3.3", "3.4", "5.3", "5.4"] },
    { "id": 5, "tasks": ["3.5", "3.6", "5.5", "5.6"] },
    { "id": 6, "tasks": ["3.7", "5.7"] },
    { "id": 7, "tasks": ["7.1", "7.2", "7.3", "7.4", "7.5"] },
    { "id": 8, "tasks": ["7.6"] }
  ]
}
```
