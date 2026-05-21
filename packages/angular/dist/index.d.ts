import * as rxjs from 'rxjs';
import * as _angular_core from '@angular/core';
import { Message, ToolData, SyncAgentConfig, GuestIdentity } from '@syncagent/js';
export { ChatOptions, ChatResult, CustomerChatOptions, CustomerChatResult, FieldValidationResult, GuestFormConfig, GuestIdentificationRequiredError, GuestIdentity, Message, SyncAgentClient, SyncAgentConfig, ToolData, ToolDefinition, ToolParameter, detectPageContext, generateGuestIdentifier, validateEmail, validateGuestForm, validateName } from '@syncagent/js';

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

export { CustomerChatService, type CustomerChatServiceConfig, DualChatService, type DualChatServiceConfig, SyncAgentService, type SyncAgentServiceConfig };
