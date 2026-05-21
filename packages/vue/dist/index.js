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
  GuestIdentificationForm: () => GuestIdentificationForm,
  GuestIdentificationRequiredError: () => import_js5.GuestIdentificationRequiredError,
  SyncAgentClient: () => import_js4.SyncAgentClient,
  detectPageContext: () => import_js4.detectPageContext,
  generateGuestIdentifier: () => import_js5.generateGuestIdentifier,
  useCustomerChat: () => useCustomerChat,
  useDualChat: () => useDualChat,
  useSyncAgent: () => useSyncAgent,
  useSyncAgentClient: () => useSyncAgentClient,
  validateEmail: () => import_js5.validateEmail,
  validateGuestForm: () => import_js5.validateGuestForm,
  validateName: () => import_js5.validateName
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

// src/customer-chat.ts
var import_vue2 = require("vue");
var import_js2 = require("@syncagent/js");
function useCustomerChat(options) {
  const { client } = options;
  const messages = (0, import_vue2.ref)([]);
  const conversationId = (0, import_vue2.ref)(null);
  const isLoading = (0, import_vue2.ref)(false);
  const isEscalated = (0, import_vue2.ref)(false);
  const isResolved = (0, import_vue2.ref)(false);
  const error = (0, import_vue2.ref)(null);
  const welcomeMessage = (0, import_vue2.ref)(null);
  const storedIdentity = client.getGuestIdentity();
  const isIdentified = (0, import_vue2.ref)(
    options.externalUserId ? true : storedIdentity !== null
  );
  const guestIdentity = (0, import_vue2.ref)(storedIdentity);
  function identifyGuest(data) {
    const validation = (0, import_js2.validateGuestForm)(data);
    if (!validation.valid) {
      error.value = new Error(Object.values(validation.errors).join(", "));
      return;
    }
    const guestId = (0, import_js2.generateGuestIdentifier)(data.email);
    const identity = {
      name: data.name,
      email: data.email,
      phone: data.phone || null,
      guestId
    };
    client.setGuestIdentity(identity);
    guestIdentity.value = identity;
    isIdentified.value = true;
    error.value = null;
    options.onGuestIdentified?.(identity);
    const guestFormConfig = client.getGuestFormConfig();
    guestFormConfig?.onSubmit?.(identity);
  }
  async function sendMessage(content, metadata) {
    if (!isIdentified.value) {
      error.value = new import_js2.GuestIdentificationRequiredError();
      return;
    }
    if (!content.trim() || isLoading.value) return;
    const userMsg = { role: "user", content };
    messages.value = [...messages.value, userMsg];
    isLoading.value = true;
    error.value = null;
    const chatOptions = {
      conversationId: conversationId.value || void 0,
      metadata,
      onEscalated: () => {
        isEscalated.value = true;
        options.onEscalated?.();
      },
      onResolved: (id) => {
        isResolved.value = true;
        options.onResolved?.(id);
      }
    };
    try {
      const result = await client.customerChat(content, chatOptions);
      conversationId.value = result.conversationId;
      if (result.welcomeMessage) {
        welcomeMessage.value = result.welcomeMessage;
      }
      if (result.response) {
        const assistantMsg = { role: "assistant", content: result.response };
        messages.value = [...messages.value, assistantMsg];
      }
    } catch (e) {
      error.value = e instanceof Error ? e : new Error(String(e));
    } finally {
      isLoading.value = false;
    }
  }
  async function rateConversation(rating) {
    if (!conversationId.value) {
      throw new Error("No active conversation to rate");
    }
    await client.rateConversation(conversationId.value, rating);
  }
  function reset() {
    messages.value = [];
    conversationId.value = null;
    isLoading.value = false;
    isEscalated.value = false;
    isResolved.value = false;
    error.value = null;
    welcomeMessage.value = null;
  }
  return {
    messages,
    conversationId,
    isLoading,
    isEscalated,
    isResolved,
    error,
    welcomeMessage,
    sendMessage,
    rateConversation,
    reset,
    isIdentified,
    guestIdentity,
    identifyGuest
  };
}

// src/dual-chat.ts
function useDualChat(options) {
  if (!options.client) {
    throw new Error("useDualChat: a valid DualClient instance is required");
  }
  const db = useSyncAgent({
    client: options.client.db,
    context: options.context,
    onData: options.onData
  });
  const support = useCustomerChat({
    client: options.client.support,
    // DualClient always has externalUserId on the support side — bypass guest identification
    externalUserId: options.externalUserId || "dual-mode",
    onEscalated: options.onEscalated,
    onResolved: options.onResolved
  });
  return { db, support };
}

// src/GuestIdentificationForm.ts
var import_vue3 = require("vue");
var import_js3 = require("@syncagent/js");
var GuestIdentificationForm = (0, import_vue3.defineComponent)({
  name: "GuestIdentificationForm",
  props: {
    config: {
      type: Object,
      default: void 0
    },
    className: {
      type: String,
      default: void 0
    }
  },
  emits: {
    submit: (identity) => !!identity
  },
  setup(props, { emit }) {
    const name = (0, import_vue3.ref)("");
    const email = (0, import_vue3.ref)("");
    const phone = (0, import_vue3.ref)("");
    const errors = (0, import_vue3.ref)({});
    const title = (0, import_vue3.computed)(() => props.config?.title ?? "Welcome");
    const subtitle = (0, import_vue3.computed)(
      () => props.config?.subtitle ?? "Please introduce yourself to get started"
    );
    const submitButtonText = (0, import_vue3.computed)(
      () => props.config?.submitButtonText ?? "Start Chat"
    );
    const namePlaceholder = (0, import_vue3.computed)(
      () => props.config?.namePlaceholder ?? "Your name"
    );
    const emailPlaceholder = (0, import_vue3.computed)(
      () => props.config?.emailPlaceholder ?? "Your email"
    );
    const phonePlaceholder = (0, import_vue3.computed)(
      () => props.config?.phonePlaceholder ?? "Your phone (optional)"
    );
    function handleSubmit(e) {
      e.preventDefault();
      const validation = (0, import_js3.validateGuestForm)({
        name: name.value,
        email: email.value,
        phone: phone.value || void 0
      });
      if (!validation.valid) {
        errors.value = validation.errors;
        return;
      }
      errors.value = {};
      const guestId = (0, import_js3.generateGuestIdentifier)(email.value);
      const identity = {
        name: name.value.trim(),
        email: email.value.trim(),
        phone: phone.value.trim() || null,
        guestId
      };
      emit("submit", identity);
    }
    return () => (0, import_vue3.h)(
      "form",
      {
        class: props.className,
        novalidate: true,
        "aria-label": "Guest identification form",
        onSubmit: handleSubmit
      },
      [
        (0, import_vue3.h)("h2", null, title.value),
        (0, import_vue3.h)("p", null, subtitle.value),
        // Name field
        (0, import_vue3.h)("div", null, [
          (0, import_vue3.h)("label", { for: "guest-name" }, "Name"),
          (0, import_vue3.h)("input", {
            id: "guest-name",
            type: "text",
            required: true,
            value: name.value,
            placeholder: namePlaceholder.value,
            "aria-invalid": !!errors.value.name,
            "aria-describedby": errors.value.name ? "guest-name-error" : void 0,
            onInput: (e) => {
              name.value = e.target.value;
            }
          }),
          errors.value.name ? (0, import_vue3.h)(
            "span",
            { id: "guest-name-error", role: "alert" },
            errors.value.name
          ) : null
        ]),
        // Email field
        (0, import_vue3.h)("div", null, [
          (0, import_vue3.h)("label", { for: "guest-email" }, "Email"),
          (0, import_vue3.h)("input", {
            id: "guest-email",
            type: "email",
            required: true,
            value: email.value,
            placeholder: emailPlaceholder.value,
            "aria-invalid": !!errors.value.email,
            "aria-describedby": errors.value.email ? "guest-email-error" : void 0,
            onInput: (e) => {
              email.value = e.target.value;
            }
          }),
          errors.value.email ? (0, import_vue3.h)(
            "span",
            { id: "guest-email-error", role: "alert" },
            errors.value.email
          ) : null
        ]),
        // Phone field
        (0, import_vue3.h)("div", null, [
          (0, import_vue3.h)("label", { for: "guest-phone" }, "Phone"),
          (0, import_vue3.h)("input", {
            id: "guest-phone",
            type: "tel",
            value: phone.value,
            placeholder: phonePlaceholder.value,
            onInput: (e) => {
              phone.value = e.target.value;
            }
          })
        ]),
        // Submit button
        (0, import_vue3.h)("button", { type: "submit" }, submitButtonText.value)
      ]
    );
  }
});

// src/index.ts
var import_js4 = require("@syncagent/js");
var import_js5 = require("@syncagent/js");
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  GuestIdentificationForm,
  GuestIdentificationRequiredError,
  SyncAgentClient,
  detectPageContext,
  generateGuestIdentifier,
  useCustomerChat,
  useDualChat,
  useSyncAgent,
  useSyncAgentClient,
  validateEmail,
  validateGuestForm,
  validateName
});
