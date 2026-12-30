import { useState, useCallback, useRef, useEffect } from "react";
import {
  SyncAgentClient,
  generateGuestIdentifier,
  validateGuestForm,
  GuestIdentificationRequiredError,
  type Message,
  type CustomerChatResult,
  type CustomerChatOptions,
  type GuestIdentity,
} from "@syncagent/js";
import { useSyncAgentClient } from "./provider";

export interface UseCustomerChatOptions {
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

export interface UseCustomerChatReturn {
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
  identifyGuest: (data: { name: string; email: string; phone?: string }) => void;
}

/**
 * React hook for customer agent mode.
 * Wraps the JS SDK's customerChat method with React state management.
 * Supports guest identification flow when no externalUserId is configured.
 *
 * @example
 * const { messages, sendMessage, isIdentified, identifyGuest } = useCustomerChat();
 */
export function useCustomerChat(options: UseCustomerChatOptions = {}): UseCustomerChatReturn {
  let client: SyncAgentClient;
  try {
    client = options.client || useSyncAgentClient();
  } catch {
    if (!options.client) throw new Error("Provide a client via options or wrap in <SyncAgentProvider>");
    client = options.client;
  }

  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isEscalated, setIsEscalated] = useState(false);
  const [isResolved, setIsResolved] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [welcomeMessage, setWelcomeMessage] = useState<string | null>(null);
  const [isIdentified, setIsIdentified] = useState<boolean>(() => {
    // If externalUserId is provided, user is pre-authenticated
    if (options.externalUserId) return true;
    // Check storage for existing guest identity
    const stored = client.getGuestIdentity();
    return stored !== null;
  });
  const [guestIdentity, setGuestIdentity] = useState<GuestIdentity | null>(() => {
    // Initialize from storage if available
    return client.getGuestIdentity();
  });
  const isLoadingRef = useRef(false);
  isLoadingRef.current = isLoading;
  const lastAgentMessageRef = useRef<string | undefined>(undefined);
  const callbacksRef = useRef(options);
  callbacksRef.current = options;

  // While a person answers, their messages come in here
  useEffect(() => {
    if (!isEscalated || !conversationId) return;
    return client.watchConversation(conversationId, {
      after: lastAgentMessageRef.current,
      onMessage: (message) => {
        lastAgentMessageRef.current = message.id;
        const received: Message = { role: "assistant", content: message.content };
        // A reply that is being written stays last, because its text is added to the last message
        setMessages((prev) => (isLoadingRef.current ? [...prev.slice(0, -1), received, ...prev.slice(-1)] : [...prev, received]));
      },
      onResolved: () => {
        setIsEscalated(false);
        setIsResolved(true);
        callbacksRef.current.onResolved?.(conversationId);
      },
    });
  }, [client, conversationId, isEscalated]);

  // On mount, check GuestStorageManager for existing identity and auto-set isIdentified
  useEffect(() => {
    if (options.externalUserId) {
      setIsIdentified(true);
      return;
    }
    const stored = client.getGuestIdentity();
    if (stored) {
      setIsIdentified(true);
      setGuestIdentity(stored);
    }
  }, [client, options.externalUserId]);

  /**
   * Submit guest identification form data.
   * Validates the data, generates a guest identifier, persists the identity,
   * and transitions the hook to the identified state.
   * Invokes onGuestIdentified and guestForm.onSubmit callbacks after success.
   */
  const identifyGuest = useCallback(
    (data: { name: string; email: string; phone?: string }) => {
      const validation = validateGuestForm(data);
      if (!validation.valid) {
        setError(new Error(Object.values(validation.errors).join(", ")));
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

      // Update hook state
      setGuestIdentity(identity);
      setIsIdentified(true);
      setError(null);

      // Invoke onGuestIdentified callback from hook options
      options.onGuestIdentified?.(identity);

      // Invoke guestForm.onSubmit callback from client config
      const guestFormConfig = client.getGuestFormConfig();
      guestFormConfig?.onSubmit?.(identity);
    },
    [client, options.onGuestIdentified]
  );

  const sendMessage = useCallback(
    async (content: string, metadata?: Record<string, any>) => {
      // Prevent sending messages when guest is not identified
      if (!isIdentified) {
        setError(new GuestIdentificationRequiredError());
        return;
      }

      if (!content.trim() || isLoadingRef.current) return;

      const userMsg: Message = { role: "user", content };
      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);
      setError(null);
      setIsResolved(false);

      const chatOptions: CustomerChatOptions = {
        conversationId: conversationId || undefined,
        metadata,
        onEscalated: () => {
          setIsEscalated(true);
          if (!isEscalated) options.onEscalated?.();
        },
        onResolved: (id: string) => {
          setIsResolved(true);
          options.onResolved?.(id);
        },
      };

      try {
        // Use streaming for a more natural conversation feel
        const streamingMsg: Message = { role: "assistant", content: "" };
        setMessages((prev) => [...prev, streamingMsg]);

        const result: CustomerChatResult = await client.customerChatStream(content, {
          ...chatOptions,
          history: messages.map(m => ({ role: m.role, content: m.content })),
          onToken: (token: string) => {
            setMessages((prev) => {
              const updated = [...prev];
              const lastIdx = updated.length - 1;
              if (lastIdx >= 0 && updated[lastIdx].role === "assistant") {
                updated[lastIdx] = { ...updated[lastIdx], content: updated[lastIdx].content + token };
              }
              return updated;
            });
          },
        });

        // Track conversation ID
        setConversationId(result.conversationId);

        // Store welcome message if present (first interaction)
        if (result.welcomeMessage) {
          setWelcomeMessage(result.welcomeMessage);
        }

        // Update the final message content (in case streaming missed something)
        if (!result.response) {
          // A person is answering, so there is no reply to show yet
          setMessages((prev) => (prev[prev.length - 1]?.content ? prev : prev.slice(0, -1)));
        } else {
          setMessages((prev) => {
            const updated = [...prev];
            const lastIdx = updated.length - 1;
            if (lastIdx >= 0 && updated[lastIdx].role === "assistant") {
              updated[lastIdx] = { ...updated[lastIdx], content: result.response };
            }
            return updated;
          });
        }
      } catch (e: any) {
        // Remove the empty streaming message on error
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last && last.role === "assistant" && !last.content) {
            return prev.slice(0, -1);
          }
          return prev;
        });
        const err = e instanceof Error ? e : new Error(String(e));
        setError(err);
      } finally {
        setIsLoading(false);
      }
    },
    [client, conversationId, isEscalated, isIdentified, messages, options.onEscalated, options.onResolved]
  );

  const rateConversation = useCallback(
    async (rating: number) => {
      if (!conversationId) {
        throw new Error("No active conversation to rate");
      }
      await client.rateConversation(conversationId, rating);
    },
    [client, conversationId]
  );

  const reset = useCallback(() => {
    lastAgentMessageRef.current = undefined;
    setMessages([]);
    setConversationId(null);
    setIsLoading(false);
    setIsEscalated(false);
    setIsResolved(false);
    setError(null);
    setWelcomeMessage(null);
  }, []);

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
