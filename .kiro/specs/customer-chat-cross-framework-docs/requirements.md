# Requirements Document

## Introduction

This feature extends the pre-built `<SyncAgentCustomerChat>` component (currently React-only) to the Angular and Vue SDK packages, and provides comprehensive documentation for the customer chat component across all five SDK packages (`@syncagent/js`, `@syncagent/react`, `@syncagent/nextjs`, `@syncagent/angular`, `@syncagent/vue`). The Angular and Vue components must achieve feature parity with the React implementation: floating/inline modes, guest identification gate, messaging, escalation display, satisfaction rating, Pusher real-time messaging, theming (accent color + dark mode), and WCAG AA accessibility. The documentation must cover usage, configuration, props/inputs, theming, accessibility, and framework-specific examples for each package.

## Glossary

- **Customer_Chat_Component**: The pre-built UI component (`SyncAgentCustomerChatComponent` in Angular, `<SyncAgentCustomerChat>` in Vue/React/Next.js) that renders a complete customer support chat widget
- **Angular_Component**: The `SyncAgentCustomerChatComponent` Angular standalone component in the `@syncagent/angular` package
- **Vue_Component**: The `<SyncAgentCustomerChat>` Vue single-file component in the `@syncagent/vue` package
- **Theme_Engine**: The shared `computeTheme()` function that generates WCAG-compliant color tokens from an accent color and dark mode flag
- **Guest_Form**: The identification form shown to anonymous visitors before they can start chatting
- **Escalation_Banner**: A persistent status indicator displayed when the conversation is handed off to a human agent
- **Satisfaction_Rating**: A 1–5 star rating widget shown after conversation resolution
- **Pusher_Channel**: A real-time WebSocket channel used to deliver messages from human agents during escalated conversations
- **SDK_Documentation**: README and/or docs files within each package that describe usage, API surface, configuration, theming, accessibility, and examples
- **Chat_Panel**: The scrollable message area displaying the conversation thread
- **Message_Input**: The text input area where end-users type and submit messages

## Requirements

### Requirement 1: Angular Component — Rendering and Modes

**User Story:** As an Angular developer, I want a pre-built customer chat component that I can drop into my template, so that I can add customer support without building custom UI.

#### Acceptance Criteria

1. THE Angular_Component SHALL be a standalone Angular component exported from the `@syncagent/angular` package with the selector `syncagent-customer-chat`
2. WHEN the `mode` input is set to "floating", THE Angular_Component SHALL render as a fixed-position widget with a toggle button at the specified viewport corner, where clicking the toggle button alternates the Chat_Panel between visible and hidden states
3. WHEN the `mode` input is set to "inline", THE Angular_Component SHALL render as a block-level element that fills 100% of its parent container's width and height with the Chat_Panel always visible
4. WHEN no `mode` input is provided, THE Angular_Component SHALL default to "floating" mode
5. WHEN the `position` input is set to "bottom-right" or "bottom-left", THE Angular_Component SHALL position the floating widget at the specified bottom corner of the viewport
6. WHEN the `defaultOpen` input is true and mode is "floating", THE Angular_Component SHALL render the Chat_Panel in the open state on initial render without requiring a toggle button click
7. THE Angular_Component SHALL render a header area displaying the configured `title` and `subtitle` inputs, a Chat_Panel displaying conversation messages, and a Message_Input area with a text field and a send button

### Requirement 2: Angular Component — Guest Identification Flow

**User Story:** As an Angular developer, I want the component to handle guest identification automatically, so that anonymous visitors identify themselves before chatting.

#### Acceptance Criteria

1. WHEN no `externalUserId` input is provided and no stored guest identity exists, THE Angular_Component SHALL display the Guest_Form containing a required name field, a required email field, and an optional phone field before showing the Chat_Panel
2. WHEN the guest submits valid form data (name with at least one non-whitespace character and email matching `local@domain.tld`), THE Angular_Component SHALL hide the Guest_Form and display the Chat_Panel within 300 milliseconds
3. IF the guest submits invalid form data, THEN THE Angular_Component SHALL display inline validation error messages adjacent to each invalid field without hiding the Guest_Form
4. WHEN an `externalUserId` input is provided, THE Angular_Component SHALL skip the Guest_Form and render the Chat_Panel on initial render
5. WHEN a stored guest identity exists in local storage, THE Angular_Component SHALL skip the Guest_Form and render the Chat_Panel on initial render
6. WHERE the `guestForm` input is provided, THE Angular_Component SHALL use the custom title, subtitle, placeholder, and button text values from the configuration

### Requirement 3: Angular Component — Messaging, Escalation, and Rating

**User Story:** As an Angular developer, I want the component to handle the full conversation lifecycle including AI responses, escalation, real-time human agent messages, and satisfaction rating.

#### Acceptance Criteria

1. WHEN the end-user submits a non-empty message, THE Angular_Component SHALL display the user message in the Chat_Panel and send it to the customer chat API
2. WHEN the API returns a response, THE Angular_Component SHALL display the assistant message in the Chat_Panel in chronological order
3. WHILE a message is being processed, THE Angular_Component SHALL display a loading indicator and disable the Message_Input submit action
4. IF the API returns an error, THEN THE Angular_Component SHALL display an error message, preserve previously displayed messages, and keep the Message_Input enabled for retry
5. WHEN the conversation is escalated, THE Angular_Component SHALL display the Escalation_Banner above the Message_Input and emit the `escalated` output event
6. WHEN the conversation is resolved, THE Angular_Component SHALL remove the Escalation_Banner, display the Satisfaction_Rating widget, and emit the `resolved` output event with the conversation ID
7. WHEN a `pusherKey` input is provided and the conversation is escalated, THE Angular_Component SHALL subscribe to the Pusher_Channel and append real-time human agent messages to the Chat_Panel, deduplicating by message ID
8. WHEN the end-user submits a rating from 1 to 5, THE Angular_Component SHALL submit it via the API and disable the rating controls to prevent duplicate submissions

### Requirement 4: Angular Component — Theming and Accessibility

**User Story:** As an Angular developer, I want to customize the component's appearance and ensure it meets accessibility standards.

#### Acceptance Criteria

1. WHEN an `accentColor` input is provided as a valid CSS color string, THE Angular_Component SHALL use it as the primary color for buttons, user message bubbles, and focus outlines
2. WHEN the `darkMode` input is set to true, THE Angular_Component SHALL render using a dark color scheme maintaining a minimum 4.5:1 contrast ratio for text
3. THE Angular_Component SHALL use the shared Theme_Engine (`computeTheme()`) to generate all color tokens from the accent color and dark mode flag
4. THE Angular_Component SHALL use encapsulated styles (ViewEncapsulation.None with scoped CSS classes or inline styles) so that no styles leak to or from the host application
5. THE Angular_Component SHALL use semantic HTML with ARIA roles (region for the container, log for the Chat_Panel) and ARIA labels identifying each region
6. THE Angular_Component SHALL support keyboard navigation where Tab moves focus through interactive elements, Enter or Space activates buttons, and arrow keys navigate rating stars
7. WHEN a new message appears in the Chat_Panel, THE Angular_Component SHALL announce it to screen readers using an ARIA live region with politeness set to "polite"
8. THE Angular_Component SHALL provide visible focus indicators on all interactive elements with a minimum outline width of 2px and a contrast ratio of at least 3:1 against adjacent colors
9. WHEN the view transitions from the Guest_Form to the Chat_Panel, THE Angular_Component SHALL move focus to the Message_Input element within 100ms of the transition completing

### Requirement 5: Angular Component — API Surface and Integration

**User Story:** As an Angular developer, I want a clear input/output interface and flexible configuration options.

#### Acceptance Criteria

1. THE Angular_Component SHALL accept a `config` input of type `SyncAgentConfig` for providing a pre-built configuration object
2. THE Angular_Component SHALL accept `apiKey` and `connectionString` string inputs as an alternative to the `config` input
3. WHEN both a `config` input and individual `apiKey`/`connectionString` inputs are provided, THE Angular_Component SHALL use the `config` input and ignore individual inputs
4. IF no `config` input is provided and `apiKey` or `connectionString` inputs are missing, THEN THE Angular_Component SHALL throw an error indicating which required input is absent
5. THE Angular_Component SHALL expose output events: `escalated` (no payload), `resolved` (conversation ID string), and `guestIdentified` (GuestIdentity object)
6. THE Angular_Component SHALL accept optional inputs: `title` (string, max 100 chars), `subtitle` (string, max 200 chars), `placeholder` (string, max 150 chars), `welcomeMessage` (string), `metadata` (Record), `guestForm` (GuestFormConfig), `pusherKey` (string), `pusherCluster` (string)
7. THE Angular_Component SHALL delegate chat state management to the existing `CustomerChatService`
8. THE Angular_Component SHALL be exported from the `@syncagent/angular` package barrel file alongside its type definitions

### Requirement 6: Vue Component — Rendering and Modes

**User Story:** As a Vue developer, I want a pre-built customer chat component that I can drop into my template, so that I can add customer support without building custom UI.

#### Acceptance Criteria

1. THE Vue_Component SHALL be a Vue single-file component exported from the `@syncagent/vue` package as `SyncAgentCustomerChat`
2. WHEN the `mode` prop is set to "floating", THE Vue_Component SHALL render as a fixed-position widget with a toggle button at the specified viewport corner, where clicking the toggle button alternates the Chat_Panel between visible and hidden states
3. WHEN the `mode` prop is set to "inline", THE Vue_Component SHALL render as a block-level element that fills 100% of its parent container's width and height with the Chat_Panel always visible
4. WHEN no `mode` prop is provided, THE Vue_Component SHALL default to "floating" mode
5. WHEN the `position` prop is set to "bottom-right" or "bottom-left", THE Vue_Component SHALL position the floating widget at the specified bottom corner of the viewport
6. WHEN the `defaultOpen` prop is true and mode is "floating", THE Vue_Component SHALL render the Chat_Panel in the open state on initial mount without requiring a toggle button click
7. THE Vue_Component SHALL render a header area displaying the configured `title` and `subtitle` props, a Chat_Panel displaying conversation messages, and a Message_Input area with a text field and a send button

### Requirement 7: Vue Component — Guest Identification Flow

**User Story:** As a Vue developer, I want the component to handle guest identification automatically, so that anonymous visitors identify themselves before chatting.

#### Acceptance Criteria

1. WHEN no `externalUserId` prop is provided and no stored guest identity exists, THE Vue_Component SHALL display the Guest_Form containing a required name field, a required email field, and an optional phone field before showing the Chat_Panel
2. WHEN the guest submits valid form data (name with at least one non-whitespace character and email matching `local@domain.tld`), THE Vue_Component SHALL hide the Guest_Form and display the Chat_Panel within 300 milliseconds
3. IF the guest submits invalid form data, THEN THE Vue_Component SHALL display inline validation error messages adjacent to each invalid field without hiding the Guest_Form
4. WHEN an `externalUserId` prop is provided, THE Vue_Component SHALL skip the Guest_Form and render the Chat_Panel on initial mount
5. WHEN a stored guest identity exists in local storage, THE Vue_Component SHALL skip the Guest_Form and render the Chat_Panel on initial mount
6. WHERE the `guestForm` prop is provided, THE Vue_Component SHALL use the custom title, subtitle, placeholder, and button text values from the configuration

### Requirement 8: Vue Component — Messaging, Escalation, and Rating

**User Story:** As a Vue developer, I want the component to handle the full conversation lifecycle including AI responses, escalation, real-time human agent messages, and satisfaction rating.

#### Acceptance Criteria

1. WHEN the end-user submits a non-empty message, THE Vue_Component SHALL display the user message in the Chat_Panel and send it to the customer chat API
2. WHEN the API returns a response, THE Vue_Component SHALL display the assistant message in the Chat_Panel in chronological order
3. WHILE a message is being processed, THE Vue_Component SHALL display a loading indicator and disable the Message_Input submit action
4. IF the API returns an error, THEN THE Vue_Component SHALL display an error message, preserve previously displayed messages, and keep the Message_Input enabled for retry
5. WHEN the conversation is escalated, THE Vue_Component SHALL display the Escalation_Banner above the Message_Input and emit the `escalated` event
6. WHEN the conversation is resolved, THE Vue_Component SHALL remove the Escalation_Banner, display the Satisfaction_Rating widget, and emit the `resolved` event with the conversation ID
7. WHEN a `pusherKey` prop is provided and the conversation is escalated, THE Vue_Component SHALL subscribe to the Pusher_Channel and append real-time human agent messages to the Chat_Panel, deduplicating by message ID
8. WHEN the end-user submits a rating from 1 to 5, THE Vue_Component SHALL submit it via the API and disable the rating controls to prevent duplicate submissions

### Requirement 9: Vue Component — Theming and Accessibility

**User Story:** As a Vue developer, I want to customize the component's appearance and ensure it meets accessibility standards.

#### Acceptance Criteria

1. WHEN an `accentColor` prop is provided as a valid CSS color string, THE Vue_Component SHALL use it as the primary color for buttons, user message bubbles, and focus outlines
2. WHEN the `darkMode` prop is set to true, THE Vue_Component SHALL render using a dark color scheme maintaining a minimum 4.5:1 contrast ratio for text
3. THE Vue_Component SHALL use the shared Theme_Engine (`computeTheme()`) to generate all color tokens from the accent color and dark mode flag
4. THE Vue_Component SHALL use scoped styles or inline styles so that no styles leak to or from the host application
5. THE Vue_Component SHALL use semantic HTML with ARIA roles (region for the container, log for the Chat_Panel) and ARIA labels identifying each region
6. THE Vue_Component SHALL support keyboard navigation where Tab moves focus through interactive elements, Enter or Space activates buttons, and arrow keys navigate rating stars
7. WHEN a new message appears in the Chat_Panel, THE Vue_Component SHALL announce it to screen readers using an ARIA live region with politeness set to "polite"
8. THE Vue_Component SHALL provide visible focus indicators on all interactive elements with a minimum outline width of 2px and a contrast ratio of at least 3:1 against adjacent colors
9. WHEN the view transitions from the Guest_Form to the Chat_Panel, THE Vue_Component SHALL move focus to the Message_Input element within 100ms of the transition completing

### Requirement 10: Vue Component — API Surface and Integration

**User Story:** As a Vue developer, I want a clear prop/emit interface and flexible configuration options.

#### Acceptance Criteria

1. THE Vue_Component SHALL accept a `config` prop of type `SyncAgentConfig` for providing a pre-built configuration object
2. THE Vue_Component SHALL accept `apiKey` and `connectionString` string props as an alternative to the `config` prop
3. WHEN both a `config` prop and individual `apiKey`/`connectionString` props are provided, THE Vue_Component SHALL use the `config` prop and ignore individual props
4. IF no `config` prop is provided and `apiKey` or `connectionString` props are missing, THEN THE Vue_Component SHALL throw an error indicating which required prop is absent
5. THE Vue_Component SHALL expose emits: `escalated` (no payload), `resolved` (conversation ID string), and `guest-identified` (GuestIdentity object)
6. THE Vue_Component SHALL accept optional props: `title` (string, max 100 chars), `subtitle` (string, max 200 chars), `placeholder` (string, max 150 chars), `welcomeMessage` (string), `metadata` (Record), `guestForm` (GuestFormConfig), `pusherKey` (string), `pusherCluster` (string)
7. THE Vue_Component SHALL delegate chat state management to the existing `useCustomerChat` composable
8. THE Vue_Component SHALL be exported from the `@syncagent/vue` package barrel file alongside its type definitions

### Requirement 11: Theme Engine Sharing

**User Story:** As a maintainer, I want the theme computation logic shared across all framework packages, so that theming behavior is consistent and changes propagate to all SDKs.

#### Acceptance Criteria

1. THE Theme_Engine (`computeTheme()` function and `ThemeColors` type) SHALL be exported from the `@syncagent/js` core package so that Angular and Vue packages can import it without depending on `@syncagent/react`
2. THE Angular_Component and Vue_Component SHALL import `computeTheme` from `@syncagent/js` to generate their color tokens
3. FOR ALL valid CSS color inputs (hex, rgb, hsl), THE Theme_Engine SHALL produce identical `ThemeColors` output regardless of which package imports it (round-trip consistency)
4. THE Theme_Engine SHALL ensure a minimum 4.5:1 contrast ratio for all text-on-background color pairs in the generated tokens
5. THE Theme_Engine SHALL ensure a minimum 3:1 contrast ratio for accent color against the background color

### Requirement 12: Documentation — JS Core Package

**User Story:** As a developer using the JS core package directly, I want documentation explaining the customer chat API surface, so that I can integrate customer support into any JavaScript application.

#### Acceptance Criteria

1. THE SDK_Documentation for `@syncagent/js` SHALL include a "Customer Chat" section documenting the `SyncAgentClient.customerChat()` method signature, parameters, and return type
2. THE SDK_Documentation for `@syncagent/js` SHALL include code examples showing how to initialize the client in customer mode, send messages, handle escalation callbacks, and rate conversations
3. THE SDK_Documentation for `@syncagent/js` SHALL document the guest identification API: `getGuestIdentity()`, `setGuestIdentity()`, `validateGuestForm()`, `generateGuestIdentifier()`, and the `GuestIdentity` type
4. THE SDK_Documentation for `@syncagent/js` SHALL document the `computeTheme()` function, its parameters (`accentColor`, `darkMode`), and the `ThemeColors` return type
5. THE SDK_Documentation for `@syncagent/js` SHALL document all exported TypeScript types relevant to customer chat: `CustomerChatResult`, `CustomerChatOptions`, `GuestIdentity`, `GuestFormConfig`, `FieldValidationResult`

### Requirement 13: Documentation — React Package

**User Story:** As a React developer, I want documentation explaining how to use the pre-built customer chat component and the underlying hook, so that I can integrate customer support quickly.

#### Acceptance Criteria

1. THE SDK_Documentation for `@syncagent/react` SHALL include a "Customer Chat Component" section documenting the `<SyncAgentCustomerChat>` component with a complete props table listing each prop name, type, default value, and description
2. THE SDK_Documentation for `@syncagent/react` SHALL include code examples for: basic usage with `apiKey`/`connectionString`, usage with `config` prop, floating mode, inline mode, dark mode with custom accent color, and custom guest form configuration
3. THE SDK_Documentation for `@syncagent/react` SHALL include a "useCustomerChat Hook" section documenting the hook's options, return values, and a code example showing custom UI built with the hook
4. THE SDK_Documentation for `@syncagent/react` SHALL include a "Theming" section explaining accent color customization, dark mode, and WCAG contrast guarantees
5. THE SDK_Documentation for `@syncagent/react` SHALL include an "Accessibility" section listing ARIA roles, keyboard navigation patterns, focus management behavior, and contrast requirements

### Requirement 14: Documentation — Next.js Package

**User Story:** As a Next.js developer, I want documentation explaining the server config pattern and how to use the customer chat component with App Router, so that my API keys stay secure.

#### Acceptance Criteria

1. THE SDK_Documentation for `@syncagent/nextjs` SHALL include a "Customer Chat" section documenting the server config pattern using `createCustomerServerConfig()` in a Server Component and passing the result to the client-side `<SyncAgentCustomerChat>` component
2. THE SDK_Documentation for `@syncagent/nextjs` SHALL include a complete code example showing a Server Component creating the config and a Client Component rendering the chat widget
3. THE SDK_Documentation for `@syncagent/nextjs` SHALL document environment variable usage (`SYNCAGENT_API_KEY`, `SYNCAGENT_CONNECTION_STRING`) with `createServerConfigFromEnv()`
4. THE SDK_Documentation for `@syncagent/nextjs` SHALL reference the React package documentation for the full props table, theming, and accessibility details rather than duplicating content

### Requirement 15: Documentation — Angular Package

**User Story:** As an Angular developer, I want documentation explaining how to use the pre-built customer chat component and the underlying service, so that I can integrate customer support quickly.

#### Acceptance Criteria

1. THE SDK_Documentation for `@syncagent/angular` SHALL include a "Customer Chat Component" section documenting the `<syncagent-customer-chat>` component with a complete inputs/outputs table listing each input name, type, default value, and description
2. THE SDK_Documentation for `@syncagent/angular` SHALL include code examples for: basic usage in a template with inputs, usage with a config object, floating mode, inline mode, dark mode with custom accent color, and handling output events
3. THE SDK_Documentation for `@syncagent/angular` SHALL include a "CustomerChatService" section documenting the service API for developers who want to build custom UI: `configure()`, `sendMessage()`, `rateConversation()`, `identifyGuest()`, signals, and observables
4. THE SDK_Documentation for `@syncagent/angular` SHALL include a "Theming" section explaining accent color customization, dark mode, and how to apply additional styles via host element classes
5. THE SDK_Documentation for `@syncagent/angular` SHALL include an "Accessibility" section listing ARIA roles, keyboard navigation patterns, focus management behavior, and contrast requirements

### Requirement 16: Documentation — Vue Package

**User Story:** As a Vue developer, I want documentation explaining how to use the pre-built customer chat component and the underlying composable, so that I can integrate customer support quickly.

#### Acceptance Criteria

1. THE SDK_Documentation for `@syncagent/vue` SHALL include a "Customer Chat Component" section documenting the `<SyncAgentCustomerChat>` component with a complete props/emits table listing each prop name, type, default value, and description
2. THE SDK_Documentation for `@syncagent/vue` SHALL include code examples for: basic usage in a template with props, usage with a config object, floating mode, inline mode, dark mode with custom accent color, and handling emitted events
3. THE SDK_Documentation for `@syncagent/vue` SHALL include a "useCustomerChat Composable" section documenting the composable's options, return values (refs and methods), and a code example showing custom UI built with the composable
4. THE SDK_Documentation for `@syncagent/vue` SHALL include a "Theming" section explaining accent color customization, dark mode, and how to apply additional styles via class/style props
5. THE SDK_Documentation for `@syncagent/vue` SHALL include an "Accessibility" section listing ARIA roles, keyboard navigation patterns, focus management behavior, and contrast requirements

### Requirement 17: Cross-Framework Consistency

**User Story:** As a developer evaluating SyncAgent, I want the customer chat component to behave identically across React, Angular, and Vue, so that I can switch frameworks without relearning the component.

#### Acceptance Criteria

1. THE Angular_Component and Vue_Component SHALL produce visually identical rendered output to the React Customer_Chat_Component when given the same configuration inputs (mode, position, accentColor, darkMode, title, subtitle)
2. THE Angular_Component and Vue_Component SHALL implement the same conversation lifecycle as the React implementation: guest gate, messaging, loading states, escalation banner, real-time Pusher messages, resolution, and satisfaction rating
3. THE Angular_Component and Vue_Component SHALL use the same default values as the React implementation: mode "floating", position "bottom-right", defaultOpen false, title "Customer Support", subtitle "How can we help you?", placeholder "Type your message...", accent color "#6366f1"
4. THE SDK_Documentation for all five packages SHALL use consistent terminology, section structure, and example patterns so that developers can transfer knowledge between frameworks
5. THE Angular_Component and Vue_Component SHALL implement the same Pusher real-time integration behavior: subscribe on escalation when pusherKey is provided, deduplicate by message ID, disconnect on resolution or unmount
