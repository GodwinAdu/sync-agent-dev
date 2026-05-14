import * as react_jsx_runtime from 'react/jsx-runtime';
import * as react from 'react';
import { ReactNode, CSSProperties } from 'react';
import { SyncAgentConfig, SyncAgentClient, ToolData, Message } from '@syncagent/js';
export { ChatOptions, Message, SyncAgentClient, SyncAgentConfig, ToolDefinition, ToolParameter, detectPageContext } from '@syncagent/js';

declare function SyncAgentProvider({ config, children, }: {
    config: SyncAgentConfig;
    children: ReactNode;
}): react_jsx_runtime.JSX.Element;
declare function useSyncAgentClient(): SyncAgentClient;

interface ActionEvent {
    type: string;
    [key: string]: any;
}
interface UseSyncAgentOptions {
    client?: SyncAgentClient;
    /** Extra context injected into every message */
    context?: Record<string, any>;
    /** Auto-detect page context from window.location (default: true in browser). Set false to disable. Overridden by the JS SDK's autoDetectPage config if set. */
    autoDetectPage?: boolean;
    /** Called when a DB tool returns structured data */
    onData?: (data: ToolData) => void;
    /** Called when the server signals a context action */
    onAction?: (action: ActionEvent) => void;
}
declare function useSyncAgent(options?: UseSyncAgentOptions): {
    messages: Message[];
    setMessages: react.Dispatch<react.SetStateAction<Message[]>>;
    isLoading: boolean;
    error: Error | null;
    status: {
        step: string;
        label: string;
    } | null;
    lastData: ToolData | null;
    contextAlert: "warning" | "force_compact" | null;
    sendMessage: (content: string) => Promise<void>;
    stop: () => void;
    reset: () => void;
    compactHistory: () => void;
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
    persistKey?: string;
    context?: Record<string, any>;
    onReaction?: (messageIndex: number, reaction: "up" | "down", content: string) => void;
    onData?: (data: ToolData) => void;
}
declare function SyncAgentChat({ config, ...props }: SyncAgentChatProps): react_jsx_runtime.JSX.Element;

export { SyncAgentChat, type SyncAgentChatProps, SyncAgentProvider, useSyncAgent, useSyncAgentClient };
