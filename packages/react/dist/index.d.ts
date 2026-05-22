import * as react_jsx_runtime from 'react/jsx-runtime';
import * as react from 'react';
import { ReactNode, CSSProperties } from 'react';
import { SyncAgentConfig, SyncAgentClient, ToolData, Message, GuestIdentity, GuestFormConfig } from '@syncagent/js';
export { ChatOptions, CustomerChatOptions, CustomerChatResult, GuestFormConfig, GuestIdentity, Message, SyncAgentClient, SyncAgentConfig, ToolDefinition, ToolParameter, detectPageContext } from '@syncagent/js';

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

interface UseCustomerChatOptions {
    client?: SyncAgentClient;
    /** When provided, the hook considers the user pre-authenticated (bypasses guest flow) */
    externalUserId?: string;
    /** Called when the conversation is escalated to a human agent */
    onEscalated?: () => void;
    /** Called when the conversation is resolved */
    onResolved?: (conversationId: string) => void;
    /** Called when a guest completes identification */
    onGuestIdentified?: (identity: GuestIdentity) => void;
}
interface UseCustomerChatReturn {
    messages: Message[];
    conversationId: string | null;
    isLoading: boolean;
    isEscalated: boolean;
    isResolved: boolean;
    error: Error | null;
    welcomeMessage: string | null;
    sendMessage: (content: string, metadata?: Record<string, any>) => Promise<void>;
    rateConversation: (rating: number) => Promise<void>;
    reset: () => void;
    /** Whether the guest has been identified (has externalUserId or completed form) */
    isIdentified: boolean;
    /** The current guest identity, null if not yet identified or using externalUserId */
    guestIdentity: GuestIdentity | null;
    /** Submit guest identification form data */
    identifyGuest: (data: {
        name: string;
        email: string;
        phone?: string;
    }) => void;
}
/**
 * React hook for customer agent mode.
 * Wraps the JS SDK's customerChat method with React state management.
 * Supports guest identification flow when no externalUserId is configured.
 *
 * @example
 * const { messages, sendMessage, isIdentified, identifyGuest } = useCustomerChat();
 */
declare function useCustomerChat(options?: UseCustomerChatOptions): UseCustomerChatReturn;

interface UseDualChatOptions {
    /** Extra context for DB mode */
    context?: Record<string, any>;
    /** Called when DB tool returns structured data */
    onData?: (data: ToolData) => void;
    /** Called when customer conversation is escalated */
    onEscalated?: () => void;
    /** Called when customer conversation is resolved */
    onResolved?: (conversationId: string) => void;
}
type UseSyncAgentReturn = ReturnType<typeof useSyncAgent>;
interface DualChatReturn {
    db: UseSyncAgentReturn;
    support: UseCustomerChatReturn;
}
/**
 * React hook that provides access to both database agent and customer agent modes
 * from a single `<SyncAgentProvider>`.
 *
 * @example
 * const { db, support } = useDualChat({ context: { orgId: "123" } });
 * // Use db.sendMessage for database queries
 * // Use support.sendMessage for customer support
 */
declare function useDualChat(options?: UseDualChatOptions): DualChatReturn;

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

interface SyncAgentCustomerChatProps {
    /** Server config object (from createCustomerServerConfig or manual). When provided, individual apiKey/connectionString props are ignored. */
    config?: SyncAgentConfig;
    /** API key for authentication (ignored if config provided) */
    apiKey?: string;
    /** Database connection string (ignored if config provided) */
    connectionString?: string;
    /** Authenticated user ID — skips guest form when provided */
    externalUserId?: string;
    /** "floating" (fixed-position toggle) or "inline" (fills parent). Default: "floating" */
    mode?: "floating" | "inline";
    /** Position of floating widget. Default: "bottom-right" */
    position?: "bottom-right" | "bottom-left";
    /** Whether floating panel starts open. Default: false */
    defaultOpen?: boolean;
    /** Header title text (max 100 chars). Default: "Customer Support" */
    title?: string;
    /** Header subtitle text (max 200 chars). Default: "How can we help you?" */
    subtitle?: string;
    /** Input placeholder text (max 150 chars). Default: "Type your message..." */
    placeholder?: string;
    /** Initial welcome message displayed before any interaction */
    welcomeMessage?: string;
    /** Primary accent color (hex, rgb, or hsl). Default: "#6366f1" */
    accentColor?: string;
    /** Enable dark mode color scheme */
    darkMode?: boolean;
    /** Additional CSS class on root container */
    className?: string;
    /** Inline styles merged onto root container */
    style?: CSSProperties;
    /** Custom guest form configuration (title, subtitle, placeholders, button text) */
    guestForm?: GuestFormConfig;
    /** Pusher app key for real-time human agent messages */
    pusherKey?: string;
    /** Pusher cluster (default: "us2") */
    pusherCluster?: string;
    /** Called when conversation is escalated to human agent */
    onEscalated?: () => void;
    /** Called when conversation is resolved */
    onResolved?: (conversationId: string) => void;
    /** Called after guest form submission */
    onGuestIdentified?: (identity: GuestIdentity) => void;
    /** Custom metadata attached to conversations */
    metadata?: Record<string, any>;
}
/**
 * Pre-built customer support chat widget.
 *
 * Provides a complete chat experience including guest identification,
 * real-time messaging with AI and human agents, escalation display,
 * and satisfaction rating — all as a single drop-in component.
 *
 * Configuration resolution order:
 * 1. `config` prop (from createCustomerServerConfig or manual)
 * 2. Provider context (when wrapped in <SyncAgentProvider>)
 * 3. `apiKey` + `connectionString` individual props
 *
 * @example
 * // With server config (Next.js)
 * <SyncAgentCustomerChat config={serverConfig} />
 *
 * @example
 * // With Provider context
 * <SyncAgentProvider config={config}>
 *   <SyncAgentCustomerChat />
 * </SyncAgentProvider>
 *
 * @example
 * // With individual props
 * <SyncAgentCustomerChat apiKey="sk_..." connectionString="mongodb://..." />
 */
declare function SyncAgentCustomerChat(props: SyncAgentCustomerChatProps): react_jsx_runtime.JSX.Element;

/**
 * Props for the GuestIdentificationForm component.
 */
interface GuestIdentificationFormProps {
    /** Called when the form is successfully submitted with a valid GuestIdentity */
    onSubmit: (identity: GuestIdentity) => void;
    /** Custom CSS class for the form container */
    className?: string;
    /** Form text customization */
    config?: GuestFormConfig;
}
/**
 * A self-contained guest identification form that collects name, email, and
 * optionally phone number from anonymous visitors before starting a chat session.
 *
 * Validates inputs on submit and calls `onSubmit` with a complete GuestIdentity
 * (including a generated guest identifier) when all required fields are valid.
 *
 * @example
 * <GuestIdentificationForm
 *   onSubmit={(identity) => identifyGuest(identity)}
 *   config={{ title: "Hi there!", submitButtonText: "Let's go" }}
 *   className="my-form"
 * />
 */
declare function GuestIdentificationForm({ onSubmit, className, config, }: GuestIdentificationFormProps): react_jsx_runtime.JSX.Element;

export { type DualChatReturn, GuestIdentificationForm, type GuestIdentificationFormProps, SyncAgentChat, type SyncAgentChatProps, SyncAgentCustomerChat, type SyncAgentCustomerChatProps, SyncAgentProvider, type UseCustomerChatOptions, type UseCustomerChatReturn, type UseDualChatOptions, useCustomerChat, useDualChat, useSyncAgent, useSyncAgentClient };
