import { Ref } from 'vue';
import { SyncAgentClient, ToolData, Message, SyncAgentConfig } from '@syncagent/js';
export { ChatOptions, ChatResult, Message, SyncAgentClient, SyncAgentConfig, ToolData, ToolDefinition, ToolParameter, detectPageContext } from '@syncagent/js';

interface UseSyncAgentOptions {
    client: SyncAgentClient;
    context?: Record<string, any>;
    onData?: (data: ToolData) => void;
    /** Called when the agent's status changes (connecting, querying, thinking, done) */
    onStatus?: (step: string, label: string) => void;
}
interface UseSyncAgentReturn {
    messages: Ref<Message[]>;
    isLoading: Ref<boolean>;
    error: Ref<Error | null>;
    status: Ref<{
        step: string;
        label: string;
    } | null>;
    lastData: Ref<ToolData | null>;
    sendMessage: (content: string) => Promise<void>;
    /** Programmatically set messages — useful for hydrating from a backend */
    setMessages: (msgs: Message[]) => void;
    stop: () => void;
    reset: () => void;
}
declare function useSyncAgent(options: UseSyncAgentOptions): UseSyncAgentReturn;
declare function useSyncAgentClient(config: SyncAgentConfig): SyncAgentClient;

export { type UseSyncAgentOptions, type UseSyncAgentReturn, useSyncAgent, useSyncAgentClient };
