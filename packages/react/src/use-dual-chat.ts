import { useSyncAgent } from "./use-sync-agent";
import { useCustomerChat, type UseCustomerChatReturn } from "./use-customer-chat";
import { useSyncAgentClient } from "./provider";
import type { ToolData } from "@syncagent/js";

export interface UseDualChatOptions {
  /** Extra context for DB mode */
  context?: Record<string, any>;
  /** Called when DB tool returns structured data */
  onData?: (data: ToolData) => void;
  /** Called when customer conversation is escalated */
  onEscalated?: () => void;
  /** Called when customer conversation is resolved */
  onResolved?: (conversationId: string) => void;
}

export type UseSyncAgentReturn = ReturnType<typeof useSyncAgent>;

export interface DualChatReturn {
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
export function useDualChat(options: UseDualChatOptions = {}): DualChatReturn {
  let client;
  try {
    client = useSyncAgentClient();
  } catch {
    throw new Error("useDualChat must be used within a <SyncAgentProvider>");
  }

  const db = useSyncAgent({
    client,
    context: options.context,
    onData: options.onData,
  });

  const support = useCustomerChat({
    client,
    onEscalated: options.onEscalated,
    onResolved: options.onResolved,
  });

  return { db, support };
}
