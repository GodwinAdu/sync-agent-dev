import type { AgentModelReply, AgentModelRequest } from "@kernova/framework";

/** Kernova's model call: any provider, or the free models, with fallbacks. */
export type Model = (request: AgentModelRequest) => Promise<AgentModelReply>;
export type ChatMessage = AgentModelRequest["messages"][number];
export type ToolCall = NonNullable<AgentModelReply["toolCalls"]>[number];
