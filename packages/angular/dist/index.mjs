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

// src/customer-chat.service.ts
import { Injectable as Injectable2, signal as signal2 } from "@angular/core";
import { BehaviorSubject as BehaviorSubject2, Subject as Subject2 } from "rxjs";
import {
  SyncAgentClient as SyncAgentClient2,
  validateGuestForm,
  generateGuestIdentifier,
  GuestIdentificationRequiredError
} from "@syncagent/js";
var CustomerChatService = class {
  constructor() {
    this.client = null;
    // Reactive state using Angular signals
    this.isConfigured = signal2(false);
    this.messages = signal2([]);
    this.conversationId = signal2(null);
    this.isLoading = signal2(false);
    this.isEscalated = signal2(false);
    this.isResolved = signal2(false);
    this.error = signal2(null);
    this.welcomeMessage = signal2(null);
    // Guest identification state
    this.isIdentified = signal2(false);
    this.guestIdentity = signal2(null);
    // RxJS observables
    this._messages$ = new BehaviorSubject2([]);
    this._isLoading$ = new BehaviorSubject2(false);
    this._error$ = new BehaviorSubject2(null);
    this._escalated$ = new Subject2();
    this._resolved$ = new Subject2();
    this._isIdentified$ = new BehaviorSubject2(false);
    this._guestIdentified$ = new Subject2();
    this.messages$ = this._messages$.asObservable();
    this.isLoading$ = this._isLoading$.asObservable();
    this.error$ = this._error$.asObservable();
    /** Emits when the conversation is escalated to a human agent */
    this.escalated$ = this._escalated$.asObservable();
    /** Emits the conversation ID when the conversation is resolved */
    this.resolved$ = this._resolved$.asObservable();
    /** Emits the current identification state */
    this.isIdentified$ = this._isIdentified$.asObservable();
    /** Emits the GuestIdentity when guest identification completes */
    this.guestIdentified$ = this._guestIdentified$.asObservable();
  }
  configure(config) {
    this.client = new SyncAgentClient2(config);
    this._onEscalated = config.onEscalated;
    this._onResolved = config.onResolved;
    this._onGuestIdentified = config.onGuestIdentified;
    this.isConfigured.set(true);
    if (config.externalUserId) {
      this._setIdentified(true, null);
    } else {
      const stored = this.client.getGuestIdentity();
      if (stored) {
        this._setIdentified(true, stored);
      }
    }
  }
  async sendMessage(content, metadata) {
    if (!this.client) throw new Error("CustomerChatService: call configure() first");
    if (!this.isIdentified()) {
      const err = new GuestIdentificationRequiredError();
      this.error.set(err);
      this._error$.next(err);
      return;
    }
    if (!content.trim() || this.isLoading()) return;
    const userMsg = { role: "user", content };
    this._setMessages([...this.messages(), userMsg]);
    this._setLoading(true);
    this.error.set(null);
    this._error$.next(null);
    const chatOptions = {
      conversationId: this.conversationId() || void 0,
      metadata,
      onEscalated: () => {
        this.isEscalated.set(true);
        this._escalated$.next();
        this._onEscalated?.();
      },
      onResolved: (id) => {
        this.isResolved.set(true);
        this._resolved$.next(id);
        this._onResolved?.(id);
      }
    };
    try {
      const result = await this.client.customerChat(content, chatOptions);
      this.conversationId.set(result.conversationId);
      if (result.welcomeMessage) {
        this.welcomeMessage.set(result.welcomeMessage);
      }
      if (result.response) {
        const assistantMsg = { role: "assistant", content: result.response };
        this._setMessages([...this.messages(), assistantMsg]);
      }
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      this.error.set(err);
      this._error$.next(err);
    } finally {
      this._setLoading(false);
    }
  }
  async rateConversation(rating) {
    if (!this.client) throw new Error("CustomerChatService: call configure() first");
    const id = this.conversationId();
    if (!id) throw new Error("No active conversation to rate");
    await this.client.rateConversation(id, rating);
  }
  reset() {
    this._setMessages([]);
    this.conversationId.set(null);
    this._setLoading(false);
    this.isEscalated.set(false);
    this.isResolved.set(false);
    this.error.set(null);
    this._error$.next(null);
    this.welcomeMessage.set(null);
  }
  /**
   * Submit guest identification data.
   * Validates, generates identifier, persists, and updates state.
   */
  identifyGuest(data) {
    const validation = validateGuestForm(data);
    if (!validation.valid) {
      const err = new Error(Object.values(validation.errors).join(", "));
      this.error.set(err);
      this._error$.next(err);
      return;
    }
    const guestId = generateGuestIdentifier(data.email);
    const identity = {
      name: data.name,
      email: data.email,
      phone: data.phone || null,
      guestId
    };
    this.client.setGuestIdentity(identity);
    this._setIdentified(true, identity);
    this._guestIdentified$.next(identity);
    this.error.set(null);
    this._error$.next(null);
    this._onGuestIdentified?.(identity);
  }
  _setIdentified(value, identity) {
    this.isIdentified.set(value);
    this._isIdentified$.next(value);
    this.guestIdentity.set(identity);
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
CustomerChatService = __decorateClass([
  Injectable2()
], CustomerChatService);

// src/dual-chat.service.ts
import { Injectable as Injectable3, signal as signal3 } from "@angular/core";
import { BehaviorSubject as BehaviorSubject3 } from "rxjs";
import {
  SyncAgentClient as SyncAgentClient3
} from "@syncagent/js";
var DualChatService = class {
  constructor() {
    this.client = null;
    this.config = null;
    this.abortController = null;
    // DB mode signals
    this.dbMessages = signal3([]);
    this.dbIsLoading = signal3(false);
    this.dbError = signal3(null);
    // Support mode signals
    this.supportMessages = signal3([]);
    this.supportIsLoading = signal3(false);
    this.supportError = signal3(null);
    this.supportConversationId = signal3(null);
    this.supportIsEscalated = signal3(false);
    this.supportIsResolved = signal3(false);
    // DB mode RxJS observables
    this._dbMessages$ = new BehaviorSubject3([]);
    this._dbIsLoading$ = new BehaviorSubject3(false);
    this._dbError$ = new BehaviorSubject3(null);
    this.dbMessages$ = this._dbMessages$.asObservable();
    this.dbIsLoading$ = this._dbIsLoading$.asObservable();
    this.dbError$ = this._dbError$.asObservable();
    // Support mode RxJS observables
    this._supportMessages$ = new BehaviorSubject3([]);
    this._supportIsLoading$ = new BehaviorSubject3(false);
    this._supportError$ = new BehaviorSubject3(null);
    this.supportMessages$ = this._supportMessages$.asObservable();
    this.supportIsLoading$ = this._supportIsLoading$.asObservable();
    this.supportError$ = this._supportError$.asObservable();
  }
  configure(config) {
    this.client = new SyncAgentClient3(config);
    this.config = config;
    this._context = config.context;
    this._onData = config.onData;
    this._onEscalated = config.onEscalated;
    this._onResolved = config.onResolved;
  }
  async sendDbMessage(content) {
    if (!this.client) throw new Error("DualChatService: call configure() first");
    if (!content.trim() || this.dbIsLoading()) return;
    const userMsg = { role: "user", content };
    const updated = [...this.dbMessages(), userMsg];
    this._setDbMessages(updated);
    this._setDbLoading(true);
    this.dbError.set(null);
    this._dbError$.next(null);
    const placeholder = { role: "assistant", content: "" };
    this._setDbMessages([...updated, placeholder]);
    this.abortController = new AbortController();
    try {
      await this.client.chat(updated, {
        signal: this.abortController.signal,
        context: this._context,
        onData: (data) => {
          this._onData?.(data);
        },
        onToken: (token) => {
          placeholder.content += token;
          const msgs = [...this.dbMessages()];
          msgs[msgs.length - 1] = { ...placeholder };
          this._setDbMessages(msgs);
        },
        onComplete: (text) => {
          const msgs = [...this.dbMessages()];
          const finalMsg = { role: "assistant", content: text };
          msgs[msgs.length - 1] = finalMsg;
          this._setDbMessages(msgs);
        }
      });
    } catch (e) {
      if (e.name !== "AbortError") {
        const err = e instanceof Error ? e : new Error(String(e));
        this.dbError.set(err);
        this._dbError$.next(err);
        const msgs = [...this.dbMessages()];
        if (msgs[msgs.length - 1]?.content === "") {
          this._setDbMessages(msgs.slice(0, -1));
        }
      }
    } finally {
      this._setDbLoading(false);
      this.abortController = null;
    }
  }
  async sendSupportMessage(content, metadata) {
    if (!this.client) throw new Error("DualChatService: call configure() first");
    if (!this.config?.externalUserId) {
      throw new Error("DualChatService: externalUserId is required for customer chat");
    }
    if (!content.trim() || this.supportIsLoading()) return;
    const userMsg = { role: "user", content };
    this._setSupportMessages([...this.supportMessages(), userMsg]);
    this._setSupportLoading(true);
    this.supportError.set(null);
    this._supportError$.next(null);
    const chatOptions = {
      conversationId: this.supportConversationId() || void 0,
      metadata,
      onEscalated: () => {
        this.supportIsEscalated.set(true);
        this._onEscalated?.();
      },
      onResolved: (id) => {
        this.supportIsResolved.set(true);
        this._onResolved?.(id);
      }
    };
    try {
      const result = await this.client.customerChat(content, chatOptions);
      this.supportConversationId.set(result.conversationId);
      if (result.response) {
        const assistantMsg = { role: "assistant", content: result.response };
        this._setSupportMessages([...this.supportMessages(), assistantMsg]);
      }
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      this.supportError.set(err);
      this._supportError$.next(err);
    } finally {
      this._setSupportLoading(false);
    }
  }
  stop() {
    if (!this.client) throw new Error("DualChatService: call configure() first");
    this.abortController?.abort();
  }
  reset() {
    if (!this.client) throw new Error("DualChatService: call configure() first");
    this.abortController?.abort();
    this._setDbMessages([]);
    this.dbError.set(null);
    this._dbError$.next(null);
    this._setDbLoading(false);
    this._setSupportMessages([]);
    this.supportError.set(null);
    this._supportError$.next(null);
    this._setSupportLoading(false);
    this.supportConversationId.set(null);
    this.supportIsEscalated.set(false);
    this.supportIsResolved.set(false);
  }
  _setDbMessages(msgs) {
    this.dbMessages.set(msgs);
    this._dbMessages$.next(msgs);
  }
  _setDbLoading(v) {
    this.dbIsLoading.set(v);
    this._dbIsLoading$.next(v);
  }
  _setSupportMessages(msgs) {
    this.supportMessages.set(msgs);
    this._supportMessages$.next(msgs);
  }
  _setSupportLoading(v) {
    this.supportIsLoading.set(v);
    this._supportIsLoading$.next(v);
  }
};
DualChatService = __decorateClass([
  Injectable3()
], DualChatService);

// src/index.ts
import { SyncAgentClient as SyncAgentClient4, detectPageContext } from "@syncagent/js";
import { GuestIdentificationRequiredError as GuestIdentificationRequiredError2, validateGuestForm as validateGuestForm2, validateName, validateEmail, generateGuestIdentifier as generateGuestIdentifier2 } from "@syncagent/js";
export {
  CustomerChatService,
  DualChatService,
  GuestIdentificationRequiredError2 as GuestIdentificationRequiredError,
  SyncAgentClient4 as SyncAgentClient,
  SyncAgentService,
  detectPageContext,
  generateGuestIdentifier2 as generateGuestIdentifier,
  validateEmail,
  validateGuestForm2 as validateGuestForm,
  validateName
};
