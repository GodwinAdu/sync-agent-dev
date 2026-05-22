# Design Document: Customer Chat Cross-Framework & Documentation

## Overview

This design extends the pre-built `<SyncAgentCustomerChat>` component to Angular and Vue SDK packages while providing comprehensive documentation across all five SDK packages. The architecture prioritizes code sharing through the `@syncagent/js` core package (theme engine, validation, types) and framework-idiomatic implementations for the UI layer.

The key architectural decisions are:
1. **Move the theme engine to `@syncagent/js`** — enables Angular and Vue to import `computeTheme()` without depending on `@syncagent/react`
2. **Angular: standalone component with signals** — leverages the existing `CustomerChatService` and Angular's signal-based reactivity
3. **Vue: SFC with composable** — leverages the existing `useCustomerChat` composable and Vue's Composition API
4. **Inline styles for style encapsulation** — matches the React implementation pattern (no external CSS, no style leakage)

## Architecture

```mermaid
graph TD
    subgraph "@syncagent/js (core)"
        ThemeEngine["computeTheme() + ThemeColors"]
        Client["SyncAgentClient"]
        GuestValidation["validateGuestForm() + generateGuestIdentifier()"]
        Types["Types: SyncAgentConfig, GuestIdentity, etc."]
    end

    subgraph "@syncagent/react"
        ReactComponent["<SyncAgentCustomerChat>"]
        ReactHook["useCustomerChat()"]
        ReactComponents["ChatHeader, ChatPanel, MessageInput, etc."]
    end

    subgraph "@syncagent/angular"
        AngularComponent["<syncagent-customer-chat>"]
        AngularService["CustomerChatService"]
        AngularPusher["PusherService (internal)"]
    end

    subgraph "@syncagent/vue"
        VueComponent["<SyncAgentCustomerChat>"]
        VueComposable["useCustomerChat()"]
        VuePusher["usePusherMessages() (internal)"]
    end

    subgraph "@syncagent/nextjs"
        NextConfig["createCustomerServerConfig()"]
    end

    ReactComponent --> ReactHook
    ReactComponent --> ThemeEngine
    ReactHook --> Client

    AngularComponent --> AngularService
    AngularComponent --> ThemeEngine
    AngularComponent --> AngularPusher
    AngularService --> Client

    VueComponent --> VueComposable
    VueComponent --> ThemeEngine
    VueComponent --> VuePusher
    VueComposable --> Client

    NextConfig --> Client
    ReactComponent --> GuestValidation
    AngularComponent --> GuestValidation
    VueComponent --> GuestValidation
```

### Dependency Flow

- `@syncagent/angular` → `@syncagent/js` (peer dependency)
- `@syncagent/vue` → `@syncagent/js` (peer dependency)
- `@syncagent/react` → `@syncagent/js` (peer dependency)
- `@syncagent/nextjs` → `@syncagent/react` + `@syncagent/js` (peer dependencies)

No framework package depends on another framework package.

## Components and Interfaces

### 1. Theme Engine Migration (`@syncagent/js`)

The `computeTheme()` function and `ThemeColors` type are moved from `packages/react/src/customer-chat-theme.ts` to `packages/js/src/theme.ts`. The React package re-exports from `@syncagent/js` for backward compatibility.

```typescript
// packages/js/src/theme.ts — moved from packages/react/src/customer-chat-theme.ts
export interface ThemeColors {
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

export function computeTheme(accentColor?: string, darkMode?: boolean): ThemeColors;
export function relativeLuminance(r: number, g: number, b: number): number;
export function contrastRatio(color1: [number, number, number], color2: [number, number, number]): number;
```

**Migration strategy:**
1. Copy `customer-chat-theme.ts` to `packages/js/src/theme.ts`
2. Export from `packages/js/src/index.ts`
3. Replace `packages/react/src/customer-chat-theme.ts` with a re-export: `export { computeTheme, type ThemeColors, relativeLuminance, contrastRatio } from "@syncagent/js";`
4. Angular and Vue import directly from `@syncagent/js`

### 2. Angular Standalone Component

```typescript
// packages/angular/src/customer-chat.component.ts
import { Component, Input, Output, EventEmitter, ViewEncapsulation, 
         signal, computed, effect, ElementRef, ViewChild, OnInit, OnDestroy } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { computeTheme, type ThemeColors, type SyncAgentConfig, type GuestIdentity, type GuestFormConfig } from "@syncagent/js";
import { CustomerChatService } from "./customer-chat.service";

@Component({
  selector: "syncagent-customer-chat",
  standalone: true,
  imports: [CommonModule, FormsModule],
  encapsulation: ViewEncapsulation.None, // Uses scoped class prefixes instead
  providers: [CustomerChatService],      // Each instance gets its own service
  template: `...`,                       // Inline template (see below)
  styles: []                             // All styles are inline via [style] bindings
})
export class SyncAgentCustomerChatComponent implements OnInit, OnDestroy {
  // --- Connection Inputs ---
  @Input() config?: SyncAgentConfig;
  @Input() apiKey?: string;
  @Input() connectionString?: string;

  // --- User Identity ---
  @Input() externalUserId?: string;

  // --- Display Mode ---
  @Input() mode: "floating" | "inline" = "floating";
  @Input() position: "bottom-right" | "bottom-left" = "bottom-right";
  @Input() defaultOpen: boolean = false;

  // --- Content ---
  @Input() title: string = "Customer Support";
  @Input() subtitle: string = "How can we help you?";
  @Input() placeholder: string = "Type your message...";
  @Input() welcomeMessage?: string;

  // --- Theming ---
  @Input() accentColor?: string;
  @Input() darkMode: boolean = false;
  @Input() className?: string;

  // --- Guest Form ---
  @Input() guestForm?: GuestFormConfig;

  // --- Real-time ---
  @Input() pusherKey?: string;
  @Input() pusherCluster?: string;

  // --- Metadata ---
  @Input() metadata?: Record<string, any>;

  // --- Output Events ---
  @Output() escalated = new EventEmitter<void>();
  @Output() resolved = new EventEmitter<string>();
  @Output() guestIdentified = new EventEmitter<GuestIdentity>();

  // --- Internal State ---
  readonly theme = computed(() => computeTheme(this.accentColor, this.darkMode));
  readonly isOpen = signal<boolean>(this.defaultOpen);

  constructor(private chatService: CustomerChatService) {}
}
```

**Key architectural decisions for Angular:**
- **Standalone component** — no NgModule required, simplifies consumption
- **ViewEncapsulation.None + scoped class prefixes** — inline styles via `[style]` bindings match the React pattern exactly, avoiding CSS leakage without Shadow DOM overhead
- **Component-level `providers: [CustomerChatService]`** — each component instance gets its own service, enabling multiple chat widgets on one page
- **Signals for reactive state** — `computed()` for derived values (theme), `signal()` for local UI state (isOpen)
- **Delegates to `CustomerChatService`** — the existing service handles all API communication, guest identification, and state management
- **Internal Pusher service** — a lightweight injectable that wraps Pusher subscription/unsubscription lifecycle

### 3. Angular Internal Pusher Service

```typescript
// packages/angular/src/pusher.service.ts (internal, not exported)
@Injectable()
export class PusherService implements OnDestroy {
  private pusher: any = null;
  private channel: any = null;
  private pollingInterval: any = null;

  readonly isConnected = signal(false);
  readonly newMessage$ = new Subject<PusherMessage>();

  connect(pusherKey: string, cluster: string, conversationId: string, existingIds: Set<string>): void;
  disconnect(): void;
  ngOnDestroy(): void;
}
```

### 4. Vue Single-File Component

```vue
<!-- packages/vue/src/SyncAgentCustomerChat.vue -->
<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from "vue";
import { computeTheme, type SyncAgentConfig, type GuestIdentity, type GuestFormConfig } from "@syncagent/js";
import { useCustomerChat } from "./customer-chat";
import { usePusherMessages } from "./use-pusher-messages";

// Props
const props = withDefaults(defineProps<{
  config?: SyncAgentConfig;
  apiKey?: string;
  connectionString?: string;
  externalUserId?: string;
  mode?: "floating" | "inline";
  position?: "bottom-right" | "bottom-left";
  defaultOpen?: boolean;
  title?: string;
  subtitle?: string;
  placeholder?: string;
  welcomeMessage?: string;
  accentColor?: string;
  darkMode?: boolean;
  className?: string;
  guestForm?: GuestFormConfig;
  pusherKey?: string;
  pusherCluster?: string;
  metadata?: Record<string, any>;
}>(), {
  mode: "floating",
  position: "bottom-right",
  defaultOpen: false,
  title: "Customer Support",
  subtitle: "How can we help you?",
  placeholder: "Type your message...",
  darkMode: false,
});

// Emits
const emit = defineEmits<{
  escalated: [];
  resolved: [conversationId: string];
  "guest-identified": [identity: GuestIdentity];
}>();

// Theme computation
const theme = computed(() => computeTheme(props.accentColor, props.darkMode));

// Panel state
const isOpen = ref(props.mode === "inline" ? true : props.defaultOpen);
</script>

<template>
  <!-- Floating mode: toggle button + panel -->
  <!-- Inline mode: always-visible panel -->
</template>

<style scoped>
/* Minimal scoped styles for animations only — all colors via inline styles */
</style>
```

**Key architectural decisions for Vue:**
- **`<script setup>` with `defineProps`/`defineEmits`** — idiomatic Vue 3 Composition API
- **`withDefaults`** — provides default values matching React implementation
- **`computed()` for theme** — reactive recomputation when accentColor or darkMode changes
- **Scoped styles** — Vue's `<style scoped>` prevents style leakage naturally
- **Delegates to `useCustomerChat` composable** — the existing composable handles all API communication
- **Internal `usePusherMessages` composable** — mirrors the React hook pattern

### 5. Vue Internal Pusher Composable

```typescript
// packages/vue/src/use-pusher-messages.ts (internal, not exported)
export interface UsePusherMessagesOptions {
  enabled: Ref<boolean>;
  pusherKey: string;
  pusherCluster: string;
  conversationId: Ref<string | null>;
  existingMessageIds: Ref<Set<string>>;
  onMessage: (message: PusherMessage) => void;
  onConnectionChange: (connected: boolean) => void;
}

export function usePusherMessages(options: UsePusherMessagesOptions): {
  isConnected: Ref<boolean>;
  disconnect: () => void;
};
```

### 6. Configuration Resolution (shared pattern)

All three framework components follow the same configuration priority:

1. `config` prop/input — use directly
2. `apiKey` + `connectionString` individual props/inputs — build config
3. Error if nothing provided

```typescript
// Shared logic (implemented in each framework idiomatically)
function resolveConfig(config?: SyncAgentConfig, apiKey?: string, connectionString?: string): SyncAgentConfig {
  if (config) return config;
  if (apiKey && connectionString) {
    return { apiKey, connectionString, customerMode: true };
  }
  throw new Error("Provide either a `config` object or both `apiKey` and `connectionString`");
}
```

## Data Models

### Shared Types (from `@syncagent/js`)

All framework components use the same types from the core package:

| Type | Purpose |
|------|---------|
| `SyncAgentConfig` | Client configuration (apiKey, connectionString, customerMode, etc.) |
| `ThemeColors` | Complete color palette generated by `computeTheme()` |
| `GuestIdentity` | Guest user data (name, email, phone, guestId) |
| `GuestFormConfig` | Custom form text configuration |
| `Message` | Chat message (role + content) |
| `CustomerChatResult` | API response (conversationId, response, escalated, resolved, etc.) |
| `PusherMessage` | Real-time message with id and timestamp |

### Component State Model

Each framework component manages the same state shape:

```typescript
interface CustomerChatState {
  // UI state
  isOpen: boolean;              // Panel visibility (floating mode)
  theme: ThemeColors;           // Computed from accentColor + darkMode

  // Chat state (from service/composable/hook)
  messages: Message[];
  conversationId: string | null;
  isLoading: boolean;
  isEscalated: boolean;
  isResolved: boolean;
  error: Error | null;
  welcomeMessage: string | null;

  // Guest state
  isIdentified: boolean;
  guestIdentity: GuestIdentity | null;

  // Pusher state
  pusherMessages: DisplayMessage[];
  pusherConnected: boolean;

  // Rating state
  ratingSubmitted: boolean;
}
```

### DisplayMessage (internal to each component)

```typescript
interface DisplayMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  systemType?: "escalation" | "resolution" | "info";
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Theme Engine Determinism

*For any* valid CSS color string (hex 3/6-digit, rgb(), hsl()) and any boolean dark mode flag, calling `computeTheme(color, darkMode)` multiple times with the same inputs SHALL always produce an identical `ThemeColors` object.

**Validates: Requirements 11.3**

### Property 2: Theme Engine WCAG Contrast Compliance

*For any* valid CSS color string (hex 3/6-digit, rgb(), hsl()) and any boolean dark mode flag, the `ThemeColors` object produced by `computeTheme(color, darkMode)` SHALL satisfy:
- `contrastRatio(text, background) >= 4.5`
- `contrastRatio(textSecondary, background) >= 4.5`
- `contrastRatio(userBubbleText, userBubble) >= 4.5`
- `contrastRatio(assistantBubbleText, assistantBubble) >= 4.5`
- `contrastRatio(accent, background) >= 3.0`

**Validates: Requirements 11.4, 11.5**

## Error Handling

### Configuration Errors

| Scenario | Behavior |
|----------|----------|
| No config, no apiKey/connectionString | Throw descriptive error at component initialization |
| Invalid apiKey (empty string) | Throw error: "apiKey is required and cannot be empty" |
| Invalid connectionString (empty) | Throw error: "connectionString is required and cannot be empty" |
| Invalid accentColor | Fall back to default `#6366f1` (no error thrown) |

### Runtime Errors

| Scenario | Behavior |
|----------|----------|
| API call fails (network) | Display inline error message, preserve messages, keep input enabled |
| API call fails (server error) | Display inline error message, preserve messages, keep input enabled |
| Pusher connection fails | Silent fallback — no user-visible error, polling fallback activates |
| Pusher subscription error | Silent fallback to polling |
| Rating submission fails | Show inline error with retry button, keep controls enabled |
| Guest form validation fails | Show inline errors adjacent to invalid fields |

### Error Display Pattern

Errors are displayed inline within the chat panel as system messages (not as alerts or toasts). This matches the React implementation pattern:

```typescript
// Error displayed as a system message in the chat panel
{
  id: "error-inline",
  role: "system",
  content: error.message || "Something went wrong. Please try again.",
  systemType: "info"
}
```

### Cleanup on Destroy

- Angular: `ngOnDestroy()` disconnects Pusher, clears polling intervals
- Vue: `onUnmounted()` disconnects Pusher, clears polling intervals
- Both frameworks ensure no memory leaks from subscriptions or timers

## Testing Strategy

### Property-Based Tests (Theme Engine)

The theme engine (`computeTheme`) is a pure function with clear input/output behavior and universal properties that should hold across a wide input space. Property-based testing is appropriate here.

**Library:** `fast-check` (already available in the monorepo's test infrastructure)

**Configuration:**
- Minimum 100 iterations per property test
- Custom arbitraries for valid CSS color strings (hex, rgb, hsl)

**Tag format:** `Feature: customer-chat-cross-framework-docs, Property {number}: {property_text}`

Each correctness property maps to a single property-based test:
- Property 1 → determinism test (same input → same output)
- Property 2 → WCAG contrast compliance test (all pairs meet thresholds)

### Unit Tests (Example-Based)

| Area | Test Focus |
|------|-----------|
| Angular component rendering | Mode switching, default values, DOM structure |
| Angular guest flow | Form display/hide, validation errors, transition timing |
| Angular messaging | Message display, loading state, error handling |
| Angular accessibility | ARIA roles, keyboard navigation, focus management |
| Vue component rendering | Mode switching, default values, DOM structure |
| Vue guest flow | Form display/hide, validation errors, transition timing |
| Vue messaging | Message display, loading state, error handling |
| Vue accessibility | ARIA roles, keyboard navigation, focus management |
| Config resolution | Priority order, error cases |

### Integration Tests

| Area | Test Focus |
|------|-----------|
| Pusher integration (Angular) | Subscribe on escalation, deduplication, disconnect on resolve |
| Pusher integration (Vue) | Subscribe on escalation, deduplication, disconnect on resolve |
| Cross-framework parity | Same inputs produce same visible behavior |

### Test Frameworks

- **Angular:** Jest + Angular Testing Library (`@testing-library/angular`)
- **Vue:** Vitest + Vue Test Utils (`@vue/test-utils`)
- **Theme engine:** Vitest + fast-check (property-based)

### Documentation Validation

Documentation completeness is validated through manual review checklist:
- Each package README contains required sections
- Code examples compile (verified via TypeScript `--noEmit` check)
- Props/inputs tables are complete and match implementation
