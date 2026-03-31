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
    client?: SyncAgentClient;
}
declare function useSyncAgent(options?: UseSyncAgentOptions): {
    messages: Message[];
    isLoading: boolean;
    error: Error | null;
    status: {
        step: string;
        label: string;
    } | null;
    sendMessage: (content: string) => Promise<void>;
    stop: () => void;
    reset: () => void;
};

interface SyncAgentChatProps {
    config?: SyncAgentConfig;
    mode?: "floating" | "inline";
    position?: "bottom-right" | "bottom-left";
    defaultOpen?: boolean;
    title?: string;
    subtitle?: string;
    placeholder?: string;
    welcomeMessage?: string;
    accentColor?: string;
    className?: string;
    style?: CSSProperties;
    suggestions?: string[];
}
declare function SyncAgentChat({ config, ...props }: SyncAgentChatProps): react_jsx_runtime.JSX.Element;

export { SyncAgentChat, type SyncAgentChatProps, SyncAgentProvider, useSyncAgent, useSyncAgentClient };
