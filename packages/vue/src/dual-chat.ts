import { useSyncAgent, type UseSyncAgentReturn } from "./composables";
import { useCustomerChat, type UseCustomerChatReturn } from "./customer-chat";
import type { DualClient } from "@syncagent/js";

export interface UseDualChatOptions {
  client: DualClient;
  context?: Record<string, any>;
  onData?: (data: any) => void;
  /** Customer identifier for the support side — bypasses guest identification flow */
  externalUserId?: string;
  onEscalated?: () => void;
  onResolved?: (conversationId: string) => void;
}

export interface DualChatReturn {
  db: UseSyncAgentReturn;
  support: UseCustomerChatReturn;
}

/**
 * Vue composable for dual-mode chat.
 * Wraps both database agent and customer agent modes with reactive state.
 *
 * @example
 * const dual = SyncAgentClient.createDual({ endpoint: "/api/syncagent", externalUserId });
 * const { db, support } = useDualChat({ client: dual });
 *
 * // Use db.sendMessage() for database queries
 * // Use support.sendMessage() for customer support
 */
export function useDualChat(options: UseDualChatOptions): DualChatReturn {
  if (!options.client) {
    throw new Error("useDualChat: a valid DualClient instance is required");
  }

  const db = useSyncAgent({
    client: options.client.db,
    context: options.context,
    onData: options.onData,
  });

  const support = useCustomerChat({
    client: options.client.support,
    // DualClient always has externalUserId on the support side — bypass guest identification
    externalUserId: options.externalUserId || "dual-mode",
    onEscalated: options.onEscalated,
    onResolved: options.onResolved,
  });

  return { db, support };
}
