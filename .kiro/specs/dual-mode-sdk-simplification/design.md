# Design Document: Dual-Mode SDK Simplification

## Overview

This design introduces a unified client pattern across all SyncAgent SDK packages (JS, React, Vue, Angular, Next.js) that allows developers to use both database agent mode and customer agent mode from a single client instance. The key insight is that `externalUserId` presence in the config is sufficient to determine dual-mode capability — no separate `createDual()` call or two-client management is needed.

The unified approach:
- **JS Core**: A single `SyncAgentClient` instance enables `customerChat()` when `externalUserId` is present in config, regardless of `customerMode` flag
- **React**: A new `useDualChat()` hook returns namespaced `db` and `support` state from one provider
- **Vue**: A new `useDualChat()` composable wraps both modes with reactive state
- **Angular**: A new `DualChatService` combines both services into one injectable
- **Next.js**: A new `createDualServerConfig()` helper produces a unified config object

All existing APIs remain unchanged and functional. The new APIs are purely additive.

## Architecture

```mermaid
graph TD
    subgraph "Developer Code"
        A[Single Config with externalUserId]
    end

    subgraph "@syncagent/js"
        B[SyncAgentClient]
        B -->|chat\(\)| C["/api/v1/chat"]
        B -->|customerChat\(\)| D["/api/v1/customer-chat"]
    end

    subgraph "@syncagent/react"
        E[SyncAgentProvider] --> F[useDualChat\(\)]
        F --> G["{ db: UseSyncAgentReturn, support: UseCustomerChatReturn }"]
    end

    subgraph "@syncagent/vue"
        H[useDualChat\(\)] --> I["{ db: reactive state, support: reactive state }"]
    end

    subgraph "@syncagent/angular"
        J[DualChatService] --> K[dbMessages / supportMessages signals]
    end

    subgraph "@syncagent/nextjs"
        L[createDualServerConfig\(\)] --> M[Unified config object]
    end

    A --> B
    A --> E
    A --> H
    A --> J
    A --> L
```

### Design Decisions

1. **`externalUserId` as the enablement signal**: Rather than introducing a new `dualMode: true` flag, the presence of a non-empty `externalUserId` is the sole determinant. This is simpler and avoids config conflicts.

2. **Deprecate `createDual()` softly**: The static factory remains functional but emits a console warning. This gives developers time to migrate without breaking existing code.

3. **Namespaced return objects**: `useDualChat()` returns `{ db, support }` rather than flat merged state. This prevents naming collisions (both modes have `messages`, `isLoading`, etc.) and makes the API self-documenting.

4. **No runtime mode switching**: The client doesn't "switch" modes. Both `chat()` and `customerChat()` are always available methods — the config just determines whether `customerChat()` is allowed to execute.

## Components and Interfaces

### 1. Core JS SDK (`@syncagent/js`)

#### Modified: `SyncAgentClient` constructor

The constructor logic changes to enable `customerChat()` based on `externalUserId` presence:

```typescript
// Before: customerChat() only works if customerMode: true
// After: customerChat() works if externalUserId is non-empty OR customerMode is true

constructor(config: SyncAgentConfig) {
  // ... existing validation ...
  this.externalUserId = config.externalUserId || null;
  // Enable customer mode if externalUserId is provided, regardless of customerMode flag
  this.customerMode = !!(config.customerMode || config.externalUserId);
}
```

#### Modified: `customerChat()` guard

```typescript
async customerChat(message: string, options: CustomerChatOptions = {}): Promise<CustomerChatResult> {
  if (!this.customerMode) {
    throw new Error(
      "SyncAgent: customerChat() requires externalUserId in config (or customerMode: true)"
    );
  }
  if (!this.externalUserId) {
    throw new Error(
      "SyncAgent: customerChat() requires externalUserId to be set in config"
    );
  }
  // ... rest unchanged ...
}
```

#### Modified: `createDual()` — deprecation warning

```typescript
static createDual(config: DualClientConfig): DualClient {
  console.warn(
    "[SyncAgent] createDual() is deprecated. Pass externalUserId directly to new SyncAgentClient() to enable both modes on a single instance."
  );
  // ... existing implementation unchanged ...
}
```

#### New: `rateConversation()` guard

```typescript
async rateConversation(conversationId: string, rating: number): Promise<void> {
  if (!this.customerMode) {
    throw new Error("SyncAgent: rateConversation() requires externalUserId in config");
  }
  // ... existing implementation ...
}
```

### 2. React SDK (`@syncagent/react`)

#### New: `useDualChat()` hook

```typescript
// packages/react/src/use-dual-chat.ts

import { useSyncAgent } from "./use-sync-agent";
import { useCustomerChat } from "./use-customer-chat";
import { useSyncAgentClient } from "./provider";
import type { UseSyncAgentReturn } from "./use-sync-agent";
import type { UseCustomerChatReturn } from "./use-customer-chat";

export interface UseDualChatOptions {
  /** Extra context for DB mode */
  context?: Record<string, any>;
  /** Called when DB tool returns structured data */
  onData?: (data: ToolData) => void;
  /** Called when customer conversation is escalated */
  onEscalated?: () => void;
  /** Called when customer conversation is resolved */
  onResolved?: (conversationId: string) => void;
}

export interface DualChatReturn {
  db: UseSyncAgentReturn;
  support: UseCustomerChatReturn;
}

export function useDualChat(options: UseDualChatOptions = {}): DualChatReturn {
  const client = useSyncAgentClient(); // throws if outside provider

  const db = useSyncAgent({
    client,
    context: options.context,
    onData: options.onData,
  });

  const support = useCustomerChat({
    client,
    onEscalated: options.onEscalated,
    onResolved: options.onResolved,
  });

  return { db, support };
}
```

### 3. Vue SDK (`@syncagent/vue`)

#### New: `useDualChat()` composable

```typescript
// packages/vue/src/dual-chat.ts

import { useSyncAgent, type UseSyncAgentReturn } from "./composables";
import { useCustomerChat, type UseCustomerChatReturn } from "./customer-chat";
import type { DualClient } from "@syncagent/js";

export interface UseDualChatOptions {
  client: DualClient;
  context?: Record<string, any>;
  onData?: (data: any) => void;
  onEscalated?: () => void;
  onResolved?: (conversationId: string) => void;
}

export interface DualChatReturn {
  db: UseSyncAgentReturn;
  support: UseCustomerChatReturn;
}

export function useDualChat(options: UseDualChatOptions): DualChatReturn {
  if (!options.client) {
    throw new Error("useDualChat: a valid DualClient instance is required");
  }

  const db = useSyncAgent({
    client: options.client.db,
    context: options.context,
    onData: options.onData,
  });

  const support = useCustomerChat({
    client: options.client.support,
    onEscalated: options.onEscalated,
    onResolved: options.onResolved,
  });

  return { db, support };
}
```

### 4. Angular SDK (`@syncagent/angular`)

#### New: `DualChatService`

```typescript
// packages/angular/src/dual-chat.service.ts

import { Injectable, signal } from "@angular/core";
import { BehaviorSubject } from "rxjs";
import {
  SyncAgentClient,
  type SyncAgentConfig,
  type Message,
  type ToolData,
  type CustomerChatResult,
  type CustomerChatOptions,
} from "@syncagent/js";

export interface DualChatServiceConfig extends SyncAgentConfig {
  context?: Record<string, any>;
  onData?: (data: ToolData) => void;
  onEscalated?: () => void;
  onResolved?: (conversationId: string) => void;
}

@Injectable()
export class DualChatService {
  private client: SyncAgentClient | null = null;
  private abortController: AbortController | null = null;
  private _context?: Record<string, any>;
  private _onData?: (data: ToolData) => void;
  private _onEscalated?: () => void;
  private _onResolved?: (conversationId: string) => void;

  // DB mode state
  readonly isConfigured = signal(false);
  readonly dbMessages = signal<Message[]>([]);
  readonly dbIsLoading = signal(false);
  readonly dbError = signal<Error | null>(null);
  readonly dbStatus = signal<{ step: string; label: string } | null>(null);
  readonly dbLastData = signal<ToolData | null>(null);

  // Support mode state
  readonly supportMessages = signal<Message[]>([]);
  readonly supportIsLoading = signal(false);
  readonly supportError = signal<Error | null>(null);
  readonly supportConversationId = signal<string | null>(null);
  readonly supportIsEscalated = signal(false);
  readonly supportIsResolved = signal(false);

  // RxJS observables
  private _dbMessages$ = new BehaviorSubject<Message[]>([]);
  private _dbIsLoading$ = new BehaviorSubject(false);
  private _dbError$ = new BehaviorSubject<Error | null>(null);
  private _supportMessages$ = new BehaviorSubject<Message[]>([]);
  private _supportIsLoading$ = new BehaviorSubject(false);
  private _supportError$ = new BehaviorSubject<Error | null>(null);

  readonly dbMessages$ = this._dbMessages$.asObservable();
  readonly dbIsLoading$ = this._dbIsLoading$.asObservable();
  readonly dbError$ = this._dbError$.asObservable();
  readonly supportMessages$ = this._supportMessages$.asObservable();
  readonly supportIsLoading$ = this._supportIsLoading$.asObservable();
  readonly supportError$ = this._supportError$.asObservable();

  configure(config: DualChatServiceConfig): void {
    this.client = new SyncAgentClient(config);
    this._context = config.context;
    this._onData = config.onData;
    this._onEscalated = config.onEscalated;
    this._onResolved = config.onResolved;
    this.isConfigured.set(true);
  }

  async sendDbMessage(content: string): Promise<void> {
    if (!this.client) throw new Error("DualChatService: call configure() first");
    // ... streaming chat logic using this.client.chat() ...
  }

  async sendSupportMessage(content: string, metadata?: Record<string, any>): Promise<void> {
    if (!this.client) throw new Error("DualChatService: call configure() first");
    // ... customer chat logic using this.client.customerChat() ...
  }

  stop(): void { this.abortController?.abort(); }

  reset(): void {
    this.abortController?.abort();
    // Reset all state signals and observables
  }
}
```

### 5. Next.js SDK (`@syncagent/nextjs`)

#### New: `createDualServerConfig()`

```typescript
// packages/nextjs/src/server.ts (addition)

export interface DualServerConfig {
  db: SyncAgentConfig;
  support: SyncAgentConfig;
}

export function createDualServerConfig(
  options: ServerConfigOptions & { externalUserId: string }
): DualServerConfig {
  if (!options.apiKey) {
    throw new Error("@syncagent/nextjs: apiKey is required");
  }
  if (!options.externalUserId) {
    throw new Error("@syncagent/nextjs: externalUserId is required for dual mode");
  }
  if (!options.connectionString && !options.toolsOnly) {
    throw new Error("@syncagent/nextjs: connectionString is required (or set toolsOnly: true)");
  }

  const { externalUserId, ...shared } = options;

  const db = createServerConfig(shared);
  const support = createServerConfig({
    ...shared,
    customerMode: true,
    externalUserId,
  });

  return { db, support };
}
```

## Data Models

### New Types

```typescript
// Added to packages/js/src/types.ts

/** Return type for the React useDualChat() hook */
export interface DualChatReturn {
  db: {
    messages: Message[];
    isLoading: boolean;
    error: Error | null;
    status: { step: string; label: string } | null;
    lastData: ToolData | null;
    sendMessage: (content: string) => Promise<void>;
    stop: () => void;
    reset: () => void;
  };
  support: {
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
  };
}

/** Options for useDualChat() hook/composable */
export interface DualChatOptions {
  context?: Record<string, any>;
  onData?: (data: ToolData) => void;
  onEscalated?: () => void;
  onResolved?: (conversationId: string) => void;
}

/** Config type alias for unified client (same as SyncAgentConfig with externalUserId required) */
export type UnifiedConfig = SyncAgentConfig & { externalUserId: string };
```

### Modified Types

No existing types are modified. The `SyncAgentConfig` interface already has `externalUserId?: string` — the behavioral change is purely in the constructor logic.

### Type-Level Safety (Advanced)

For TypeScript compile-time enforcement (Requirement 8), we use method overloads:

```typescript
// Conceptual approach — actual implementation uses runtime checks
// with overloaded signatures for IDE autocomplete

export class SyncAgentClient {
  // When config has externalUserId, both methods are available
  chat(messages: Message[], options?: ChatOptions): Promise<ChatResult>;
  customerChat(message: string, options?: CustomerChatOptions): Promise<CustomerChatResult>;
  rateConversation(conversationId: string, rating: number): Promise<void>;
}
```

> **Note**: Full compile-time enforcement via conditional types (making `customerChat` return `never` without `externalUserId`) would require a generic class parameter `SyncAgentClient<TConfig>`. This adds complexity for marginal benefit since runtime errors are already clear. The implementation will use runtime guards with clear error messages, and the `useDualChat()` hook provides type-safe access by construction (the `support` sub-object only exposes customer methods).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Config with externalUserId enables dual mode

*For any* valid `SyncAgentConfig` with a non-empty `externalUserId` string, the constructed `SyncAgentClient` SHALL allow both `chat()` and `customerChat()` to be called without throwing a configuration error, regardless of whether `customerMode` is explicitly set.

**Validates: Requirements 1.1, 1.5**

### Property 2: Missing externalUserId rejects customer mode

*For any* `SyncAgentConfig` where `externalUserId` is omitted, empty, or undefined (and `customerMode` is not `true`), calling `customerChat()` on the constructed `SyncAgentClient` SHALL throw an error containing the text "externalUserId" or "customerMode".

**Validates: Requirements 1.2, 2.3**

### Property 3: Config field acceptance

*For any* valid `SyncAgentConfig` object containing arbitrary combinations of all supported fields (apiKey, connectionString, filter, operations, tools, systemInstruction, language, maxResults, sensitiveFields, confirmWrites, toolsOnly, externalUserId), the `SyncAgentClient` constructor SHALL not throw an error.

**Validates: Requirements 1.3**

### Property 4: Mode state isolation

*For any* sequence of interleaved `chat()` and `customerChat()` calls on a single `SyncAgentClient` instance, the messages array passed to `chat()` SHALL never be modified by `customerChat()` calls, and the `conversationId` managed by `customerChat()` SHALL never be affected by `chat()` calls.

**Validates: Requirements 2.5, 2.6, 3.3, 4.3**

### Property 5: createDualServerConfig output structure

*For any* valid input to `createDualServerConfig()` (with non-empty apiKey, connectionString, and externalUserId), the returned object SHALL contain a `db` property without `customerMode: true` and a `support` property with `customerMode: true` and the provided `externalUserId`.

**Validates: Requirements 6.2**

### Property 6: createDualServerConfig validation

*For any* input to `createDualServerConfig()` where `apiKey` is empty/missing OR `externalUserId` is empty/missing, the function SHALL throw an error whose message identifies the missing parameter.

**Validates: Requirements 6.4**

## Error Handling

| Scenario | Error Message | Thrown By |
|----------|--------------|-----------|
| `customerChat()` called without `externalUserId` or `customerMode` | `"SyncAgent: customerChat() requires externalUserId in config (or customerMode: true)"` | `SyncAgentClient.customerChat()` |
| `rateConversation()` called without customer mode enabled | `"SyncAgent: rateConversation() requires externalUserId in config"` | `SyncAgentClient.rateConversation()` |
| `createDual()` called without `externalUserId` | `"SyncAgent.createDual: externalUserId is required"` | `SyncAgentClient.createDual()` |
| `useDualChat()` called outside `<SyncAgentProvider>` | `"useDualChat must be used within a <SyncAgentProvider>"` | `useDualChat()` hook |
| Vue `useDualChat()` called with null/undefined client | `"useDualChat: a valid DualClient instance is required"` | Vue `useDualChat()` |
| Angular `sendDbMessage()`/`sendSupportMessage()` before `configure()` | `"DualChatService: call configure() first"` | `DualChatService` |
| Angular `sendSupportMessage()` without `externalUserId` | `"DualChatService: externalUserId is required for customer chat"` | `DualChatService` |
| `createDualServerConfig()` missing `apiKey` | `"@syncagent/nextjs: apiKey is required"` | `createDualServerConfig()` |
| `createDualServerConfig()` missing `externalUserId` | `"@syncagent/nextjs: externalUserId is required for dual mode"` | `createDualServerConfig()` |
| `createDualServerConfig()` missing `connectionString` (without `toolsOnly`) | `"@syncagent/nextjs: connectionString is required (or set toolsOnly: true)"` | `createDualServerConfig()` |

### Deprecation Warning

When `createDual()` is called, a single `console.warn` is emitted:
```
[SyncAgent] createDual() is deprecated. Pass externalUserId directly to new SyncAgentClient() to enable both modes on a single instance.
```

This is a warning only — no error is thrown, and the method continues to function identically.

## Testing Strategy

### Property-Based Tests (fast-check)

The project will use [fast-check](https://github.com/dubzzz/fast-check) for property-based testing in TypeScript/JavaScript.

**Configuration:**
- Minimum 100 iterations per property test
- Each test tagged with: `Feature: dual-mode-sdk-simplification, Property {N}: {title}`

**Properties to implement:**

1. **Config enables dual mode** — Generate random non-empty strings for `externalUserId`, construct client, verify `customerChat()` does not throw a config error (mock fetch to avoid network calls).
2. **Missing externalUserId rejects customer mode** — Generate configs with `externalUserId` as `undefined` or empty string (and `customerMode` not `true`), verify `customerChat()` throws.
3. **Config field acceptance** — Generate random valid configs with all fields populated, verify constructor succeeds.
4. **Mode state isolation** — Generate random interleaved call sequences, verify no cross-contamination (using mocked fetch).
5. **createDualServerConfig output structure** — Generate random valid inputs, verify output shape.
6. **createDualServerConfig validation** — Generate inputs with missing required fields, verify correct error.

### Unit Tests (example-based)

- React `useDualChat()` returns correct shape with both `db` and `support` keys
- React `useDualChat()` throws outside provider
- Vue `useDualChat()` returns reactive state for both modes
- Vue `useDualChat()` throws with null client
- Angular `DualChatService` exposes correct signals and observables
- Angular `DualChatService` throws before `configure()`
- `createDual()` emits deprecation warning
- Backward compatibility: existing hooks/services/functions work unchanged

### Type Tests (compile-time)

- Verify `DualChatReturn`, `DualChatOptions`, `UnifiedConfig` are importable from `@syncagent/js` and `@syncagent/react`
- Verify `useDualChat()` return type has correct sub-object shapes
- Verify existing type exports still compile

### Integration Tests

- End-to-end: unified client sends to correct endpoints (`/api/v1/chat` vs `/api/v1/customer-chat`)
- End-to-end: `createDualServerConfig()` produces configs that work with `SyncAgentClient`
