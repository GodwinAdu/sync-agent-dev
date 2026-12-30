export type ActionToolType = "send_email" | "trigger_webhook" | "create_ticket" | "schedule_callback";

export interface IActionLog {
  toolType: ActionToolType;
  success: boolean;
  timestamp: Date;
  guardrailRejected?: boolean;
  rejectionReason?: string;
}

/**
 * Appends an action execution log entry to conversation.metadata.actionLogs.
 * Only stores metadata (tool type, success, timestamp) — never request/response bodies.
 */
export function logActionExecution(
  conversation: { metadata?: Record<string, any> },
  entry: Omit<IActionLog, "timestamp">
): void {
  if (!conversation.metadata) conversation.metadata = {};
  if (!conversation.metadata.actionLogs) conversation.metadata.actionLogs = [];

  conversation.metadata.actionLogs.push({
    ...entry,
    timestamp: new Date(),
  });
}

/**
 * Counts successful action executions for a given tool type in a conversation.
 */
export function countActionLogs(
  conversation: { metadata?: Record<string, any> },
  toolType: ActionToolType
): number {
  const logs = conversation.metadata?.actionLogs as IActionLog[] | undefined;
  if (!logs) return 0;
  return logs.filter((l) => l.toolType === toolType && l.success).length;
}
