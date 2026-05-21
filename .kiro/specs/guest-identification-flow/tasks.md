# Implementation Plan: Guest Identification Flow

## Overview

This plan implements the guest identification flow for the SyncAgent customer chat SDK. When no `externalUserId` is configured, the SDK presents a form to collect visitor name/email/phone, persists it in localStorage, and generates a deterministic guest identifier. The implementation spans the JS core package (types, storage, hashing, validation, client changes) and the React package (hook extensions, form component).

## Tasks

- [x] 1. Define guest identification types and error class
  - [x] 1.1 Add GuestIdentity, GuestFormConfig, and FieldValidationResult interfaces to `packages/js/src/types.ts`
    - Add `GuestIdentity` interface with `name`, `email`, `phone`, and `guestId` fields
    - Add `GuestFormConfig` interface with optional title, subtitle, submitButtonText, placeholders, className, and onSubmit
    - Add `FieldValidationResult` interface with `valid` and optional `error`
    - Extend `CustomerChatOptions` with `onGuestIdentified` callback
    - Extend `SyncAgentConfig` with optional `guestForm` property
    - _Requirements: 7.1, 6.4_

  - [x] 1.2 Create `GuestIdentificationRequiredError` class in `packages/js/src/guest-identification-error.ts`
    - Extend `Error` with name set to `"GuestIdentificationRequiredError"`
    - Export from `packages/js/src/index.ts`
    - _Requirements: 2.7_

- [x] 2. Implement guest identifier generation
  - [x] 2.1 Create `packages/js/src/guest-identifier.ts` with `generateGuestIdentifier` function
    - Implement FNV-1a 32-bit hash of lowercase-trimmed email
    - Prefix output with `guest_` followed by hex hash string
    - Export from `packages/js/src/index.ts`
    - _Requirements: 4.1, 4.2, 4.3_

  - [ ]* 2.2 Write property test for identifier determinism (Property 7)
    - **Property 7: Identifier generation is deterministic and normalized**
    - **Validates: Requirements 4.1, 4.2, 4.3**
    - Create `packages/js/src/__tests__/guest-identifier.property.test.ts`
    - Test: same email always produces same result regardless of case/whitespace
    - Test: output always starts with `guest_`

- [x] 3. Implement guest form validation
  - [x] 3.1 Create `packages/js/src/guest-validation.ts` with validation functions
    - Implement `validateName`: reject whitespace-only strings, accept strings with at least one non-whitespace character
    - Implement `validateEmail`: validate `local@domain.tld` pattern
    - Implement `validateGuestForm`: validate complete form submission, return errors record
    - Export from `packages/js/src/index.ts`
    - _Requirements: 2.3, 2.4, 2.5, 2.6_

  - [ ]* 3.2 Write property test for name validation (Property 2)
    - **Property 2: Name validation rejects whitespace-only strings**
    - **Validates: Requirements 2.3**
    - Create `packages/js/src/__tests__/guest-validation.property.test.ts`
    - Test: whitespace-only strings always return invalid
    - Test: strings with at least one non-whitespace character always return valid

  - [ ]* 3.3 Write property test for email validation (Property 3)
    - **Property 3: Email validation correctness**
    - **Validates: Requirements 2.4**
    - Add to `packages/js/src/__tests__/guest-validation.property.test.ts`
    - Test: strings matching `<local>@<domain>.<tld>` return valid
    - Test: strings not matching the pattern return invalid

- [x] 4. Implement guest storage manager
  - [x] 4.1 Create `packages/js/src/guest-storage.ts` with `GuestStorageManager` class
    - Implement `checkStorageAvailability` to detect localStorage access
    - Implement `get()` to retrieve and validate stored GuestIdentity, return null if corrupted
    - Implement `set()` to persist GuestIdentity, fall back to memory if localStorage unavailable
    - Implement `clear()` to remove stored identity
    - Use namespaced key `syncagent_guest_identity`
    - Export from `packages/js/src/index.ts`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

  - [ ]* 4.2 Write property test for persistence round-trip (Property 5)
    - **Property 5: Identity persistence round-trip**
    - **Validates: Requirements 3.1, 3.2, 3.3**
    - Create `packages/js/src/__tests__/guest-storage.property.test.ts`
    - Test: any valid GuestIdentity stored and retrieved produces equivalent object

  - [ ]* 4.3 Write property test for corrupted storage handling (Property 6)
    - **Property 6: Corrupted storage triggers form re-display**
    - **Validates: Requirements 3.4**
    - Add to `packages/js/src/__tests__/guest-storage.property.test.ts`
    - Test: invalid JSON or malformed objects in storage key cause `get()` to return null

- [x] 5. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Modify SyncAgentClient for guest flow
  - [x] 6.1 Integrate GuestStorageManager into `packages/js/src/client.ts`
    - Instantiate `GuestStorageManager` in constructor
    - Modify `customerChat()` to check storage when no `externalUserId` is set
    - If stored identity found, set `externalUserId` from `guestId` and continue normally
    - If no stored identity, throw `GuestIdentificationRequiredError`
    - Add `setGuestIdentity(identity)` method that persists and sets `externalUserId`
    - Add `getGuestIdentity()` method that returns stored identity or null
    - Inject guest name/email into conversation metadata on `customerChat` calls
    - _Requirements: 1.1, 1.2, 1.3, 4.4, 5.2, 5.3_

  - [ ]* 6.2 Write property test for guest flow activation (Property 1)
    - **Property 1: Guest flow activation is determined by externalUserId presence**
    - **Validates: Requirements 1.1, 1.2**
    - Create `packages/js/src/__tests__/guest-flow.property.test.ts`
    - Test: configs with externalUserId bypass guest flow; configs without activate it

  - [ ]* 6.3 Write property test for message blocking (Property 4)
    - **Property 4: Messages blocked while form is displayed**
    - **Validates: Requirements 2.7**
    - Add to `packages/js/src/__tests__/guest-flow.property.test.ts`
    - Test: calling customerChat without identification always throws GuestIdentificationRequiredError

  - [ ]* 6.4 Write property test for guest metadata flow (Property 8)
    - **Property 8: Guest metadata flows to API calls**
    - **Validates: Requirements 4.4, 5.2**
    - Add to `packages/js/src/__tests__/guest-flow.property.test.ts`
    - Test: after setGuestIdentity, customerChat includes name/email in metadata

- [x] 7. Update JS package exports
  - [x] 7.1 Update `packages/js/src/index.ts` to export all new modules
    - Export `GuestIdentity`, `GuestFormConfig`, `FieldValidationResult` types
    - Export `GuestStorageManager` class
    - Export `generateGuestIdentifier` function
    - Export `validateName`, `validateEmail`, `validateGuestForm` functions
    - Export `GuestIdentificationRequiredError` class
    - _Requirements: 6.4_

- [x] 8. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Extend React useCustomerChat hook
  - [x] 9.1 Add guest identification state and logic to `packages/react/src/use-customer-chat.ts`
    - Add `isIdentified` boolean state (true when externalUserId exists or guest identity stored)
    - Add `guestIdentity` state holding the current GuestIdentity or null
    - Add `identifyGuest(data)` function that validates, generates identifier, persists, and transitions to chat
    - On mount, check GuestStorageManager for existing identity and auto-set `isIdentified`
    - Prevent `sendMessage` from executing when `isIdentified` is false
    - Update `UseCustomerChatReturn` interface with new fields
    - _Requirements: 6.1, 6.3, 2.7_

  - [ ]* 9.2 Write unit tests for useCustomerChat guest state transitions
    - Test `isIdentified` starts false when no externalUserId
    - Test `isIdentified` becomes true after `identifyGuest` call
    - Test `guestIdentity` is populated after identification
    - Test `sendMessage` is blocked when not identified
    - _Requirements: 6.1, 6.3_

- [x] 10. Create GuestIdentificationForm React component
  - [x] 10.1 Create `packages/react/src/guest-identification-form.tsx`
    - Render form with name (required), email (required), phone (optional) inputs
    - Apply default text: title "Welcome", subtitle "Please introduce yourself to get started", button "Start Chat"
    - Accept `config` prop for text customization and `className` for container styling
    - Implement inline validation errors adjacent to invalid fields on submit attempt
    - Call `onSubmit` prop with GuestIdentity after successful validation and identifier generation
    - Ensure form hides within 300ms of successful submission (via parent state)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 5.1, 7.1, 7.2, 7.3, 7.4_

  - [ ]* 10.2 Write unit tests for GuestIdentificationForm component
    - Test form renders all fields with correct defaults
    - Test className prop applied to container
    - Test inline validation errors shown for invalid name/email
    - Test onSubmit called with correct GuestIdentity on valid submission
    - Test phone field is optional
    - _Requirements: 2.2, 2.3, 2.4, 2.6, 7.2, 7.4_

- [x] 11. Update React package exports
  - [x] 11.1 Update `packages/react/src/index.ts` to export new components and types
    - Export `GuestIdentificationForm` component
    - Export `GuestIdentificationFormProps` interface
    - Export updated `UseCustomerChatReturn` with guest fields
    - _Requirements: 6.2_

- [x] 12. Wire guest flow end-to-end
  - [x] 12.1 Integrate guest form with useCustomerChat hook in a cohesive flow
    - Ensure `identifyGuest` in the hook calls `client.setGuestIdentity()` internally
    - Ensure `onGuestIdentified` callback from `CustomerChatOptions` is invoked after identification
    - Ensure `guestForm.onSubmit` config callback is invoked after successful submission
    - Verify metadata (name, email) is included in subsequent `customerChat` API calls
    - _Requirements: 5.1, 5.2, 5.3, 6.4, 7.3_

  - [ ]* 12.2 Write integration tests for the full guest identification flow
    - Test: form display → submission → chat message sent with correct metadata
    - Test: returning visitor → identity loaded from storage → chat works immediately
    - Test: network error after identification → identity retained, no re-show of form
    - _Requirements: 1.3, 3.3, 5.1, 5.2, 5.3_

- [x] 13. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- The implementation uses TypeScript throughout, matching the existing codebase
- `fast-check` is already available in devDependencies for property-based tests
- Vitest is the test runner for this project

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1", "3.1"] },
    { "id": 2, "tasks": ["2.2", "3.2", "3.3", "4.1"] },
    { "id": 3, "tasks": ["4.2", "4.3"] },
    { "id": 4, "tasks": ["6.1", "7.1"] },
    { "id": 5, "tasks": ["6.2", "6.3", "6.4"] },
    { "id": 6, "tasks": ["9.1"] },
    { "id": 7, "tasks": ["9.2", "10.1"] },
    { "id": 8, "tasks": ["10.2", "11.1"] },
    { "id": 9, "tasks": ["12.1"] },
    { "id": 10, "tasks": ["12.2"] }
  ]
}
```
