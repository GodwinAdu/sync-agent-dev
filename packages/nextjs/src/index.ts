/**
 * @syncagent/nextjs
 *
 * Next.js SDK for SyncAgent. Re-exports everything from @syncagent/react
 * plus Next.js-specific utilities.
 *
 * Client components: import from "@syncagent/nextjs"
 * Server utilities:  import from "@syncagent/nextjs/server"
 */

// Re-export everything from @syncagent/react
export {
  SyncAgentChat,
  SyncAgentCustomerChat,
  SyncAgentProvider,
  useSyncAgent,
  useSyncAgentClient,
  useCustomerChat,
  useDualChat,
  type SyncAgentChatProps,
  type SyncAgentCustomerChatProps,
  type UseCustomerChatOptions,
  type UseCustomerChatReturn,
  type UseDualChatOptions,
  type DualChatReturn,
} from "@syncagent/react";

// Guest identification component and props from React
export { GuestIdentificationForm, type GuestIdentificationFormProps } from "@syncagent/react";

// Re-export core types
export type {
  SyncAgentConfig,
  Message,
  ChatOptions,
  ChatResult,
  ToolDefinition,
  ToolParameter,
  ToolData,
  CustomerChatResult,
  CustomerChatOptions,
} from "@syncagent/js";

// Guest identification types from JS core
export type {
  GuestIdentity,
  GuestFormConfig,
  FieldValidationResult,
} from "@syncagent/js";

// Guest identification utilities from JS core
export {
  GuestIdentificationRequiredError,
  validateGuestForm,
  validateName,
  validateEmail,
  generateGuestIdentifier,
} from "@syncagent/js";

export { SyncAgentClient, detectPageContext } from "@syncagent/js";

// Server utilities re-exported for convenience
export { createServerConfig, createCustomerServerConfig, createServerConfigFromEnv, createDualServerConfig } from "./server";
export type { DualServerConfig } from "./server";
