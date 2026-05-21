export { useSyncAgent, useSyncAgentClient, type UseSyncAgentOptions, type UseSyncAgentReturn } from "./composables";
export { useCustomerChat, type UseCustomerChatOptions, type UseCustomerChatReturn } from "./customer-chat";
export { useDualChat, type UseDualChatOptions, type DualChatReturn } from "./dual-chat";
export { GuestIdentificationForm, type GuestIdentificationFormProps } from "./GuestIdentificationForm";
export { SyncAgentClient, detectPageContext, type SyncAgentConfig, type Message, type ChatOptions, type ChatResult, type ToolDefinition, type ToolParameter, type ToolData, type CustomerChatResult, type CustomerChatOptions } from "@syncagent/js";

// Guest identification types from JS core
export type { GuestIdentity, GuestFormConfig, FieldValidationResult } from "@syncagent/js";

// Guest identification utilities from JS core
export { GuestIdentificationRequiredError, validateGuestForm, validateName, validateEmail, generateGuestIdentifier } from "@syncagent/js";
