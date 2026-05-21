// src/composables.ts
import { ref } from "vue";
import { SyncAgentClient } from "@syncagent/js";
function useSyncAgent(options) {
  const { client } = options;
  const messages = ref([]);
  const isLoading = ref(false);
  const error = ref(null);
  const status = ref(null);
  const lastData = ref(null);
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
  return new SyncAgentClient(config);
}

// src/customer-chat.ts
import { ref as ref2 } from "vue";
import {
  validateGuestForm,
  generateGuestIdentifier,
  GuestIdentificationRequiredError
} from "@syncagent/js";
function useCustomerChat(options) {
  const { client } = options;
  const messages = ref2([]);
  const conversationId = ref2(null);
  const isLoading = ref2(false);
  const isEscalated = ref2(false);
  const isResolved = ref2(false);
  const error = ref2(null);
  const welcomeMessage = ref2(null);
  const storedIdentity = client.getGuestIdentity();
  const isIdentified = ref2(
    options.externalUserId ? true : storedIdentity !== null
  );
  const guestIdentity = ref2(storedIdentity);
  function identifyGuest(data) {
    const validation = validateGuestForm(data);
    if (!validation.valid) {
      error.value = new Error(Object.values(validation.errors).join(", "));
      return;
    }
    const guestId = generateGuestIdentifier(data.email);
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
      error.value = new GuestIdentificationRequiredError();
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
import { defineComponent, ref as ref3, computed, h } from "vue";
import {
  validateGuestForm as validateGuestForm2,
  generateGuestIdentifier as generateGuestIdentifier2
} from "@syncagent/js";
var GuestIdentificationForm = defineComponent({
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
    const name = ref3("");
    const email = ref3("");
    const phone = ref3("");
    const errors = ref3({});
    const title = computed(() => props.config?.title ?? "Welcome");
    const subtitle = computed(
      () => props.config?.subtitle ?? "Please introduce yourself to get started"
    );
    const submitButtonText = computed(
      () => props.config?.submitButtonText ?? "Start Chat"
    );
    const namePlaceholder = computed(
      () => props.config?.namePlaceholder ?? "Your name"
    );
    const emailPlaceholder = computed(
      () => props.config?.emailPlaceholder ?? "Your email"
    );
    const phonePlaceholder = computed(
      () => props.config?.phonePlaceholder ?? "Your phone (optional)"
    );
    function handleSubmit(e) {
      e.preventDefault();
      const validation = validateGuestForm2({
        name: name.value,
        email: email.value,
        phone: phone.value || void 0
      });
      if (!validation.valid) {
        errors.value = validation.errors;
        return;
      }
      errors.value = {};
      const guestId = generateGuestIdentifier2(email.value);
      const identity = {
        name: name.value.trim(),
        email: email.value.trim(),
        phone: phone.value.trim() || null,
        guestId
      };
      emit("submit", identity);
    }
    return () => h(
      "form",
      {
        class: props.className,
        novalidate: true,
        "aria-label": "Guest identification form",
        onSubmit: handleSubmit
      },
      [
        h("h2", null, title.value),
        h("p", null, subtitle.value),
        // Name field
        h("div", null, [
          h("label", { for: "guest-name" }, "Name"),
          h("input", {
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
          errors.value.name ? h(
            "span",
            { id: "guest-name-error", role: "alert" },
            errors.value.name
          ) : null
        ]),
        // Email field
        h("div", null, [
          h("label", { for: "guest-email" }, "Email"),
          h("input", {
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
          errors.value.email ? h(
            "span",
            { id: "guest-email-error", role: "alert" },
            errors.value.email
          ) : null
        ]),
        // Phone field
        h("div", null, [
          h("label", { for: "guest-phone" }, "Phone"),
          h("input", {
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
        h("button", { type: "submit" }, submitButtonText.value)
      ]
    );
  }
});

// src/index.ts
import { SyncAgentClient as SyncAgentClient3, detectPageContext } from "@syncagent/js";
import { GuestIdentificationRequiredError as GuestIdentificationRequiredError2, validateGuestForm as validateGuestForm3, validateName, validateEmail, generateGuestIdentifier as generateGuestIdentifier3 } from "@syncagent/js";
export {
  GuestIdentificationForm,
  GuestIdentificationRequiredError2 as GuestIdentificationRequiredError,
  SyncAgentClient3 as SyncAgentClient,
  detectPageContext,
  generateGuestIdentifier3 as generateGuestIdentifier,
  useCustomerChat,
  useDualChat,
  useSyncAgent,
  useSyncAgentClient,
  validateEmail,
  validateGuestForm3 as validateGuestForm,
  validateName
};
