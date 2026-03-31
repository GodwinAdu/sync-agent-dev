import type { SyncAgentConfig, Message, ChatOptions, ChatResult, CollectionSchema, ToolDefinition } from "./types";
import { parseDataStreamChunk } from "./stream";

const SYNCAGENT_API_URL = "https://syncagentdev.vercel.app";

export class SyncAgentClient {
  private apiKey: string;
  private baseUrl: string;
  private connectionString: string;
  private tools: Record<string, ToolDefinition>;

  constructor(config: SyncAgentConfig) {
    if (!config.apiKey) throw new Error("SyncAgent: apiKey is required");
    if (!config.connectionString) throw new Error("SyncAgent: connectionString is required");
    this.apiKey = config.apiKey;
    this.baseUrl = SYNCAGENT_API_URL;
    this.connectionString = config.connectionString;
    this.tools = config.tools || {};
  }

  private headers() {
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.apiKey}`,
    };
  }

  private toWireMessages(messages: Message[]) {
    return messages.map((m) => ({
      id: Math.random().toString(36).slice(2),
      role: m.role,
      parts: [{ type: "text", text: m.content }],
    }));
  }

  /** Serialize tool definitions for the API (strips execute functions) */
  private serializeTools() {
    if (!Object.keys(this.tools).length) return undefined;
    const serialized: Record<string, { description: string; inputSchema: Record<string, any> }> = {};
    for (const [name, def] of Object.entries(this.tools)) {
      serialized[name] = { description: def.description, inputSchema: def.inputSchema };
    }
    return serialized;
  }

  async chat(messages: Message[], options: ChatOptions = {}): Promise<ChatResult> {
    const { onToken, onComplete, onError, onToolCall, signal } = options;
    const wireMessages = this.toWireMessages(messages);
    const clientTools = this.serializeTools();

    try {
      const fullText = await this.chatLoop(wireMessages, clientTools, { onToken, onToolCall, signal });
      onComplete?.(fullText);
      return { text: fullText };
    } catch (e: any) {
      const error = e instanceof Error ? e : new Error(String(e));
      onError?.(error);
      throw error;
    }
  }

  private async chatLoop(
    wireMessages: any[],
    clientTools: Record<string, any> | undefined,
    opts: { onToken?: (t: string) => void; onToolCall?: (name: string, args: any, result: any) => void; signal?: AbortSignal },
    maxRounds = 10,
  ): Promise<string> {
    let fullText = "";

    for (let round = 0; round < maxRounds; round++) {
      const res = await fetch(`${this.baseUrl}/api/v1/chat`, {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({
          messages: wireMessages,
          connectionString: this.connectionString,
          ...(clientTools && { clientTools }),
        }),
        signal: opts.signal,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let roundText = "";
      let pendingToolCalls: { id: string; name: string; args: Record<string, any> }[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });

        // Check for client tool call markers in the stream
        for (const line of chunk.split("\n")) {
          if (line.startsWith("a:")) {
            // Tool call request from server
            try {
              const data = JSON.parse(line.slice(2));
              if (data.type === "client_tool_call") {
                pendingToolCalls.push({ id: data.id, name: data.name, args: data.args });
                continue;
              }
            } catch {}
          }
        }

        const tokens = parseDataStreamChunk(chunk);
        for (const token of tokens) {
          roundText += token;
          fullText += token;
          opts.onToken?.(token);
        }
      }

      // If no client tool calls, we're done
      if (!pendingToolCalls.length) return fullText;

      // Execute client tools and build tool result messages
      const toolResults: { id: string; name: string; result: any }[] = [];
      for (const tc of pendingToolCalls) {
        const toolDef = this.tools[tc.name];
        if (!toolDef) {
          toolResults.push({ id: tc.id, name: tc.name, result: { error: `Tool "${tc.name}" not found on client` } });
          continue;
        }
        try {
          const result = await toolDef.execute(tc.args);
          opts.onToolCall?.(tc.name, tc.args, result);
          toolResults.push({ id: tc.id, name: tc.name, result });
        } catch (e: any) {
          const errResult = { error: e.message || String(e) };
          opts.onToolCall?.(tc.name, tc.args, errResult);
          toolResults.push({ id: tc.id, name: tc.name, result: errResult });
        }
      }

      // Append tool results to messages and loop
      wireMessages.push({
        id: Math.random().toString(36).slice(2),
        role: "tool",
        parts: toolResults.map((tr) => ({
          type: "tool-result",
          toolCallId: tr.id,
          toolName: tr.name,
          result: tr.result,
        })),
      });
    }

    return fullText;
  }

  async getSchema(): Promise<CollectionSchema[]> {
    const res = await fetch(`${this.baseUrl}/api/v1/schema`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ connectionString: this.connectionString }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || `HTTP ${res.status}`);
    }

    const data = await res.json();
    return data.collections;
  }
}
