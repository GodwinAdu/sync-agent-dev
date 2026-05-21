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
@Injectable()
export class DualChatService {
  private client: SyncAgentClient | null = null;
  private config: DualChatServiceConfig | null = null;
  private abortController: AbortController | null = null;
  private _context?: Record<string, any>;
  private _onData?: (data: ToolData) => void;
  private _onEscalated?: () => void;
  private _onResolved?: (conversationId: string) => void;

  // DB mode signals
  readonly dbMessages = signal<Message[]>([]);
  readonly dbIsLoading = signal(false);
  readonly dbError = signal<Error | null>(null);

  // Support mode signals
  readonly supportMessages = signal<Message[]>([]);
  readonly supportIsLoading = signal(false);
  readonly supportError = signal<Error | null>(null);
  readonly supportConversationId = signal<string | null>(null);
  readonly supportIsEscalated = signal(false);
  readonly supportIsResolved = signal(false);

  // DB mode RxJS observables
  private _dbMessages$ = new BehaviorSubject<Message[]>([]);
  private _dbIsLoading$ = new BehaviorSubject(false);
  private _dbError$ = new BehaviorSubject<Error | null>(null);

  readonly dbMessages$ = this._dbMessages$.asObservable();
  readonly dbIsLoading$ = this._dbIsLoading$.asObservable();
  readonly dbError$ = this._dbError$.asObservable();

  // Support mode RxJS observables
  private _supportMessages$ = new BehaviorSubject<Message[]>([]);
  private _supportIsLoading$ = new BehaviorSubject(false);
  private _supportError$ = new BehaviorSubject<Error | null>(null);

  readonly supportMessages$ = this._supportMessages$.asObservable();
  readonly supportIsLoading$ = this._supportIsLoading$.asObservable();
  readonly supportError$ = this._supportError$.asObservable();

  configure(config: DualChatServiceConfig): void {
    this.client = new SyncAgentClient(config);
    this.config = config;
    this._context = config.context;
    this._onData = config.onData;
    this._onEscalated = config.onEscalated;
    this._onResolved = config.onResolved;
  }

  async sendDbMessage(content: string): Promise<void> {
    if (!this.client) throw new Error("DualChatService: call configure() first");
    if (!content.trim() || this.dbIsLoading()) return;

    const userMsg: Message = { role: "user", content };
    const updated = [...this.dbMessages(), userMsg];
    this._setDbMessages(updated);
    this._setDbLoading(true);
    this.dbError.set(null);
    this._dbError$.next(null);

    const placeholder: Message = { role: "assistant", content: "" };
    this._setDbMessages([...updated, placeholder]);

    this.abortController = new AbortController();

    try {
      await (this.client as any).chat(updated, {
        signal: this.abortController.signal,
        context: this._context,
        onData: (data: ToolData) => {
          this._onData?.(data);
        },
        onToken: (token: string) => {
          placeholder.content += token;
          const msgs = [...this.dbMessages()];
          msgs[msgs.length - 1] = { ...placeholder };
          this._setDbMessages(msgs);
        },
        onComplete: (text: string) => {
          const msgs = [...this.dbMessages()];
          const finalMsg: Message = { role: "assistant", content: text };
          msgs[msgs.length - 1] = finalMsg;
          this._setDbMessages(msgs);
        },
      });
    } catch (e: any) {
      if (e.name !== "AbortError") {
        const err = e instanceof Error ? e : new Error(String(e));
        this.dbError.set(err);
        this._dbError$.next(err);
        const msgs = [...this.dbMessages()];
        if (msgs[msgs.length - 1]?.content === "") {
          this._setDbMessages(msgs.slice(0, -1));
        }
      }
    } finally {
      this._setDbLoading(false);
      this.abortController = null;
    }
  }

  async sendSupportMessage(content: string, metadata?: Record<string, any>): Promise<void> {
    if (!this.client) throw new Error("DualChatService: call configure() first");
    if (!this.config?.externalUserId) {
      throw new Error("DualChatService: externalUserId is required for customer chat");
    }
    if (!content.trim() || this.supportIsLoading()) return;

    const userMsg: Message = { role: "user", content };
    this._setSupportMessages([...this.supportMessages(), userMsg]);
    this._setSupportLoading(true);
    this.supportError.set(null);
    this._supportError$.next(null);

    const chatOptions: CustomerChatOptions = {
      conversationId: this.supportConversationId() || undefined,
      metadata,
      onEscalated: () => {
        this.supportIsEscalated.set(true);
        this._onEscalated?.();
      },
      onResolved: (id: string) => {
        this.supportIsResolved.set(true);
        this._onResolved?.(id);
      },
    };

    try {
      const result: CustomerChatResult = await this.client.customerChat(content, chatOptions);

      this.supportConversationId.set(result.conversationId);

      if (result.response) {
        const assistantMsg: Message = { role: "assistant", content: result.response };
        this._setSupportMessages([...this.supportMessages(), assistantMsg]);
      }
    } catch (e: any) {
      const err = e instanceof Error ? e : new Error(String(e));
      this.supportError.set(err);
      this._supportError$.next(err);
    } finally {
      this._setSupportLoading(false);
    }
  }

  stop(): void {
    if (!this.client) throw new Error("DualChatService: call configure() first");
    this.abortController?.abort();
  }

  reset(): void {
    if (!this.client) throw new Error("DualChatService: call configure() first");
    this.abortController?.abort();
    // Reset DB state
    this._setDbMessages([]);
    this.dbError.set(null);
    this._dbError$.next(null);
    this._setDbLoading(false);
    // Reset support state
    this._setSupportMessages([]);
    this.supportError.set(null);
    this._supportError$.next(null);
    this._setSupportLoading(false);
    this.supportConversationId.set(null);
    this.supportIsEscalated.set(false);
    this.supportIsResolved.set(false);
  }

  private _setDbMessages(msgs: Message[]) {
    this.dbMessages.set(msgs);
    this._dbMessages$.next(msgs);
  }

  private _setDbLoading(v: boolean) {
    this.dbIsLoading.set(v);
    this._dbIsLoading$.next(v);
  }

  private _setSupportMessages(msgs: Message[]) {
    this.supportMessages.set(msgs);
    this._supportMessages$.next(msgs);
  }

  private _setSupportLoading(v: boolean) {
    this.supportIsLoading.set(v);
    this._supportIsLoading$.next(v);
  }
}
