# Requirements Document

## Introduction

The `<SyncAgentCustomerChat>` component is a pre-built, styled React component for the customer agent pipeline in the `@syncagent/react` package. It provides a complete chat widget that handles guest identification, real-time messaging, escalation to human agents, satisfaction rating, and theming — all as a single drop-in component. This mirrors the existing `<SyncAgentChat>` component pattern (used for the database agent) but targets the customer support use case via `client.customerChat()`.

## Glossary

- **Customer_Chat_Component**: The `<SyncAgentCustomerChat>` React component that renders a complete customer support chat UI
- **Guest_Form**: The identification form shown to anonymous visitors (no `externalUserId`) before they can start chatting, collecting name, email, and optionally phone
- **Escalation_State**: The state when a conversation has been handed off from the AI agent to a human support agent
- **Satisfaction_Rating**: A 1–5 star rating widget shown after a conversation is resolved, allowing the end-user to rate their experience
- **Pusher_Channel**: A real-time WebSocket channel (via Pusher) used to deliver messages from human agents to the end-user during escalated conversations
- **Accent_Color**: The primary brand color used throughout the component for buttons, highlights, and interactive elements
- **Server_Config**: A configuration object created on the server side (via `createCustomerServerConfig()`) and passed as a prop, keeping API keys out of client bundles
- **Chat_Panel**: The main message area of the component displaying the conversation thread
- **Message_Input**: The text input area where end-users type and submit messages

## Requirements

### Requirement 1: Component Rendering and Modes

**User Story:** As a developer, I want to embed a customer chat widget with a single component tag, so that I can add customer support to my app without building custom UI.

#### Acceptance Criteria

1. THE Customer_Chat_Component SHALL render a chat UI containing a header area displaying the configured title and subtitle, a Chat_Panel displaying conversation messages, and a Message_Input area with a text field and a send button
2. WHEN the `mode` prop is set to "floating", THE Customer_Chat_Component SHALL render as a fixed-position widget with a toggle button at the specified viewport corner, where clicking the toggle button alternates the Chat_Panel between visible (open) and hidden (closed) states
3. WHEN the `mode` prop is set to "inline", THE Customer_Chat_Component SHALL render as a block-level element that fills 100% of its parent container's width and height
4. WHEN no `mode` prop is provided, THE Customer_Chat_Component SHALL default to "floating" mode
5. WHEN the `position` prop is set to "bottom-right" or "bottom-left", THE Customer_Chat_Component SHALL position the floating widget toggle button and Chat_Panel at the specified bottom corner of the viewport
6. WHEN the `defaultOpen` prop is true and mode is "floating", THE Customer_Chat_Component SHALL render the Chat_Panel in the open (visible) state on initial mount without requiring a toggle button click
7. IF the `mode` prop is set to "inline", THEN THE Customer_Chat_Component SHALL ignore the `position` and `defaultOpen` props and render the Chat_Panel as always visible within the parent container

### Requirement 2: Guest Identification Flow

**User Story:** As a developer, I want the component to automatically show a guest form when no user ID is provided, so that anonymous visitors can identify themselves before chatting.

#### Acceptance Criteria

1. WHEN no `externalUserId` prop is provided and no stored guest identity exists, THE Customer_Chat_Component SHALL display the Guest_Form containing a required name field, a required email field, and an optional phone field before showing the Chat_Panel
2. WHEN the guest submits form data where the name contains at least one non-whitespace character and the email matches the pattern `local@domain.tld`, THE Customer_Chat_Component SHALL hide the Guest_Form and display the Chat_Panel within 300 milliseconds
3. IF the guest submits form data where the name is empty or contains only whitespace, or the email does not match the pattern `local@domain.tld`, THEN THE Customer_Chat_Component SHALL display an inline validation error message adjacent to each invalid field without hiding the Guest_Form
4. WHEN an `externalUserId` prop is provided, THE Customer_Chat_Component SHALL skip the Guest_Form and render the Chat_Panel on initial mount without displaying any intermediate UI state
5. WHEN a stored guest identity exists in local storage under the `syncagent_guest_identity` key, THE Customer_Chat_Component SHALL skip the Guest_Form and render the Chat_Panel on initial mount without displaying any intermediate UI state
6. IF the stored guest identity in local storage is corrupted or unparseable, THEN THE Customer_Chat_Component SHALL clear the invalid entry and display the Guest_Form
7. WHERE the `guestForm` prop is provided, THE Customer_Chat_Component SHALL use the custom title, subtitle, placeholder, and button text values from the configuration
8. WHERE the `guestForm` prop is not provided, THE Customer_Chat_Component SHALL display default text values of "Welcome" for the title, "Please introduce yourself to get started" for the subtitle, and "Start Chat" for the submit button
9. WHILE the Guest_Form is displayed, THE Customer_Chat_Component SHALL prevent sending chat messages to the Chat_Panel

### Requirement 3: Message Sending and Display

**User Story:** As an end-user, I want to send messages and see AI responses in a chat interface, so that I can get customer support.

#### Acceptance Criteria

1. WHEN the end-user submits a non-empty message via the Message_Input, THE Customer_Chat_Component SHALL display the user message in the Chat_Panel in chronological order and send it to the customer chat API
2. WHEN the API returns a response, THE Customer_Chat_Component SHALL display the assistant message in the Chat_Panel immediately below the corresponding user message in chronological order
3. WHILE a message is being processed, THE Customer_Chat_Component SHALL display a loading indicator in the Chat_Panel below the last user message
4. WHILE a message is being processed, THE Customer_Chat_Component SHALL disable the Message_Input submit action to prevent duplicate submissions
5. IF the API returns an error, THEN THE Customer_Chat_Component SHALL display an error message indicating the failure reason to the end-user, preserve all previously displayed messages in the Chat_Panel, and keep the Message_Input enabled for retry
6. WHEN a `welcomeMessage` prop is provided, THE Customer_Chat_Component SHALL display it as the first message in the Chat_Panel before any user interaction
7. WHEN the API returns a `welcomeMessage` in the first response and no `welcomeMessage` prop was provided, THE Customer_Chat_Component SHALL display it at the top of the Chat_Panel
8. IF the end-user submits an empty or whitespace-only message, THEN THE Customer_Chat_Component SHALL not send the message to the API and SHALL keep the Message_Input unchanged
9. IF both a `welcomeMessage` prop and an API-returned `welcomeMessage` are present, THEN THE Customer_Chat_Component SHALL display only the prop-provided `welcomeMessage` and discard the API-returned one

### Requirement 4: Escalation to Human Agent

**User Story:** As an end-user, I want to see when my conversation is handed off to a human agent, so that I know a real person is helping me.

#### Acceptance Criteria

1. WHEN the conversation is escalated to a human agent, THE Customer_Chat_Component SHALL display a system message in the Chat_Panel indicating the conversation has been transferred to a human agent
2. WHILE the conversation is in Escalation_State, THE Customer_Chat_Component SHALL display a persistent status banner above the Message_Input indicating a human agent is assisting
3. WHEN the conversation transitions from Escalation_State to resolved status, THE Customer_Chat_Component SHALL remove the status banner from the Chat_Panel
4. WHEN escalation occurs and the `onEscalated` callback prop is provided, THE Customer_Chat_Component SHALL invoke the `onEscalated` callback exactly once per escalation event

### Requirement 5: Real-Time Human Agent Messages

**User Story:** As an end-user, I want to receive messages from human agents in real-time, so that I can have a live conversation with support staff.

#### Acceptance Criteria

1. WHEN the conversation is escalated and a `pusherKey` prop is provided, THE Customer_Chat_Component SHALL subscribe to the Pusher_Channel for the active conversation using the `pusherKey` and optional `pusherCluster` prop for connection configuration
2. WHEN a message is received on the Pusher_Channel, THE Customer_Chat_Component SHALL append it to the Chat_Panel as an agent message in chronological order based on the message timestamp, ignoring any message whose ID already exists in the Chat_Panel
3. WHEN the component unmounts or the conversation transitions to "resolved" or "closed" status, THE Customer_Chat_Component SHALL unsubscribe from the Pusher_Channel and close the connection
4. IF the Pusher connection fails or disconnects, THEN THE Customer_Chat_Component SHALL fall back to polling the API for new messages every 5 seconds until the Pusher connection is re-established or the conversation ends
5. WHEN the Pusher connection transitions from disconnected to connected while polling is active, THE Customer_Chat_Component SHALL stop polling and resume receiving messages via the Pusher_Channel

### Requirement 6: Satisfaction Rating

**User Story:** As an end-user, I want to rate my support experience after resolution, so that the support team can improve their service.

#### Acceptance Criteria

1. WHEN the conversation status changes to resolved or closed, THE Customer_Chat_Component SHALL display the Satisfaction_Rating widget in the Chat_Panel within 1 second of receiving the resolution event
2. WHEN the end-user selects an integer rating from 1 to 5, THE Customer_Chat_Component SHALL submit the rating via the `rateConversation` API method
3. WHEN the rating is successfully submitted, THE Customer_Chat_Component SHALL display a text confirmation indicating the rating was recorded and SHALL disable the rating controls to prevent further changes for that conversation
4. IF the rating submission fails due to a network error or server error, THEN THE Customer_Chat_Component SHALL display an inline error message indicating the submission failed and SHALL keep the rating controls enabled so the end-user can retry
5. IF the end-user selects a value outside the 1–5 integer range, THEN THE Customer_Chat_Component SHALL not submit the request and SHALL keep the current rating selection unchanged

### Requirement 7: Theming and Styling

**User Story:** As a developer, I want to customize the look and feel of the chat widget to match my brand, so that it integrates seamlessly with my application.

#### Acceptance Criteria

1. WHEN an `accentColor` prop is provided as a valid CSS color string (hex, rgb, or hsl), THE Customer_Chat_Component SHALL use it as the primary color for buttons, send button, user message bubbles, suggestion chips, and focus outlines
2. IF an `accentColor` prop is not provided or contains an invalid color value, THEN THE Customer_Chat_Component SHALL fall back to a default accent color
3. IF the `darkMode` prop is set to true, THEN THE Customer_Chat_Component SHALL render backgrounds, text, and borders using a dark color scheme where background colors are dark (e.g., below #333) and text colors are light (e.g., above #CCC) to maintain a minimum 4.5:1 contrast ratio for text
4. IF both `darkMode` and `accentColor` props are provided, THEN THE Customer_Chat_Component SHALL apply the accent color for interactive elements while using the dark color scheme for backgrounds and text
5. WHEN a `className` prop is provided, THE Customer_Chat_Component SHALL apply it to the root container element, allowing the developer's class to override default styles via CSS specificity
6. WHEN a `style` prop is provided as a CSSProperties object, THE Customer_Chat_Component SHALL merge it onto the root container element with the developer-provided styles taking precedence over default inline styles
7. THE Customer_Chat_Component SHALL use CSS-in-JS inline styles by default so that no external stylesheet is required and no styles leak to or from the host application

### Requirement 8: Server Config Pattern for Next.js

**User Story:** As a Next.js developer, I want to create the component config on the server side, so that my API keys stay out of the client bundle.

#### Acceptance Criteria

1. WHEN a `config` prop containing a `SyncAgentConfig` object is provided, THE Customer_Chat_Component SHALL use it to instantiate the internal client
2. THE Customer_Chat_Component SHALL accept a config created by `createCustomerServerConfig()` from the `@syncagent/nextjs/server` module and render a functional chat session without errors
3. IF no `config` prop is provided and `apiKey` or `connectionString` individual props are missing, THEN THE Customer_Chat_Component SHALL display an error message indicating which required prop is absent and SHALL NOT attempt to connect
4. WHEN both a `config` prop and individual props are provided, THE Customer_Chat_Component SHALL use the `config` prop and ignore individual props
5. WHEN the `config` prop is created via `createCustomerServerConfig()` in a Server Component and passed to the Customer_Chat_Component, THE Customer_Chat_Component SHALL operate without the `apiKey` or `connectionString` values appearing in the client-side JavaScript bundle served to the browser

### Requirement 9: Component API and Props

**User Story:** As a developer, I want a clear and consistent prop interface, so that I can configure the component predictably.

#### Acceptance Criteria

1. THE Customer_Chat_Component SHALL accept a required `apiKey` prop of type string for API authentication
2. THE Customer_Chat_Component SHALL accept a required `connectionString` prop of type string for database connection
3. IF the `apiKey` prop is empty or not provided, THEN THE Customer_Chat_Component SHALL throw an error indicating that apiKey is required
4. IF the `connectionString` prop is empty or not provided, THEN THE Customer_Chat_Component SHALL throw an error indicating that connectionString is required
5. THE Customer_Chat_Component SHALL accept an optional `externalUserId` prop of type string to identify authenticated users
6. THE Customer_Chat_Component SHALL accept an optional `title` prop of type string with a maximum length of 100 characters to customize the header text
7. THE Customer_Chat_Component SHALL accept an optional `subtitle` prop of type string with a maximum length of 200 characters to customize the header description
8. THE Customer_Chat_Component SHALL accept an optional `placeholder` prop of type string with a maximum length of 150 characters to customize the Message_Input placeholder text
9. THE Customer_Chat_Component SHALL accept an optional `onEscalated` callback prop of type `() => void` invoked with no arguments when escalation to a human agent occurs
10. THE Customer_Chat_Component SHALL accept an optional `onResolved` callback prop of type `(conversationId: string) => void` invoked with the conversation ID when the conversation is resolved
11. THE Customer_Chat_Component SHALL accept an optional `onGuestIdentified` callback prop of type `(identity: GuestIdentity) => void` invoked with the guest identity object containing name, email, phone, and guestId after guest form submission
12. THE Customer_Chat_Component SHALL accept an optional `metadata` prop of type `Record<string, any>` to attach custom data to conversations

### Requirement 10: Accessibility

**User Story:** As a developer, I want the chat component to be accessible, so that all users including those using assistive technologies can interact with it.

#### Acceptance Criteria

1. THE Customer_Chat_Component SHALL use semantic HTML elements including a region role for the chat container, a log role for the Chat_Panel, and a form role for the Message_Input area, with ARIA labels identifying each region
2. THE Customer_Chat_Component SHALL support keyboard navigation where Tab moves focus through interactive elements in document order, Enter or Space activates buttons and submits the Message_Input, and arrow keys navigate between rating stars in the Satisfaction_Rating widget
3. WHEN a new message appears in the Chat_Panel, THE Customer_Chat_Component SHALL announce it to screen readers using an ARIA live region with politeness set to "polite"
4. THE Customer_Chat_Component SHALL provide visible focus indicators on all interactive elements with a minimum outline width of 2px and a contrast ratio of at least 3:1 against adjacent colors
5. THE Customer_Chat_Component SHALL maintain a minimum contrast ratio of 4.5:1 for text content against its background
6. WHEN the view transitions from the Guest_Form to the Chat_Panel, THE Customer_Chat_Component SHALL move focus to the Message_Input element within 100ms of the transition completing

### Requirement 11: Package Export and Integration

**User Story:** As a developer, I want to import the component from the existing packages, so that I do not need additional dependencies.

#### Acceptance Criteria

1. THE Customer_Chat_Component SHALL be available as a named export from the `@syncagent/react` package, along with its props type definition
2. THE Customer_Chat_Component SHALL be re-exported as a named export from the `@syncagent/nextjs` package, along with its props type definition
3. THE Customer_Chat_Component SHALL delegate all chat state management (messages, loading state, conversation tracking, escalation, and resolution) to the existing `useCustomerChat` hook
4. IF the user has not been identified (no `externalUserId` provided and no stored guest identity exists), THEN THE Customer_Chat_Component SHALL render the existing `GuestIdentificationForm` component instead of the chat interface
5. WHEN rendered inside an existing `<SyncAgentProvider>` context without a `config` prop, THE Customer_Chat_Component SHALL obtain its client instance from the provider context and function without requiring a `config` prop
6. IF the Customer_Chat_Component is rendered without a `config` prop and outside of a `<SyncAgentProvider>` context, THEN THE Customer_Chat_Component SHALL throw an error indicating that either a `config` prop or a `<SyncAgentProvider>` wrapper is required
