export { SyncAgentClient } from "./client";
export { detectPageContext } from "./context";
export { GuestIdentificationRequiredError } from "./guest-identification-error";
export { generateGuestIdentifier } from "./guest-identifier";
export { GuestStorageManager } from "./guest-storage";
export { validateName, validateEmail, validateGuestForm } from "./guest-validation";
export { computeTheme, relativeLuminance, contrastRatio } from "./theme";
export type { ThemeColors } from "./theme";
export type {
  SyncAgentConfig,
  DualClientConfig,
  DualClient,
  Message,
  ChatOptions,
  ChatResult,
  CollectionSchema,
  SchemaField,
  ToolDefinition,
  ToolParameter,
  ToolData,
  CustomerChatResult,
  CustomerChatOptions,
  AgentMessage,
  ConversationUpdates,
  WatchConversationOptions,
  DualChatReturn,
  DualChatOptions,
  UnifiedConfig,
  GuestIdentity,
  GuestFormConfig,
  FieldValidationResult,
} from "./types";
