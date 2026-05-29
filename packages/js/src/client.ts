import type { SyncAgentConfig, DualClientConfig, DualClient, Message, ChatOptions, ChatResult, CollectionSchema, ToolDefinition, ToolData, CustomerChatResult, CustomerChatOptions, GuestIdentity } from "./types";
import { parseChunkFull } from "./stream";
import { detectPageContext } from "./context";
import { GuestStorageManager } from "./guest-storage";
import { GuestIdentificationRequiredError } from "./guest-identification-error";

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
  private customerMode: boolean;
  private externalUserId: string | null;
  private guestStorage: GuestStorageManager;
  private guestFormConfig: import("./types").GuestFormConfig | undefined;

  constructor(config: SyncAgentConfig) {
    if (!config.apiKey) throw new Error("SyncAgent: apiKey is required");
    if (!config.connectionString && !config.toolsOnly && !config.customerMode && !config.externalUserId) {
      throw new Error("SyncAgent: connectionString is required (optional for customer chat mode)");
    }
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
    this.customerMode = !!(config.customerMode || config.externalUserId);
    this.externalUserId = config.externalUserId || null;
    this.guestStorage = new GuestStorageManager();
    this.guestFormConfig = config.guestForm;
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

  /**
   * Send a message in customer agent mode.
   * Routes through the customer support pipeline (persona → flow → KB → escalation → AI).
   *
   * When no externalUserId is configured (guest mode):
   * - Checks GuestStorageManager for a previously stored identity
   * - If found, uses the stored guestId as externalUserId
   * - If not found, throws GuestIdentificationRequiredError (caught by framework layers to show form)
   */
  async customerChatStream(
    message: string,
    options: CustomerChatOptions & {
      onToken?: (token: string) => void;
      history?: { role: string; content: string }[];
    } = {}
  ): Promise<CustomerChatResult> {
    if (!this.customerMode) {
      throw new Error("SyncAgent: customerChatStream() requires customerMode: true");
    }
    if (!this.externalUserId) {
      const stored = this.guestStorage.get();
      if (stored) { this.externalUserId = stored.guestId; }
      else { throw new GuestIdentificationRequiredError(); }
    }

    const body: Record<string, any> = { message, connectionString: this.connectionString };
    if (options.conversationId) body.conversationId = options.conversationId;
    if (this.externalUserId) body.externalUserId = this.externalUserId;
    if (this.filter && Object.keys(this.filter).length > 0) body.filter = this.filter;
    if (options.history) body.history = options.history;
    const guestIdentity = this.guestStorage.get();
    body.metadata = { ...(guestIdentity ? { guestName: guestIdentity.name, guestEmail: guestIdentity.email } : {}), ...(options.metadata || {}) };

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/api/v1/customer-chat/stream`, { method: "POST", headers: this.headers(), body: JSON.stringify(body) });
    } catch (networkErr: any) {
      if (networkErr.name === "AbortError") throw networkErr;
      try { await new Promise(r => setTimeout(r, 1000)); res = await fetch(`${this.baseUrl}/api/v1/customer-chat/stream`, { method: "POST", headers: this.headers(), body: JSON.stringify(body) }); }
      catch (retryErr: any) { throw new Error(`Network error: ${retryErr.message || "Failed to connect"}`); }
    }
    if (!res.ok) { const err = await res.json().catch(() => ({ error: res.statusText })); throw new Error(err.error || `HTTP ${res.status}`); }

    const conversationId = res.headers.get("X-Conversation-Id") || options.conversationId || "";
    const escalated = res.headers.get("X-Escalated") === "true";
    const flowActive = res.headers.get("X-Flow-Active") === "true";

    let fullText = "";
    const reader = res.body?.getReader();
    if (reader) {
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split("\n")) {
          const trimmed = line.trim();
          if (trimmed.startsWith("0:")) {
            try { const parsed = JSON.parse(trimmed.substring(2)); if (typeof parsed === "string") { fullText += parsed; options.onToken?.(parsed); } } catch {}
          } else if (trimmed && !trimmed.startsWith("e:") && !trimmed.startsWith("d:") && !trimmed.startsWith("f:")) {
            fullText += trimmed; options.onToken?.(trimmed);
          }
        }
      }
    }

    const result: CustomerChatResult = { conversationId, response: fullText, escalated, autoReply: false, flowActive, resolved: false };
    if (result.escalated && options.onEscalated) options.onEscalated();
    if (result.resolved && options.onResolved) options.onResolved(result.conversationId);
    return result;
  }

  async customerChat(message: string, options: CustomerChatOptions = {}): Promise<CustomerChatResult> {
    if (!this.customerMode) {
      throw new Error("SyncAgent: customerChat() requires externalUserId in config (or customerMode: true)");
    }

    // Guest flow: if no externalUserId, check storage or signal identification needed
    if (!this.externalUserId) {
      const stored = this.guestStorage.get();
      if (stored) {
        this.externalUserId = stored.guestId;
      } else {
        throw new GuestIdentificationRequiredError();
      }
    }

    const body: Record<string, any> = {
      message,
      connectionString: this.connectionString,
    };

    if (options.conversationId) body.conversationId = options.conversationId;
    if (this.externalUserId) body.externalUserId = this.externalUserId;
    if (this.filter && Object.keys(this.filter).length > 0) body.filter = this.filter;

    // Inject guest name/email into conversation metadata
    const guestIdentity = this.guestStorage.get();
    const guestMetadata = guestIdentity
      ? { guestName: guestIdentity.name, guestEmail: guestIdentity.email }
      : {};
    body.metadata = { ...guestMetadata, ...(options.metadata || {}) };

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/api/v1/customer-chat`, {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify(body),
      });
    } catch (networkErr: any) {
      // Retry once on network errors
      if (networkErr.name === "AbortError") throw networkErr;
      try {
        await new Promise(r => setTimeout(r, 1000));
        res = await fetch(`${this.baseUrl}/api/v1/customer-chat`, {
          method: "POST",
          headers: this.headers(),
          body: JSON.stringify(body),
        });
      } catch (retryErr: any) {
        throw new Error(`Network error: ${retryErr.message || "Failed to connect to SyncAgent"}`);
      }
    }

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || `HTTP ${res.status}`);
    }

    const result: CustomerChatResult = await res.json();

    // Trigger callbacks
    if (result.escalated && options.onEscalated) {
      options.onEscalated();
    }
    if (result.resolved && options.onResolved) {
      options.onResolved(result.conversationId);
    }

    return result;
  }

  /**
   * Submit a satisfaction rating (1-5) for a resolved conversation.
   */
  async rateConversation(conversationId: string, rating: number): Promise<void> {
    if (!this.customerMode) {
      throw new Error("SyncAgent: rateConversation() requires externalUserId in config");
    }
    if (!conversationId) throw new Error("SyncAgent: conversationId is required");
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new Error("SyncAgent: rating must be an integer between 1 and 5");
    }

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/api/v1/conversations/${conversationId}/rate`, {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({ rating }),
      });
    } catch (networkErr: any) {
      try {
        await new Promise(r => setTimeout(r, 1000));
        res = await fetch(`${this.baseUrl}/api/v1/conversations/${conversationId}/rate`, {
          method: "POST",
          headers: this.headers(),
          body: JSON.stringify({ rating }),
        });
      } catch (retryErr: any) {
        throw new Error(`Network error: ${retryErr.message || "Failed to connect to SyncAgent"}`);
      }
    }

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
  }

  /**
   * Set guest identity after form completion.
   * Persists the identity to storage and sets the externalUserId for subsequent API calls.
   * Called by framework layers (React hook, etc.) after the guest identification form is submitted.
   */
  setGuestIdentity(identity: GuestIdentity): void {
    this.guestStorage.set(identity);
    this.externalUserId = identity.guestId;
  }

  /**
   * Get the current guest identity from storage.
   * Returns null if no guest identity has been stored.
   */
  getGuestIdentity(): GuestIdentity | null {
    return this.guestStorage.get();
  }

  /**
   * Get the guest form configuration provided at client construction.
   * Returns undefined if no guestForm config was provided.
   */
  getGuestFormConfig(): import("./types").GuestFormConfig | undefined {
    return this.guestFormConfig;
  }

  /**
   * Create both a database agent and a customer agent from a single config.
   * Convenience factory for apps that serve both internal users and end-customers.
   *
   * @example
   * const { db, support } = SyncAgentClient.createDual({
   *   apiKey: "sa_your_key",
   *   connectionString: "postgresql://...",
   *   externalUserId: currentUser.id,
   * });
   *
   * // Admin: direct database queries
   * const result = await db.chat([{ role: "user", content: "Show all orders" }]);
   *
   * // Customer: support pipeline
   * const reply = await support.customerChat("I need help with my order");
   */
  static createDual(config: DualClientConfig): DualClient {
    console.warn(
      "[SyncAgent] createDual() is deprecated. Pass externalUserId directly to new SyncAgentClient() to enable both modes on a single instance."
    );

    if (!config.externalUserId) {
      throw new Error("SyncAgent.createDual: externalUserId is required");
    }

    const { externalUserId, ...shared } = config;

    const db = new SyncAgentClient({
      ...shared,
      customerMode: false,
    });

    const support = new SyncAgentClient({
      ...shared,
      customerMode: true,
      externalUserId,
    });

    return { db, support };
  }
}
