"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  GuestIdentificationRequiredError: () => GuestIdentificationRequiredError,
  GuestStorageManager: () => GuestStorageManager,
  SyncAgentClient: () => SyncAgentClient,
  computeTheme: () => computeTheme,
  contrastRatio: () => contrastRatio,
  detectPageContext: () => detectPageContext,
  generateGuestIdentifier: () => generateGuestIdentifier,
  relativeLuminance: () => relativeLuminance,
  validateEmail: () => validateEmail,
  validateGuestForm: () => validateGuestForm,
  validateName: () => validateName
});
module.exports = __toCommonJS(index_exports);

// src/stream.ts
var STATUS_PREFIX = "__sa_status:";
var DATA_PREFIX = "__sa_data:";
var ACTION_PREFIX = "__sa_action:";
function parseChunkFull(chunk) {
  return parseChunk(chunk);
}
function parseChunk(chunk) {
  if (!chunk) return { tokens: [] };
  const tokens = [];
  let status;
  let data;
  let action;
  const lines = chunk.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith(STATUS_PREFIX)) {
      try {
        status = JSON.parse(trimmed.slice(STATUS_PREFIX.length));
      } catch {
      }
      continue;
    }
    if (trimmed.startsWith(DATA_PREFIX)) {
      try {
        data = JSON.parse(trimmed.slice(DATA_PREFIX.length));
      } catch {
      }
      continue;
    }
    if (trimmed.startsWith(ACTION_PREFIX)) {
      try {
        action = JSON.parse(trimmed.slice(ACTION_PREFIX.length));
      } catch {
      }
      continue;
    }
    if (trimmed.startsWith("data:") || trimmed.startsWith("event:") || trimmed.startsWith("id:") || trimmed === "") {
      continue;
    }
    if (/^\d+:/.test(trimmed)) {
      if (trimmed.startsWith("0:")) {
        try {
          const parsed = JSON.parse(trimmed.substring(2));
          if (typeof parsed === "string") tokens.push(parsed);
        } catch {
        }
      }
      continue;
    }
    tokens.push(line + (i < lines.length - 1 ? "\n" : ""));
  }
  return { tokens, status, data, action };
}

// src/context.ts
function detectPageContext() {
  if (typeof window === "undefined") return {};
  const loc = window.location;
  const path = loc.pathname;
  const segments = path.split("/").filter(Boolean);
  const last = segments.length > 0 ? segments[segments.length - 1] : "home";
  const isId = /^[0-9a-f]{24}$|^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$|^\d+$/.test(last);
  const pageName = isId && segments.length > 1 ? segments[segments.length - 2] : last;
  const recordId = isId ? last : void 0;
  const ctx = {
    currentPage: pageName,
    currentPath: path
  };
  if (recordId) ctx.currentRecordId = recordId;
  const params = new URLSearchParams(loc.search);
  const useful = ["tab", "view", "status", "filter", "category", "type", "q", "search", "sort", "page"];
  for (const key of useful) {
    const val = params.get(key);
    if (val) ctx[`param_${key}`] = val;
  }
  if (loc.hash && loc.hash.length > 1) {
    ctx.currentSection = loc.hash.slice(1);
  }
  return ctx;
}

// src/guest-storage.ts
var STORAGE_KEY = "syncagent_guest_identity";
var GuestStorageManager = class {
  constructor() {
    this.memoryFallback = null;
    this.storageAvailable = this.checkStorageAvailability();
  }
  /** Check if localStorage is available and writable */
  checkStorageAvailability() {
    try {
      const testKey = "__syncagent_storage_test__";
      localStorage.setItem(testKey, "1");
      localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }
  /** Retrieve stored guest identity, returns null if not found or corrupted */
  get() {
    if (!this.storageAvailable) {
      return this.memoryFallback;
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw);
      if (typeof parsed.name !== "string" || parsed.name.length === 0 || typeof parsed.email !== "string" || parsed.email.length === 0 || typeof parsed.guestId !== "string" || !parsed.guestId.startsWith("guest_") || parsed.phone !== null && typeof parsed.phone !== "string") {
        this.clear();
        return null;
      }
      return {
        name: parsed.name,
        email: parsed.email,
        phone: parsed.phone ?? null,
        guestId: parsed.guestId
      };
    } catch {
      this.clear();
      return null;
    }
  }
  /** Store guest identity, falls back to memory if localStorage unavailable */
  set(identity) {
    if (!this.storageAvailable) {
      this.memoryFallback = identity;
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(identity));
    } catch {
      this.memoryFallback = identity;
    }
  }
  /** Clear stored identity from both localStorage and memory fallback */
  clear() {
    this.memoryFallback = null;
    if (this.storageAvailable) {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
      }
    }
  }
};

// src/guest-identification-error.ts
var GuestIdentificationRequiredError = class extends Error {
  constructor() {
    super("Guest identification required before sending messages");
    this.name = "GuestIdentificationRequiredError";
  }
};

// src/client.ts
var SYNCAGENT_API_URL = "https://syncagentdev.vercel.app";
var SyncAgentClient = class _SyncAgentClient {
  constructor(config) {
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
  validateConnectionString(cs) {
    const valid = cs.startsWith("mongodb") || cs.startsWith("postgresql://") || cs.startsWith("postgres://") || cs.startsWith("mysql://") || cs.startsWith("Server=") || cs.startsWith("server=") || cs.startsWith("https://") || cs.startsWith("file:") || cs.startsWith("/") || /^[A-Z]:\\/.test(cs);
    if (!valid) {
      console.warn(
        `SyncAgent: connectionString format not recognized. Expected MongoDB, PostgreSQL, MySQL, SQLite, SQL Server, or Supabase URL. Got: "${cs.slice(0, 30)}..."`
      );
    }
  }
  headers() {
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.apiKey}`
    };
  }
  toWireMessages(messages) {
    return messages.map((m) => ({
      id: Math.random().toString(36).slice(2),
      role: m.role,
      parts: [{ type: "text", text: m.content }]
    }));
  }
  serializeTools() {
    if (!Object.keys(this.tools).length) return void 0;
    const serialized = {};
    for (const [name, def] of Object.entries(this.tools)) {
      serialized[name] = { description: def.description, inputSchema: def.inputSchema };
    }
    return serialized;
  }
  buildRequestBody(wireMessages, clientTools, context) {
    return JSON.stringify({
      messages: wireMessages,
      connectionString: this.connectionString,
      ...this.filter && Object.keys(this.filter).length > 0 && { filter: this.filter },
      ...this.operations && { operations: this.operations },
      ...clientTools && { clientTools },
      ...this.toolsOnly && { toolsOnly: true },
      ...context && { context },
      ...this.systemInstruction && { systemInstruction: this.systemInstruction },
      ...this.confirmWrites && { confirmWrites: true },
      ...this.language && { language: this.language },
      ...this.maxResults && { maxResults: this.maxResults },
      ...this.sensitiveFields && { sensitiveFields: this.sensitiveFields }
    });
  }
  async chat(messages, options = {}) {
    const { onToken, onComplete, onError, onToolCall, onStatus, onData, onAction, signal, context } = options;
    const wireMessages = this.toWireMessages(messages);
    const clientTools = this.serializeTools();
    const autoPage = this.autoDetectPage ? detectPageContext() : {};
    const merged = { ...autoPage, ...context };
    const mergedContext = Object.keys(merged).length > 0 ? merged : void 0;
    try {
      const fullText = await this.chatLoop(wireMessages, clientTools, mergedContext, { onToken, onToolCall, onStatus, onData, onAction, signal });
      onComplete?.(fullText);
      return { text: fullText };
    } catch (e) {
      const error = e instanceof Error ? e : new Error(String(e));
      onError?.(error);
      throw error;
    }
  }
  async chatLoop(wireMessages, clientTools, context, opts, maxRounds = 10) {
    let fullText = "";
    for (let round = 0; round < maxRounds; round++) {
      const body = this.buildRequestBody(wireMessages, clientTools, context);
      let res;
      try {
        res = await fetch(`${this.baseUrl}/api/v1/chat`, {
          method: "POST",
          headers: this.headers(),
          body,
          signal: opts.signal
        });
      } catch (networkErr) {
        if (networkErr.name === "AbortError") throw networkErr;
        try {
          await new Promise((r) => setTimeout(r, 1e3));
          res = await fetch(`${this.baseUrl}/api/v1/chat`, {
            method: "POST",
            headers: this.headers(),
            body,
            signal: opts.signal
          });
        } catch (retryErr) {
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
      let pendingToolCalls = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        const { tokens, status, data } = parseChunkFull(chunk);
        if (status) opts.onStatus?.(status.step, status.label);
        if (data) opts.onData?.(data);
        for (const rawLine of chunk.split("\n")) {
          const trimLine = rawLine.trim();
          if (trimLine.startsWith("__sa_action:")) {
            try {
              const actionData = JSON.parse(trimLine.slice("__sa_action:".length));
              opts.onAction?.(actionData);
            } catch {
            }
          }
        }
        for (const line of chunk.split("\n")) {
          if (line.startsWith("a:")) {
            try {
              const data2 = JSON.parse(line.slice(2));
              if (data2.type === "client_tool_call") {
                pendingToolCalls.push({ id: data2.id, name: data2.name, args: data2.args });
              }
            } catch {
            }
          }
        }
        for (const token of tokens) {
          fullText += token;
          opts.onToken?.(token);
        }
      }
      if (!pendingToolCalls.length) return fullText;
      const toolResults = [];
      for (const tc of pendingToolCalls) {
        const toolDef = this.tools[tc.name];
        if (!toolDef) {
          toolResults.push({ id: tc.id, name: tc.name, result: { error: `Tool "${tc.name}" not found on client` } });
          continue;
        }
        try {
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
          if (this.onAfterToolCall) await this.onAfterToolCall(tc.name, tc.args, result);
          toolResults.push({ id: tc.id, name: tc.name, result });
        } catch (e) {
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
          result: tr.result
        }))
      });
    }
    return fullText;
  }
  async getSchema() {
    let res;
    try {
      res = await fetch(`${this.baseUrl}/api/v1/schema`, {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({ connectionString: this.connectionString })
      });
    } catch (networkErr) {
      try {
        await new Promise((r) => setTimeout(r, 1e3));
        res = await fetch(`${this.baseUrl}/api/v1/schema`, {
          method: "POST",
          headers: this.headers(),
          body: JSON.stringify({ connectionString: this.connectionString })
        });
      } catch (retryErr) {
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
  async customerChatStream(message, options = {}) {
    if (!this.customerMode) {
      throw new Error("SyncAgent: customerChatStream() requires customerMode: true");
    }
    if (!this.externalUserId) {
      const stored = this.guestStorage.get();
      if (stored) {
        this.externalUserId = stored.guestId;
      } else {
        throw new GuestIdentificationRequiredError();
      }
    }
    const body = { message, connectionString: this.connectionString };
    if (options.conversationId) body.conversationId = options.conversationId;
    if (this.externalUserId) body.externalUserId = this.externalUserId;
    if (this.filter && Object.keys(this.filter).length > 0) body.filter = this.filter;
    if (options.history) body.history = options.history;
    const guestIdentity = this.guestStorage.get();
    body.metadata = { ...guestIdentity ? { guestName: guestIdentity.name, guestEmail: guestIdentity.email } : {}, ...options.metadata || {} };
    let res;
    try {
      res = await fetch(`${this.baseUrl}/api/v1/customer-chat/stream`, { method: "POST", headers: this.headers(), body: JSON.stringify(body) });
    } catch (networkErr) {
      if (networkErr.name === "AbortError") throw networkErr;
      try {
        await new Promise((r) => setTimeout(r, 1e3));
        res = await fetch(`${this.baseUrl}/api/v1/customer-chat/stream`, { method: "POST", headers: this.headers(), body: JSON.stringify(body) });
      } catch (retryErr) {
        throw new Error(`Network error: ${retryErr.message || "Failed to connect"}`);
      }
    }
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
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
            try {
              const parsed = JSON.parse(trimmed.substring(2));
              if (typeof parsed === "string") {
                fullText += parsed;
                options.onToken?.(parsed);
              }
            } catch {
            }
          } else if (trimmed && !trimmed.startsWith("e:") && !trimmed.startsWith("d:") && !trimmed.startsWith("f:")) {
            fullText += trimmed;
            options.onToken?.(trimmed);
          }
        }
      }
    }
    const result = { conversationId, response: fullText, escalated, autoReply: false, flowActive, resolved: false };
    if (result.escalated && options.onEscalated) options.onEscalated();
    if (result.resolved && options.onResolved) options.onResolved(result.conversationId);
    return result;
  }
  async customerChat(message, options = {}) {
    if (!this.customerMode) {
      throw new Error("SyncAgent: customerChat() requires externalUserId in config (or customerMode: true)");
    }
    if (!this.externalUserId) {
      const stored = this.guestStorage.get();
      if (stored) {
        this.externalUserId = stored.guestId;
      } else {
        throw new GuestIdentificationRequiredError();
      }
    }
    const body = {
      message,
      connectionString: this.connectionString
    };
    if (options.conversationId) body.conversationId = options.conversationId;
    if (this.externalUserId) body.externalUserId = this.externalUserId;
    if (this.filter && Object.keys(this.filter).length > 0) body.filter = this.filter;
    const guestIdentity = this.guestStorage.get();
    const guestMetadata = guestIdentity ? { guestName: guestIdentity.name, guestEmail: guestIdentity.email } : {};
    body.metadata = { ...guestMetadata, ...options.metadata || {} };
    let res;
    try {
      res = await fetch(`${this.baseUrl}/api/v1/customer-chat`, {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify(body)
      });
    } catch (networkErr) {
      if (networkErr.name === "AbortError") throw networkErr;
      try {
        await new Promise((r) => setTimeout(r, 1e3));
        res = await fetch(`${this.baseUrl}/api/v1/customer-chat`, {
          method: "POST",
          headers: this.headers(),
          body: JSON.stringify(body)
        });
      } catch (retryErr) {
        throw new Error(`Network error: ${retryErr.message || "Failed to connect to SyncAgent"}`);
      }
    }
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
    const result = await res.json();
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
  async rateConversation(conversationId, rating) {
    if (!this.customerMode) {
      throw new Error("SyncAgent: rateConversation() requires externalUserId in config");
    }
    if (!conversationId) throw new Error("SyncAgent: conversationId is required");
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new Error("SyncAgent: rating must be an integer between 1 and 5");
    }
    let res;
    try {
      res = await fetch(`${this.baseUrl}/api/v1/conversations/${conversationId}/rate`, {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({ rating })
      });
    } catch (networkErr) {
      try {
        await new Promise((r) => setTimeout(r, 1e3));
        res = await fetch(`${this.baseUrl}/api/v1/conversations/${conversationId}/rate`, {
          method: "POST",
          headers: this.headers(),
          body: JSON.stringify({ rating })
        });
      } catch (retryErr) {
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
  setGuestIdentity(identity) {
    this.guestStorage.set(identity);
    this.externalUserId = identity.guestId;
  }
  /**
   * Get the current guest identity from storage.
   * Returns null if no guest identity has been stored.
   */
  getGuestIdentity() {
    return this.guestStorage.get();
  }
  /**
   * Get the guest form configuration provided at client construction.
   * Returns undefined if no guestForm config was provided.
   */
  getGuestFormConfig() {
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
  static createDual(config) {
    console.warn(
      "[SyncAgent] createDual() is deprecated. Pass externalUserId directly to new SyncAgentClient() to enable both modes on a single instance."
    );
    if (!config.externalUserId) {
      throw new Error("SyncAgent.createDual: externalUserId is required");
    }
    const { externalUserId, ...shared } = config;
    const db = new _SyncAgentClient({
      ...shared,
      customerMode: false
    });
    const support = new _SyncAgentClient({
      ...shared,
      customerMode: true,
      externalUserId
    });
    return { db, support };
  }
};

// src/guest-identifier.ts
function fnv1a32(input) {
  const FNV_OFFSET_BASIS = 2166136261;
  const FNV_PRIME = 16777619;
  let hash = FNV_OFFSET_BASIS;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME);
  }
  return hash >>> 0;
}
function generateGuestIdentifier(email) {
  const normalized = email.trim().toLowerCase();
  const hash = fnv1a32(normalized);
  return `guest_${hash.toString(16)}`;
}

// src/guest-validation.ts
function validateName(name) {
  if (!name || name.trim().length === 0) {
    return { valid: false, error: "Name is required" };
  }
  return { valid: true };
}
function validateEmail(email) {
  if (!email) {
    return { valid: false, error: "Email is required" };
  }
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(email)) {
    return { valid: false, error: "Please enter a valid email address" };
  }
  return { valid: true };
}
function validateGuestForm(data) {
  const errors = {};
  const nameResult = validateName(data.name);
  if (!nameResult.valid && nameResult.error) {
    errors.name = nameResult.error;
  }
  const emailResult = validateEmail(data.email);
  if (!emailResult.valid && emailResult.error) {
    errors.email = emailResult.error;
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors
  };
}

// src/theme.ts
function parseHex(hex) {
  const h = hex.replace("#", "");
  if (h.length === 3) {
    const r = parseInt(h[0] + h[0], 16);
    const g = parseInt(h[1] + h[1], 16);
    const b = parseInt(h[2] + h[2], 16);
    if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
    return [r, g, b];
  }
  if (h.length === 6) {
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
    return [r, g, b];
  }
  return null;
}
function parseRgb(color) {
  const m = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (!m) return null;
  return [parseInt(m[1]), parseInt(m[2]), parseInt(m[3])];
}
function parseHsl(color) {
  const m = color.match(/hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%/);
  if (!m) return null;
  const h = parseFloat(m[1]) / 360;
  const s = parseFloat(m[2]) / 100;
  const l = parseFloat(m[3]) / 100;
  return hslToRgb(h, s, l);
}
function hslToRgb(h, s, l) {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p2, q2, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p2 + (q2 - p2) * 6 * t;
    if (t < 1 / 2) return q2;
    if (t < 2 / 3) return p2 + (q2 - p2) * (2 / 3 - t) * 6;
    return p2;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255)
  ];
}
function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      case b:
        h = ((r - g) / d + 4) / 6;
        break;
    }
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}
function parseColor(color) {
  const trimmed = color.trim().toLowerCase();
  if (trimmed.startsWith("#")) return parseHex(trimmed);
  if (trimmed.startsWith("rgb")) return parseRgb(trimmed);
  if (trimmed.startsWith("hsl")) return parseHsl(trimmed);
  return null;
}
function toHex(r, g, b) {
  return `#${(1 << 24 | r << 16 | g << 8 | b).toString(16).slice(1)}`;
}
function relativeLuminance(r, g, b) {
  const [rs, gs, bs] = [r / 255, g / 255, b / 255].map(
    (c) => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}
function contrastRatio(color1, color2) {
  const l1 = relativeLuminance(...color1);
  const l2 = relativeLuminance(...color2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
function adjustLightness(rgb, delta) {
  const [h, s, l] = rgbToHsl(...rgb);
  const newL = clamp(l + delta, 0, 100);
  return hslToRgb(h / 360, s / 100, newL / 100);
}
function ensureContrast(textRgb, bgRgb, targetRatio) {
  let current = textRgb;
  const bgLum = relativeLuminance(...bgRgb);
  const direction = bgLum < 0.5 ? 1 : -1;
  for (let i = 0; i < 50; i++) {
    if (contrastRatio(current, bgRgb) >= targetRatio) {
      return current;
    }
    current = adjustLightness(current, direction * 5);
  }
  return bgLum < 0.5 ? [255, 255, 255] : [0, 0, 0];
}
var DEFAULT_ACCENT = "#6366f1";
function computeTheme(accentColor, darkMode = false) {
  let accentRgb = parseColor(accentColor || DEFAULT_ACCENT);
  if (!accentRgb) {
    accentRgb = parseColor(DEFAULT_ACCENT);
  }
  if (darkMode) {
    return computeDarkTheme(accentRgb);
  }
  return computeLightTheme(accentRgb);
}
function ensureBubbleContrast(bubbleRgb) {
  const white = [255, 255, 255];
  const black = [0, 0, 0];
  if (contrastRatio(white, bubbleRgb) >= 4.5) {
    return { bubble: bubbleRgb, text: white };
  }
  let darkened = bubbleRgb;
  for (let i = 0; i < 30; i++) {
    darkened = adjustLightness(darkened, -3);
    if (contrastRatio(white, darkened) >= 4.5) {
      return { bubble: darkened, text: white };
    }
  }
  if (contrastRatio(black, bubbleRgb) >= 4.5) {
    return { bubble: bubbleRgb, text: black };
  }
  return { bubble: bubbleRgb, text: white };
}
function computeLightTheme(accentRgb) {
  const background = [255, 255, 255];
  const surface = [249, 250, 251];
  const border = [229, 231, 235];
  const inputBackground = [255, 255, 255];
  const inputBorder = [209, 213, 219];
  let text = [17, 24, 39];
  let textSecondary = [107, 114, 128];
  text = ensureContrast(text, background, 4.5);
  textSecondary = ensureContrast(textSecondary, background, 4.5);
  let accent = accentRgb;
  if (contrastRatio(accent, background) < 3) {
    accent = ensureContrast(accent, background, 3);
  }
  const accentHover = adjustLightness(accent, -8);
  const { bubble: userBubble, text: userBubbleText } = ensureBubbleContrast(accent);
  const assistantBubble = [243, 244, 246];
  let assistantBubbleText = [31, 41, 55];
  assistantBubbleText = ensureContrast(assistantBubbleText, assistantBubble, 4.5);
  return {
    background: toHex(...background),
    surface: toHex(...surface),
    text: toHex(...text),
    textSecondary: toHex(...textSecondary),
    border: toHex(...border),
    accent: toHex(...accent),
    accentHover: toHex(...accentHover),
    userBubble: toHex(...userBubble),
    userBubbleText: toHex(...userBubbleText),
    assistantBubble: toHex(...assistantBubble),
    assistantBubbleText: toHex(...assistantBubbleText),
    inputBackground: toHex(...inputBackground),
    inputBorder: toHex(...inputBorder)
  };
}
function computeDarkTheme(accentRgb) {
  const background = [24, 24, 27];
  const surface = [39, 39, 42];
  const border = [63, 63, 70];
  const inputBackground = [39, 39, 42];
  const inputBorder = [63, 63, 70];
  let text = [244, 244, 245];
  let textSecondary = [161, 161, 170];
  text = ensureContrast(text, background, 4.5);
  textSecondary = ensureContrast(textSecondary, background, 4.5);
  let accent = accentRgb;
  if (contrastRatio(accent, background) < 3) {
    accent = ensureContrast(accent, background, 3);
  }
  const accentHover = adjustLightness(accent, 8);
  const { bubble: userBubble, text: userBubbleText } = ensureBubbleContrast(accent);
  const assistantBubble = [52, 52, 56];
  let assistantBubbleText = [228, 228, 231];
  assistantBubbleText = ensureContrast(assistantBubbleText, assistantBubble, 4.5);
  return {
    background: toHex(...background),
    surface: toHex(...surface),
    text: toHex(...text),
    textSecondary: toHex(...textSecondary),
    border: toHex(...border),
    accent: toHex(...accent),
    accentHover: toHex(...accentHover),
    userBubble: toHex(...userBubble),
    userBubbleText: toHex(...userBubbleText),
    assistantBubble: toHex(...assistantBubble),
    assistantBubbleText: toHex(...assistantBubbleText),
    inputBackground: toHex(...inputBackground),
    inputBorder: toHex(...inputBorder)
  };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  GuestIdentificationRequiredError,
  GuestStorageManager,
  SyncAgentClient,
  computeTheme,
  contrastRatio,
  detectPageContext,
  generateGuestIdentifier,
  relativeLuminance,
  validateEmail,
  validateGuestForm,
  validateName
});
