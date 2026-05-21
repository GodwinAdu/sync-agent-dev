# Requirements Document

## Introduction

This feature adds a guest identification flow to the SyncAgent customer chat SDK. When developers use customer chat without providing an `externalUserId`, the SDK intercepts the chat initialization and presents a professional identification form to collect the visitor's name, email, and optionally phone number. The collected information is persisted in localStorage so returning visitors are recognized automatically on subsequent visits. This enables developers to deploy customer chat on unauthenticated websites without requiring a user management system.

## Glossary

- **SDK**: The SyncAgent client library (JS, React, Vue, Angular, Next.js packages)
- **Guest_Identification_Form**: A professional UI form displayed to anonymous visitors before chat begins, collecting name, email, and optionally phone number
- **Guest_Identity**: The stored object containing a visitor's name, email, optional phone number, and a generated guest identifier
- **LocalStorage_Manager**: The module responsible for reading, writing, and validating guest identity data in the browser's localStorage
- **Guest_Identifier**: A unique string generated from the guest's email to serve as the `externalUserId` for the customer chat session
- **Customer_Chat_Module**: The existing SDK module that handles customer agent conversations (customerChat method and related hooks)

## Requirements

### Requirement 1: Guest Detection

**User Story:** As a developer, I want the SDK to automatically detect when no externalUserId is configured, so that the guest identification flow activates without additional setup.

#### Acceptance Criteria

1. WHEN a SyncAgentClient is instantiated with `customerMode: true` and no `externalUserId`, THE Customer_Chat_Module SHALL activate the guest identification flow instead of throwing an error
2. WHEN a SyncAgentClient is instantiated with a valid `externalUserId`, THE Customer_Chat_Module SHALL bypass the guest identification flow and operate normally
3. WHEN the LocalStorage_Manager finds a previously stored Guest_Identity, THE Customer_Chat_Module SHALL use the stored Guest_Identifier as the `externalUserId` without showing the Guest_Identification_Form

### Requirement 2: Guest Identification Form Display

**User Story:** As a website visitor, I want to see a professional identification form before chatting, so that the support agent knows who I am.

#### Acceptance Criteria

1. WHEN the guest identification flow is active and no stored Guest_Identity exists, THE SDK SHALL display the Guest_Identification_Form before allowing chat messages
2. THE Guest_Identification_Form SHALL collect a name field (required), an email field (required), and a phone number field (optional)
3. THE Guest_Identification_Form SHALL validate that the name field contains at least one non-whitespace character
4. THE Guest_Identification_Form SHALL validate that the email field contains a valid email format (local@domain.tld)
5. IF the phone number field is provided, THEN THE Guest_Identification_Form SHALL accept it without format validation
6. THE Guest_Identification_Form SHALL display inline validation errors adjacent to the invalid field when the visitor attempts to submit with invalid data
7. WHILE the Guest_Identification_Form is displayed, THE Customer_Chat_Module SHALL prevent sending chat messages

### Requirement 3: Guest Identity Persistence

**User Story:** As a returning visitor, I want the system to remember my identity from a previous visit, so that I do not have to re-enter my information every time.

#### Acceptance Criteria

1. WHEN the visitor submits the Guest_Identification_Form with valid data, THE LocalStorage_Manager SHALL store the Guest_Identity object in localStorage under a namespaced key
2. THE LocalStorage_Manager SHALL store the Guest_Identity as a JSON object containing name, email, phone (or null), and a deterministic Guest_Identifier derived from the email
3. WHEN the SDK initializes and a stored Guest_Identity exists in localStorage, THE LocalStorage_Manager SHALL retrieve and parse the stored data
4. IF the stored Guest_Identity data is corrupted or unparseable, THEN THE LocalStorage_Manager SHALL clear the invalid entry and activate the Guest_Identification_Form
5. IF localStorage is unavailable (private browsing or storage quota exceeded), THEN THE SDK SHALL fall back to session-only memory storage and display the Guest_Identification_Form on each page load

### Requirement 4: Guest Identifier Generation

**User Story:** As a developer, I want a consistent identifier generated from the guest's email, so that the same visitor is recognized across sessions and conversations are linked.

#### Acceptance Criteria

1. THE SDK SHALL generate the Guest_Identifier by applying a deterministic hash to the guest's lowercase-trimmed email address
2. THE Guest_Identifier SHALL be prefixed with `guest_` to distinguish guest users from authenticated users
3. FOR ALL valid email strings, generating the Guest_Identifier twice with the same email SHALL produce the same result (deterministic property)
4. WHEN the Guest_Identifier is generated, THE SDK SHALL pass it to the Customer_Chat_Module as the `externalUserId` for all subsequent API calls

### Requirement 5: Form Submission and Chat Transition

**User Story:** As a website visitor, I want a smooth transition from the identification form to the chat interface, so that the experience feels seamless and professional.

#### Acceptance Criteria

1. WHEN the visitor submits the Guest_Identification_Form with valid data, THE SDK SHALL hide the form and display the chat interface within 300 milliseconds
2. WHEN the form is submitted, THE SDK SHALL include the guest's name and email in the conversation metadata sent to the customer chat API
3. IF a network error occurs during the first chat message after identification, THEN THE SDK SHALL retain the stored Guest_Identity and allow retry without re-showing the form

### Requirement 6: Framework Integration

**User Story:** As a developer using React, Vue, Angular, or Next.js, I want the guest identification flow to integrate with my framework's SDK package, so that I can use it with framework-native patterns.

#### Acceptance Criteria

1. THE React package SHALL expose a `guestIdentity` state and `isIdentified` boolean from the `useCustomerChat` hook when no `externalUserId` is configured
2. THE React package SHALL expose a `GuestIdentificationForm` component that handles the identification flow with customizable styling via className props
3. WHEN the `useCustomerChat` hook detects a stored Guest_Identity, THE hook SHALL automatically set `isIdentified` to true and populate `guestIdentity` state
4. THE JS package SHALL expose a `getGuestIdentity()` method and an `onGuestIdentified` callback in the CustomerChatOptions for non-framework usage

### Requirement 7: Customization Options

**User Story:** As a developer, I want to customize the appearance and behavior of the guest identification form, so that it matches my website's branding.

#### Acceptance Criteria

1. THE SDK SHALL accept a `guestForm` configuration object in the SyncAgentConfig with optional properties for title text, subtitle text, submit button text, and placeholder strings
2. WHERE the `guestForm.className` option is provided, THE Guest_Identification_Form SHALL apply the custom CSS class to the form container element
3. WHERE the `guestForm.onSubmit` callback is provided, THE SDK SHALL call the callback with the Guest_Identity data after successful form submission
4. THE Guest_Identification_Form SHALL use sensible default text values when no customization is provided (title: "Welcome", subtitle: "Please introduce yourself to get started", button: "Start Chat")
