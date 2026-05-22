import * as vue from 'vue';
import { Ref, PropType } from 'vue';
import { Message, ToolData, SyncAgentClient, SyncAgentConfig, GuestIdentity, DualClient, GuestFormConfig } from '@syncagent/js';
export { ChatOptions, ChatResult, CustomerChatOptions, CustomerChatResult, FieldValidationResult, GuestFormConfig, GuestIdentificationRequiredError, GuestIdentity, Message, SyncAgentClient, SyncAgentConfig, ThemeColors, ToolData, ToolDefinition, ToolParameter, detectPageContext, generateGuestIdentifier, validateEmail, validateGuestForm, validateName } from '@syncagent/js';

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

interface UseCustomerChatOptions {
    client: SyncAgentClient;
    /** When provided, the composable considers the user pre-authenticated (bypasses guest flow) */
    externalUserId?: string;
    /** Called when the conversation is escalated to a human agent */
    onEscalated?: () => void;
    /** Called when the conversation is resolved */
    onResolved?: (conversationId: string) => void;
    /** Called when a guest completes identification */
    onGuestIdentified?: (identity: GuestIdentity) => void;
}
interface UseCustomerChatReturn {
    messages: Ref<Message[]>;
    conversationId: Ref<string | null>;
    isLoading: Ref<boolean>;
    isEscalated: Ref<boolean>;
    isResolved: Ref<boolean>;
    error: Ref<Error | null>;
    welcomeMessage: Ref<string | null>;
    sendMessage: (content: string, metadata?: Record<string, any>) => Promise<void>;
    rateConversation: (rating: number) => Promise<void>;
    reset: () => void;
    /** Whether the guest has been identified (has externalUserId or completed form) */
    isIdentified: Ref<boolean>;
    /** The current guest identity, null if not yet identified or using externalUserId */
    guestIdentity: Ref<GuestIdentity | null>;
    /** Submit guest identification form data */
    identifyGuest: (data: {
        name: string;
        email: string;
        phone?: string;
    }) => void;
}
/**
 * Vue composable for customer agent mode.
 * Wraps the JS SDK's customerChat method with Vue reactive state.
 * Supports guest identification flow when no externalUserId is configured.
 *
 * @example
 * const client = useSyncAgentClient({ apiKey, connectionString, customerMode: true });
 * const { messages, sendMessage, isIdentified, identifyGuest } = useCustomerChat({ client });
 */
declare function useCustomerChat(options: UseCustomerChatOptions): UseCustomerChatReturn;

interface UseDualChatOptions {
    client: DualClient;
    context?: Record<string, any>;
    onData?: (data: any) => void;
    /** Customer identifier for the support side — bypasses guest identification flow */
    externalUserId?: string;
    onEscalated?: () => void;
    onResolved?: (conversationId: string) => void;
}
interface DualChatReturn {
    db: UseSyncAgentReturn;
    support: UseCustomerChatReturn;
}
/**
 * Vue composable for dual-mode chat.
 * Wraps both database agent and customer agent modes with reactive state.
 *
 * @example
 * const dual = SyncAgentClient.createDual({ apiKey, connectionString, externalUserId });
 * const { db, support } = useDualChat({ client: dual });
 *
 * // Use db.sendMessage() for database queries
 * // Use support.sendMessage() for customer support
 */
declare function useDualChat(options: UseDualChatOptions): DualChatReturn;

/**
 * Props for the GuestIdentificationForm component.
 */
interface GuestIdentificationFormProps {
    /** Form text customization */
    config?: GuestFormConfig;
    /** Custom CSS class for the form container */
    className?: string;
}
/**
 * A self-contained guest identification form that collects name, email, and
 * optionally phone number from anonymous visitors before starting a chat session.
 *
 * Validates inputs on submit using `validateGuestForm` from `@syncagent/js` and
 * emits a `submit` event with a complete GuestIdentity (including generated guest
 * identifier) when all required fields are valid.
 *
 * @example
 * ```vue
 * <GuestIdentificationForm
 *   :config="{ title: 'Hi there!', submitButtonText: 'Let\'s go' }"
 *   class-name="my-form"
 *   @submit="(identity) => identifyGuest(identity)"
 * />
 * ```
 */
declare const GuestIdentificationForm: vue.DefineComponent<vue.ExtractPropTypes<{
    config: {
        type: PropType<GuestFormConfig>;
        default: undefined;
    };
    className: {
        type: StringConstructor;
        default: undefined;
    };
}>, () => vue.VNode<vue.RendererNode, vue.RendererElement, {
    [key: string]: any;
}>, {}, {}, {}, vue.ComponentOptionsMixin, vue.ComponentOptionsMixin, {
    submit: (identity: GuestIdentity) => true;
}, string, vue.PublicProps, Readonly<vue.ExtractPropTypes<{
    config: {
        type: PropType<GuestFormConfig>;
        default: undefined;
    };
    className: {
        type: StringConstructor;
        default: undefined;
    };
}>> & Readonly<{
    onSubmit?: ((identity: GuestIdentity) => any) | undefined;
}>, {
    config: GuestFormConfig;
    className: string;
}, {}, {}, {}, string, vue.ComponentProvideOptions, true, {}, any>;

export { type DualChatReturn, GuestIdentificationForm, type GuestIdentificationFormProps, type UseCustomerChatOptions, type UseCustomerChatReturn, type UseDualChatOptions, type UseSyncAgentOptions, type UseSyncAgentReturn, useCustomerChat, useDualChat, useSyncAgent, useSyncAgentClient };
