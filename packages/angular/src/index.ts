export { SyncAgentService, type SyncAgentServiceConfig } from "./syncagent.service";
export { CustomerChatService, type CustomerChatServiceConfig } from "./customer-chat.service";
export { DualChatService, type DualChatServiceConfig } from "./dual-chat.service";
export { SyncAgentClient, detectPageContext, type SyncAgentConfig, type Message, type ChatOptions, type ChatResult, type ToolDefinition, type ToolParameter, type ToolData, type CustomerChatResult, type CustomerChatOptions } from "@syncagent/js";

// Guest identification types from JS core
export type { GuestIdentity, GuestFormConfig, FieldValidationResult } from "@syncagent/js";

// Guest identification utilities from JS core
export { GuestIdentificationRequiredError, validateGuestForm, validateName, validateEmail, generateGuestIdentifier } from "@syncagent/js";
