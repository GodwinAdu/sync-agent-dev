"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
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
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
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
  CustomerChatService: () => CustomerChatService,
  DualChatService: () => DualChatService,
  GuestIdentificationRequiredError: () => import_js6.GuestIdentificationRequiredError,
  SyncAgentClient: () => import_js5.SyncAgentClient,
  SyncAgentCustomerChatComponent: () => SyncAgentCustomerChatComponent,
  SyncAgentService: () => SyncAgentService,
  detectPageContext: () => import_js5.detectPageContext,
  generateGuestIdentifier: () => import_js6.generateGuestIdentifier,
  validateEmail: () => import_js6.validateEmail,
  validateGuestForm: () => import_js6.validateGuestForm,
  validateName: () => import_js6.validateName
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

// src/customer-chat.service.ts
var import_core2 = require("@angular/core");
var import_rxjs2 = require("rxjs");
var import_js2 = require("@syncagent/js");
var CustomerChatService = class {
  constructor() {
    this.client = null;
    // Reactive state using Angular signals
    this.isConfigured = (0, import_core2.signal)(false);
    this.messages = (0, import_core2.signal)([]);
    this.conversationId = (0, import_core2.signal)(null);
    this.isLoading = (0, import_core2.signal)(false);
    this.isEscalated = (0, import_core2.signal)(false);
    this.isResolved = (0, import_core2.signal)(false);
    this.error = (0, import_core2.signal)(null);
    this.welcomeMessage = (0, import_core2.signal)(null);
    // Guest identification state
    this.isIdentified = (0, import_core2.signal)(false);
    this.guestIdentity = (0, import_core2.signal)(null);
    // RxJS observables
    this._messages$ = new import_rxjs2.BehaviorSubject([]);
    this._isLoading$ = new import_rxjs2.BehaviorSubject(false);
    this._error$ = new import_rxjs2.BehaviorSubject(null);
    this._escalated$ = new import_rxjs2.Subject();
    this._resolved$ = new import_rxjs2.Subject();
    this._isIdentified$ = new import_rxjs2.BehaviorSubject(false);
    this._guestIdentified$ = new import_rxjs2.Subject();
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
    this.client = new import_js2.SyncAgentClient(config);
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
      const err = new import_js2.GuestIdentificationRequiredError();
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
    const validation = (0, import_js2.validateGuestForm)(data);
    if (!validation.valid) {
      const err = new Error(Object.values(validation.errors).join(", "));
      this.error.set(err);
      this._error$.next(err);
      return;
    }
    const guestId = (0, import_js2.generateGuestIdentifier)(data.email);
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
  (0, import_core2.Injectable)()
], CustomerChatService);

// src/dual-chat.service.ts
var import_core3 = require("@angular/core");
var import_rxjs3 = require("rxjs");
var import_js3 = require("@syncagent/js");
var DualChatService = class {
  constructor() {
    this.client = null;
    this.config = null;
    this.abortController = null;
    // DB mode signals
    this.dbMessages = (0, import_core3.signal)([]);
    this.dbIsLoading = (0, import_core3.signal)(false);
    this.dbError = (0, import_core3.signal)(null);
    // Support mode signals
    this.supportMessages = (0, import_core3.signal)([]);
    this.supportIsLoading = (0, import_core3.signal)(false);
    this.supportError = (0, import_core3.signal)(null);
    this.supportConversationId = (0, import_core3.signal)(null);
    this.supportIsEscalated = (0, import_core3.signal)(false);
    this.supportIsResolved = (0, import_core3.signal)(false);
    // DB mode RxJS observables
    this._dbMessages$ = new import_rxjs3.BehaviorSubject([]);
    this._dbIsLoading$ = new import_rxjs3.BehaviorSubject(false);
    this._dbError$ = new import_rxjs3.BehaviorSubject(null);
    this.dbMessages$ = this._dbMessages$.asObservable();
    this.dbIsLoading$ = this._dbIsLoading$.asObservable();
    this.dbError$ = this._dbError$.asObservable();
    // Support mode RxJS observables
    this._supportMessages$ = new import_rxjs3.BehaviorSubject([]);
    this._supportIsLoading$ = new import_rxjs3.BehaviorSubject(false);
    this._supportError$ = new import_rxjs3.BehaviorSubject(null);
    this.supportMessages$ = this._supportMessages$.asObservable();
    this.supportIsLoading$ = this._supportIsLoading$.asObservable();
    this.supportError$ = this._supportError$.asObservable();
  }
  configure(config) {
    this.client = new import_js3.SyncAgentClient(config);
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
  (0, import_core3.Injectable)()
], DualChatService);

// src/customer-chat.component.ts
var import_core5 = require("@angular/core");
var import_common = require("@angular/common");
var import_forms = require("@angular/forms");
var import_js4 = require("@syncagent/js");

// src/pusher.service.ts
var import_core4 = require("@angular/core");
var import_rxjs4 = require("rxjs");
var POLLING_INTERVAL_MS = 5e3;
var PusherService = class {
  constructor() {
    this.pusher = null;
    this.channel = null;
    this.pollingInterval = null;
    this.existingIds = /* @__PURE__ */ new Set();
    this.cancelled = false;
    /** Whether Pusher is currently connected */
    this.isConnected = (0, import_core4.signal)(false);
    /** Emits new (deduplicated) messages received via Pusher */
    this.newMessage$ = new import_rxjs4.Subject();
  }
  /**
   * Connect to a Pusher channel for real-time messages.
   *
   * @param pusherKey - Pusher app key
   * @param cluster - Pusher cluster (e.g. "us2")
   * @param conversationId - The conversation channel to subscribe to
   * @param existingIds - Set of existing message IDs for deduplication
   */
  connect(pusherKey, cluster, conversationId, existingIds) {
    this.disconnect();
    this.existingIds = new Set(existingIds);
    this.cancelled = false;
    const channelName = `conversation-${conversationId}`;
    this.initPusher(pusherKey, cluster, channelName);
  }
  /**
   * Disconnect from Pusher and stop polling.
   * Cleans up all subscriptions and intervals.
   */
  disconnect() {
    this.cancelled = true;
    this.stopPolling();
    if (this.channel) {
      this.channel.unbind_all();
      this.channel = null;
    }
    if (this.pusher) {
      this.pusher.disconnect();
      this.pusher = null;
    }
    this.isConnected.set(false);
  }
  ngOnDestroy() {
    this.disconnect();
    this.newMessage$.complete();
  }
  /**
   * Update the set of existing message IDs for deduplication.
   * Call this when new messages arrive from other sources (e.g. API responses).
   */
  updateExistingIds(ids) {
    this.existingIds = new Set(ids);
  }
  startPolling() {
    if (this.pollingInterval !== null) return;
    this.pollingInterval = setInterval(() => {
    }, POLLING_INTERVAL_MS);
  }
  stopPolling() {
    if (this.pollingInterval !== null) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
  }
  async initPusher(pusherKey, cluster, channelName) {
    try {
      const PusherModule = await import("pusher-js");
      const Pusher = PusherModule.default || PusherModule;
      if (this.cancelled) return;
      const pusher = new Pusher(pusherKey, { cluster });
      this.pusher = pusher;
      pusher.connection.bind("connected", () => {
        if (this.cancelled) return;
        this.isConnected.set(true);
        this.stopPolling();
      });
      pusher.connection.bind("disconnected", () => {
        if (this.cancelled) return;
        this.isConnected.set(false);
        this.startPolling();
      });
      pusher.connection.bind("error", () => {
        if (this.cancelled) return;
        this.isConnected.set(false);
        this.startPolling();
      });
      pusher.connection.bind("failed", () => {
        if (this.cancelled) return;
        this.isConnected.set(false);
        this.startPolling();
      });
      const channel = pusher.subscribe(channelName);
      this.channel = channel;
      channel.bind("new-message", (data) => {
        if (this.cancelled) return;
        if (data.id && this.existingIds.has(data.id)) {
          return;
        }
        this.existingIds.add(data.id);
        this.newMessage$.next(data);
      });
      channel.bind("pusher:subscription_error", () => {
        if (this.cancelled) return;
        this.isConnected.set(false);
        this.startPolling();
      });
    } catch {
      if (this.cancelled) return;
      this.isConnected.set(false);
      this.startPolling();
    }
  }
};
PusherService = __decorateClass([
  (0, import_core4.Injectable)()
], PusherService);

// src/customer-chat.component.ts
var SyncAgentCustomerChatComponent = class {
  // ─── Constructor ──────────────────────────────────────────────────────────────
  constructor(chatService, pusherService) {
    this.chatService = chatService;
    this.pusherService = pusherService;
    this.mode = "floating";
    this.position = "bottom-right";
    this.defaultOpen = false;
    this.title = "Customer Support";
    this.subtitle = "How can we help you?";
    this.placeholder = "Type your message...";
    this.darkMode = false;
    this.escalated = new import_core5.EventEmitter();
    this.resolved = new import_core5.EventEmitter();
    this.guestIdentified = new import_core5.EventEmitter();
    // ─── Internal State (Signals) ─────────────────────────────────────────────────
    /** Whether the chat panel is open (floating mode only) */
    this.isOpen = (0, import_core5.signal)(false);
    /** Messages received via Pusher (human agent messages during escalation) */
    this.pusherMessages = (0, import_core5.signal)([]);
    /** Whether a satisfaction rating has been submitted */
    this.ratingSubmitted = (0, import_core5.signal)(false);
    /** Current message input value */
    this.inputValue = (0, import_core5.signal)("");
    /** Guest form field values */
    this.guestName = (0, import_core5.signal)("");
    this.guestEmail = (0, import_core5.signal)("");
    this.guestPhone = (0, import_core5.signal)("");
    /** Guest form validation errors */
    this.guestErrors = (0, import_core5.signal)({});
    /** Hovered star rating (0 = none) */
    this.hoveredRating = (0, import_core5.signal)(0);
    /** Selected star rating (0 = none) */
    this.selectedRating = (0, import_core5.signal)(0);
    /** Whether the escalation callback has been fired (prevents duplicates) */
    this.escalationFired = false;
    /** Track previous isIdentified state for focus management */
    this.wasIdentified = null;
    // ─── Computed Values ──────────────────────────────────────────────────────────
    /** Computed theme colors from accent color and dark mode flag */
    this.theme = (0, import_core5.computed)(
      () => (0, import_js4.computeTheme)(this.accentColor, this.darkMode)
    );
    /** Computed: whether the send button should be enabled */
    this.canSend = (0, import_core5.computed)(
      () => this.inputValue().trim().length > 0 && !this.chatService.isLoading()
    );
    /** Combined display messages from service messages + Pusher messages */
    this.displayMessages = (0, import_core5.computed)(() => {
      const serviceMessages = this.chatService.messages().map(
        (msg, idx) => ({
          id: `msg-${idx}`,
          role: msg.role,
          content: msg.content,
          timestamp: /* @__PURE__ */ new Date()
        })
      );
      const combined = [...serviceMessages, ...this.pusherMessages()];
      const error = this.chatService.error();
      if (error) {
        combined.push({
          id: "error-inline",
          role: "system",
          content: error.message || "Something went wrong. Please try again.",
          timestamp: /* @__PURE__ */ new Date(),
          systemType: "info"
        });
      }
      return combined;
    });
    /** Effective welcome message: prop takes precedence over API-returned */
    this.effectiveWelcomeMessage = (0, import_core5.computed)(
      () => this.welcomeMessage ?? this.chatService.welcomeMessage()
    );
    /** Set of existing message IDs for Pusher deduplication */
    this.existingMessageIds = (0, import_core5.computed)(() => {
      const ids = /* @__PURE__ */ new Set();
      this.chatService.messages().forEach((_msg, idx) => ids.add(`msg-${idx}`));
      this.pusherMessages().forEach((msg) => ids.add(msg.id));
      return ids;
    });
    // ─── Effects ──────────────────────────────────────────────────────────────────
    /** Effect: fire escalated output event exactly once per escalation */
    this.escalationEffect = (0, import_core5.effect)(() => {
      const isEscalated = this.chatService.isEscalated();
      if (isEscalated && !this.escalationFired) {
        this.escalationFired = true;
        this.escalated.emit();
        if (this.pusherKey) {
          this.pusherService.connect(
            this.pusherKey,
            this.pusherCluster || "us2",
            this.chatService.conversationId() || "",
            this.existingMessageIds()
          );
        }
      }
      if (!isEscalated && this.escalationFired) {
        this.escalationFired = false;
      }
    });
    /** Effect: fire resolved output event and disconnect Pusher */
    this.resolvedEffect = (0, import_core5.effect)(() => {
      const isResolved = this.chatService.isResolved();
      const conversationId = this.chatService.conversationId();
      if (isResolved && conversationId) {
        this.resolved.emit(conversationId);
        this.pusherService.disconnect();
        this.pusherMessages.set([]);
      }
    });
    /** Effect: focus management on guest form → chat transition */
    this.focusEffect = (0, import_core5.effect)(() => {
      const isIdentified = this.chatService.isIdentified();
      if (this.wasIdentified === null) {
        this.wasIdentified = isIdentified;
        return;
      }
      if (!this.wasIdentified && isIdentified) {
        setTimeout(() => {
          this.messageInputRef?.nativeElement?.focus();
        }, 50);
      }
      this.wasIdentified = isIdentified;
    });
    /** Effect: emit guestIdentified when guest identity changes */
    this.guestIdentifiedEffect = (0, import_core5.effect)(() => {
      const identity = this.chatService.guestIdentity();
      if (identity) {
        this.guestIdentified.emit(identity);
      }
    });
    this.pusherService.newMessage$.subscribe((message) => {
      const displayMsg = {
        id: message.id,
        role: "assistant",
        content: message.content || "",
        timestamp: message.timestamp ? new Date(message.timestamp) : /* @__PURE__ */ new Date()
      };
      this.pusherMessages.update((prev) => [...prev, displayMsg]);
    });
  }
  // ─── Lifecycle ────────────────────────────────────────────────────────────────
  ngOnInit() {
    this.isOpen.set(this.mode === "inline" ? true : this.defaultOpen);
    const resolvedConfig = this.resolveConfig();
    this.chatService.configure({
      ...resolvedConfig,
      externalUserId: this.externalUserId,
      onEscalated: () => {
      },
      onResolved: () => {
      },
      onGuestIdentified: () => {
      }
    });
  }
  ngOnDestroy() {
    this.pusherService.disconnect();
  }
  // ─── Public Methods (for template) ────────────────────────────────────────────
  /** Toggle the chat panel open/closed (floating mode) */
  togglePanel() {
    this.isOpen.update((v) => !v);
  }
  /** Close the chat panel (floating mode) */
  closePanel() {
    this.isOpen.set(false);
  }
  /** Send a message */
  async sendMessage() {
    const content = this.inputValue().trim();
    if (!content) return;
    this.inputValue.set("");
    await this.chatService.sendMessage(content, this.metadata);
  }
  /** Submit guest identification form */
  submitGuestForm() {
    this.chatService.identifyGuest({
      name: this.guestName(),
      email: this.guestEmail(),
      phone: this.guestPhone() || void 0
    });
  }
  /** Submit a satisfaction rating */
  async rateConversation(rating) {
    if (this.ratingSubmitted()) return;
    await this.chatService.rateConversation(rating);
    this.ratingSubmitted.set(true);
  }
  /** Handle guest form submission with validation */
  handleGuestSubmit() {
    const errors = {};
    const name = this.guestName().trim();
    const email = this.guestEmail().trim();
    if (!name) {
      errors["name"] = "Name is required";
    }
    if (!email) {
      errors["email"] = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors["email"] = "Please enter a valid email address";
    }
    this.guestErrors.set(errors);
    if (Object.keys(errors).length === 0) {
      this.submitGuestForm();
    }
  }
  /** Handle send message from form */
  handleSend(event) {
    event.preventDefault();
    this.sendMessage();
  }
  /** Handle rating star click */
  async handleRating(star) {
    if (this.ratingSubmitted()) return;
    this.selectedRating.set(star);
    await this.rateConversation(star);
  }
  /** Handle keyboard navigation for rating stars */
  handleRatingKeydown(event, star) {
    if (this.ratingSubmitted()) return;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = Math.min(star + 1, 5);
      const buttons = event.target.parentElement?.querySelectorAll("button");
      if (buttons && buttons[next - 1]) {
        buttons[next - 1].focus();
      }
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      const prev = Math.max(star - 1, 1);
      const buttons = event.target.parentElement?.querySelectorAll("button");
      if (buttons && buttons[prev - 1]) {
        buttons[prev - 1].focus();
      }
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      this.handleRating(star);
    }
  }
  /** TrackBy function for message list */
  trackMessage(_index, msg) {
    return msg.id;
  }
  // ─── Private Methods ──────────────────────────────────────────────────────────
  /**
   * Resolves the configuration for the customer chat component.
   *
   * Priority order:
   * 1. `config` input — use directly
   * 2. `apiKey` + `connectionString` individual inputs — build config
   * 3. Throw error if nothing provided
   */
  resolveConfig() {
    if (this.config) {
      return this.config;
    }
    if (this.apiKey !== void 0 || this.connectionString !== void 0) {
      if (!this.apiKey || this.apiKey.trim() === "") {
        throw new Error(
          "SyncAgentCustomerChat: apiKey is required and cannot be empty"
        );
      }
      if (!this.connectionString || this.connectionString.trim() === "") {
        throw new Error(
          "SyncAgentCustomerChat: connectionString is required and cannot be empty"
        );
      }
      return {
        apiKey: this.apiKey,
        connectionString: this.connectionString,
        customerMode: true,
        externalUserId: this.externalUserId
      };
    }
    throw new Error(
      "SyncAgentCustomerChat: Either provide a `config` input or both `apiKey` and `connectionString` inputs"
    );
  }
};
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "config", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "apiKey", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "connectionString", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "externalUserId", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "mode", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "position", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "defaultOpen", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "title", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "subtitle", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "placeholder", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "welcomeMessage", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "accentColor", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "darkMode", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "className", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "guestForm", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "pusherKey", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "pusherCluster", 2);
__decorateClass([
  (0, import_core5.Input)()
], SyncAgentCustomerChatComponent.prototype, "metadata", 2);
__decorateClass([
  (0, import_core5.Output)()
], SyncAgentCustomerChatComponent.prototype, "escalated", 2);
__decorateClass([
  (0, import_core5.Output)()
], SyncAgentCustomerChatComponent.prototype, "resolved", 2);
__decorateClass([
  (0, import_core5.Output)()
], SyncAgentCustomerChatComponent.prototype, "guestIdentified", 2);
__decorateClass([
  (0, import_core5.ViewChild)("messageInput")
], SyncAgentCustomerChatComponent.prototype, "messageInputRef", 2);
SyncAgentCustomerChatComponent = __decorateClass([
  (0, import_core5.Component)({
    selector: "syncagent-customer-chat",
    standalone: true,
    imports: [import_common.CommonModule, import_forms.FormsModule],
    encapsulation: import_core5.ViewEncapsulation.None,
    providers: [CustomerChatService, PusherService],
    template: `
    <!-- Floating mode: toggle button -->
    <button
      *ngIf="mode === 'floating'"
      type="button"
      class="syncagent-cc-toggle"
      [style.position]="'fixed'"
      [style.bottom]="'20px'"
      [style.right]="position === 'bottom-right' ? '20px' : 'auto'"
      [style.left]="position === 'bottom-left' ? '20px' : 'auto'"
      [style.width]="'56px'"
      [style.height]="'56px'"
      [style.border-radius]="'50%'"
      [style.background-color]="theme().accent"
      [style.color]="theme().userBubbleText"
      [style.border]="'none'"
      [style.cursor]="'pointer'"
      [style.display]="'flex'"
      [style.align-items]="'center'"
      [style.justify-content]="'center'"
      [style.box-shadow]="'0 4px 12px rgba(0, 0, 0, 0.15)'"
      [style.z-index]="9999"
      [style.outline]="'none'"
      [attr.aria-label]="isOpen() ? 'Close chat' : 'Open chat'"
      [attr.aria-expanded]="isOpen()"
      (click)="togglePanel()"
    >
      <!-- Chat icon when closed -->
      <svg *ngIf="!isOpen()" width="24" height="24" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/>
      </svg>
      <!-- Close icon when open -->
      <svg *ngIf="isOpen()" width="24" height="24" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M6 18L18 6M6 6l12 12"/>
      </svg>
    </button>

    <!-- Chat panel container -->
    <div
      *ngIf="mode === 'inline' || isOpen()"
      class="syncagent-cc-container"
      [class]="className || ''"
      [style.position]="mode === 'floating' ? 'fixed' : 'relative'"
      [style.bottom]="mode === 'floating' ? '88px' : 'auto'"
      [style.right]="mode === 'floating' && position === 'bottom-right' ? '20px' : 'auto'"
      [style.left]="mode === 'floating' && position === 'bottom-left' ? '20px' : 'auto'"
      [style.width]="mode === 'floating' ? '380px' : '100%'"
      [style.height]="mode === 'floating' ? '520px' : '100%'"
      [style.border-radius]="'12px'"
      [style.box-shadow]="mode === 'floating' ? '0 8px 32px rgba(0, 0, 0, 0.12)' : 'none'"
      [style.display]="'flex'"
      [style.flex-direction]="'column'"
      [style.overflow]="'hidden'"
      [style.background-color]="theme().background"
      [style.border]="'1px solid ' + theme().border"
      [style.z-index]="mode === 'floating' ? 9998 : 'auto'"
      [style.font-family]="'-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'"
      role="region"
      aria-label="Customer support chat"
    >
      <!-- Header -->
      <div
        class="syncagent-cc-header"
        [style.display]="'flex'"
        [style.align-items]="'center'"
        [style.justify-content]="'space-between'"
        [style.padding]="'16px 20px'"
        [style.background-color]="theme().accent"
        [style.border-radius]="'12px 12px 0 0'"
        [style.flex-shrink]="0"
      >
        <div [style.display]="'flex'" [style.flex-direction]="'column'" [style.gap]="'2px'" [style.min-width]="0" [style.flex]="1">
          <h2
            class="syncagent-cc-title"
            [style.font-size]="'15px'"
            [style.font-weight]="700"
            [style.color]="theme().userBubbleText"
            [style.margin]="0"
            [style.line-height]="'1.3'"
            [style.overflow]="'hidden'"
            [style.text-overflow]="'ellipsis'"
            [style.white-space]="'nowrap'"
          >{{ title }}</h2>
          <p
            class="syncagent-cc-subtitle"
            [style.font-size]="'12.5px'"
            [style.font-weight]="400"
            [style.color]="theme().userBubbleText"
            [style.opacity]="0.85"
            [style.margin]="0"
            [style.line-height]="'1.4'"
            [style.overflow]="'hidden'"
            [style.text-overflow]="'ellipsis'"
            [style.white-space]="'nowrap'"
          >{{ subtitle }}</p>
        </div>
        <!-- Close button (floating mode only) -->
        <button
          *ngIf="mode === 'floating'"
          type="button"
          class="syncagent-cc-close-btn"
          [style.display]="'flex'"
          [style.align-items]="'center'"
          [style.justify-content]="'center'"
          [style.width]="'28px'"
          [style.height]="'28px'"
          [style.border-radius]="'50%'"
          [style.border]="'none'"
          [style.background]="'rgba(255, 255, 255, 0.2)'"
          [style.color]="theme().userBubbleText"
          [style.cursor]="'pointer'"
          [style.font-size]="'16px'"
          [style.line-height]="1"
          [style.flex-shrink]="0"
          [style.margin-left]="'12px'"
          [style.outline]="'none'"
          aria-label="Close chat"
          (click)="closePanel()"
        >\u2715</button>
      </div>

      <!-- Guest Form (shown when not identified) -->
      <div
        *ngIf="!chatService.isIdentified()"
        class="syncagent-cc-guest-form"
        [style.flex]="1"
        [style.display]="'flex'"
        [style.flex-direction]="'column'"
        [style.padding]="'24px 20px'"
        [style.gap]="'16px'"
        [style.overflow-y]="'auto'"
        [style.background-color]="theme().background"
      >
        <div [style.text-align]="'center'" [style.margin-bottom]="'8px'">
          <h3
            [style.font-size]="'16px'"
            [style.font-weight]="600"
            [style.color]="theme().text"
            [style.margin]="'0 0 4px 0'"
          >{{ guestForm?.title || 'Welcome!' }}</h3>
          <p
            [style.font-size]="'13px'"
            [style.color]="theme().textSecondary"
            [style.margin]="0"
          >{{ guestForm?.subtitle || 'Please introduce yourself to get started.' }}</p>
        </div>

        <!-- Name field -->
        <div class="syncagent-cc-field" [style.display]="'flex'" [style.flex-direction]="'column'" [style.gap]="'4px'">
          <label
            [style.font-size]="'13px'"
            [style.font-weight]="500"
            [style.color]="theme().text"
            for="syncagent-guest-name"
          >Name *</label>
          <input
            id="syncagent-guest-name"
            type="text"
            [placeholder]="guestForm?.namePlaceholder || 'Your name'"
            [style.padding]="'10px 14px'"
            [style.font-size]="'14px'"
            [style.color]="theme().text"
            [style.background-color]="theme().inputBackground"
            [style.border]="'1px solid ' + (guestErrors()['name'] ? '#ef4444' : theme().inputBorder)"
            [style.border-radius]="'8px'"
            [style.outline]="'none'"
            [ngModel]="guestName()"
            (ngModelChange)="guestName.set($event)"
            aria-required="true"
            [attr.aria-invalid]="!!guestErrors()['name']"
            [attr.aria-describedby]="guestErrors()['name'] ? 'syncagent-name-error' : null"
          />
          <span
            *ngIf="guestErrors()['name']"
            id="syncagent-name-error"
            [style.font-size]="'12px'"
            [style.color]="'#ef4444'"
            role="alert"
          >{{ guestErrors()['name'] }}</span>
        </div>

        <!-- Email field -->
        <div class="syncagent-cc-field" [style.display]="'flex'" [style.flex-direction]="'column'" [style.gap]="'4px'">
          <label
            [style.font-size]="'13px'"
            [style.font-weight]="500"
            [style.color]="theme().text"
            for="syncagent-guest-email"
          >Email *</label>
          <input
            id="syncagent-guest-email"
            type="email"
            [placeholder]="guestForm?.emailPlaceholder || 'your@email.com'"
            [style.padding]="'10px 14px'"
            [style.font-size]="'14px'"
            [style.color]="theme().text"
            [style.background-color]="theme().inputBackground"
            [style.border]="'1px solid ' + (guestErrors()['email'] ? '#ef4444' : theme().inputBorder)"
            [style.border-radius]="'8px'"
            [style.outline]="'none'"
            [ngModel]="guestEmail()"
            (ngModelChange)="guestEmail.set($event)"
            aria-required="true"
            [attr.aria-invalid]="!!guestErrors()['email']"
            [attr.aria-describedby]="guestErrors()['email'] ? 'syncagent-email-error' : null"
          />
          <span
            *ngIf="guestErrors()['email']"
            id="syncagent-email-error"
            [style.font-size]="'12px'"
            [style.color]="'#ef4444'"
            role="alert"
          >{{ guestErrors()['email'] }}</span>
        </div>

        <!-- Phone field -->
        <div class="syncagent-cc-field" [style.display]="'flex'" [style.flex-direction]="'column'" [style.gap]="'4px'">
          <label
            [style.font-size]="'13px'"
            [style.font-weight]="500"
            [style.color]="theme().text"
            for="syncagent-guest-phone"
          >Phone</label>
          <input
            id="syncagent-guest-phone"
            type="tel"
            [placeholder]="guestForm?.phonePlaceholder || 'Phone number (optional)'"
            [style.padding]="'10px 14px'"
            [style.font-size]="'14px'"
            [style.color]="theme().text"
            [style.background-color]="theme().inputBackground"
            [style.border]="'1px solid ' + theme().inputBorder"
            [style.border-radius]="'8px'"
            [style.outline]="'none'"
            [ngModel]="guestPhone()"
            (ngModelChange)="guestPhone.set($event)"
          />
        </div>

        <!-- Submit button -->
        <button
          type="button"
          class="syncagent-cc-guest-submit"
          [style.padding]="'12px 20px'"
          [style.font-size]="'14px'"
          [style.font-weight]="600"
          [style.color]="theme().userBubbleText"
          [style.background-color]="theme().accent"
          [style.border]="'none'"
          [style.border-radius]="'8px'"
          [style.cursor]="'pointer'"
          [style.margin-top]="'8px'"
          [style.outline]="'none'"
          aria-label="Start chat"
          (click)="handleGuestSubmit()"
        >{{ guestForm?.buttonText || 'Start Chat' }}</button>
      </div>

      <!-- Chat Panel (shown when identified) -->
      <ng-container *ngIf="chatService.isIdentified()">
        <!-- Message list -->
        <div
          class="syncagent-cc-messages"
          [style.flex]="1"
          [style.overflow-y]="'auto'"
          [style.padding]="'16px'"
          [style.display]="'flex'"
          [style.flex-direction]="'column'"
          [style.gap]="'12px'"
          [style.background-color]="theme().background"
          role="log"
          aria-live="polite"
          aria-label="Chat messages"
          aria-relevant="additions"
        >
          <!-- Welcome message -->
          <div
            *ngIf="effectiveWelcomeMessage()"
            class="syncagent-cc-welcome"
            [style.padding]="'12px 16px'"
            [style.border-radius]="'4px 16px 16px 16px'"
            [style.background-color]="theme().assistantBubble"
            [style.color]="theme().assistantBubbleText"
            [style.font-size]="'14px'"
            [style.line-height]="'1.6'"
            [style.max-width]="'85%'"
            [style.align-self]="'flex-start'"
            aria-label="Welcome message"
          >{{ effectiveWelcomeMessage() }}</div>

          <!-- Messages -->
          <ng-container *ngFor="let msg of displayMessages(); trackBy: trackMessage">
            <!-- User message -->
            <div
              *ngIf="msg.role === 'user'"
              class="syncagent-cc-msg-user"
              [style.padding]="'10px 16px'"
              [style.border-radius]="'16px 4px 16px 16px'"
              [style.background-color]="theme().userBubble"
              [style.color]="theme().userBubbleText"
              [style.font-size]="'14px'"
              [style.line-height]="'1.6'"
              [style.max-width]="'80%'"
              [style.align-self]="'flex-end'"
              [style.word-break]="'break-word'"
            >{{ msg.content }}</div>

            <!-- Assistant message -->
            <div
              *ngIf="msg.role === 'assistant'"
              class="syncagent-cc-msg-assistant"
              [style.padding]="'10px 16px'"
              [style.border-radius]="'4px 16px 16px 16px'"
              [style.background-color]="theme().assistantBubble"
              [style.color]="theme().assistantBubbleText"
              [style.font-size]="'14px'"
              [style.line-height]="'1.6'"
              [style.max-width]="'85%'"
              [style.align-self]="'flex-start'"
              [style.word-break]="'break-word'"
            >{{ msg.content }}</div>

            <!-- System message -->
            <div
              *ngIf="msg.role === 'system'"
              class="syncagent-cc-msg-system"
              [style.padding]="'8px 14px'"
              [style.border-radius]="'8px'"
              [style.background-color]="darkMode ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.03)'"
              [style.border]="'1px solid ' + theme().border"
              [style.color]="theme().textSecondary"
              [style.font-size]="'12.5px'"
              [style.line-height]="'1.5'"
              [style.text-align]="'center'"
              [style.align-self]="'center'"
              [style.max-width]="'90%'"
              [style.font-style]="'italic'"
              role="status"
            >
              <span *ngIf="msg.systemType === 'escalation'">&#x1F504; </span>
              <span *ngIf="msg.systemType === 'resolution'">&#x2713; </span>
              {{ msg.content }}
            </div>
          </ng-container>

          <!-- Loading indicator -->
          <div
            *ngIf="chatService.isLoading()"
            class="syncagent-cc-loading"
            [style.display]="'flex'"
            [style.align-items]="'center'"
            [style.gap]="'4px'"
            [style.padding]="'10px 16px'"
            [style.border-radius]="'4px 16px 16px 16px'"
            [style.background-color]="theme().assistantBubble"
            [style.align-self]="'flex-start'"
            [style.max-width]="'80px'"
            role="status"
            aria-label="Loading response"
          >
            <span class="syncagent-cc-dot" [style.width]="'8px'" [style.height]="'8px'" [style.border-radius]="'50%'" [style.background-color]="theme().textSecondary" [style.opacity]="0.6"></span>
            <span class="syncagent-cc-dot" [style.width]="'8px'" [style.height]="'8px'" [style.border-radius]="'50%'" [style.background-color]="theme().textSecondary" [style.opacity]="0.8"></span>
            <span class="syncagent-cc-dot" [style.width]="'8px'" [style.height]="'8px'" [style.border-radius]="'50%'" [style.background-color]="theme().textSecondary" [style.opacity]="1"></span>
          </div>
        </div>

        <!-- Escalation Banner -->
        <div
          *ngIf="chatService.isEscalated() && !chatService.isResolved()"
          class="syncagent-cc-escalation"
          [style.display]="'flex'"
          [style.align-items]="'center'"
          [style.gap]="'8px'"
          [style.padding]="'10px 16px'"
          [style.background-color]="darkMode ? (theme().accent + '1a') : (theme().accent + '12')"
          [style.border-top]="'1px solid ' + (darkMode ? (theme().accent + '33') : (theme().accent + '28'))"
          [style.border-bottom]="'1px solid ' + (darkMode ? (theme().accent + '33') : (theme().accent + '28'))"
          [style.font-size]="'13px'"
          [style.line-height]="'1.4'"
          [style.color]="theme().text"
          role="status"
          aria-live="polite"
          aria-label="Escalation status"
        >
          <span
            [style.display]="'flex'"
            [style.align-items]="'center'"
            [style.justify-content]="'center'"
            [style.width]="'24px'"
            [style.height]="'24px'"
            [style.border-radius]="'50%'"
            [style.background-color]="theme().accent"
            [style.flex-shrink]="0"
            aria-hidden="true"
          >
            <svg [style.width]="'14px'" [style.height]="'14px'" [style.color]="theme().userBubbleText" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
            </svg>
          </span>
          <span [style.font-weight]="500" [style.color]="theme().textSecondary">
            You are now connected with a
            <span [style.color]="theme().accent" [style.font-weight]="600"> human agent</span>.
            They will assist you shortly.
          </span>
        </div>

        <!-- Satisfaction Rating (shown when resolved) -->
        <div
          *ngIf="chatService.isResolved()"
          class="syncagent-cc-rating"
          [style.display]="'flex'"
          [style.flex-direction]="'column'"
          [style.align-items]="'center'"
          [style.gap]="'12px'"
          [style.padding]="'16px'"
          [style.background-color]="theme().surface"
          [style.border-top]="'1px solid ' + theme().border"
          role="group"
          aria-label="Rate your experience"
        >
          <p
            [style.font-size]="'14px'"
            [style.font-weight]="500"
            [style.color]="theme().text"
            [style.margin]="0"
          >{{ ratingSubmitted() ? 'Rating submitted' : 'How was your experience?' }}</p>

          <div
            class="syncagent-cc-stars"
            [style.display]="'flex'"
            [style.gap]="'4px'"
            [style.align-items]="'center'"
            role="radiogroup"
            aria-label="Rating from 1 to 5 stars"
          >
            <button
              *ngFor="let star of [1, 2, 3, 4, 5]"
              type="button"
              class="syncagent-cc-star"
              role="radio"
              [attr.aria-checked]="selectedRating() === star"
              [attr.aria-label]="star + (star > 1 ? ' stars' : ' star')"
              [style.background]="'none'"
              [style.border]="'none'"
              [style.padding]="'4px'"
              [style.cursor]="ratingSubmitted() ? 'default' : 'pointer'"
              [style.font-size]="'28px'"
              [style.line-height]="1"
              [style.color]="star <= (hoveredRating() || selectedRating() || 0) ? theme().accent : theme().border"
              [style.outline]="'none'"
              [style.border-radius]="'4px'"
              [style.opacity]="ratingSubmitted() ? 0.8 : 1"
              [disabled]="ratingSubmitted()"
              (click)="handleRating(star)"
              (mouseenter)="hoveredRating.set(star)"
              (mouseleave)="hoveredRating.set(0)"
              (keydown)="handleRatingKeydown($event, star)"
            >{{ star <= (hoveredRating() || selectedRating() || 0) ? '\u2605' : '\u2606' }}</button>
          </div>

          <p
            *ngIf="ratingSubmitted()"
            [style.font-size]="'13px'"
            [style.font-weight]="500"
            [style.color]="theme().textSecondary"
            [style.margin]="0"
            [style.display]="'flex'"
            [style.align-items]="'center'"
            [style.gap]="'6px'"
            role="status"
            aria-live="polite"
          >
            <span aria-hidden="true">\u2713</span>
            Thank you for your feedback!
          </p>
        </div>

        <!-- Message Input -->
        <form
          class="syncagent-cc-input"
          [style.display]="'flex'"
          [style.align-items]="'center'"
          [style.gap]="'8px'"
          [style.padding]="'12px 16px'"
          [style.border-top]="'1px solid ' + theme().border"
          [style.background-color]="theme().surface"
          [style.border-radius]="'0 0 12px 12px'"
          [style.flex-shrink]="0"
          role="form"
          aria-label="Message input"
          (submit)="handleSend($event)"
        >
          <input
            #messageInput
            type="text"
            class="syncagent-cc-text-input"
            [placeholder]="placeholder"
            [style.flex]="1"
            [style.padding]="'10px 14px'"
            [style.font-size]="'14px'"
            [style.line-height]="'1.5'"
            [style.color]="theme().text"
            [style.background-color]="theme().inputBackground"
            [style.border]="'1px solid ' + theme().inputBorder"
            [style.border-radius]="'8px'"
            [style.outline]="'none'"
            [style.min-width]="0"
            [disabled]="chatService.isLoading()"
            [ngModel]="inputValue()"
            (ngModelChange)="inputValue.set($event)"
            (keydown.enter)="handleSend($event)"
            aria-label="Type your message"
            [attr.aria-disabled]="chatService.isLoading()"
          />
          <button
            type="submit"
            class="syncagent-cc-send-btn"
            [style.display]="'flex'"
            [style.align-items]="'center'"
            [style.justify-content]="'center'"
            [style.width]="'36px'"
            [style.height]="'36px'"
            [style.border-radius]="'8px'"
            [style.border]="'none'"
            [style.background-color]="canSend() ? theme().accent : theme().border"
            [style.color]="canSend() ? theme().userBubbleText : theme().textSecondary"
            [style.cursor]="canSend() ? 'pointer' : 'not-allowed'"
            [style.flex-shrink]="0"
            [style.outline]="'none'"
            [style.opacity]="chatService.isLoading() ? 0.6 : 1"
            [disabled]="!canSend()"
            aria-label="Send message"
            [attr.aria-disabled]="!canSend()"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="22" y1="2" x2="11" y2="13"/>
              <polygon points="22 2 15 22 11 13 2 9 22 2"/>
            </svg>
          </button>
        </form>
      </ng-container>
    </div>
  `,
    styles: [
      `
    /* \u2500\u2500\u2500 Focus Indicators (WCAG 2.1 \u2014 2px outline, 3:1 contrast) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
    .syncagent-cc-focusable:focus-visible {
      outline: 2px solid var(--syncagent-accent, #6366f1);
      outline-offset: 2px;
    }

    .syncagent-cc-toggle-btn:focus-visible {
      outline: 2px solid var(--syncagent-accent, #6366f1);
      outline-offset: 2px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15), 0 0 0 4px rgba(99, 102, 241, 0.2);
    }

    .syncagent-cc-input:focus-visible {
      border-color: var(--syncagent-accent, #6366f1);
      outline: 2px solid var(--syncagent-accent, #6366f1);
      outline-offset: -2px;
    }

    .syncagent-cc-send-btn:focus-visible {
      outline: 2px solid var(--syncagent-accent, #6366f1);
      outline-offset: 2px;
    }

    .syncagent-cc-close-btn:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: 2px;
    }

    .syncagent-cc-star:focus-visible {
      outline: 2px solid var(--syncagent-accent, #6366f1);
      outline-offset: 2px;
      border-radius: 4px;
    }

    .syncagent-cc-guest-submit:focus-visible {
      outline: 2px solid var(--syncagent-accent, #6366f1);
      outline-offset: 2px;
    }

    /* \u2500\u2500\u2500 Loading animation \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
    @keyframes syncagent-dot-bounce {
      0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
      40% { transform: scale(1); opacity: 1; }
    }

    .syncagent-cc-loading-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      animation: syncagent-dot-bounce 1.4s infinite ease-in-out both;
    }
    `
    ]
  })
], SyncAgentCustomerChatComponent);

// src/index.ts
var import_js5 = require("@syncagent/js");
var import_js6 = require("@syncagent/js");
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  CustomerChatService,
  DualChatService,
  GuestIdentificationRequiredError,
  SyncAgentClient,
  SyncAgentCustomerChatComponent,
  SyncAgentService,
  detectPageContext,
  generateGuestIdentifier,
  validateEmail,
  validateGuestForm,
  validateName
});
