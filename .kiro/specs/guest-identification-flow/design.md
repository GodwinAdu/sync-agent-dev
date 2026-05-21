# Design Document: Guest Identification Flow

## Overview

This design describes how the SyncAgent SDK intercepts customer chat initialization when no `externalUserId` is configured, presents a guest identification form, persists the guest's identity in localStorage, and generates a deterministic identifier for session continuity. The design spans the JS core package (logic, storage, hashing) and the React package (hook extensions, form component), with the architecture enabling straightforward adaptation to Vue, Angular, and Next.js packages.

The key design decision is to keep the guest identification logic in the JS core package as a framework-agnostic module, with framework packages providing thin UI wrappers. This ensures consistent behavior across all supported frameworks while allowing framework-native rendering patterns.

## Architecture

```mermaid
flowchart TD
    A[SyncAgentClient.customerChat] --> B{externalUserId set?}
    B -->|Yes| C[Normal customer chat flow]
    B -->|No| D{Stored Guest_Identity?}
    D -->|Yes| E[Load from storage, set externalUserId]
    E --> C
    D -->|No| F[Activate Guest Identification Flow]
    F --> G[Display GuestIdentificationForm]
    G --> H[User submits valid data]
    H --> I[Generate Guest_Identifier from email]
    I --> J[Persist to localStorage]
    J --> K[Set externalUserId on client]
    K --> C
```

The architecture follows a layered approach:

1. **Detection Layer** (in `SyncAgentClient`) — Determines whether guest flow is needed
2. **Storage Layer** (`GuestStorageManager`) — Handles localStorage read/write/fallback
3. **Identity Layer** (`generateGuestIdentifier`) — Pure function for deterministic hashing
4. **Form Layer** (framework-specific) — UI for collecting guest information
5. **Integration Layer** (hooks/composables) — Bridges form state with chat state

## Components and Interfaces

### JS Core Package (`@syncagent/js`)

#### New Types

```typescript
/** Guest identity data collected from the form */
export interface GuestIdentity {
  name: string;
  email: string;
  phone: string | null;
  guestId: string; // The generated guest_XXXX identifier
}

/** Configuration for the guest identification form */
export interface GuestFormConfig {
  /** Custom title text (default: "Welcome") */
  title?: string;
  /** Custom subtitle text (default: "Please introduce yourself to get started") */
  subtitle?: string;
  /** Custom submit button text (default: "Start Chat") */
  submitButtonText?: string;
  /** Placeholder for name field */
  namePlaceholder?: string;
  /** Placeholder for email field */
  emailPlaceholder?: string;
  /** Placeholder for phone field */
  phonePlaceholder?: string;
  /** Custom CSS class applied to the form container */
  className?: string;
  /** Called after successful form submission with the guest identity */
  onSubmit?: (identity: GuestIdentity) => void;
}

/** Validation result for a single field */
export interface FieldValidationResult {
  valid: boolean;
  error?: string;
}

/** Extended CustomerChatOptions with guest identification support */
export interface CustomerChatOptions {
  conversationId?: string;
  metadata?: Record<string, any>;
  onEscalated?: () => void;
  onResolved?: (conversationId: string) => void;
  /** Called when a guest completes identification (JS-only usage) */
  onGuestIdentified?: (identity: GuestIdentity) => void;
}
```

#### GuestStorageManager

```typescript
// packages/js/src/guest-storage.ts

const STORAGE_KEY = "syncagent_guest_identity";

export class GuestStorageManager {
  private memoryFallback: GuestIdentity | null = null;
  private storageAvailable: boolean;

  constructor() {
    this.storageAvailable = this.checkStorageAvailability();
  }

  /** Check if localStorage is available and writable */
  private checkStorageAvailability(): boolean;

  /** Retrieve stored guest identity, returns null if not found or corrupted */
  get(): GuestIdentity | null;

  /** Store guest identity, falls back to memory if localStorage unavailable */
  set(identity: GuestIdentity): void;

  /** Clear stored identity */
  clear(): void;
}
```

#### Guest Identifier Generation

```typescript
// packages/js/src/guest-identifier.ts

/**
 * Generate a deterministic guest identifier from an email address.
 * Uses a simple hash (FNV-1a or similar) applied to the lowercase-trimmed email.
 * Output format: "guest_" + hex hash string
 *
 * This is a pure function with no side effects.
 */
export function generateGuestIdentifier(email: string): string;
```

**Design Decision — Hash Algorithm:** We use a client-side hash (FNV-1a 32-bit) rather than a cryptographic hash (SHA-256) because:
- The identifier is not security-sensitive (it's a session key, not a secret)
- FNV-1a is fast, deterministic, and produces compact output
- No need for Web Crypto API (which is async and not available in all environments)
- The `guest_` prefix already distinguishes these from authenticated user IDs

#### Validation Functions

```typescript
// packages/js/src/guest-validation.ts

/** Validate name: must contain at least one non-whitespace character */
export function validateName(name: string): FieldValidationResult;

/** Validate email: must match local@domain.tld pattern */
export function validateEmail(email: string): FieldValidationResult;

/** Validate the complete guest form submission */
export function validateGuestForm(data: {
  name: string;
  email: string;
  phone?: string;
}): { valid: boolean; errors: Record<string, string> };
```

#### SyncAgentClient Changes

The `customerChat()` method is modified to no longer throw when `externalUserId` is missing. Instead, it checks the `GuestStorageManager` and enters a pending state if no identity is found:

```typescript
// Modified behavior in client.ts
async customerChat(message: string, options: CustomerChatOptions = {}): Promise<CustomerChatResult> {
  if (!this.customerMode) {
    throw new Error("SyncAgent: customerChat() requires customerMode or externalUserId");
  }

  // Guest flow: if no externalUserId, check storage or enter pending state
  if (!this.externalUserId) {
    const stored = this.guestStorage.get();
    if (stored) {
      this.externalUserId = stored.guestId;
      // Continue with normal flow
    } else {
      // Signal that guest identification is needed
      throw new GuestIdentificationRequiredError();
    }
  }

  // ... existing customerChat logic with metadata injection
}

/** Set guest identity after form completion (called by framework layers) */
setGuestIdentity(identity: GuestIdentity): void {
  this.guestStorage.set(identity);
  this.externalUserId = identity.guestId;
}

/** Get current guest identity from storage */
getGuestIdentity(): GuestIdentity | null {
  return this.guestStorage.get();
}
```

### React Package (`@syncagent/react`)

#### Extended useCustomerChat Hook

```typescript
export interface UseCustomerChatReturn {
  // ... existing fields ...
  messages: Message[];
  conversationId: string | null;
  isLoading: boolean;
  isEscalated: boolean;
  isResolved: boolean;
  error: Error | null;
  welcomeMessage: string | null;
  sendMessage: (content: string, metadata?: Record<string, any>) => Promise<void>;
  rateConversation: (rating: number) => Promise<void>;
  reset: () => void;

  // New guest identification fields
  /** Whether the guest has been identified (has externalUserId or completed form) */
  isIdentified: boolean;
  /** The current guest identity, null if not yet identified or using externalUserId */
  guestIdentity: GuestIdentity | null;
  /** Submit guest identification form data */
  identifyGuest: (data: { name: string; email: string; phone?: string }) => void;
}
```

#### GuestIdentificationForm Component

```typescript
// packages/react/src/guest-identification-form.tsx

export interface GuestIdentificationFormProps {
  /** Called when the form is successfully submitted */
  onSubmit: (identity: GuestIdentity) => void;
  /** Custom CSS class for the form container */
  className?: string;
  /** Form text customization */
  config?: GuestFormConfig;
}

export function GuestIdentificationForm(props: GuestIdentificationFormProps): JSX.Element;
```

The component renders a self-contained form with:
- Title and subtitle text (customizable)
- Name input (required, with inline validation)
- Email input (required, with inline validation)
- Phone input (optional)
- Submit button (customizable text)
- Inline error messages adjacent to invalid fields

## Data Models

### GuestIdentity (localStorage schema)

```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "phone": "+1-555-0123",
  "guestId": "guest_a1b2c3d4"
}
```

**Storage key:** `syncagent_guest_identity`

**Validation on read:** The stored object must have:
- `name`: non-empty string
- `email`: non-empty string
- `guestId`: string starting with `guest_`
- `phone`: string or null

If any field is missing or the JSON is unparseable, the entry is cleared and the form is re-shown.

### SyncAgentConfig Extension

```typescript
export interface SyncAgentConfig {
  // ... existing fields ...
  /** Configuration for the guest identification form (only used when customerMode is true and no externalUserId) */
  guestForm?: GuestFormConfig;
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Guest flow activation is determined by externalUserId presence

*For any* SyncAgentClient configuration with `customerMode: true`, the guest identification flow SHALL activate if and only if no `externalUserId` is provided and no stored Guest_Identity exists. Conversely, for any configuration with a non-empty `externalUserId`, the guest flow SHALL be bypassed.

**Validates: Requirements 1.1, 1.2**

### Property 2: Name validation rejects whitespace-only strings

*For any* string composed entirely of whitespace characters (spaces, tabs, newlines), the name validation function SHALL return invalid. For any string containing at least one non-whitespace character, the name validation function SHALL return valid.

**Validates: Requirements 2.3**

### Property 3: Email validation correctness

*For any* string matching the pattern `<non-empty-local>@<non-empty-domain>.<tld>`, the email validation function SHALL return valid. For any string not matching this pattern, the email validation function SHALL return invalid.

**Validates: Requirements 2.4**

### Property 4: Messages blocked while form is displayed

*For any* message string, when the guest identification flow is active and no Guest_Identity has been submitted, attempting to send the message SHALL be rejected without reaching the API.

**Validates: Requirements 2.7**

### Property 5: Identity persistence round-trip

*For any* valid GuestIdentity object (valid name, valid email, optional phone, valid guestId), storing it via the GuestStorageManager and then retrieving it SHALL produce an equivalent object with all fields preserved.

**Validates: Requirements 3.1, 3.2, 3.3**

### Property 6: Corrupted storage triggers form re-display

*For any* string that is not valid JSON or is valid JSON but missing required GuestIdentity fields, when stored under the guest identity storage key, the GuestStorageManager.get() SHALL return null (triggering the form).

**Validates: Requirements 3.4**

### Property 7: Identifier generation is deterministic and normalized

*For any* valid email string, generating the Guest_Identifier SHALL:
- Always produce the same result for the same email (deterministic)
- Produce the same result regardless of leading/trailing whitespace or letter casing
- Always produce a string prefixed with `guest_`

**Validates: Requirements 4.1, 4.2, 4.3**

### Property 8: Guest metadata flows to API calls

*For any* valid GuestIdentity (name, email), after completing the guest identification flow, the conversation metadata passed to the customer chat API SHALL include the guest's name and email, and the externalUserId SHALL equal the generated Guest_Identifier.

**Validates: Requirements 4.4, 5.2**

## Error Handling

| Scenario | Behavior |
|----------|----------|
| localStorage unavailable (private browsing, quota exceeded) | Fall back to in-memory storage; form shown on each page load |
| Stored identity corrupted/unparseable | Clear invalid entry, show form |
| Network error after identification | Retain stored identity, allow retry without re-showing form |
| Form submitted with invalid data | Show inline validation errors, do not submit |
| `customerChat()` called before identification | Throw `GuestIdentificationRequiredError` (caught by framework layer to show form) |

### Error Types

```typescript
/** Thrown when customerChat is called without identification in guest mode */
export class GuestIdentificationRequiredError extends Error {
  constructor() {
    super("Guest identification required before sending messages");
    this.name = "GuestIdentificationRequiredError";
  }
}
```

## Testing Strategy

### Property-Based Tests (Vitest + fast-check)

The following properties will be tested with minimum 100 iterations each using `fast-check`:

| Property | Module Under Test | Generator Strategy |
|----------|-------------------|-------------------|
| Property 1: Flow activation | `SyncAgentClient` | Random configs with/without externalUserId |
| Property 2: Name validation | `validateName()` | Arbitrary strings, whitespace-only strings |
| Property 3: Email validation | `validateEmail()` | Structured email generators (valid/invalid) |
| Property 4: Message blocking | `useCustomerChat` / client | Random messages + unidentified state |
| Property 5: Persistence round-trip | `GuestStorageManager` | Random valid GuestIdentity objects |
| Property 6: Corrupted storage | `GuestStorageManager` | Random invalid JSON / malformed objects |
| Property 7: Identifier determinism | `generateGuestIdentifier()` | Random email strings with case/whitespace variations |
| Property 8: Metadata flow | Client integration | Random name/email pairs |

**Configuration:**
- Library: `fast-check` (already in devDependencies)
- Runner: Vitest
- Minimum iterations: 100 per property
- Tag format: `Feature: guest-identification-flow, Property {N}: {title}`

### Unit Tests (Example-Based)

- Form renders with correct fields (name, email, phone)
- Default text values applied when no config provided
- `className` prop applied to form container
- `onSubmit` callback invoked with correct data
- `isIdentified` state transitions correctly in React hook
- `GuestIdentificationForm` component renders and handles submission
- localStorage fallback to memory when unavailable
- Transition timing (form hidden within 300ms of submission)
- `getGuestIdentity()` method exposed on client
- `onGuestIdentified` callback in CustomerChatOptions

### Integration Tests

- Full flow: form display → submission → chat message sent with correct metadata
- Returning visitor: page reload → identity loaded from storage → chat works immediately
- Network error recovery: identity retained after failed first message
