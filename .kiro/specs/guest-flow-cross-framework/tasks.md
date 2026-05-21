# Implementation Plan: Guest Identification Flow — Cross-Framework Implementation & Documentation Update

## Overview

Extend the guest identification flow from the JS core and React packages to Vue, Angular, and Next.js SDK packages, then add comprehensive documentation across all package READMEs and the main docs page. Each framework package gets a thin reactive wrapper delegating to `@syncagent/js` core logic.

## Tasks

- [x] 1. Extend Vue composable with guest identification
  - [x] 1.1 Add guest identification state and methods to `useCustomerChat` composable
    - Extend `UseCustomerChatOptions` interface with `externalUserId` and `onGuestIdentified` fields
    - Extend `UseCustomerChatReturn` interface with `isIdentified`, `guestIdentity`, and `identifyGuest`
    - Add imports for `validateGuestForm`, `generateGuestIdentifier`, `GuestIdentificationRequiredError`, and `GuestIdentity` from `@syncagent/js`
    - Initialize `isIdentified` ref based on `externalUserId` or stored identity from `client.getGuestIdentity()`
    - Implement `identifyGuest()` method: validate → generate ID → persist → update refs → invoke callback
    - Gate `sendMessage()` behind `isIdentified` check, setting error to `GuestIdentificationRequiredError` if false
    - File: `packages/vue/src/customer-chat.ts`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8_

  - [ ]* 1.2 Write property tests for Vue composable guest identification
    - **Property 1: Initialization state matches configuration and storage**
    - **Property 2: identifyGuest with valid data transitions to identified state**
    - **Property 3: identifyGuest with invalid data sets error without state transition**
    - **Property 4: Message sending blocked while unidentified**
    - **Validates: Requirements 1.1, 1.2, 1.4, 1.5, 1.6, 1.7**

- [x] 2. Create Vue GuestIdentificationForm SFC
  - [x] 2.1 Implement `GuestIdentificationForm.vue` Single File Component
    - Create `packages/vue/src/GuestIdentificationForm.vue` with template, script setup, and props
    - Accept `config` prop (type `GuestFormConfig`) and `className` prop
    - Emit `submit` event with complete `GuestIdentity` on valid submission
    - Use `validateGuestForm` from `@syncagent/js` for validation on submit
    - Use `generateGuestIdentifier` to produce `guestId` from email
    - Display inline validation errors adjacent to invalid fields
    - Use same default text values as React: title="Welcome", subtitle="Please introduce yourself to get started", button="Start Chat"
    - Include ARIA attributes: `aria-label` on form, `aria-invalid` on invalid inputs, `aria-describedby` linking to error messages
    - File: `packages/vue/src/GuestIdentificationForm.vue`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_

  - [ ]* 2.2 Write property tests for Vue GuestIdentificationForm
    - **Property 5: GuestIdentificationForm config prop rendering**
    - **Property 6: GuestIdentificationForm submit emits correct identity**
    - **Property 7: GuestIdentificationForm displays validation errors for invalid input**
    - **Validates: Requirements 2.2, 2.4, 2.5**

- [x] 3. Update Vue package exports
  - [x] 3.1 Add guest identification exports to Vue package index
    - Export `GuestIdentificationForm` from `./GuestIdentificationForm.vue`
    - Re-export `GuestIdentity`, `GuestFormConfig`, `FieldValidationResult` types from `@syncagent/js`
    - Re-export `GuestIdentificationRequiredError`, `validateGuestForm`, `validateName`, `validateEmail`, `generateGuestIdentifier` from `@syncagent/js`
    - File: `packages/vue/src/index.ts`
    - _Requirements: 1.1, 2.1_

- [x] 4. Extend Angular service with guest identification
  - [x] 4.1 Add guest identification signals, observables, and methods to `CustomerChatService`
    - Extend `CustomerChatServiceConfig` with `externalUserId` and `onGuestIdentified` fields
    - Add `isIdentified` signal, `guestIdentity` signal
    - Add `isIdentified$` BehaviorSubject observable and `guestIdentified$` Subject observable
    - Add imports for `validateGuestForm`, `generateGuestIdentifier`, `GuestIdentificationRequiredError`, and `GuestIdentity` from `@syncagent/js`
    - Initialize guest state in `configure()` based on `externalUserId` or stored identity
    - Implement `identifyGuest()` method: validate → generate ID → persist → update signals → emit on observables → invoke callback
    - Gate `sendMessage()` behind `isIdentified()` check, setting error signal and emitting on `error$` if false
    - Add private `_setIdentified` helper for consistent state updates
    - File: `packages/angular/src/customer-chat.service.ts`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_

  - [ ]* 4.2 Write property tests for Angular CustomerChatService guest identification
    - **Property 1: Initialization state matches configuration and storage**
    - **Property 2: identifyGuest with valid data transitions to identified state**
    - **Property 3: identifyGuest with invalid data sets error without state transition**
    - **Property 4: Message sending blocked while unidentified**
    - **Validates: Requirements 3.1, 3.2, 3.6, 3.7, 3.8**

- [x] 5. Update Angular package exports
  - [x] 5.1 Add guest identification exports to Angular package index
    - Re-export `GuestIdentity`, `GuestFormConfig`, `FieldValidationResult` types from `@syncagent/js`
    - Re-export `GuestIdentificationRequiredError`, `validateGuestForm`, `validateName`, `validateEmail`, `generateGuestIdentifier` from `@syncagent/js`
    - File: `packages/angular/src/index.ts`
    - _Requirements: 3.1_

- [x] 6. Checkpoint - Verify framework implementations
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Add Next.js package guest re-exports
  - [x] 7.1 Add guest identification re-exports to Next.js package index
    - Re-export `GuestIdentificationForm` and `GuestIdentificationFormProps` from `@syncagent/react`
    - Re-export `GuestIdentificationRequiredError`, `validateGuestForm`, `validateName`, `validateEmail`, `generateGuestIdentifier` from `@syncagent/js`
    - Re-export `GuestIdentity`, `GuestFormConfig`, `FieldValidationResult` types from `@syncagent/js`
    - File: `packages/nextjs/src/index.ts`
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

  - [ ]* 7.2 Write unit tests for Next.js re-exports
    - Verify all guest-related exports are importable and defined
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

- [x] 8. Update documentation page with Guest Identification section
  - [x] 8.1 Add Guest Identification section to docs page
    - Add a top-level "Guest Identification" section accessible via sidebar navigation
    - Include overview explaining purpose and when the flow activates (no externalUserId)
    - Add JS core code example showing `getGuestIdentity()`, `setGuestIdentity()`, and validation usage
    - Add React code example with `useCustomerChat` hook and `GuestIdentificationForm` component
    - Add Vue code example with composable and `GuestIdentificationForm` SFC
    - Add Angular code example with `CustomerChatService` signals and `identifyGuest()`
    - Add Next.js code example showing imports from `@syncagent/nextjs`
    - Include API reference table listing guest-related properties/methods per framework
    - Explain localStorage persistence and returning visitor recognition
    - File: `app/docs/page.tsx`
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9_

- [x] 11. Add Conversation Flows documentation to docs page
  - [x] 11.1 Add Conversation Flows section to docs page
    - Add a top-level "Conversation Flows" section accessible via sidebar navigation
    - Include overview explaining what flows are, trigger phrase matching, and priority-based selection
    - Document the three node types: decision (presents options to customer), response (sends message and continues), terminal (ends flow with resolve or escalate)
    - Include data model reference showing `IFlowNode` interface (id, type, content, options, terminalAction, isEntry)
    - Document REST API endpoints: GET /api/v1/flows (list with pagination), POST /api/v1/flows (create), PUT /api/v1/flows/:flowId (update), DELETE /api/v1/flows/:flowId (delete)
    - Include request/response JSON examples for each endpoint
    - Document validation rules: at least one trigger phrase, at least one decision node, at least one terminal node, no dead-end non-terminal nodes, no circular references
    - Explain runtime behavior: how the agent matches trigger phrases, enters a flow session, and exposes `flowActive`/`flowSession` in the customerChat response
    - Include a complete example creating a multi-node "Order Status Check" flow with decision → response → terminal nodes
    - File: `app/docs/page.tsx`
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9_

  - [x] 11.2 Add Conversation Flows section to JS package README
    - Add a "Conversation Flows" subsection within or after the Customer Agent Mode section
    - Document the `flowActive` boolean field in the `CustomerChatResult` response
    - Document the `flowSession` object (`{ flowId: string; currentNodeId: string }`) in the response
    - Include a code example showing how to detect an active flow and present options to the user
    - File: `packages/js/README.md`
    - _Requirements: 12.1, 12.2, 12.3, 12.4_

- [x] 9. Update package READMEs with guest identification documentation
  - [x] 9.1 Update JS package README with guest identification section
    - Document `getGuestIdentity()`, `setGuestIdentity()`, `getGuestFormConfig()` client methods
    - Include code example showing `onGuestIdentified` callback in `CustomerChatOptions`
    - Document exported utility functions: `validateName`, `validateEmail`, `validateGuestForm`, `generateGuestIdentifier`
    - Document `GuestIdentity`, `GuestFormConfig`, `FieldValidationResult` types
    - File: `packages/js/README.md`
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

  - [x] 9.2 Update React package README with guest identification section
    - Document `isIdentified`, `guestIdentity`, `identifyGuest` fields from `useCustomerChat`
    - Include code example showing `GuestIdentificationForm` with `onSubmit` and `config` props
    - Include code example showing manual guest identification via `identifyGuest` method
    - File: `packages/react/README.md`
    - _Requirements: 7.1, 7.2, 7.3_

  - [x] 9.3 Update Vue package README with guest identification section
    - Document `isIdentified`, `guestIdentity`, `identifyGuest` fields from `useCustomerChat`
    - Include code example showing `GuestIdentificationForm` SFC with `@submit` event and `config` prop
    - Include code example showing manual guest identification via composable
    - File: `packages/vue/README.md`
    - _Requirements: 8.1, 8.2, 8.3_

  - [x] 9.4 Update Angular package README with guest identification section
    - Document `isIdentified` signal, `guestIdentity` signal, `isIdentified$` observable, `guestIdentified$` observable, and `identifyGuest` method
    - Include code example showing template usage with `isIdentified()` signal and form submission
    - Include code example showing subscription to `guestIdentified$` for reactive handling
    - File: `packages/angular/README.md`
    - _Requirements: 9.1, 9.2, 9.3_

  - [x] 9.5 Update Next.js package README with guest identification section
    - Document that `GuestIdentificationForm` and guest utilities are available via re-export
    - Include code example showing import and usage from `@syncagent/nextjs`
    - Note that the component requires `"use client"` directive in Next.js App Router
    - File: `packages/nextjs/README.md`
    - _Requirements: 10.1, 10.2, 10.3_

- [x] 10. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- All framework implementations delegate to `@syncagent/js` core — no duplicated logic
- The React implementation in `packages/react/src/use-customer-chat.ts` and `packages/react/src/guest-identification-form.tsx` serves as the reference for behavior parity

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "4.1", "7.1"] },
    { "id": 1, "tasks": ["1.2", "2.1", "3.1", "4.2", "5.1", "7.2"] },
    { "id": 2, "tasks": ["2.2"] },
    { "id": 3, "tasks": ["8.1", "9.1", "9.2", "9.3", "9.4", "9.5", "11.1", "11.2"] }
  ]
}
```
