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
var __decorateClass = (decorators, target, key, kind) => {
  var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc(target, key) : target;
  for (var i = decorators.length - 1, decorator; i >= 0; i--)
    if (decorator = decorators[i])
      result = (kind ? decorator(target, key, result) : decorator(result)) || result;
  if (kind && result) __defProp(target, key, result);
  return result;
};

// src/index.ts
var index_exports = {};
__export(index_exports, {
  SyncAgentClient: () => import_js2.SyncAgentClient,
  SyncAgentService: () => SyncAgentService,
  detectPageContext: () => import_js2.detectPageContext
});
module.exports = __toCommonJS(index_exports);

// src/syncagent.service.ts
var import_core = require("@angular/core");
var import_rxjs = require("rxjs");
var import_js = require("@syncagent/js");
var SyncAgentService = class {
  constructor() {
    this.client = null;
    this.abortController = null;
    // Reactive state using Angular signals
    this.isConfigured = (0, import_core.signal)(false);
    this.messages = (0, import_core.signal)([]);
    this.isLoading = (0, import_core.signal)(false);
    this.error = (0, import_core.signal)(null);
    this.status = (0, import_core.signal)(null);
    this.lastData = (0, import_core.signal)(null);
    // RxJS observables for those who prefer them
    this._messages$ = new import_rxjs.BehaviorSubject([]);
    this._isLoading$ = new import_rxjs.BehaviorSubject(false);
    this._error$ = new import_rxjs.BehaviorSubject(null);
    this._status$ = new import_rxjs.BehaviorSubject(null);
    this._message$ = new import_rxjs.Subject();
    this.messages$ = this._messages$.asObservable();
    this.isLoading$ = this._isLoading$.asObservable();
    this.error$ = this._error$.asObservable();
    this.status$ = this._status$.asObservable();
    /** Emits each new message as it arrives */
    this.message$ = this._message$.asObservable();
  }
  configure(config) {
    this.client = new import_js.SyncAgentClient(config);
    this._context = config.context;
    this._onData = config.onData;
    this._onError = config.onError;
    this._onStatus = config.onStatus;
    this.isConfigured.set(true);
  }
  async sendMessage(content) {
    if (!this.client) throw new Error("SyncAgentService: call configure() first");
    if (!content.trim() || this.isLoading()) return;
    const userMsg = { role: "user", content };
    const updated = [...this.messages(), userMsg];
    this._setMessages(updated);
    this._setLoading(true);
    this.error.set(null);
    this._error$.next(null);
    this.status.set(null);
    this._status$.next(null);
    this.lastData.set(null);
    const placeholder = { role: "assistant", content: "" };
    this._setMessages([...updated, placeholder]);
    this.abortController = new AbortController();
    try {
      await this.client.chat(updated, {
        signal: this.abortController.signal,
        context: this._context,
        onStatus: (step, label) => {
          this.status.set({ step, label });
          this._status$.next({ step, label });
          this._onStatus?.(step, label);
        },
        onData: (data) => {
          this.lastData.set(data);
          this._onData?.(data);
        },
        onToken: (token) => {
          placeholder.content += token;
          const msgs = [...this.messages()];
          msgs[msgs.length - 1] = { ...placeholder };
          this._setMessages(msgs);
        },
        onComplete: (text) => {
          this.status.set(null);
          this._status$.next(null);
          const msgs = [...this.messages()];
          const finalMsg = { role: "assistant", content: text };
          msgs[msgs.length - 1] = finalMsg;
          this._setMessages(msgs);
          this._message$.next(finalMsg);
        }
      });
    } catch (e) {
      if (e.name !== "AbortError") {
        const err = e instanceof Error ? e : new Error(String(e));
        this.error.set(err);
        this._error$.next(err);
        this._onError?.(err);
        const msgs = [...this.messages()];
        if (msgs[msgs.length - 1]?.content === "") {
          this._setMessages(msgs.slice(0, -1));
        }
      }
    } finally {
      this._setLoading(false);
      this.status.set(null);
      this._status$.next(null);
      this.abortController = null;
    }
  }
  stop() {
    this.abortController?.abort();
  }
  reset() {
    this.abortController?.abort();
    this._setMessages([]);
    this.error.set(null);
    this._error$.next(null);
    this._setLoading(false);
    this.status.set(null);
    this._status$.next(null);
    this.lastData.set(null);
  }
  _setMessages(msgs) {
    this.messages.set(msgs);
    this._messages$.next(msgs);
  }
  _setLoading(v) {
    this.isLoading.set(v);
    this._isLoading$.next(v);
  }
};
SyncAgentService = __decorateClass([
  (0, import_core.Injectable)()
], SyncAgentService);

// src/index.ts
var import_js2 = require("@syncagent/js");
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  SyncAgentClient,
  SyncAgentService,
  detectPageContext
});
