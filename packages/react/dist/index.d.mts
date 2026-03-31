import * as react_jsx_runtime from 'react/jsx-runtime';
import { ReactNode, CSSProperties } from 'react';
import { SyncAgentConfig, SyncAgentClient, Message } from '@syncagent/js';
export { ChatOptions, Message, SyncAgentClient, SyncAgentConfig, ToolDefinition, ToolParameter } from '@syncagent/js';

declare function SyncAgentProvider({ config, children, }: {
    config: SyncAgentConfig;
    children: ReactNode;
}): react_jsx_runtime.JSX.Element;
declare function useSyncAgentClient(): SyncAgentClient;

interface UseSyncAgentOptions {
    /** Pass a client directly instead of using the provider */
    client?: SyncAgentClient;
}
declare function useSyncAgent(options?: UseSyncAgentOptions): {
    messages: Message[];
    isLoading: boolean;
    error: Error | null;
    sendMessage: (content: string) => Promise<void>;
    stop: () => void;
    reset: () => void;
};

interface SyncAgentChatProps {
    /** Config — required if not wrapped in SyncAgentProvider */
    config?: SyncAgentConfig;
    /** Show as floating widget (FAB + panel) or inline */
    mode?: "floating" | "inline";
    /** FAB position */
    position?: "bottom-right" | "bottom-left";
    /** Start open */
    defaultOpen?: boolean;
    /** Widget title */
    title?: string;
    /** Placeholder text */
    placeholder?: string;
    /** Welcome message */
    welcomeMessage?: string;
    /** Accent color */
    accentColor?: string;
    /** Custom class for the container */
    className?: string;
    /** Custom styles for the container */
    style?: CSSProperties;
}
declare function SyncAgentChat({ config, ...props }: SyncAgentChatProps): react_jsx_runtime.JSX.Element;

export { SyncAgentChat, type SyncAgentChatProps, SyncAgentProvider, useSyncAgent, useSyncAgentClient };
