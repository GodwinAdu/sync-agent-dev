var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __decorateClass = (decorators, target, key, kind) => {
  var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc(target, key) : target;
  for (var i = decorators.length - 1, decorator; i >= 0; i--)
    if (decorator = decorators[i])
      result = (kind ? decorator(target, key, result) : decorator(result)) || result;
  if (kind && result) __defProp(target, key, result);
  return result;
};

// src/syncagent.service.ts
import { Injectable, signal } from "@angular/core";
import { BehaviorSubject, Subject } from "rxjs";
import { SyncAgentClient } from "@syncagent/js";
var SyncAgentService = class {
  constructor() {
    this.client = null;
    this.abortController = null;
    // Reactive state using Angular signals
    this.isConfigured = signal(false);
    this.messages = signal([]);
    this.isLoading = signal(false);
    this.error = signal(null);
    this.status = signal(null);
    this.lastData = signal(null);
    // RxJS observables for those who prefer them
    this._messages$ = new BehaviorSubject([]);
    this._isLoading$ = new BehaviorSubject(false);
    this._error$ = new BehaviorSubject(null);
    this._status$ = new BehaviorSubject(null);
    this._message$ = new Subject();
    this.messages$ = this._messages$.asObservable();
    this.isLoading$ = this._isLoading$.asObservable();
    this.error$ = this._error$.asObservable();
    this.status$ = this._status$.asObservable();
    /** Emits each new message as it arrives */
    this.message$ = this._message$.asObservable();
  }
  configure(config) {
    this.client = new SyncAgentClient(config);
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
  Injectable()
], SyncAgentService);

// src/index.ts
import { SyncAgentClient as SyncAgentClient2, detectPageContext } from "@syncagent/js";
export {
  SyncAgentClient2 as SyncAgentClient,
  SyncAgentService,
  detectPageContext
};
