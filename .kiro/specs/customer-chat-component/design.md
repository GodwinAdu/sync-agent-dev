# Design Document: Customer Chat Component

## Overview

The `<SyncAgentCustomerChat>` component is a pre-built, fully-styled React component that provides a complete customer support chat widget for the `@syncagent/react` package. It mirrors the existing `<SyncAgentChat>` component pattern (used for the database agent) but targets the customer support pipeline via `client.customerChat()`.

The component handles the full lifecycle: guest identification (when no `externalUserId` is provided), real-time messaging with AI and human agents, escalation state display, satisfaction rating after resolution, and theming/customization — all as a single drop-in `<SyncAgentCustomerChat>` tag.

**Key Design Decisions:**

1. **Delegate state to `useCustomerChat` hook** — The component is a UI shell over the existing hook, keeping logic reusable for developers who want custom UIs.
2. **CSS-in-JS inline styles** — No external stylesheet required, no style leakage. Follows the same pattern as `<SyncAgentChat>`.
3. **Reuse `GuestIdentificationForm`** — The existing form component is rendered when identification is needed, avoiding duplication.
4. **Pusher for real-time** — During escalation, the component subscribes to Pusher channels for live human agent messages, with polling fallback.
5. **Server config pattern** — Supports `createCustomerServerConfig()` from `@syncagent/nextjs/server` to keep API keys out of client bundles.

## Architecture

```mermaid
flowchart TD
    A["<SyncAgentCustomerChat>"] --> B{config or Provider?}
    B -->|config prop| C[Create internal SyncAgentClient]
    B -->|Provider context| D[Use context client]
    C --> E[useCustomerChat hook]
    D --> E
    E --> F{isIdentified?}
    F -->|No| G[Render GuestIdentificationForm]
    F -->|Yes| H[Render Chat UI]
    G -->|onSubmit| I[identifyGuest → isIdentified=true]
    I --> H
    H --> J[Chat Panel + Messages]
    H --> K[Message Input]
    H --> L{isEscalated?}
    L -->|Yes| M[Escalation Banner + Pusher Subscription]
    L -->|No| N[Normal AI Chat]
    H --> O{isResolved?}
    O -->|Yes| P[Satisfaction Rating Widget]
```

```mermaid
flowchart LR
    subgraph "Component Modes"
        A[mode=floating] --> B[Fixed position toggle button]
        B --> C[Expandable chat panel]
        D[mode=inline] --> E[Block-level, fills parent]
    end
```

```mermaid
sequenceDiagram
    participant U as End User
    participant C as SyncAgentCustomerChat
    participant H as useCustomerChat Hook
    participant API as Customer Chat API
    participant P as Pusher Channel

    U->>C: Opens widget
    C->>H: Check isIdentified
    alt Not identified
        C->>U: Show GuestIdentificationForm
        U->>C: Submit name/email
        C->>H: identifyGuest(data)
        H->>H: Persist to localStorage
    end
    U->>C: Type message
    C->>H: sendMessage(content)
    H->>API: POST /api/v1/customer-chat
    API-->>H: Response (text, escalated?, resolved?)
    H-->>C: Update messages state
    C-->>U: Display assistant message

    alt Escalated
        C->>P: Subscribe to channel
        P-->>C: Human agent message
        C-->>U: Display agent message
    end

    alt Resolved
        C-->>U: Show rating widget
        U->>C: Select 1-5 stars
        C->>H: rateConversation(rating)
        H->>API: POST /conversations/:id/rate
    end
```

## Components and Interfaces

### SyncAgentCustomerChat Component

```typescript
// packages/react/src/customer-chat.tsx
"use client";

export interface SyncAgentCustomerChatProps {
  // --- Connection ---
  /** Server config object (from createCustomerServerConfig or manual) */
  config?: SyncAgentConfig;
  /** API key for authentication (ignored if config provided) */
  apiKey?: string;
  /** Database connection string (ignored if config provided) */
  connectionString?: string;

  // --- User Identity ---
  /** Authenticated user ID — skips guest form when provided */
  externalUserId?: string;

  // --- Display Mode ---
  /** "floating" (fixed-position toggle) or "inline" (fills parent). Default: "floating" */
  mode?: "floating" | "inline";
  /** Position of floating widget. Default: "bottom-right" */
  position?: "bottom-right" | "bottom-left";
  /** Whether floating panel starts open. Default: false */
  defaultOpen?: boolean;

  // --- Content ---
  /** Header title text (max 100 chars) */
  title?: string;
  /** Header subtitle text (max 200 chars) */
  subtitle?: string;
  /** Input placeholder text (max 150 chars) */
  placeholder?: string;
  /** Initial welcome message displayed before any interaction */
  welcomeMessage?: string;

  // --- Theming ---
  /** Primary accent color (hex, rgb, or hsl). Default: "#6366f1" */
  accentColor?: string;
  /** Enable dark mode color scheme */
  darkMode?: boolean;
  /** Additional CSS class on root container */
  className?: string;
  /** Inline styles merged onto root container */
  style?: React.CSSProperties;

  // --- Guest Form ---
  /** Custom guest form configuration (title, subtitle, placeholders, button text) */
  guestForm?: GuestFormConfig;

  // --- Real-time ---
  /** Pusher app key for real-time human agent messages */
  pusherKey?: string;
  /** Pusher cluster (default: "us2") */
  pusherCluster?: string;

  // --- Callbacks ---
  /** Called when conversation is escalated to human agent */
  onEscalated?: () => void;
  /** Called when conversation is resolved */
  onResolved?: (conversationId: string) => void;
  /** Called after guest form submission */
  onGuestIdentified?: (identity: GuestIdentity) => void;

  // --- Metadata ---
  /** Custom metadata attached to conversations */
  metadata?: Record<string, any>;
}
```

### Internal Sub-Components

The component is composed of these internal (non-exported) sub-components:

```typescript
// Header bar with title, subtitle, and close button (floating mode)
function ChatHeader(props: {
  title: string;
  subtitle: string;
  accentColor: string;
  darkMode: boolean;
  onClose?: () => void;
}): JSX.Element;

// Message list with auto-scroll and ARIA live region
function ChatPanel(props: {
  messages: Message[];
  welcomeMessage: string | null;
  isLoading: boolean;
  isEscalated: boolean;
  accentColor: string;
  darkMode: boolean;
}): JSX.Element;

// Escalation status banner
function EscalationBanner(props: {
  accentColor: string;
  darkMode: boolean;
}): JSX.Element;

// Text input with send button
function MessageInput(props: {
  placeholder: string;
  disabled: boolean;
  accentColor: string;
  darkMode: boolean;
  onSend: (message: string) => void;
}): JSX.Element;

// 1-5 star rating widget
function SatisfactionRating(props: {
  onRate: (rating: number) => void;
  accentColor: string;
  darkMode: boolean;
}): JSX.Element;

// Floating mode toggle button (FAB)
function ToggleButton(props: {
  isOpen: boolean;
  onClick: () => void;
  accentColor: string;
  position: "bottom-right" | "bottom-left";
}): JSX.Element;
```

### Pusher Integration Hook

```typescript
// packages/react/src/use-pusher-messages.ts (internal)

interface UsePusherMessagesOptions {
  enabled: boolean;
  pusherKey: string;
  pusherCluster: string;
  conversationId: string | null;
  existingMessageIds: Set<string>;
  onMessage: (message: Message & { id: string }) => void;
  onConnectionChange: (connected: boolean) => void;
}

/**
 * Internal hook managing Pusher subscription for real-time human agent messages.
 * Falls back to polling when Pusher connection fails.
 */
function usePusherMessages(options: UsePusherMessagesOptions): {
  isConnected: boolean;
  disconnect: () => void;
};
```

### Package Exports

```typescript
// packages/react/src/index.ts (additions)
export { SyncAgentCustomerChat, type SyncAgentCustomerChatProps } from "./customer-chat";

// packages/nextjs/src/index.ts (additions)
export { SyncAgentCustomerChat, type SyncAgentCustomerChatProps } from "@syncagent/react";
```

## Data Models

### Component State

```typescript
interface CustomerChatState {
  // From useCustomerChat hook
  messages: Message[];
  conversationId: string | null;
  isLoading: boolean;
  isEscalated: boolean;
  isResolved: boolean;
  error: Error | null;
  welcomeMessage: string | null;
  isIdentified: boolean;
  guestIdentity: GuestIdentity | null;

  // Component-local state
  isOpen: boolean;              // floating mode panel visibility
  ratingSubmitted: boolean;     // whether rating has been submitted
  ratingValue: number | null;   // selected rating (1-5)
  ratingError: string | null;   // rating submission error message
  pusherConnected: boolean;     // Pusher connection status
}
```

### Message Display Model

```typescript
interface DisplayMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  /** For system messages: "escalation" | "resolution" | "info" */
  systemType?: string;
}
```

### Theme Configuration (Internal)

```typescript
interface ThemeColors {
  // Computed from accentColor + darkMode props
  background: string;
  surface: string;
  text: string;
  textSecondary: string;
  border: string;
  accent: string;
  accentHover: string;
  userBubble: string;
  userBubbleText: string;
  assistantBubble: string;
  assistantBubbleText: string;
  inputBackground: string;
  inputBorder: string;
}

function computeTheme(accentColor: string, darkMode: boolean): ThemeColors;
```

### Props Validation Rules

| Prop | Validation | Fallback |
|------|-----------|----------|
| `apiKey` | Non-empty string (required unless config or Provider) | Error thrown |
| `connectionString` | Non-empty string (required unless config or Provider) | Error thrown |
| `title` | String, max 100 chars | "Customer Support" |
| `subtitle` | String, max 200 chars | "How can we help you?" |
| `placeholder` | String, max 150 chars | "Type your message..." |
| `accentColor` | Valid CSS color (hex/rgb/hsl) | "#6366f1" |
| `mode` | "floating" \| "inline" | "floating" |
| `position` | "bottom-right" \| "bottom-left" | "bottom-right" |
| `pusherCluster` | String | "us2" |

## Error Handling

### Configuration Errors (Thrown at Mount)

| Condition | Error Message | Recovery |
|-----------|--------------|----------|
| No `config` prop, no Provider context, no `apiKey` | "SyncAgentCustomerChat: Either provide a `config` prop or wrap in `<SyncAgentProvider>`" | Developer fixes props |
| `apiKey` provided but empty string | "SyncAgentCustomerChat: apiKey is required and cannot be empty" | Developer fixes props |
| `connectionString` provided but empty string | "SyncAgentCustomerChat: connectionString is required and cannot be empty" | Developer fixes props |

### Runtime Errors (Displayed in UI)

| Scenario | Behavior | User Action |
|----------|----------|-------------|
| API call fails (network/server error) | Error message shown below last user message; Message_Input remains enabled | User can retry sending |
| Pusher connection fails | Silent fallback to 5-second polling; no user-visible error | Automatic recovery |
| Pusher disconnects mid-conversation | Automatic reconnection attempt; polling starts as fallback | Automatic recovery |
| Rating submission fails | Inline error below rating widget; stars remain interactive | User can retry |
| Guest form validation fails | Inline error messages adjacent to invalid fields | User corrects input |
| Corrupted localStorage guest identity | Entry cleared; Guest_Form displayed | User re-identifies |

### Error State Management

```typescript
// Error display logic within the component
function getErrorDisplay(error: Error | null): { message: string; type: "inline" | "toast" } | null {
  if (!error) return null;
  if (error instanceof GuestIdentificationRequiredError) {
    return null; // Handled by showing guest form, not an error message
  }
  return { message: error.message || "Something went wrong. Please try again.", type: "inline" };
}
```

## Correctness Properties

### Property 1: View Mutual Exclusivity

At any point in time, the component renders exactly ONE of: GuestIdentificationForm, Chat UI, or Configuration Error. The rendered view is determined by: (1) if config is invalid → Error, (2) if `isIdentified === false` → GuestForm, (3) otherwise → Chat UI. These conditions are mutually exclusive and exhaustive.

**Validates: Requirements 1.1, 2.1, 2.4, 8.3, 11.4**

### Property 2: Identification Gate

`sendMessage` is unreachable (disabled/hidden) when `isIdentified === false`. No message can be sent to the API without a valid identity. The Message_Input is only rendered inside the Chat UI view, which requires `isIdentified === true`.

**Validates: Requirements 2.9, 3.1, 11.4**

### Property 3: Message Chronological Ordering

Messages in the Chat_Panel are always in chronological insertion order. No message can appear before a message that was added earlier. New messages (from user input, API response, or Pusher) are always appended to the end of the messages array.

**Validates: Requirements 3.1, 3.2, 5.2**

### Property 4: Idempotent Escalation Callback

`onEscalated` fires exactly once per escalation event, regardless of re-renders or Pusher reconnections. A ref tracks whether the callback has been invoked for the current escalation, preventing duplicate invocations.

**Validates: Requirements 4.4, 9.9**

### Property 5: Rating Finality

Once `ratingSubmitted === true`, the rating controls are disabled and no further `rateConversation` calls are made for that conversation. The submit handler checks `ratingSubmitted` before making any API call.

**Validates: Requirements 6.3, 6.5**

### Property 6: Duplicate Message Prevention

Messages received via Pusher are deduplicated by ID before insertion. A message whose ID already exists in the Chat_Panel is never added again. The `usePusherMessages` hook maintains a Set of existing message IDs and filters incoming messages against it.

**Validates: Requirements 5.2**

### Property 7: Config Precedence

If `config` prop is provided, `apiKey` and `connectionString` individual props are ignored — never mixed. The initialization logic checks for `config` first, and only falls back to individual props when `config` is absent.

**Validates: Requirements 8.1, 8.4**

### Property 8: Mode Isolation

When `mode === "inline"`, the `position` and `defaultOpen` props have no effect on rendering. The inline mode code path does not read these props. The toggle button is not rendered, and the Chat_Panel is always visible.

**Validates: Requirements 1.3, 1.7**

### Property 9: Cleanup on Unmount

Pusher subscriptions are unsubscribed and polling intervals are cleared when the component unmounts or when the conversation transitions to "resolved" or "closed". The `usePusherMessages` hook returns a cleanup function used in a `useEffect` return.

**Validates: Requirements 5.3**

### Property 10: Focus Management on Transition

After guest form submission transitions the view from GuestForm to Chat UI, focus moves to the Message_Input element within 100ms. A `useEffect` watching `isIdentified` triggers `inputRef.current?.focus()`.

**Validates: Requirements 10.6**

### Property 11: Accessibility Contrast

All text maintains ≥4.5:1 contrast ratio against its background in both light and dark modes. The `computeTheme` function ensures generated color pairs meet WCAG AA requirements. Interactive focus indicators maintain ≥3:1 contrast with ≥2px outline width.

**Validates: Requirements 10.4, 10.5, 7.3**

## Testing Strategy

### Unit Tests

| Component/Hook | Test Focus | Tool |
|----------------|-----------|------|
| `SyncAgentCustomerChat` | Renders correct mode (floating/inline), prop defaults, config validation errors | React Testing Library |
| `ChatPanel` | Message rendering order, welcome message display, loading indicator, ARIA live region | React Testing Library |
| `MessageInput` | Submit behavior, empty message prevention, disabled state during loading | React Testing Library |
| `SatisfactionRating` | Star selection, submission, disabled after submit, error retry | React Testing Library |
| `EscalationBanner` | Visibility tied to `isEscalated`, removal on resolution | React Testing Library |
| `GuestIdentificationForm` | Validation errors, successful submission, custom text props | React Testing Library |
| `usePusherMessages` | Subscription/unsubscription, deduplication, polling fallback, reconnection | Jest with mocked Pusher |
| `computeTheme` | Correct color computation for light/dark + accent combinations, contrast validation | Jest |

### Integration Tests

| Scenario | What's Tested |
|----------|---------------|
| Full guest → chat → escalation → resolution → rating flow | End-to-end state transitions through the component |
| Provider context usage (no config prop) | Client obtained from `<SyncAgentProvider>` context |
| Server config pattern | `createCustomerServerConfig()` output accepted as `config` prop |
| Floating mode open/close toggle | Panel visibility state management |
| Pusher real-time message delivery | Messages appear in Chat_Panel via WebSocket |
| Polling fallback when Pusher disconnects | Messages still arrive via API polling |

### Accessibility Tests

| Check | Method |
|-------|--------|
| ARIA roles and labels present | `axe-core` automated scan |
| Keyboard navigation order | Manual + automated tab-order test |
| Focus management on view transitions | React Testing Library `focus` assertions |
| Color contrast in light and dark modes | `axe-core` + manual verification |
| Screen reader announcements for new messages | ARIA live region assertions |

### Manual Testing Checklist

- [ ] Floating mode: toggle opens/closes panel at correct corner
- [ ] Inline mode: fills parent container, no toggle button visible
- [ ] Guest form: validation errors display correctly, successful submit transitions to chat
- [ ] Dark mode: all text readable, accent color applied to interactive elements
- [ ] Escalation: banner appears, human agent messages arrive in real-time
- [ ] Resolution: rating widget appears, submission confirms, controls disable
- [ ] Mobile viewport: component is usable at 320px width
- [ ] Screen reader: messages announced, form labels read correctly

