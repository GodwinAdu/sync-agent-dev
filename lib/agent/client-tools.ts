import { jsonSchema, tool, type ModelMessage } from "ai";

/**
 * Custom tools run in the developer's app, not here. When the model calls one the
 * turn stops, the calls go to the client on a __sa_tool_calls line together with
 * what the turn has done so far, and the client sends both back with its results.
 */

export const CLIENT_TOOL_PREFIX = "client_";
export const TOOL_CALLS_PREFIX = "__sa_tool_calls:";

export interface ClientToolCalls {
  turnId: string;
  calls: { id: string; name: string; args: any }[];
  /** This turn's assistant and tool messages. The client returns them unchanged. */
  messages: ModelMessage[];
}

export interface Continuation {
  turnId: string;
  messages: ModelMessage[];
  results: { id: string; name: string; result: unknown }[];
}

/** Tools without an execute function: the model can call them, and the turn then stops. */
export function clientToolSet(definitions: unknown): Record<string, any> {
  if (!definitions || typeof definitions !== "object") return {};
  return Object.fromEntries(
    Object.entries(definitions as Record<string, any>).map(([name, def]) => [
      `${CLIENT_TOOL_PREFIX}${name}`,
      tool({ description: String(def?.description || name), inputSchema: jsonSchema(parameters(def?.inputSchema)) }),
    ])
  );
}

/** Accept a JSON schema, or the short form { field: { type, description, required } }. */
function parameters(schema: any = {}): any {
  if (schema?.type === "object" && schema.properties) return schema;
  const properties: Record<string, any> = {};
  const required: string[] = [];
  for (const [key, { required: needed = true, ...rest }] of Object.entries((schema ?? {}) as Record<string, any>)) {
    properties[key] = { type: "string", ...rest };
    if (needed) required.push(key);
  }
  return { type: "object", properties, required };
}

/** The messages that continue a stopped turn, or null when the request doesn't continue one. */
export function continuationMessages(value: unknown): { turnId: string; messages: ModelMessage[] } | null {
  const given = value as Continuation | undefined;
  if (!given || typeof given.turnId !== "string" || !Array.isArray(given.messages) || !Array.isArray(given.results)) return null;
  // Only what a turn can contain: never a system message
  if (given.messages.length === 0 || !given.messages.every((m) => m?.role === "assistant" || m?.role === "tool")) return null;

  return {
    turnId: given.turnId,
    messages: [
      ...given.messages,
      {
        role: "tool",
        content: given.results.map((r) => ({
          type: "tool-result" as const,
          toolCallId: String(r.id),
          toolName: `${CLIENT_TOOL_PREFIX}${r.name}`,
          output: { type: "json" as const, value: (r.result ?? null) as any },
        })),
      },
    ],
  };
}
