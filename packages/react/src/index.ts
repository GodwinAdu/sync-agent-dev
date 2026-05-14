export { SyncAgentProvider, useSyncAgentClient } from "./provider";
export { useSyncAgent } from "./use-sync-agent";
export { SyncAgentChat, type SyncAgentChatProps } from "./chat";

// Re-export core types for convenience
export type { SyncAgentConfig, Message, ChatOptions, ToolDefinition, ToolParameter } from "@syncagent/js";
export { SyncAgentClient, detectPageContext } from "@syncagent/js";
