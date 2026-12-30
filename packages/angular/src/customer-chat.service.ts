import { Injectable, signal, type OnDestroy } from "@angular/core";
import { BehaviorSubject, Subject } from "rxjs";
import {
  SyncAgentClient,
  validateGuestForm,
  generateGuestIdentifier,
  GuestIdentificationRequiredError,
  type SyncAgentConfig,
  type Message,
  type CustomerChatResult,
  type CustomerChatOptions,
  type GuestIdentity,
} from "@syncagent/js";

export interface CustomerChatServiceConfig extends SyncAgentConfig {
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
 *       endpoint: "/api/syncagent", // @syncagent/server on your backend
 *       customerMode: true,
 *       externalUserId: currentUser.id,
 *     });
 *   }
 * }
 */
@Injectable()
export class CustomerChatService implements OnDestroy {
  private stopWatching?: () => void;
  private lastAgentMessage?: string;
  private client: SyncAgentClient | null = null;
  private _onEscalated?: () => void;
  private _onResolved?: (conversationId: string) => void;
  private _onGuestIdentified?: (identity: GuestIdentity) => void;

  // Reactive state using Angular signals
  readonly isConfigured = signal(false);
  readonly messages = signal<Message[]>([]);
  readonly conversationId = signal<string | null>(null);
  readonly isLoading = signal(false);
  readonly isEscalated = signal(false);
  readonly isResolved = signal(false);
  readonly error = signal<Error | null>(null);
  readonly welcomeMessage = signal<string | null>(null);

  // Guest identification state
  readonly isIdentified = signal(false);
  readonly guestIdentity = signal<GuestIdentity | null>(null);

  // RxJS observables
  private _messages$ = new BehaviorSubject<Message[]>([]);
  private _isLoading$ = new BehaviorSubject(false);
  private _error$ = new BehaviorSubject<Error | null>(null);
  private _escalated$ = new Subject<void>();
  private _resolved$ = new Subject<string>();
  private _isIdentified$ = new BehaviorSubject<boolean>(false);
  private _guestIdentified$ = new Subject<GuestIdentity>();

  readonly messages$ = this._messages$.asObservable();
  readonly isLoading$ = this._isLoading$.asObservable();
  readonly error$ = this._error$.asObservable();
  /** Emits when the conversation is escalated to a human agent */
  readonly escalated$ = this._escalated$.asObservable();
  /** Emits the conversation ID when the conversation is resolved */
  readonly resolved$ = this._resolved$.asObservable();
  /** Emits the current identification state */
  readonly isIdentified$ = this._isIdentified$.asObservable();
  /** Emits the GuestIdentity when guest identification completes */
  readonly guestIdentified$ = this._guestIdentified$.asObservable();

  configure(config: CustomerChatServiceConfig) {
    this.stopWatching?.();
    this.stopWatching = undefined;
    this.client = new SyncAgentClient(config);
    this._onEscalated = config.onEscalated;
    this._onResolved = config.onResolved;
    this._onGuestIdentified = config.onGuestIdentified;
    this.isConfigured.set(true);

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

  async sendMessage(content: string, metadata?: Record<string, any>): Promise<void> {
    if (!this.client) throw new Error("CustomerChatService: call configure() first");

    // Gate: prevent sending if not identified
    if (!this.isIdentified()) {
      const err = new GuestIdentificationRequiredError();
      this.error.set(err);
      this._error$.next(err);
      return;
    }

    if (!content.trim() || this.isLoading()) return;

    const userMsg: Message = { role: "user", content };
    this._setMessages([...this.messages(), userMsg]);
    this._setLoading(true);
    this.error.set(null);
    this._error$.next(null);
    this.isResolved.set(false);

    const chatOptions: CustomerChatOptions = {
      conversationId: this.conversationId() || undefined,
      metadata,
      onEscalated: () => {
        if (this.isEscalated()) return;
        this.isEscalated.set(true);
        this._escalated$.next();
        this._onEscalated?.();
      },
      onResolved: (id: string) => {
        this.isResolved.set(true);
        this._resolved$.next(id);
        this._onResolved?.(id);
      },
    };

    try {
      const result: CustomerChatResult = await this.client.customerChat(content, chatOptions);

      this.conversationId.set(result.conversationId);

      if (result.welcomeMessage) {
        this.welcomeMessage.set(result.welcomeMessage);
      }

      if (result.response) {
        const assistantMsg: Message = { role: "assistant", content: result.response };
        this._setMessages([...this.messages(), assistantMsg]);
      }
      if (this.isEscalated()) this.watchForAgent(result.conversationId);
    } catch (e: any) {
      const err = e instanceof Error ? e : new Error(String(e));
      this.error.set(err);
      this._error$.next(err);
    } finally {
      this._setLoading(false);
    }
  }

  /** While a person answers, their messages come in here. */
  private watchForAgent(conversationId: string) {
    if (this.stopWatching || !this.client) return;
    const stop = this.client.watchConversation(conversationId, {
      after: this.lastAgentMessage,
      onMessage: (message) => {
        this.lastAgentMessage = message.id;
        this._setMessages([...this.messages(), { role: "assistant", content: message.content }]);
      },
      onResolved: () => {
        this.stopWatching = undefined;
        this.isEscalated.set(false);
        this.isResolved.set(true);
        this._resolved$.next(conversationId);
        this._onResolved?.(conversationId);
      },
    });
    this.stopWatching = stop;
  }

  ngOnDestroy() {
    this.stopWatching?.();
  }

  async rateConversation(rating: number): Promise<void> {
    if (!this.client) throw new Error("CustomerChatService: call configure() first");
    const id = this.conversationId();
    if (!id) throw new Error("No active conversation to rate");
    await this.client.rateConversation(id, rating);
  }

  reset() {
    this.stopWatching?.();
    this.stopWatching = undefined;
    this.lastAgentMessage = undefined;
    this._setMessages([]);
    this.conversationId.set(null);
    this._setLoading(false);
    this.isEscalated.set(false);
    this.isResolved.set(false);
    this.error.set(null);
    this._error$.next(null);
    this.welcomeMessage.set(null);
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

  private _setIdentified(value: boolean, identity: GuestIdentity | null) {
    this.isIdentified.set(value);
    this._isIdentified$.next(value);
    this.guestIdentity.set(identity);
  }

  private _setMessages(msgs: Message[]) {
    this.messages.set(msgs);
    this._messages$.next(msgs);
  }

  private _setLoading(v: boolean) {
    this.isLoading.set(v);
    this._isLoading$.next(v);
  }
}
