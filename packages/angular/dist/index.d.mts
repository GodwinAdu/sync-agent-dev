import * as rxjs from 'rxjs';
import { Subject } from 'rxjs';
import * as _angular_core from '@angular/core';
import { OnDestroy, OnInit, EventEmitter, ElementRef } from '@angular/core';
import { Message, ToolData, SyncAgentConfig, GuestIdentity, GuestFormConfig, ThemeColors } from '@syncagent/js';
export { ChatOptions, ChatResult, CustomerChatOptions, CustomerChatResult, FieldValidationResult, GuestFormConfig, GuestIdentificationRequiredError, GuestIdentity, Message, SyncAgentClient, SyncAgentConfig, ThemeColors, ToolData, ToolDefinition, ToolParameter, detectPageContext, generateGuestIdentifier, validateEmail, validateGuestForm, validateName } from '@syncagent/js';

interface SyncAgentServiceConfig extends SyncAgentConfig {
    context?: Record<string, any>;
    onData?: (data: ToolData) => void;
    /** Called when an error occurs during chat — useful for logging to Sentry, etc. */
    onError?: (error: Error) => void;
    /** Called when a status update occurs */
    onStatus?: (step: string, label: string) => void;
}
/**
 * Angular service for SyncAgent chat.
 * Provide at component or module level.
 *
 * @example
 * // app.component.ts
 * @Component({
 *   providers: [SyncAgentService],
 * })
 * export class AppComponent {
 *   constructor(private agent: SyncAgentService) {
 *     agent.configure({
 *       apiKey: environment.syncagentKey,
 *       connectionString: environment.databaseUrl,
 *     });
 *   }
 * }
 */
declare class SyncAgentService {
    private client;
    private abortController;
    private _context?;
    private _onData?;
    private _onError?;
    private _onStatus?;
    readonly isConfigured: _angular_core.WritableSignal<boolean>;
    readonly messages: _angular_core.WritableSignal<Message[]>;
    readonly isLoading: _angular_core.WritableSignal<boolean>;
    readonly error: _angular_core.WritableSignal<Error | null>;
    readonly status: _angular_core.WritableSignal<{
        step: string;
        label: string;
    } | null>;
    readonly lastData: _angular_core.WritableSignal<ToolData | null>;
    private _messages$;
    private _isLoading$;
    private _error$;
    private _status$;
    private _message$;
    readonly messages$: rxjs.Observable<Message[]>;
    readonly isLoading$: rxjs.Observable<boolean>;
    readonly error$: rxjs.Observable<Error | null>;
    readonly status$: rxjs.Observable<{
        step: string;
        label: string;
    } | null>;
    /** Emits each new message as it arrives */
    readonly message$: rxjs.Observable<Message>;
    configure(config: SyncAgentServiceConfig): void;
    sendMessage(content: string): Promise<void>;
    stop(): void;
    reset(): void;
    private _setMessages;
    private _setLoading;
}

interface CustomerChatServiceConfig extends SyncAgentConfig {
    /** Customer identifier — bypasses guest flow when provided */
    externalUserId?: string;
    /** Called when a guest completes identification */
    onGuestIdentified?: (identity: GuestIdentity) => void;
    /** Called when the conversation is escalated to a human agent */
    onEscalated?: () => void;
    /** Called when the conversation is resolved */
    onResolved?: (conversationId: string) => void;
}
/**
 * Angular service for SyncAgent customer chat mode.
 * Provide at component or module level.
 *
 * @example
 * @Component({
 *   providers: [CustomerChatService],
 * })
 * export class SupportWidgetComponent {
 *   constructor(private chat: CustomerChatService) {
 *     chat.configure({
 *       apiKey: environment.syncagentKey,
 *       connectionString: environment.databaseUrl,
 *       customerMode: true,
 *       externalUserId: currentUser.id,
 *     });
 *   }
 * }
 */
declare class CustomerChatService {
    private client;
    private _onEscalated?;
    private _onResolved?;
    private _onGuestIdentified?;
    readonly isConfigured: _angular_core.WritableSignal<boolean>;
    readonly messages: _angular_core.WritableSignal<Message[]>;
    readonly conversationId: _angular_core.WritableSignal<string | null>;
    readonly isLoading: _angular_core.WritableSignal<boolean>;
    readonly isEscalated: _angular_core.WritableSignal<boolean>;
    readonly isResolved: _angular_core.WritableSignal<boolean>;
    readonly error: _angular_core.WritableSignal<Error | null>;
    readonly welcomeMessage: _angular_core.WritableSignal<string | null>;
    readonly isIdentified: _angular_core.WritableSignal<boolean>;
    readonly guestIdentity: _angular_core.WritableSignal<GuestIdentity | null>;
    private _messages$;
    private _isLoading$;
    private _error$;
    private _escalated$;
    private _resolved$;
    private _isIdentified$;
    private _guestIdentified$;
    readonly messages$: rxjs.Observable<Message[]>;
    readonly isLoading$: rxjs.Observable<boolean>;
    readonly error$: rxjs.Observable<Error | null>;
    /** Emits when the conversation is escalated to a human agent */
    readonly escalated$: rxjs.Observable<void>;
    /** Emits the conversation ID when the conversation is resolved */
    readonly resolved$: rxjs.Observable<string>;
    /** Emits the current identification state */
    readonly isIdentified$: rxjs.Observable<boolean>;
    /** Emits the GuestIdentity when guest identification completes */
    readonly guestIdentified$: rxjs.Observable<GuestIdentity>;
    configure(config: CustomerChatServiceConfig): void;
    sendMessage(content: string, metadata?: Record<string, any>): Promise<void>;
    rateConversation(rating: number): Promise<void>;
    reset(): void;
    /**
     * Submit guest identification data.
     * Validates, generates identifier, persists, and updates state.
     */
    identifyGuest(data: {
        name: string;
        email: string;
        phone?: string;
    }): void;
    private _setIdentified;
    private _setMessages;
    private _setLoading;
}

interface DualChatServiceConfig extends SyncAgentConfig {
    context?: Record<string, any>;
    onData?: (data: ToolData) => void;
    onEscalated?: () => void;
    onResolved?: (conversationId: string) => void;
}
/**
 * Angular service for dual-mode SyncAgent chat (database + customer support).
 * Provides both database agent and customer agent functionality through a single injectable.
 *
 * @example
 * @Component({
 *   providers: [DualChatService],
 * })
 * export class DashboardComponent {
 *   constructor(private dual: DualChatService) {
 *     dual.configure({
 *       apiKey: environment.syncagentKey,
 *       connectionString: environment.databaseUrl,
 *       externalUserId: currentUser.id,
 *     });
 *   }
 *
 *   askDb(question: string) {
 *     this.dual.sendDbMessage(question);
 *   }
 *
 *   askSupport(message: string) {
 *     this.dual.sendSupportMessage(message);
 *   }
 * }
 */
declare class DualChatService {
    private client;
    private config;
    private abortController;
    private _context?;
    private _onData?;
    private _onEscalated?;
    private _onResolved?;
    readonly dbMessages: _angular_core.WritableSignal<Message[]>;
    readonly dbIsLoading: _angular_core.WritableSignal<boolean>;
    readonly dbError: _angular_core.WritableSignal<Error | null>;
    readonly supportMessages: _angular_core.WritableSignal<Message[]>;
    readonly supportIsLoading: _angular_core.WritableSignal<boolean>;
    readonly supportError: _angular_core.WritableSignal<Error | null>;
    readonly supportConversationId: _angular_core.WritableSignal<string | null>;
    readonly supportIsEscalated: _angular_core.WritableSignal<boolean>;
    readonly supportIsResolved: _angular_core.WritableSignal<boolean>;
    private _dbMessages$;
    private _dbIsLoading$;
    private _dbError$;
    readonly dbMessages$: rxjs.Observable<Message[]>;
    readonly dbIsLoading$: rxjs.Observable<boolean>;
    readonly dbError$: rxjs.Observable<Error | null>;
    private _supportMessages$;
    private _supportIsLoading$;
    private _supportError$;
    readonly supportMessages$: rxjs.Observable<Message[]>;
    readonly supportIsLoading$: rxjs.Observable<boolean>;
    readonly supportError$: rxjs.Observable<Error | null>;
    configure(config: DualChatServiceConfig): void;
    sendDbMessage(content: string): Promise<void>;
    sendSupportMessage(content: string, metadata?: Record<string, any>): Promise<void>;
    stop(): void;
    reset(): void;
    private _setDbMessages;
    private _setDbLoading;
    private _setSupportMessages;
    private _setSupportLoading;
}

/**
 * Message type received from Pusher channel — extends Message with a required `id` field.
 */
interface PusherMessage extends Message {
    id: string;
    timestamp?: string;
}
/**
 * Internal Angular service managing Pusher subscription for real-time human agent messages.
 * Falls back to polling when Pusher connection fails.
 *
 * @internal Not exported from the package barrel — used by SyncAgentCustomerChatComponent.
 */
declare class PusherService implements OnDestroy {
    private pusher;
    private channel;
    private pollingInterval;
    private existingIds;
    private cancelled;
    /** Whether Pusher is currently connected */
    readonly isConnected: _angular_core.WritableSignal<boolean>;
    /** Emits new (deduplicated) messages received via Pusher */
    readonly newMessage$: Subject<PusherMessage>;
    /**
     * Connect to a Pusher channel for real-time messages.
     *
     * @param pusherKey - Pusher app key
     * @param cluster - Pusher cluster (e.g. "us2")
     * @param conversationId - The conversation channel to subscribe to
     * @param existingIds - Set of existing message IDs for deduplication
     */
    connect(pusherKey: string, cluster: string, conversationId: string, existingIds: Set<string>): void;
    /**
     * Disconnect from Pusher and stop polling.
     * Cleans up all subscriptions and intervals.
     */
    disconnect(): void;
    ngOnDestroy(): void;
    /**
     * Update the set of existing message IDs for deduplication.
     * Call this when new messages arrive from other sources (e.g. API responses).
     */
    updateExistingIds(ids: Set<string>): void;
    private startPolling;
    private stopPolling;
    private initPusher;
}

/** Display message used internally for rendering the chat panel */
interface DisplayMessage {
    id: string;
    role: "user" | "assistant" | "system";
    content: string;
    timestamp: Date;
    systemType?: "escalation" | "resolution" | "info";
}
/**
 * Pre-built customer support chat widget for Angular.
 *
 * Provides a complete chat experience including guest identification,
 * real-time messaging with AI and human agents, escalation display,
 * and satisfaction rating — all as a single drop-in component.
 *
 * Configuration resolution order:
 * 1. `config` input (from server config or manual object)
 * 2. `apiKey` + `connectionString` individual inputs
 * 3. Throws error if nothing provided
 *
 * ## Accessibility (WCAG AA)
 *
 * The template MUST include the following ARIA attributes:
 *
 * - Container: `role="region"` with `aria-label="Customer chat"`
 * - Chat panel (message list): `role="log"` with `aria-live="polite"` and `aria-label="Chat messages"` and `aria-relevant="additions"`
 * - Header: `aria-label="Chat header"`
 * - Toggle button (floating mode): `aria-label="Open chat"/"Close chat"` with `aria-expanded`
 * - Close button: `aria-label="Close chat"`
 * - Message input form: `role="form"` with `aria-label="Message input"`
 * - Message input field: `aria-label="Type your message"` with `aria-disabled` when loading
 * - Send button: `aria-label="Send message"` with `aria-disabled` when cannot submit
 * - Rating container: `role="group"` with `aria-label="Rate your experience"`
 * - Rating stars container: `role="radiogroup"` with `aria-label="Rating from 1 to 5 stars"`
 * - Each star: `role="radio"` with `aria-checked`, `aria-label="N star(s)"`, roving tabindex
 * - Escalation banner: `role="status"` with `aria-live="polite"` and `aria-label="Escalation status"`
 * - Loading indicator: `role="status"` with `aria-label="Loading response"`
 * - Guest form fields: proper `<label>` elements or `aria-label` attributes
 * - Decorative icons: `aria-hidden="true"`
 *
 * Keyboard navigation:
 * - Tab: moves through interactive elements (toggle, close, input, send, stars)
 * - Enter/Space: activates buttons and submits forms
 * - Arrow Left/Right: navigates between rating stars (roving tabindex)
 * - Enter on input: submits message
 *
 * Focus management:
 * - On guest form → chat transition: focus moves to Message_Input within 100ms
 * - All interactive elements have visible focus indicators (2px outline, 3:1 contrast)
 * - Focus indicators use the accent color from the theme via CSS custom property
 *
 * @example
 * ```html
 * <syncagent-customer-chat
 *   [apiKey]="apiKey"
 *   [connectionString]="connectionString"
 *   [accentColor]="'#6366f1'"
 *   (escalated)="onEscalated()"
 *   (resolved)="onResolved($event)"
 * />
 * ```
 */
declare class SyncAgentCustomerChatComponent implements OnInit, OnDestroy {
    chatService: CustomerChatService;
    private pusherService;
    /** Server config object. When provided, individual apiKey/connectionString inputs are ignored. */
    config?: SyncAgentConfig;
    /** API key for authentication (ignored if config provided) */
    apiKey?: string;
    /** Database connection string (ignored if config provided) */
    connectionString?: string;
    /** Authenticated user ID — skips guest form when provided */
    externalUserId?: string;
    /** "floating" (fixed-position toggle) or "inline" (fills parent). Default: "floating" */
    mode: "floating" | "inline";
    /** Position of floating widget. Default: "bottom-right" */
    position: "bottom-right" | "bottom-left";
    /** Whether floating panel starts open. Default: false */
    defaultOpen: boolean;
    /** Header title text (max 100 chars). Default: "Customer Support" */
    title: string;
    /** Header subtitle text (max 200 chars). Default: "How can we help you?" */
    subtitle: string;
    /** Input placeholder text (max 150 chars). Default: "Type your message..." */
    placeholder: string;
    /** Initial welcome message displayed before any interaction */
    welcomeMessage?: string;
    /** Primary accent color (hex, rgb, or hsl). Default: "#6366f1" */
    accentColor?: string;
    /** Enable dark mode color scheme. Default: false */
    darkMode: boolean;
    /** Additional CSS class on root container */
    className?: string;
    /** Custom guest form configuration (title, subtitle, placeholders, button text) */
    guestForm?: GuestFormConfig;
    /** Pusher app key for real-time human agent messages */
    pusherKey?: string;
    /** Pusher cluster (default: "us2") */
    pusherCluster?: string;
    /** Custom metadata attached to conversations */
    metadata?: Record<string, any>;
    /** Emitted when conversation is escalated to human agent */
    escalated: EventEmitter<void>;
    /** Emitted when conversation is resolved, with conversation ID */
    resolved: EventEmitter<string>;
    /** Emitted after guest form submission with the guest identity */
    guestIdentified: EventEmitter<GuestIdentity>;
    /** Whether the chat panel is open (floating mode only) */
    readonly isOpen: _angular_core.WritableSignal<boolean>;
    /** Messages received via Pusher (human agent messages during escalation) */
    readonly pusherMessages: _angular_core.WritableSignal<DisplayMessage[]>;
    /** Whether a satisfaction rating has been submitted */
    readonly ratingSubmitted: _angular_core.WritableSignal<boolean>;
    /** Current message input value */
    readonly inputValue: _angular_core.WritableSignal<string>;
    /** Guest form field values */
    readonly guestName: _angular_core.WritableSignal<string>;
    readonly guestEmail: _angular_core.WritableSignal<string>;
    readonly guestPhone: _angular_core.WritableSignal<string>;
    /** Guest form validation errors */
    readonly guestErrors: _angular_core.WritableSignal<Record<string, string>>;
    /** Hovered star rating (0 = none) */
    readonly hoveredRating: _angular_core.WritableSignal<number>;
    /** Selected star rating (0 = none) */
    readonly selectedRating: _angular_core.WritableSignal<number>;
    /** Whether the escalation callback has been fired (prevents duplicates) */
    private escalationFired;
    /** Track previous isIdentified state for focus management */
    private wasIdentified;
    /** Computed theme colors from accent color and dark mode flag */
    readonly theme: _angular_core.Signal<ThemeColors>;
    /** Computed: whether the send button should be enabled */
    readonly canSend: _angular_core.Signal<boolean>;
    /** Combined display messages from service messages + Pusher messages */
    readonly displayMessages: _angular_core.Signal<DisplayMessage[]>;
    /** Effective welcome message: prop takes precedence over API-returned */
    readonly effectiveWelcomeMessage: _angular_core.Signal<string | null>;
    /** Set of existing message IDs for Pusher deduplication */
    readonly existingMessageIds: _angular_core.Signal<Set<string>>;
    messageInputRef?: ElementRef<HTMLInputElement>;
    /** Effect: fire escalated output event exactly once per escalation */
    private escalationEffect;
    /** Effect: fire resolved output event and disconnect Pusher */
    private resolvedEffect;
    /** Effect: focus management on guest form → chat transition */
    private focusEffect;
    /** Effect: emit guestIdentified when guest identity changes */
    private guestIdentifiedEffect;
    constructor(chatService: CustomerChatService, pusherService: PusherService);
    ngOnInit(): void;
    ngOnDestroy(): void;
    /** Toggle the chat panel open/closed (floating mode) */
    togglePanel(): void;
    /** Close the chat panel (floating mode) */
    closePanel(): void;
    /** Send a message */
    sendMessage(): Promise<void>;
    /** Submit guest identification form */
    submitGuestForm(): void;
    /** Submit a satisfaction rating */
    rateConversation(rating: number): Promise<void>;
    /** Handle guest form submission with validation */
    handleGuestSubmit(): void;
    /** Handle send message from form */
    handleSend(event: Event): void;
    /** Handle rating star click */
    handleRating(star: number): Promise<void>;
    /** Handle keyboard navigation for rating stars */
    handleRatingKeydown(event: KeyboardEvent, star: number): void;
    /** TrackBy function for message list */
    trackMessage(_index: number, msg: DisplayMessage): string;
    /**
     * Resolves the configuration for the customer chat component.
     *
     * Priority order:
     * 1. `config` input — use directly
     * 2. `apiKey` + `connectionString` individual inputs — build config
     * 3. Throw error if nothing provided
     */
    private resolveConfig;
}

export { CustomerChatService, type CustomerChatServiceConfig, DualChatService, type DualChatServiceConfig, SyncAgentCustomerChatComponent, SyncAgentService, type SyncAgentServiceConfig };
