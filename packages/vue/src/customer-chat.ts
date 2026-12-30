import { getCurrentScope, onScopeDispose, ref, watch, type Ref } from "vue";
import {
  SyncAgentClient,
  validateGuestForm,
  generateGuestIdentifier,
  GuestIdentificationRequiredError,
  type Message,
  type CustomerChatResult,
  type CustomerChatOptions,
  type GuestIdentity,
} from "@syncagent/js";

export interface UseCustomerChatOptions {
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

export interface UseCustomerChatReturn {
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
  identifyGuest: (data: { name: string; email: string; phone?: string }) => void;
}

/**
 * Vue composable for customer agent mode.
 * Wraps the JS SDK's customerChat method with Vue reactive state.
 * Supports guest identification flow when no externalUserId is configured.
 *
 * @example
 * const client = useSyncAgentClient({ endpoint: "/api/syncagent", customerMode: true });
 * const { messages, sendMessage, isIdentified, identifyGuest } = useCustomerChat({ client });
 */
export function useCustomerChat(options: UseCustomerChatOptions): UseCustomerChatReturn {
  const { client } = options;

  const messages = ref<Message[]>([]);
  const conversationId = ref<string | null>(null);
  const isLoading = ref(false);
  const isEscalated = ref(false);
  const isResolved = ref(false);
  const error = ref<Error | null>(null);
  const welcomeMessage = ref<string | null>(null);

  // Initialize guest identification state
  const storedIdentity = client.getGuestIdentity();
  const isIdentified = ref<boolean>(
    options.externalUserId ? true : storedIdentity !== null
  );
  const guestIdentity = ref<GuestIdentity | null>(storedIdentity);

  /**
   * Submit guest identification form data.
   * Validates the data, generates a guest identifier, persists the identity,
   * and transitions the composable to the identified state.
   */
  function identifyGuest(data: { name: string; email: string; phone?: string }) {
    const validation = validateGuestForm(data);
    if (!validation.valid) {
      error.value = new Error(Object.values(validation.errors).join(", "));
      return;
    }

    const guestId = generateGuestIdentifier(data.email);
    const identity: GuestIdentity = {
      name: data.name,
      email: data.email,
      phone: data.phone || null,
      guestId,
    };

    // Persist identity and set on client
    client.setGuestIdentity(identity);

    // Update composable state
    guestIdentity.value = identity;
    isIdentified.value = true;
    error.value = null;

    // Invoke onGuestIdentified callback from composable options
    options.onGuestIdentified?.(identity);

    // Invoke guestForm.onSubmit callback from client config
    const guestFormConfig = client.getGuestFormConfig();
    guestFormConfig?.onSubmit?.(identity);
  }

  // While a person answers, their messages come in here
  let lastAgentMessage: string | undefined;
  let stopWatching: (() => void) | undefined;
  watch([isEscalated, conversationId], ([escalated, id]) => {
    stopWatching?.();
    stopWatching = undefined;
    if (!escalated || !id) return;
    stopWatching = client.watchConversation(id, {
      after: lastAgentMessage,
      onMessage: (message) => {
        lastAgentMessage = message.id;
        messages.value = [...messages.value, { role: "assistant", content: message.content }];
      },
      onResolved: () => {
        isEscalated.value = false;
        isResolved.value = true;
        options.onResolved?.(id);
      },
    });
  }, { flush: "sync" });
  if (getCurrentScope()) onScopeDispose(() => stopWatching?.());

  async function sendMessage(content: string, metadata?: Record<string, any>) {
    // Prevent sending messages when guest is not identified
    if (!isIdentified.value) {
      error.value = new GuestIdentificationRequiredError();
      return;
    }

    if (!content.trim() || isLoading.value) return;

    const userMsg: Message = { role: "user", content };
    messages.value = [...messages.value, userMsg];
    isLoading.value = true;
    error.value = null;
    isResolved.value = false;

    const chatOptions: CustomerChatOptions = {
      conversationId: conversationId.value || undefined,
      metadata,
      onEscalated: () => {
        if (isEscalated.value) return;
        isEscalated.value = true;
        options.onEscalated?.();
      },
      onResolved: (id: string) => {
        isResolved.value = true;
        options.onResolved?.(id);
      },
    };

    try {
      const result: CustomerChatResult = await client.customerChat(content, chatOptions);

      conversationId.value = result.conversationId;

      if (result.welcomeMessage) {
        welcomeMessage.value = result.welcomeMessage;
      }

      if (result.response) {
        const assistantMsg: Message = { role: "assistant", content: result.response };
        messages.value = [...messages.value, assistantMsg];
      }
    } catch (e: any) {
      error.value = e instanceof Error ? e : new Error(String(e));
    } finally {
      isLoading.value = false;
    }
  }

  async function rateConversation(rating: number) {
    if (!conversationId.value) {
      throw new Error("No active conversation to rate");
    }
    await client.rateConversation(conversationId.value, rating);
  }

  function reset() {
    lastAgentMessage = undefined;
    messages.value = [];
    conversationId.value = null;
    isLoading.value = false;
    isEscalated.value = false;
    isResolved.value = false;
    error.value = null;
    welcomeMessage.value = null;
  }

  return {
    messages,
    conversationId,
    isLoading,
    isEscalated,
    isResolved,
    error,
    welcomeMessage,
    sendMessage,
    rateConversation,
    reset,
    isIdentified,
    guestIdentity,
    identifyGuest,
  };
}
