# Design Document: Guest Identification Flow — Cross-Framework Implementation & Documentation Update

## Overview

This design extends the guest identification flow — already implemented in the JS core (`@syncagent/js`) and React (`@syncagent/react`) packages — to the Vue, Angular, and Next.js SDK packages, and adds comprehensive documentation across all package READMEs and the main docs page.

The core principle is that all guest identification logic (validation, storage, identifier generation, error handling) lives in `@syncagent/js`. Framework packages provide thin reactive wrappers that delegate to the JS core, following each framework's idiomatic patterns:

- **Vue**: Composable extension with `ref()` state + a pre-built SFC component
- **Angular**: Service extension with Angular Signals + RxJS observables
- **Next.js**: Re-exports from `@syncagent/react` and `@syncagent/js`

The React implementation (`useCustomerChat` hook + `GuestIdentificationForm` component) serves as the reference implementation that Vue and Angular mirror in behavior.

## Architecture

```mermaid
flowchart TD
    subgraph JS_Core["@syncagent/js (shared logic)"]
        V[validateGuestForm]
        G[generateGuestIdentifier]
        S[GuestStorageManager]
        E[GuestIdentificationRequiredError]
    end

    subgraph React["@syncagent/react (reference)"]
        RH[useCustomerChat hook]
        RF[GuestIdentificationForm]
    end

    subgraph Vue["@syncagent/vue (new)"]
        VC[useCustomerChat composable]
        VF[GuestIdentificationForm.vue SFC]
    end

    subgraph Angular["@syncagent/angular (new)"]
        AS[CustomerChatService]
    end

    subgraph NextJS["@syncagent/nextjs (new re-exports)"]
        NR[Re-exports from React + JS]
    end

    VC --> V
    VC --> G
    VC --> S
    VC --> E
    VF --> V
    VF --> G

    AS --> V
    AS --> G
    AS --> S
    AS --> E

    NR --> RF
    NR --> V
    NR --> G
    NR --> E

    RH --> V
    RH --> G
    RH --> S
    RH --> E
```

### Data Flow

```mermaid
sequenceDiagram
    participant User
    participant FrameworkLayer as Vue/Angular Layer
    participant JSCore as @syncagent/js
    participant Storage as localStorage

    Note over FrameworkLayer: On initialization
    FrameworkLayer->>JSCore: client.getGuestIdentity()
    JSCore->>Storage: Read syncagent_guest_identity
    Storage-->>JSCore: GuestIdentity | null
    JSCore-->>FrameworkLayer: GuestIdentity | null
    FrameworkLayer->>FrameworkLayer: Set isIdentified = (identity !== null || externalUserId exists)

    Note over User: Guest submits form
    User->>FrameworkLayer: identifyGuest({ name, email, phone? })
    FrameworkLayer->>JSCore: validateGuestForm(data)
    JSCore-->>FrameworkLayer: { valid, errors }
    alt Invalid
        FrameworkLayer->>FrameworkLayer: Set error ref/signal
    else Valid
        FrameworkLayer->>JSCore: generateGuestIdentifier(email)
        JSCore-->>FrameworkLayer: "guest_XXXX"
        FrameworkLayer->>JSCore: client.setGuestIdentity(identity)
        JSCore->>Storage: Write identity
        FrameworkLayer->>FrameworkLayer: Set isIdentified=true, guestIdentity=identity
        FrameworkLayer->>User: Invoke onGuestIdentified callback
    end
```

## Components and Interfaces

### Vue Package (`@syncagent/vue`)

#### Extended `useCustomerChat` Composable

The existing composable is extended with guest identification state and methods. The options interface gains `externalUserId` and `onGuestIdentified` fields.

```typescript
// packages/vue/src/customer-chat.ts

import { ref, type Ref } from "vue";
import {
  SyncAgentClient,
  validateGuestForm,
  generateGuestIdentifier,
  GuestIdentificationRequiredError,
  type Message,
  type CustomerChatResult,
  type CustomerChatOptions,
  type GuestIdentity,
} from "@syncagent/js";

export interface UseCustomerChatOptions {
  client: SyncAgentClient;
  /** When provided, the composable considers the user pre-authenticated (bypasses guest flow) */
  externalUserId?: string;
  /** Called when the conversation is escalated to a human agent */
  onEscalated?: () => void;
  /** Called when the conversation is resolved */
  onResolved?: (conversationId: string) => void;
  /** Called when a guest completes identification */
  onGuestIdentified?: (identity: GuestIdentity) => void;
}

export interface UseCustomerChatReturn {
  messages: Ref<Message[]>;
  conversationId: Ref<string | null>;
  isLoading: Ref<boolean>;
  isEscalated: Ref<boolean>;
  isResolved: Ref<boolean>;
  error: Ref<Error | null>;
  welcomeMessage: Ref<string | null>;
  sendMessage: (content: string, metadata?: Record<string, any>) => Promise<void>;
  rateConversation: (rating: number) => Promise<void>;
  reset: () => void;
  /** Whether the guest has been identified (has externalUserId or completed form) */
  isIdentified: Ref<boolean>;
  /** The current guest identity, null if not yet identified or using externalUserId */
  guestIdentity: Ref<GuestIdentity | null>;
  /** Submit guest identification form data */
  identifyGuest: (data: { name: string; email: string; phone?: string }) => void;
}
```

**Implementation approach:**
- On initialization, check `options.externalUserId` first (if present, `isIdentified = true`)
- Otherwise, call `client.getGuestIdentity()` to check localStorage
- `identifyGuest()` validates via `validateGuestForm()`, generates ID via `generateGuestIdentifier()`, persists via `client.setGuestIdentity()`, and updates reactive refs
- `sendMessage()` checks `isIdentified.value` before proceeding; if false, sets `error` to `GuestIdentificationRequiredError`

#### `GuestIdentificationForm.vue` SFC

A new Single File Component that mirrors the React `GuestIdentificationForm` in behavior and defaults.

```typescript
// packages/vue/src/GuestIdentificationForm.vue

// Props interface (defined in a separate .ts file for export)
export interface GuestIdentificationFormProps {
  /** Form text customization */
  config?: GuestFormConfig;
  /** Custom CSS class for the form container */
  className?: string;
}

// Emits
// submit: (identity: GuestIdentity) => void
```

**Template structure:**
```vue
<template>
  <form
    :class="className"
    novalidate
    aria-label="Guest identification form"
    @submit.prevent="handleSubmit"
  >
    <h2>{{ title }}</h2>
    <p>{{ subtitle }}</p>

    <div>
      <label for="guest-name">Name</label>
      <input
        id="guest-name"
        v-model="name"
        type="text"
        required
        :placeholder="namePlaceholder"
        :aria-invalid="!!errors.name"
        :aria-describedby="errors.name ? 'guest-name-error' : undefined"
      />
      <span v-if="errors.name" id="guest-name-error" role="alert">
        {{ errors.name }}
      </span>
    </div>

    <div>
      <label for="guest-email">Email</label>
      <input
        id="guest-email"
        v-model="email"
        type="email"
        required
        :placeholder="emailPlaceholder"
        :aria-invalid="!!errors.email"
        :aria-describedby="errors.email ? 'guest-email-error' : undefined"
      />
      <span v-if="errors.email" id="guest-email-error" role="alert">
        {{ errors.email }}
      </span>
    </div>

    <div>
      <label for="guest-phone">Phone</label>
      <input
        id="guest-phone"
        v-model="phone"
        type="tel"
        :placeholder="phonePlaceholder"
      />
    </div>

    <button type="submit">{{ submitButtonText }}</button>
  </form>
</template>
```

**Script logic:**
- Uses `validateGuestForm` from `@syncagent/js` on submit
- On valid submission, generates `guestId` via `generateGuestIdentifier(email)` and emits `submit` with the full `GuestIdentity`
- On invalid submission, displays inline errors from the validation result
- Default text values match React: title="Welcome", subtitle="Please introduce yourself to get started", submitButtonText="Start Chat"

#### Vue Package Exports Update

```typescript
// packages/vue/src/index.ts (additions)
export { GuestIdentificationForm } from "./GuestIdentificationForm.vue";
export type { GuestIdentity, GuestFormConfig, FieldValidationResult } from "@syncagent/js";
export { GuestIdentificationRequiredError, validateGuestForm, validateName, validateEmail, generateGuestIdentifier } from "@syncagent/js";
```

### Angular Package (`@syncagent/angular`)

#### Extended `CustomerChatService`

The existing service is extended with guest identification signals and observables.

```typescript
// packages/angular/src/customer-chat.service.ts (additions)

import { Injectable, signal } from "@angular/core";
import { BehaviorSubject, Subject } from "rxjs";
import {
  SyncAgentClient,
  validateGuestForm,
  generateGuestIdentifier,
  GuestIdentificationRequiredError,
  type GuestIdentity,
} from "@syncagent/js";

export interface CustomerChatServiceConfig extends SyncAgentConfig {
  /** Customer identifier — bypasses guest flow when provided */
  externalUserId?: string;
  /** Called when a guest completes identification */
  onGuestIdentified?: (identity: GuestIdentity) => void;
  onEscalated?: () => void;
  onResolved?: (conversationId: string) => void;
}

@Injectable()
export class CustomerChatService {
  // ... existing signals and observables ...

  // New guest identification state
  readonly isIdentified = signal(false);
  readonly guestIdentity = signal<GuestIdentity | null>(null);

  // New observables
  private _isIdentified$ = new BehaviorSubject<boolean>(false);
  private _guestIdentified$ = new Subject<GuestIdentity>();

  readonly isIdentified$ = this._isIdentified$.asObservable();
  /** Emits the GuestIdentity when guest identification completes */
  readonly guestIdentified$ = this._guestIdentified$.asObservable();

  configure(config: CustomerChatServiceConfig) {
    this.client = new SyncAgentClient(config);
    // ... existing setup ...

    // Initialize guest identification state
    if (config.externalUserId) {
      this._setIdentified(true, null);
    } else {
      const stored = this.client.getGuestIdentity();
      if (stored) {
        this._setIdentified(true, stored);
      }
    }
  }

  /**
   * Submit guest identification data.
   * Validates, generates identifier, persists, and updates state.
   */
  identifyGuest(data: { name: string; email: string; phone?: string }): void {
    const validation = validateGuestForm(data);
    if (!validation.valid) {
      const err = new Error(Object.values(validation.errors).join(", "));
      this.error.set(err);
      this._error$.next(err);
      return;
    }

    const guestId = generateGuestIdentifier(data.email);
    const identity: GuestIdentity = {
      name: data.name,
      email: data.email,
      phone: data.phone || null,
      guestId,
    };

    this.client!.setGuestIdentity(identity);
    this._setIdentified(true, identity);
    this._guestIdentified$.next(identity);
    this.error.set(null);
    this._error$.next(null);

    // Invoke callback
    this._onGuestIdentified?.(identity);
  }

  async sendMessage(content: string, metadata?: Record<string, any>): Promise<void> {
    // Gate: prevent sending if not identified
    if (!this.isIdentified()) {
      const err = new GuestIdentificationRequiredError();
      this.error.set(err);
      this._error$.next(err);
      return;
    }
    // ... existing sendMessage logic ...
  }

  private _setIdentified(value: boolean, identity: GuestIdentity | null) {
    this.isIdentified.set(value);
    this._isIdentified$.next(value);
    this.guestIdentity.set(identity);
  }
}
```

#### Angular Package Exports Update

```typescript
// packages/angular/src/index.ts (additions)
export type { GuestIdentity, GuestFormConfig, FieldValidationResult } from "@syncagent/js";
export { GuestIdentificationRequiredError, validateGuestForm, validateName, validateEmail, generateGuestIdentifier } from "@syncagent/js";
```

### Next.js Package (`@syncagent/nextjs`)

#### Re-exports Addition

```typescript
// packages/nextjs/src/index.ts (additions)

// Guest identification component
export { GuestIdentificationForm, type GuestIdentificationFormProps } from "@syncagent/react";

// Guest identification utilities and types from JS core
export {
  GuestIdentificationRequiredError,
  validateGuestForm,
  validateName,
  validateEmail,
  generateGuestIdentifier,
} from "@syncagent/js";

export type {
  GuestIdentity,
  GuestFormConfig,
  FieldValidationResult,
} from "@syncagent/js";
```

## Data Models

No new data models are introduced. All frameworks use the existing `GuestIdentity` type from `@syncagent/js`:

```typescript
interface GuestIdentity {
  name: string;
  email: string;
  phone: string | null;
  guestId: string; // "guest_" + FNV-1a hex hash of normalized email
}
```

**Storage:** All frameworks delegate to `SyncAgentClient.getGuestIdentity()` / `setGuestIdentity()` which uses `GuestStorageManager` internally (localStorage key: `syncagent_guest_identity`).

## Error Handling

| Scenario | Vue Behavior | Angular Behavior |
|----------|-------------|-----------------|
| `identifyGuest` with invalid data | Sets `error` ref with validation message | Sets `error` signal + emits on `error$` |
| `sendMessage` while unidentified | Sets `error` ref to `GuestIdentificationRequiredError`, returns early | Sets `error` signal to `GuestIdentificationRequiredError`, emits on `error$`, returns early |
| localStorage unavailable | Handled by JS core `GuestStorageManager` (memory fallback) — transparent to framework layer | Same — transparent to framework layer |
| Stored identity corrupted | `client.getGuestIdentity()` returns `null` → form shown | Same |

Both Vue and Angular follow the same error contract as the React implementation: validation errors are user-facing strings joined by commas, and the `GuestIdentificationRequiredError` is a typed error that UI layers can check with `instanceof`.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Initialization state matches configuration and storage

*For any* framework composable/service configuration, the initial `isIdentified` state SHALL be `true` if and only if either (a) an `externalUserId` is provided, or (b) `client.getGuestIdentity()` returns a non-null value. Otherwise it SHALL be `false`, and `guestIdentity` SHALL be `null`.

**Validates: Requirements 1.1, 1.2, 1.7, 3.1, 3.2**

### Property 2: identifyGuest with valid data transitions to identified state

*For any* guest data where the name contains at least one non-whitespace character and the email matches `local@domain.tld` pattern, calling `identifyGuest` SHALL set `isIdentified` to `true`, populate `guestIdentity` with a `GuestIdentity` whose `guestId` equals `generateGuestIdentifier(email)`, and persist the identity via the client.

**Validates: Requirements 1.4, 3.6**

### Property 3: identifyGuest with invalid data sets error without state transition

*For any* guest data where the name is empty/whitespace-only OR the email does not match the valid pattern, calling `identifyGuest` SHALL set the error state with a descriptive message and SHALL NOT change `isIdentified` from its current value.

**Validates: Requirements 1.5, 3.7**

### Property 4: Message sending blocked while unidentified

*For any* message string, when `isIdentified` is `false`, calling `sendMessage` SHALL not invoke the client's `customerChat` method and SHALL set the error state to a `GuestIdentificationRequiredError`.

**Validates: Requirements 1.6, 3.8**

### Property 5: GuestIdentificationForm config prop rendering

*For any* `GuestFormConfig` object with non-empty title, subtitle, submitButtonText, namePlaceholder, emailPlaceholder, and phonePlaceholder values, rendering the form component with that config SHALL produce output containing all provided text values.

**Validates: Requirements 2.2**

### Property 6: GuestIdentificationForm submit emits correct identity

*For any* valid form input (non-whitespace name, valid email, optional phone), submitting the form SHALL emit/call-back with a `GuestIdentity` where `guestId` equals `generateGuestIdentifier(email)`, `name` equals the trimmed input name, `email` equals the trimmed input email, and `phone` equals the trimmed phone or `null`.

**Validates: Requirements 2.4**

### Property 7: GuestIdentificationForm displays validation errors for invalid input

*For any* form submission where name is whitespace-only OR email is invalid, the form SHALL display inline error messages for the invalid fields and SHALL NOT emit a submit event.

**Validates: Requirements 2.5**

## Testing Strategy

### Property-Based Tests (Vitest + fast-check)

| Property | Module Under Test | Generator Strategy |
|----------|-------------------|-------------------|
| Property 1 | Vue `useCustomerChat` + Angular `CustomerChatService` | Random configs (with/without externalUserId) × random storage state (null / valid GuestIdentity) |
| Property 2 | Vue `useCustomerChat` + Angular `CustomerChatService` | Random valid names (≥1 non-whitespace char) × valid emails × optional phone strings |
| Property 3 | Vue `useCustomerChat` + Angular `CustomerChatService` | Random invalid names (whitespace-only) + random invalid emails (missing @, missing domain, etc.) |
| Property 4 | Vue `useCustomerChat` + Angular `CustomerChatService` | Random non-empty message strings with isIdentified=false |
| Property 5 | Vue `GuestIdentificationForm` | Random GuestFormConfig with non-empty string fields |
| Property 6 | Vue `GuestIdentificationForm` | Random valid form inputs (valid name × valid email × optional phone) |
| Property 7 | Vue `GuestIdentificationForm` | Random invalid form inputs (whitespace names, malformed emails) |

**Configuration:**
- Library: `fast-check`
- Runner: Vitest
- Minimum iterations: 100 per property
- Tag format: `Feature: guest-flow-cross-framework, Property {N}: {title}`

### Unit Tests (Example-Based)

- Vue SFC renders with correct default text values (title, subtitle, button)
- Vue SFC applies `className` prop to form container
- Vue SFC includes ARIA attributes (aria-label, aria-invalid, aria-describedby)
- Angular `guestIdentified$` observable emits after successful identification
- Angular `isIdentified$` observable emits state changes
- Next.js re-exports are importable and defined (`GuestIdentificationForm`, `validateGuestForm`, etc.)
- `onGuestIdentified` callback invoked after successful identification (Vue + Angular)

### Integration Tests

- Full Vue flow: composable init → identifyGuest → sendMessage succeeds
- Full Angular flow: configure → identifyGuest → sendMessage succeeds
- Next.js: import `GuestIdentificationForm` from `@syncagent/nextjs` and render

## Conversation Flows Documentation Design

### Documentation Structure

The Conversation Flows documentation is added to both the main docs page and the JS package README. It covers the REST API, data model, validation rules, and runtime integration.

#### Docs Page Section Content

The "Conversation Flows" section on the docs page includes:

1. **Overview** — What flows are (scripted branching conversation paths), when they activate (trigger phrase matching), and how priority determines selection when multiple flows match.

2. **Node Types Reference:**
   - `decision` — Presents the customer with labeled options; each option routes to a different node
   - `response` — Sends a message to the customer and continues to the next node via a single branch
   - `terminal` — Ends the flow with either a `resolve` (marks conversation done) or `escalate` (hands off to human) action

3. **Data Model:**
```typescript
interface IFlowNode {
  id: string;
  type: "decision" | "response" | "terminal";
  content: string;
  options?: { label: string; nextNodeId: string }[];
  terminalAction?: "resolve" | "escalate";
  isEntry?: boolean;
}

interface ConversationFlow {
  id: string;
  projectId: string;
  name: string;
  triggerPhrases: string[];
  priority: number;
  isActive: boolean;
  nodes: IFlowNode[];
  createdAt: string;
  updatedAt: string;
}
```

4. **REST API Reference:**
   - `GET /api/v1/flows` — List flows (supports pagination via `limit`/`offset` query params)
   - `POST /api/v1/flows` — Create a flow (body: `{ name, triggerPhrases, priority?, nodes }`)
   - `PUT /api/v1/flows/:flowId` — Update a flow (body: partial fields)
   - `DELETE /api/v1/flows/:flowId` — Delete a flow

5. **Validation Rules:**
   - At least one non-empty trigger phrase
   - At least one decision node
   - At least one terminal node
   - No non-terminal nodes without outgoing branches
   - No circular references (cycle detection)

6. **Runtime Behavior:**
   - When a customer message matches a flow's trigger phrases, the agent enters the flow
   - The `customerChat` response includes `flowActive: true` and `flowSession: { flowId, currentNodeId }`
   - The agent presents decision node options as the response; the customer's next message selects an option
   - The flow continues until a terminal node is reached

7. **Complete Example** — A multi-node "Order Status Check" flow showing the full JSON structure with entry decision → response branches → terminal nodes.

#### JS README Section Content

A "Conversation Flows" subsection documents:
- The `flowActive` and `flowSession` fields in `CustomerChatResult`
- A code example showing how to detect an active flow and render options to the user
