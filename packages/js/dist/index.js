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
  SyncAgentClient: () => SyncAgentClient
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

// src/client.ts
var SYNCAGENT_API_URL = "https://syncagentdev.vercel.app";
var SyncAgentClient = class {
  constructor(config) {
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
  headers() {
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.apiKey}`
    };
  }
  toWireMessages(messages, context) {
    const wire = messages.map((m) => ({
      id: Math.random().toString(36).slice(2),
      role: m.role,
      parts: [{ type: "text", text: m.content }]
    }));
    if (context && Object.keys(context).length > 0) {
      const last = wire[wire.length - 1];
      if (last?.role === "user") {
        last.parts[0].text += `

[Context: ${JSON.stringify(context)}]`;
      }
    }
    return wire;
  }
  serializeTools() {
    if (!Object.keys(this.tools).length) return void 0;
    const serialized = {};
    for (const [name, def] of Object.entries(this.tools)) {
      serialized[name] = { description: def.description, inputSchema: def.inputSchema };
    }
    return serialized;
  }
  async chat(messages, options = {}) {
    const { onToken, onComplete, onError, onToolCall, onStatus, onData, onAction, signal, context } = options;
    const wireMessages = this.toWireMessages(messages, context);
    const clientTools = this.serializeTools();
    try {
      const fullText = await this.chatLoop(wireMessages, clientTools, { onToken, onToolCall, onStatus, onData, onAction, signal });
      onComplete?.(fullText);
      return { text: fullText };
    } catch (e) {
      const error = e instanceof Error ? e : new Error(String(e));
      onError?.(error);
      throw error;
    }
  }
  async chatLoop(wireMessages, clientTools, opts, maxRounds = 10) {
    let fullText = "";
    for (let round = 0; round < maxRounds; round++) {
      const res = await fetch(`${this.baseUrl}/api/v1/chat`, {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({
          messages: wireMessages,
          connectionString: this.connectionString,
          ...this.filter && Object.keys(this.filter).length > 0 && { filter: this.filter },
          ...this.operations && { operations: this.operations },
          ...clientTools && { clientTools },
          ...this.toolsOnly && { toolsOnly: true }
        }),
        signal: opts.signal
      });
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
          opts.onStatus?.("querying", `Running ${tc.name}...`);
          const result = await toolDef.execute(tc.args);
          opts.onToolCall?.(tc.name, tc.args, result);
          toolResults.push({ id: tc.id, name: tc.name, result });
        } catch (e) {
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
          result: tr.result
        }))
      });
    }
    return fullText;
  }
  async getSchema() {
    const res = await fetch(`${this.baseUrl}/api/v1/schema`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ connectionString: this.connectionString })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
    const data = await res.json();
    return data.collections;
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  SyncAgentClient
});
