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
  SyncAgentProvider,
  useSyncAgent,
  useSyncAgentClient,
  type SyncAgentChatProps,
} from "@syncagent/react";

// Re-export core types
export type {
  SyncAgentConfig,
  Message,
  ChatOptions,
  ChatResult,
  ToolDefinition,
  ToolParameter,
  ToolData,
} from "@syncagent/js";

export { SyncAgentClient, detectPageContext } from "@syncagent/js";
