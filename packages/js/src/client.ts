import type { SyncAgentConfig, Message, ChatOptions, ChatResult, CollectionSchema, ToolDefinition, ToolData } from "./types";
import { parseChunkFull } from "./stream";
import { detectPageContext } from "./context";

const SYNCAGENT_API_URL = "https://syncagentdev.vercel.app";

export class SyncAgentClient {
  private apiKey: string;
  private baseUrl: string;
  private connectionString: string;
  private tools: Record<string, ToolDefinition>;
  private filter: Record<string, any>;
  private operations: string[] | null;
  private toolsOnly: boolean;
  private autoDetectPage: boolean;
  private systemInstruction: string | null;
  private confirmWrites: boolean;
  private language: string | null;
  private maxResults: number | null;
  private sensitiveFields: string[] | null;
  private onBeforeToolCall: ((toolName: string, args: Record<string, any>) => boolean | Promise<boolean>) | null;
  private onAfterToolCall: ((toolName: string, args: Record<string, any>, result: any) => void | Promise<void>) | null;

  constructor(config: SyncAgentConfig) {
    if (!config.apiKey) throw new Error("SyncAgent: apiKey is required");
    if (!config.connectionString && !config.toolsOnly) throw new Error("SyncAgent: connectionString is required");
    if (config.connectionString && !config.toolsOnly) {
      this.validateConnectionString(config.connectionString);
    }
    this.apiKey = config.apiKey;
    this.baseUrl = (config.baseUrl || SYNCAGENT_API_URL).replace(/\/$/, "");
    this.connectionString = config.connectionString || "";
    this.tools = config.tools || {};
    this.filter = config.filter || {};
    this.operations = config.operations || null;
    this.toolsOnly = config.toolsOnly || false;
    this.autoDetectPage = config.autoDetectPage !== false;
    this.systemInstruction = config.systemInstruction || null;
    this.confirmWrites = config.confirmWrites || false;
    this.language = config.language || null;
    this.maxResults = config.maxResults || null;
    this.sensitiveFields = config.sensitiveFields || null;
    this.onBeforeToolCall = config.onBeforeToolCall || null;
    this.onAfterToolCall = config.onAfterToolCall || null;
  }

  private validateConnectionString(cs: string) {
    const valid =
      cs.startsWith("mongodb") ||
      cs.startsWith("postgresql://") ||
      cs.startsWith("postgres://") ||
      cs.startsWith("mysql://") ||
      cs.startsWith("Server=") ||
      cs.startsWith("server=") ||
      cs.startsWith("https://") ||
      cs.startsWith("file:") ||
      cs.startsWith("/") ||
      /^[A-Z]:\\/.test(cs); // Windows absolute path for SQLite
    if (!valid) {
      console.warn(
        `SyncAgent: connectionString format not recognized. Expected MongoDB, PostgreSQL, MySQL, SQLite, SQL Server, or Supabase URL. Got: "${cs.slice(0, 30)}..."`
      );
    }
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

  private serializeTools() {
    if (!Object.keys(this.tools).length) return undefined;
    const serialized: Record<string, { description: string; inputSchema: Record<string, any> }> = {};
    for (const [name, def] of Object.entries(this.tools)) {
      serialized[name] = { description: def.description, inputSchema: def.inputSchema };
    }
    return serialized;
  }

  private buildRequestBody(
    wireMessages: any[],
    clientTools: Record<string, any> | undefined,
    context: Record<string, any> | undefined,
  ) {
    return JSON.stringify({
      messages: wireMessages,
      connectionString: this.connectionString,
      ...(this.filter && Object.keys(this.filter).length > 0 && { filter: this.filter }),
      ...(this.operations && { operations: this.operations }),
      ...(clientTools && { clientTools }),
      ...(this.toolsOnly && { toolsOnly: true }),
      ...(context && { context }),
      ...(this.systemInstruction && { systemInstruction: this.systemInstruction }),
      ...(this.confirmWrites && { confirmWrites: true }),
      ...(this.language && { language: this.language }),
      ...(this.maxResults && { maxResults: this.maxResults }),
      ...(this.sensitiveFields && { sensitiveFields: this.sensitiveFields }),
    });
  }

  async chat(
    messages: Message[],
    options: ChatOptions & { context?: Record<string, any> } = {}
  ): Promise<ChatResult> {
    const { onToken, onComplete, onError, onToolCall, onStatus, onData, onAction, signal, context } = options;
    const wireMessages = this.toWireMessages(messages);
    const clientTools = this.serializeTools();
    // Build context: auto-detected page + developer-provided context
    const autoPage = this.autoDetectPage ? detectPageContext() : {};
    const merged = { ...autoPage, ...context };
    const mergedContext = Object.keys(merged).length > 0 ? merged : undefined;

    try {
      const fullText = await this.chatLoop(wireMessages, clientTools, mergedContext, { onToken, onToolCall, onStatus, onData, onAction, signal });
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
    context: Record<string, any> | undefined,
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
      const body = this.buildRequestBody(wireMessages, clientTools, context);

      // Fetch with 1 automatic retry on network errors
      let res: Response;
      try {
        res = await fetch(`${this.baseUrl}/api/v1/chat`, {
          method: "POST",
          headers: this.headers(),
          body,
          signal: opts.signal,
        });
      } catch (networkErr: any) {
        // Retry once on network errors (TypeError from fetch = no connection)
        if (networkErr.name === "AbortError") throw networkErr;
        try {
          await new Promise(r => setTimeout(r, 1000));
          res = await fetch(`${this.baseUrl}/api/v1/chat`, {
            method: "POST",
            headers: this.headers(),
            body,
            signal: opts.signal,
          });
        } catch (retryErr: any) {
          throw new Error(`Network error: ${retryErr.message || "Failed to connect to SyncAgent"}`);
        }
      }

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
          // Before hook — can block execution
          if (this.onBeforeToolCall) {
            const allowed = await this.onBeforeToolCall(tc.name, tc.args);
            if (allowed === false) {
              const blocked = { error: `Tool "${tc.name}" was blocked by onBeforeToolCall` };
              opts.onToolCall?.(tc.name, tc.args, blocked);
              toolResults.push({ id: tc.id, name: tc.name, result: blocked });
              continue;
            }
          }
          opts.onStatus?.("querying", `Running ${tc.name}...`);
          const result = await toolDef.execute(tc.args);
          opts.onToolCall?.(tc.name, tc.args, result);
          // After hook
          if (this.onAfterToolCall) await this.onAfterToolCall(tc.name, tc.args, result);
          toolResults.push({ id: tc.id, name: tc.name, result });
        } catch (e: any) {
          const errResult = { error: e.message || String(e) };
          opts.onToolCall?.(tc.name, tc.args, errResult);
          if (this.onAfterToolCall) await this.onAfterToolCall(tc.name, tc.args, errResult);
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
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/api/v1/schema`, {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({ connectionString: this.connectionString }),
      });
    } catch (networkErr: any) {
      // Retry once on network errors
      try {
        await new Promise(r => setTimeout(r, 1000));
        res = await fetch(`${this.baseUrl}/api/v1/schema`, {
          method: "POST",
          headers: this.headers(),
          body: JSON.stringify({ connectionString: this.connectionString }),
        });
      } catch (retryErr: any) {
        throw new Error(`Network error: ${retryErr.message || "Failed to connect to SyncAgent"}`);
      }
    }

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || `HTTP ${res.status}`);
    }

    const data = await res.json();
    return data.collections;
  }
}
