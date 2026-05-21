# Requirements Document

## Introduction

This feature extends the guest identification flow — already implemented in the JS core and React packages — to the Vue, Angular, and Next.js SDK packages, and adds comprehensive documentation across all package READMEs and the main docs page. The Vue package receives both a composable extension and a pre-built SFC component. The Angular package receives a service-only extension with signals and observables. The Next.js package re-exports the React guest components and types. A dedicated "Guest Identification" section is added to the documentation page with framework-specific examples and API reference tables.

## Glossary

- **Vue_Composable**: The `useCustomerChat` composable function in the `@syncagent/vue` package that provides reactive state and methods for customer chat
- **GuestIdentificationForm_SFC**: A Vue Single File Component (`.vue`) that renders the guest identification form with reactive validation and emits the completed identity
- **CustomerChatService**: The Angular `@Injectable()` service in `@syncagent/angular` that manages customer chat state via Angular signals and RxJS observables
- **Guest_Identity**: The stored object containing name, email, optional phone, and a deterministic `guest_`-prefixed identifier derived from the email
- **Docs_Page**: The documentation page at `app/docs/page.tsx` that provides SDK usage guides and API references
- **Next.js_Package**: The `@syncagent/nextjs` package that re-exports React SDK components with Next.js-specific server utilities
- **JS_Core**: The `@syncagent/js` package containing all guest identification primitives (validation, storage, identifier generation, error class)

## Requirements

### Requirement 1: Vue Composable Guest Fields

**User Story:** As a Vue developer, I want the `useCustomerChat` composable to expose guest identification state and methods, so that I can build guest flows using Vue reactive patterns.

#### Acceptance Criteria

1. WHEN `useCustomerChat` is called without an `externalUserId` option, THE Vue_Composable SHALL expose an `isIdentified` ref initialized to `false` (or `true` if a stored Guest_Identity exists)
2. WHEN `useCustomerChat` is called without an `externalUserId` option, THE Vue_Composable SHALL expose a `guestIdentity` ref initialized to the stored Guest_Identity or `null`
3. THE Vue_Composable SHALL expose an `identifyGuest` method that accepts an object with name (string), email (string), and optional phone (string)
4. WHEN `identifyGuest` is called with valid data, THE Vue_Composable SHALL validate the input using the JS_Core `validateGuestForm` function, generate a guest identifier, persist the identity via the client, set `isIdentified` to `true`, and populate `guestIdentity`
5. IF `identifyGuest` is called with invalid data, THEN THE Vue_Composable SHALL set the `error` ref with a descriptive validation error message
6. WHILE `isIdentified` is `false`, THE Vue_Composable SHALL prevent `sendMessage` from executing and set the `error` ref to a `GuestIdentificationRequiredError`
7. WHEN an `externalUserId` is provided in options, THE Vue_Composable SHALL set `isIdentified` to `true` and skip the guest identification flow
8. WHEN `useCustomerChat` is called with an `onGuestIdentified` callback in options, THE Vue_Composable SHALL invoke the callback after successful guest identification

### Requirement 2: Vue GuestIdentificationForm SFC Component

**User Story:** As a Vue developer, I want a pre-built form component for guest identification, so that I can drop it into my template without building the form from scratch.

#### Acceptance Criteria

1. THE GuestIdentificationForm_SFC SHALL render a form with a required name input, a required email input, and an optional phone input
2. THE GuestIdentificationForm_SFC SHALL accept a `config` prop of type `GuestFormConfig` for customizing title, subtitle, submit button text, and placeholder strings
3. THE GuestIdentificationForm_SFC SHALL accept a `className` prop that applies a custom CSS class to the form container element
4. WHEN the form is submitted with valid data, THE GuestIdentificationForm_SFC SHALL emit a `submit` event with the complete Guest_Identity object (including generated guestId)
5. WHEN the form is submitted with invalid data, THE GuestIdentificationForm_SFC SHALL display inline validation errors adjacent to the invalid fields using the JS_Core `validateGuestForm` function
6. THE GuestIdentificationForm_SFC SHALL use the same default text values as the React component (title: "Welcome", subtitle: "Please introduce yourself to get started", button: "Start Chat")
7. THE GuestIdentificationForm_SFC SHALL include appropriate ARIA attributes for accessibility (aria-label on form, aria-invalid on invalid inputs, aria-describedby linking inputs to error messages)

### Requirement 3: Angular Service Guest Identification Extension

**User Story:** As an Angular developer, I want the `CustomerChatService` to expose guest identification state as signals and observables, so that I can integrate the guest flow using Angular-native reactive patterns.

#### Acceptance Criteria

1. THE CustomerChatService SHALL expose an `isIdentified` signal initialized to `false` (or `true` if a stored Guest_Identity exists or `externalUserId` is configured)
2. THE CustomerChatService SHALL expose a `guestIdentity` signal initialized to the stored Guest_Identity or `null`
3. THE CustomerChatService SHALL expose an `isIdentified$` observable that emits the current identification state
4. THE CustomerChatService SHALL expose a `guestIdentified$` observable that emits the Guest_Identity when identification completes
5. THE CustomerChatService SHALL expose an `identifyGuest` method that accepts an object with name (string), email (string), and optional phone (string)
6. WHEN `identifyGuest` is called with valid data, THE CustomerChatService SHALL validate input, generate a guest identifier, persist the identity, update the `isIdentified` signal to `true`, populate the `guestIdentity` signal, and emit on `guestIdentified$`
7. IF `identifyGuest` is called with invalid data, THEN THE CustomerChatService SHALL set the `error` signal with a descriptive validation error and emit on `error$`
8. WHILE `isIdentified` is `false`, THE CustomerChatService SHALL prevent `sendMessage` from executing and set the `error` signal to a `GuestIdentificationRequiredError`

### Requirement 4: Next.js Package Guest Re-exports

**User Story:** As a Next.js developer, I want to import the GuestIdentificationForm and guest-related types directly from `@syncagent/nextjs`, so that I do not need to add `@syncagent/react` as a separate dependency.

#### Acceptance Criteria

1. THE Next.js_Package SHALL re-export the `GuestIdentificationForm` component from `@syncagent/react`
2. THE Next.js_Package SHALL re-export the `GuestIdentificationFormProps` type from `@syncagent/react`
3. THE Next.js_Package SHALL re-export the `GuestIdentity`, `GuestFormConfig`, and `FieldValidationResult` types from `@syncagent/js`
4. THE Next.js_Package SHALL re-export the `GuestIdentificationRequiredError` class and `validateGuestForm`, `validateName`, `validateEmail`, and `generateGuestIdentifier` utility functions from `@syncagent/js`

### Requirement 5: Documentation Page Guest Identification Section

**User Story:** As a developer evaluating SyncAgent, I want a dedicated documentation section explaining the guest identification flow with code examples for each framework, so that I can understand how to implement it in my stack.

#### Acceptance Criteria

1. THE Docs_Page SHALL include a top-level "Guest Identification" section accessible via the sidebar navigation
2. THE Docs_Page guest section SHALL contain an overview explaining the purpose of guest identification and when the flow activates (no externalUserId configured)
3. THE Docs_Page guest section SHALL contain a code example demonstrating guest identification usage with the JS core SDK
4. THE Docs_Page guest section SHALL contain a code example demonstrating guest identification usage with the React hook and GuestIdentificationForm component
5. THE Docs_Page guest section SHALL contain a code example demonstrating guest identification usage with the Vue composable and GuestIdentificationForm SFC
6. THE Docs_Page guest section SHALL contain a code example demonstrating guest identification usage with the Angular CustomerChatService
7. THE Docs_Page guest section SHALL contain a code example demonstrating guest identification usage with the Next.js package
8. THE Docs_Page guest section SHALL include an API reference table listing the guest-related properties and methods for each framework package
9. THE Docs_Page guest section SHALL explain the localStorage persistence behavior and returning visitor recognition

### Requirement 11: Documentation Page Conversation Flows Section

**User Story:** As a developer using SyncAgent's customer agent, I want a dedicated documentation section explaining conversation flows — including the REST API, data model, node types, and runtime behavior — so that I can create and manage scripted conversation paths programmatically.

#### Acceptance Criteria

1. THE Docs_Page SHALL include a top-level "Conversation Flows" section accessible via the sidebar navigation
2. THE Docs_Page flows section SHALL contain an overview explaining what conversation flows are, when they activate (trigger phrase matching), and how priority determines which flow is selected
3. THE Docs_Page flows section SHALL document the three node types: decision (presents options), response (sends a message and continues), and terminal (ends the flow with resolve or escalate action)
4. THE Docs_Page flows section SHALL include a data model reference showing the `IFlowNode` interface with all fields (id, type, content, options, terminalAction, isEntry)
5. THE Docs_Page flows section SHALL document the REST API endpoints: `GET /api/v1/flows` (list), `POST /api/v1/flows` (create), `PUT /api/v1/flows/:flowId` (update), `DELETE /api/v1/flows/:flowId` (delete)
6. THE Docs_Page flows section SHALL include request/response examples for each REST API endpoint
7. THE Docs_Page flows section SHALL document the validation rules: requires at least one trigger phrase, at least one decision node, at least one terminal node, no dead-end non-terminal nodes, no circular references
8. THE Docs_Page flows section SHALL explain how the customer agent runtime matches trigger phrases and enters a flow session, including the `flowActive` and `flowSession` fields in the `customerChat` response
9. THE Docs_Page flows section SHALL include a complete example showing how to create a multi-node flow (e.g., an order status check flow with decision → response → terminal nodes)

### Requirement 12: JS Package README Conversation Flows Section

**User Story:** As a developer using the JS SDK, I want to see documentation of the conversation flows response fields (`flowActive`, `flowSession`) in the README, so that I understand how to detect and handle active flows in my application.

#### Acceptance Criteria

1. THE JS package README SHALL include a "Conversation Flows" subsection within or after the Customer Agent Mode section
2. THE JS package README flows section SHALL document the `flowActive` boolean field in the `CustomerChatResult` response
3. THE JS package README flows section SHALL document the `flowSession` object (`{ flowId: string; currentNodeId: string }`) in the `CustomerChatResult` response
4. THE JS package README flows section SHALL include a code example showing how to detect an active flow and present options to the user based on the flow session state

### Requirement 6: JS Package README Update

**User Story:** As a developer reading the JS package README, I want to see documentation of the guest identification API, so that I can understand how to use it in vanilla JavaScript or TypeScript projects.

#### Acceptance Criteria

1. THE JS package README SHALL include a "Guest Identification" section documenting the `getGuestIdentity()`, `setGuestIdentity()`, and `getGuestFormConfig()` client methods
2. THE JS package README guest section SHALL include a code example showing how to use the `onGuestIdentified` callback in `CustomerChatOptions`
3. THE JS package README guest section SHALL document the exported utility functions: `validateName`, `validateEmail`, `validateGuestForm`, and `generateGuestIdentifier`
4. THE JS package README guest section SHALL document the `GuestIdentity`, `GuestFormConfig`, and `FieldValidationResult` types

### Requirement 7: React Package README Update

**User Story:** As a React developer reading the package README, I want to see documentation of the guest identification hook fields and form component, so that I can integrate the guest flow into my React application.

#### Acceptance Criteria

1. THE React package README SHALL include a "Guest Identification" section documenting the `isIdentified`, `guestIdentity`, and `identifyGuest` fields returned by `useCustomerChat`
2. THE React package README guest section SHALL include a code example showing the `GuestIdentificationForm` component with `onSubmit` and `config` props
3. THE React package README guest section SHALL include a code example showing manual guest identification using the `identifyGuest` method from the hook

### Requirement 8: Vue Package README Update

**User Story:** As a Vue developer reading the package README, I want to see documentation of the guest composable fields and the GuestIdentificationForm SFC, so that I can integrate the guest flow into my Vue application.

#### Acceptance Criteria

1. THE Vue package README SHALL include a "Guest Identification" section documenting the `isIdentified`, `guestIdentity`, and `identifyGuest` fields returned by `useCustomerChat`
2. THE Vue package README guest section SHALL include a code example showing the `GuestIdentificationForm` SFC with `@submit` event binding and `config` prop
3. THE Vue package README guest section SHALL include a code example showing manual guest identification using the `identifyGuest` method from the composable

### Requirement 9: Angular Package README Update

**User Story:** As an Angular developer reading the package README, I want to see documentation of the guest identification signals, observables, and method on the CustomerChatService, so that I can integrate the guest flow into my Angular application.

#### Acceptance Criteria

1. THE Angular package README SHALL include a "Guest Identification" section documenting the `isIdentified` signal, `guestIdentity` signal, `isIdentified$` observable, `guestIdentified$` observable, and `identifyGuest` method
2. THE Angular package README guest section SHALL include a code example showing template usage with the `isIdentified()` signal and calling `identifyGuest()` from a form submission
3. THE Angular package README guest section SHALL include a code example showing subscription to `guestIdentified$` for reactive handling

### Requirement 10: Next.js Package README Update

**User Story:** As a Next.js developer reading the package README, I want to see documentation of the guest identification re-exports, so that I know I can use the GuestIdentificationForm and guest utilities directly from `@syncagent/nextjs`.

#### Acceptance Criteria

1. THE Next.js package README SHALL include a "Guest Identification" section documenting that the GuestIdentificationForm component and guest utilities are available via re-export
2. THE Next.js package README guest section SHALL include a code example showing import and usage of `GuestIdentificationForm` from `@syncagent/nextjs`
3. THE Next.js package README guest section SHALL note that the component requires the `"use client"` directive in Next.js App Router
