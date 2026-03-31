import * as react_jsx_runtime from 'react/jsx-runtime';
import { ReactNode, CSSProperties } from 'react';
import { SyncAgentConfig, SyncAgentClient, ToolData, Message } from '@syncagent/js';
export { ChatOptions, Message, SyncAgentClient, SyncAgentConfig, ToolDefinition, ToolParameter } from '@syncagent/js';

declare function SyncAgentProvider({ config, children, }: {
    config: SyncAgentConfig;
    children: ReactNode;
}): react_jsx_runtime.JSX.Element;
declare function useSyncAgentClient(): SyncAgentClient;

interface UseSyncAgentOptions {
    client?: SyncAgentClient;
    /** Extra context injected into every message */
    context?: Record<string, any>;
    /** Called when a DB tool returns structured data */
    onData?: (data: ToolData) => void;
}
declare function useSyncAgent(options?: UseSyncAgentOptions): {
    messages: Message[];
    isLoading: boolean;
    error: Error | null;
    status: {
        step: string;
        label: string;
    } | null;
    lastData: ToolData | null;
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
    /** Unique key for localStorage persistence */
    persistKey?: string;
    /** Extra context injected into every message */
    context?: Record<string, any>;
    /** Called when user reacts to a message */
    onReaction?: (messageIndex: number, reaction: "up" | "down", content: string) => void;
    /** Called when a DB tool returns structured data */
    onData?: (data: ToolData) => void;
}
declare function SyncAgentChat({ config, ...props }: SyncAgentChatProps): react_jsx_runtime.JSX.Element;

export { SyncAgentChat, type SyncAgentChatProps, SyncAgentProvider, useSyncAgent, useSyncAgentClient };
