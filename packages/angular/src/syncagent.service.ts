import { Injectable, signal, computed } from "@angular/core";
import { BehaviorSubject, Subject } from "rxjs";
import { SyncAgentClient, type SyncAgentConfig, type Message, type ToolData } from "@syncagent/js";

export interface SyncAgentServiceConfig extends SyncAgentConfig {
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
@Injectable()
export class SyncAgentService {
  private client: SyncAgentClient | null = null;
  private abortController: AbortController | null = null;
  private _context?: Record<string, any>;
  private _onData?: (data: ToolData) => void;
  private _onError?: (error: Error) => void;
  private _onStatus?: (step: string, label: string) => void;

  // Reactive state using Angular signals
  readonly isConfigured = signal(false);
  readonly messages = signal<Message[]>([]);
  readonly isLoading = signal(false);
  readonly error = signal<Error | null>(null);
  readonly status = signal<{ step: string; label: string } | null>(null);
  readonly lastData = signal<ToolData | null>(null);

  // RxJS observables for those who prefer them
  private _messages$ = new BehaviorSubject<Message[]>([]);
  private _isLoading$ = new BehaviorSubject(false);
  private _error$ = new BehaviorSubject<Error | null>(null);
  private _status$ = new BehaviorSubject<{ step: string; label: string } | null>(null);
  private _message$ = new Subject<Message>();

  readonly messages$ = this._messages$.asObservable();
  readonly isLoading$ = this._isLoading$.asObservable();
  readonly error$ = this._error$.asObservable();
  readonly status$ = this._status$.asObservable();
  /** Emits each new message as it arrives */
  readonly message$ = this._message$.asObservable();

  configure(config: SyncAgentServiceConfig) {
    this.client = new SyncAgentClient(config);
    this._context = config.context;
    this._onData = config.onData;
    this._onError = config.onError;
    this._onStatus = config.onStatus;
    this.isConfigured.set(true);
  }

  async sendMessage(content: string): Promise<void> {
    if (!this.client) throw new Error("SyncAgentService: call configure() first");
    if (!content.trim() || this.isLoading()) return;

    const userMsg: Message = { role: "user", content };
    const updated = [...this.messages(), userMsg];
    this._setMessages(updated);
    this._setLoading(true);
    this.error.set(null);
    this._error$.next(null);
    this.status.set(null);
    this._status$.next(null);
    this.lastData.set(null);

    const placeholder: Message = { role: "assistant", content: "" };
    this._setMessages([...updated, placeholder]);

    this.abortController = new AbortController();

    try {
      await (this.client as any).chat(updated, {
        signal: this.abortController.signal,
        context: this._context,
        onStatus: (step: string, label: string) => {
          this.status.set({ step, label });
          this._status$.next({ step, label });
          this._onStatus?.(step, label);
        },
        onData: (data: ToolData) => {
          this.lastData.set(data);
          this._onData?.(data);
        },
        onToken: (token: string) => {
          placeholder.content += token;
          const msgs = [...this.messages()];
          msgs[msgs.length - 1] = { ...placeholder };
          this._setMessages(msgs);
        },
        onComplete: (text: string) => {
          this.status.set(null);
          this._status$.next(null);
          const msgs = [...this.messages()];
          const finalMsg: Message = { role: "assistant", content: text };
          msgs[msgs.length - 1] = finalMsg;
          this._setMessages(msgs);
          this._message$.next(finalMsg);
        },
      });
    } catch (e: any) {
      if (e.name !== "AbortError") {
        const err = e instanceof Error ? e : new Error(String(e));
        this.error.set(err);
        this._error$.next(err);
        this._onError?.(err);
        const msgs = [...this.messages()];
        if (msgs[msgs.length - 1]?.content === "") {
          this._setMessages(msgs.slice(0, -1));
        }
      }
    } finally {
      this._setLoading(false);
      this.status.set(null);
      this._status$.next(null);
      this.abortController = null;
    }
  }

  stop() {
    this.abortController?.abort();
  }

  reset() {
    this.abortController?.abort();
    this._setMessages([]);
    this.error.set(null);
    this._error$.next(null);
    this._setLoading(false);
    this.status.set(null);
    this._status$.next(null);
    this.lastData.set(null);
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
