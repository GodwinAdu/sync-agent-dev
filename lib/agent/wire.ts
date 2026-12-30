import { toJson } from "./loop";

/** The lines SyncAgent's SDKs read from a reply, between its text. */
export const statusLine = (step: string, label: string) => `\n__sa_status:${toJson({ step, label })}\n`;
export const dataLine = (data: { tool: string; collection: string; data: unknown; count?: number }) => `\n__sa_data:${toJson(data)}\n`;
export const actionLine = (action: { type: string; [key: string]: unknown }) => `\n__sa_action:${toJson(action)}\n`;
export const toolCallsLine = (pending: unknown) => `\n__sa_tool_calls:${toJson(pending)}\n`;
