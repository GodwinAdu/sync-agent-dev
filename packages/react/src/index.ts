export { SyncAgentProvider, useSyncAgentClient } from "./provider";
export { useSyncAgent } from "./use-sync-agent";
export { useCustomerChat, type UseCustomerChatOptions, type UseCustomerChatReturn } from "./use-customer-chat";
export { useDualChat, type UseDualChatOptions, type DualChatReturn } from "./use-dual-chat";
export { SyncAgentChat, type SyncAgentChatProps } from "./chat";
export { SyncAgentCustomerChat, type SyncAgentCustomerChatProps } from "./customer-chat";
export { GuestIdentificationForm, type GuestIdentificationFormProps } from "./guest-identification-form";

// Re-export core types for convenience
export type { SyncAgentConfig, Message, ChatOptions, ToolDefinition, ToolParameter, CustomerChatResult, CustomerChatOptions, GuestIdentity, GuestFormConfig } from "@syncagent/js";
export { SyncAgentClient, detectPageContext } from "@syncagent/js";
