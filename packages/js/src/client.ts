import type { SyncAgentConfig, Message, ChatOptions, ChatResult, CollectionSchema, ToolDefinition, ToolData } from "./types";
import { parseChunkFull } from "./stream";

const SYNCAGENT_API_URL = "https://syncagentdev.vercel.app";

export class SyncAgentClient {
  private apiKey: string;
  private baseUrl: string;
  private connectionString: string;
  private tools: Record<string, ToolDefinition>;
  private filter: Record<string, any>;
  private operations: string[] | null;
  private toolsOnly: boolean;

  constructor(config: SyncAgentConfig) {
    if (!config.apiKey) throw new Error("SyncAgent: apiKey is required");
    if (!config.connectionString && !config.toolsOnly) throw new Error("SyncAgent: connectionString is required");
    this.apiKey = config.apiKey;
    this.baseUrl = (SYNCAGENT_API_URL || config.baseUrl).replace(/\/$/, "");
    this.connectionString = config.connectionString || "";
    this.tools = config.tools || {};
    this.filter = config.filter || {};
    this.operations = config.operations || null;
    this.toolsOnly = config.toolsOnly || false;
  }

  private headers() {
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.apiKey}`,
    };
  }

  private toWireMessages(messages: Message[], context?: Record<string, any>) {
    const wire = messages.map((m) => ({
      id: Math.random().toString(36).slice(2),
      role: m.role,
      parts: [{ type: "text", text: m.content }],
    }));
    // Inject context as a system-level note on the last user message
    if (context && Object.keys(context).length > 0) {
      const last = wire[wire.length - 1];
      if (last?.role === "user") {
        last.parts[0].text += `\n\n[Context: ${JSON.stringify(context)}]`;
      }
    }
    return wire;
  }

  private serializeTools() {
    if (!Object.keys(this.tools).length) return undefined;
    const serialized: Record<string, { description: string; inputSchema: Record<string, any> }> = {};
    for (const [name, def] of Object.entries(this.tools)) {
      serialized[name] = { description: def.description, inputSchema: def.inputSchema };
    }
    return serialized;
  }

  async chat(
    messages: Message[],
    options: ChatOptions & { context?: Record<string, any> } = {}
  ): Promise<ChatResult> {
    const { onToken, onComplete, onError, onToolCall, onStatus, onData, onAction, signal, context } = options;
    const wireMessages = this.toWireMessages(messages, context);
    const clientTools = this.serializeTools();

    try {
      const fullText = await this.chatLoop(wireMessages, clientTools, { onToken, onToolCall, onStatus, onData, onAction, signal });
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
    opts: {
      onToken?: (t: string) => void;
      onToolCall?: (name: string, args: any, result: any) => void;
      onStatus?: (step: string, label: string) => void;
      onData?: (data: ToolData) => void;
      onAction?: (action: { type: string; [key: string]: any }) => void;
      signal?: AbortSignal;
    },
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
          ...(this.filter && Object.keys(this.filter).length > 0 && { filter: this.filter }),
          ...(this.operations && { operations: this.operations }),
          ...(clientTools && { clientTools }),
          ...(this.toolsOnly && { toolsOnly: true }),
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
      let pendingToolCalls: { id: string; name: string; args: Record<string, any> }[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const { tokens, status, data } = parseChunkFull(chunk);

        if (status) opts.onStatus?.(status.step, status.label);
        if (data)   opts.onData?.(data);

        // Parse action events from the chunk
        for (const rawLine of chunk.split("\n")) {
          const trimLine = rawLine.trim();
          if (trimLine.startsWith("__sa_action:")) {
            try {
              const actionData = JSON.parse(trimLine.slice("__sa_action:".length));
              opts.onAction?.(actionData);
            } catch {}
          }
        }

        for (const line of chunk.split("\n")) {
          if (line.startsWith("a:")) {
            try {
              const data = JSON.parse(line.slice(2));
              if (data.type === "client_tool_call") {
                pendingToolCalls.push({ id: data.id, name: data.name, args: data.args });
              }
            } catch {}
          }
        }

        for (const token of tokens) {
          fullText += token;
          opts.onToken?.(token);
        }
      }

      if (!pendingToolCalls.length) return fullText;

      const toolResults: { id: string; name: string; result: any }[] = [];
      for (const tc of pendingToolCalls) {
        const toolDef = this.tools[tc.name];
        if (!toolDef) {
          toolResults.push({ id: tc.id, name: tc.name, result: { error: `Tool "${tc.name}" not found on client` } });
          continue;
        }
        try {
          opts.onStatus?.("querying", `Running ${tc.name}...`);
          const result = await toolDef.execute(tc.args);
          opts.onToolCall?.(tc.name, tc.args, result);
          toolResults.push({ id: tc.id, name: tc.name, result });
        } catch (e: any) {
          const errResult = { error: e.message || String(e) };
          opts.onToolCall?.(tc.name, tc.args, errResult);
          toolResults.push({ id: tc.id, name: tc.name, result: errResult });
        }
      }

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
