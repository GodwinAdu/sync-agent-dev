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
  SyncAgentClient: () => import_js2.SyncAgentClient,
  detectPageContext: () => import_js2.detectPageContext,
  useSyncAgent: () => useSyncAgent,
  useSyncAgentClient: () => useSyncAgentClient
});
module.exports = __toCommonJS(index_exports);

// src/composables.ts
var import_vue = require("vue");
var import_js = require("@syncagent/js");
function useSyncAgent(options) {
  const { client } = options;
  const messages = (0, import_vue.ref)([]);
  const isLoading = (0, import_vue.ref)(false);
  const error = (0, import_vue.ref)(null);
  const status = (0, import_vue.ref)(null);
  const lastData = (0, import_vue.ref)(null);
  let abortController = null;
  async function sendMessage(content) {
    if (!content.trim() || isLoading.value) return;
    const userMsg = { role: "user", content };
    const updated = [...messages.value, userMsg];
    messages.value = updated;
    isLoading.value = true;
    error.value = null;
    status.value = null;
    lastData.value = null;
    const placeholder = { role: "assistant", content: "" };
    messages.value = [...updated, placeholder];
    abortController = new AbortController();
    let streamingText = "";
    try {
      await client.chat(updated, {
        signal: abortController.signal,
        context: options.context,
        onStatus: (step, label) => {
          status.value = { step, label };
          options.onStatus?.(step, label);
        },
        onData: (data) => {
          lastData.value = data;
          options.onData?.(data);
        },
        onToken: (token) => {
          streamingText += token;
          const msgs = [...messages.value];
          msgs[msgs.length - 1] = { role: "assistant", content: streamingText };
          messages.value = msgs;
        },
        onComplete: (text) => {
          status.value = null;
          const msgs = [...messages.value];
          msgs[msgs.length - 1] = { role: "assistant", content: text };
          messages.value = msgs;
        }
      });
    } catch (e) {
      if (e.name !== "AbortError") {
        error.value = e instanceof Error ? e : new Error(String(e));
        const msgs = [...messages.value];
        if (msgs[msgs.length - 1]?.content === "") messages.value = msgs.slice(0, -1);
      }
    } finally {
      isLoading.value = false;
      status.value = null;
      abortController = null;
    }
  }
  function stop() {
    abortController?.abort();
  }
  function setMessagesManually(msgs) {
    messages.value = msgs;
  }
  function reset() {
    abortController?.abort();
    messages.value = [];
    error.value = null;
    isLoading.value = false;
    status.value = null;
    lastData.value = null;
  }
  return { messages, isLoading, error, status, lastData, sendMessage, setMessages: setMessagesManually, stop, reset };
}
function useSyncAgentClient(config) {
  return new import_js.SyncAgentClient(config);
}

// src/index.ts
var import_js2 = require("@syncagent/js");
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  SyncAgentClient,
  detectPageContext,
  useSyncAgent,
  useSyncAgentClient
});
