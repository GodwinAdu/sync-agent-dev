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
  detectPageContext: () => detectPageContext,
  generateGuestIdentifier: () => generateGuestIdentifier,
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
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  GuestIdentificationRequiredError,
  GuestStorageManager,
  SyncAgentClient,
  detectPageContext,
  generateGuestIdentifier,
  validateEmail,
  validateGuestForm,
  validateName
});
