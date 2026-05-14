import * as rxjs from 'rxjs';
import * as _angular_core from '@angular/core';
import { Message, ToolData, SyncAgentConfig } from '@syncagent/js';
export { ChatOptions, ChatResult, Message, SyncAgentClient, SyncAgentConfig, ToolData, ToolDefinition, ToolParameter, detectPageContext } from '@syncagent/js';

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

export { SyncAgentService, type SyncAgentServiceConfig };
