<script setup lang="ts">
import { ref, computed, watch, onUnmounted, nextTick } from "vue";
import {
  SyncAgentClient,
  computeTheme,
  validateGuestForm,
  type ThemeColors,
  type SyncAgentConfig,
  type GuestIdentity,
  type GuestFormConfig,
  type Message,
} from "@syncagent/js";
import { useCustomerChat } from "./customer-chat";
import { usePusherMessages, type PusherMessage } from "./use-pusher-messages";

// ─── Props ────────────────────────────────────────────────────────────────────

export interface SyncAgentCustomerChatProps {
  /**
   * The path where your server mounts createSyncAgentHandler() from @syncagent/server,
   * for example "/api/syncagent". The API key and connection string stay on your server.
   */
  endpoint?: string;
  config?: SyncAgentConfig;
  /** Everyone who opens the page can read this: prefer `endpoint`. */
  apiKey?: string;
  /** Everyone who opens the page can read this: use `endpoint`. */
  connectionString?: string;
  externalUserId?: string;
  mode?: "floating" | "inline";
  position?: "bottom-right" | "bottom-left";
  defaultOpen?: boolean;
  title?: string;
  subtitle?: string;
  placeholder?: string;
  welcomeMessage?: string;
  accentColor?: string;
  darkMode?: boolean;
  className?: string;
  guestForm?: GuestFormConfig;
  pusherKey?: string;
  pusherCluster?: string;
  metadata?: Record<string, any>;
}

const props = withDefaults(defineProps<SyncAgentCustomerChatProps>(), {
  mode: "floating",
  position: "bottom-right",
  defaultOpen: false,
  title: "Customer Support",
  subtitle: "How can we help you?",
  placeholder: "Type your message...",
  darkMode: false,
});

// ─── Emits ────────────────────────────────────────────────────────────────────

const emit = defineEmits<{
  escalated: [];
  resolved: [conversationId: string];
  "guest-identified": [identity: GuestIdentity];
}>();

// ─── Config Resolution ────────────────────────────────────────────────────────

function resolveConfig(): SyncAgentConfig {
  if (props.config) {
    return props.config;
  }

  if (props.endpoint) {
    return { endpoint: props.endpoint, customerMode: true, externalUserId: props.externalUserId };
  }

  if (props.apiKey !== undefined || props.connectionString !== undefined) {
    if (!props.apiKey || props.apiKey.trim() === "") {
      throw new Error(
        "SyncAgentCustomerChat: apiKey is required and cannot be empty"
      );
    }

    return {
      apiKey: props.apiKey,
      connectionString: props.connectionString || undefined,
      customerMode: true,
      externalUserId: props.externalUserId,
    };
  }

  throw new Error(
    "SyncAgentCustomerChat: Pass an `endpoint`, a `config` or an `apiKey`"
  );
}

// Double quotes can't be used inside the template's attributes
const FONT_FAMILY = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

const resolvedConfig = resolveConfig();
const client = new SyncAgentClient(resolvedConfig);

// ─── Theme ────────────────────────────────────────────────────────────────────

const theme = computed<ThemeColors>(() =>
  computeTheme(props.accentColor, props.darkMode)
);

// ─── Local UI State ───────────────────────────────────────────────────────────

const isOpen = ref<boolean>(
  props.mode === "inline" ? true : props.defaultOpen
);
const ratingSubmitted = ref(false);
const hoveredStar = ref<number | null>(null);
const selectedStar = ref<number | null>(null);
const ratingSubmitting = ref(false);
const ratingError = ref<string | null>(null);
const ratingConfirmation = ref<string | null>(null);

// Guest form local state
const guestName = ref("");
const guestEmail = ref("");
const guestPhone = ref("");
const guestErrors = ref<Record<string, string>>({});

// Message input state
const messageInput = ref("");

// ─── Customer Chat Composable ─────────────────────────────────────────────────

const {
  messages,
  conversationId,
  isLoading,
  isEscalated,
  isResolved,
  error,
  welcomeMessage: apiWelcomeMessage,
  sendMessage,
  rateConversation,
  reset,
  isIdentified,
  guestIdentity,
  identifyGuest,
} = useCustomerChat({
  client,
  externalUserId: props.externalUserId,
  onEscalated: () => {
    emit("escalated");
  },
  onResolved: (id: string) => {
    emit("resolved", id);
  },
  onGuestIdentified: (identity: GuestIdentity) => {
    emit("guest-identified", identity);
  },
});

// ─── Pusher Real-Time Integration ─────────────────────────────────────────────

interface DisplayMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  systemType?: "escalation" | "resolution" | "info";
}

const pusherMessages = ref<DisplayMessage[]>([]);
const pusherConnected = ref(false);

const existingMessageIds = computed(() => {
  const ids = new Set<string>();
  messages.value.forEach((_msg: Message, idx: number) => ids.add(`msg-${idx}`));
  pusherMessages.value.forEach((msg: DisplayMessage) => ids.add(msg.id));
  return ids;
});

const pusherEnabled = computed(() => isEscalated.value && !!props.pusherKey);

const { isConnected: pusherIsConnected, disconnect: disconnectPusher } =
  usePusherMessages({
    enabled: pusherEnabled,
    pusherKey: props.pusherKey || "",
    pusherCluster: props.pusherCluster || "us2",
    conversationId,
    existingMessageIds,
    onMessage: (message: PusherMessage) => {
      const displayMsg: DisplayMessage = {
        id: message.id,
        role: "assistant",
        content: message.content,
        timestamp: message.timestamp
          ? new Date(message.timestamp)
          : new Date(),
      };
      pusherMessages.value = [...pusherMessages.value, displayMsg];
    },
    onConnectionChange: (connected: boolean) => {
      pusherConnected.value = connected;
    },
  });

watch(isResolved, (resolved) => {
  if (resolved) {
    disconnectPusher();
    pusherMessages.value = [];
  }
});

// ─── Effective Welcome Message ────────────────────────────────────────────────

const effectiveWelcomeMessage = computed(
  () => props.welcomeMessage ?? apiWelcomeMessage.value
);

// ─── Display Messages ─────────────────────────────────────────────────────────

const displayMessages = computed<DisplayMessage[]>(() => {
  const msgs: DisplayMessage[] = messages.value.map(
    (msg: Message, idx: number) => ({
      id: `msg-${idx}`,
      role: msg.role as "user" | "assistant" | "system",
      content: msg.content,
      timestamp: new Date(),
    })
  );

  msgs.push(...pusherMessages.value);

  if (error.value) {
    msgs.push({
      id: "error-inline",
      role: "system",
      content:
        error.value.message || "Something went wrong. Please try again.",
      timestamp: new Date(),
      systemType: "info",
    });
  }

  return msgs;
});

// ─── Focus Management ─────────────────────────────────────────────────────────

const chatContainerRef = ref<HTMLElement | null>(null);
const messageListRef = ref<HTMLElement | null>(null);
let wasIdentified = isIdentified.value;

watch(isIdentified, (newVal) => {
  if (!wasIdentified && newVal) {
    nextTick(() => {
      setTimeout(() => {
        const input = chatContainerRef.value?.querySelector<HTMLInputElement>(
          'input[aria-label="Type your message"]'
        );
        input?.focus();
      }, 50);
    });
  }
  wasIdentified = newVal;
});

// Auto-scroll to bottom when messages change
watch(
  [displayMessages, isLoading],
  () => {
    nextTick(() => {
      if (messageListRef.value) {
        messageListRef.value.scrollTop = messageListRef.value.scrollHeight;
      }
    });
  },
  { deep: true }
);

// ─── Guest Form Computed ──────────────────────────────────────────────────────

const guestFormTitle = computed(() => props.guestForm?.title ?? "Welcome");
const guestFormSubtitle = computed(
  () => props.guestForm?.subtitle ?? "Please introduce yourself to get started"
);
const guestFormSubmitText = computed(
  () => props.guestForm?.submitButtonText ?? "Start Chat"
);
const guestFormNamePlaceholder = computed(
  () => props.guestForm?.namePlaceholder ?? "Your name"
);
const guestFormEmailPlaceholder = computed(
  () => props.guestForm?.emailPlaceholder ?? "Your email"
);
const guestFormPhonePlaceholder = computed(
  () => props.guestForm?.phonePlaceholder ?? "Your phone (optional)"
);

// ─── Actions ──────────────────────────────────────────────────────────────────

function togglePanel() {
  isOpen.value = !isOpen.value;
}

function closePanel() {
  isOpen.value = false;
}

function handleSendMessage() {
  const trimmed = messageInput.value.trim();
  if (trimmed.length === 0 || isLoading.value) return;
  sendMessage(trimmed, props.metadata);
  messageInput.value = "";
}

function handleInputKeydown(e: KeyboardEvent) {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    handleSendMessage();
  }
}

function handleGuestSubmit() {
  const validation = validateGuestForm({
    name: guestName.value,
    email: guestEmail.value,
    phone: guestPhone.value || undefined,
  });

  if (!validation.valid) {
    guestErrors.value = validation.errors;
    return;
  }

  guestErrors.value = {};
  identifyGuest({
    name: guestName.value.trim(),
    email: guestEmail.value.trim(),
    phone: guestPhone.value.trim() || undefined,
  });
}

async function handleRateConversation(rating: number) {
  if (rating < 1 || rating > 5 || !Number.isInteger(rating)) return;
  if (ratingSubmitted.value || ratingSubmitting.value) return;

  selectedStar.value = rating;
  ratingError.value = null;
  ratingSubmitting.value = true;

  try {
    await rateConversation(rating);
    ratingSubmitted.value = true;
    ratingConfirmation.value = "Thank you for your feedback!";
  } catch (e: any) {
    ratingError.value = "Rating submission failed. Please try again.";
  } finally {
    ratingSubmitting.value = false;
  }
}

/**
 * Handles keyboard navigation for rating stars.
 * - ArrowRight/ArrowUp: move focus to next star
 * - ArrowLeft/ArrowDown: move focus to previous star
 * - Enter/Space: select the current star
 *
 * Implements roving tabindex pattern for the radiogroup.
 */
function handleRatingKeydown(event: KeyboardEvent, starIndex: number) {
  if (ratingSubmitted.value) return;

  let nextIndex: number | null = null;

  if (event.key === "ArrowRight" || event.key === "ArrowUp") {
    event.preventDefault();
    nextIndex = Math.min(starIndex + 1, 4);
  } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
    event.preventDefault();
    nextIndex = Math.max(starIndex - 1, 0);
  } else if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    handleRateConversation(starIndex + 1);
    return;
  }

  if (nextIndex !== null) {
    const stars = chatContainerRef.value?.querySelectorAll<HTMLButtonElement>(
      '[role="radio"]'
    );
    stars?.[nextIndex]?.focus();
  }
}

// Alias for backward compatibility with template references
const handleStarKeydown = handleRatingKeydown;

// ─── Computed: can send message ───────────────────────────────────────────────

const canSend = computed(() => messageInput.value.trim().length > 0 && !isLoading.value);

// ─── Cleanup ──────────────────────────────────────────────────────────────────

onUnmounted(() => {
  disconnectPusher();
});
</script>

<template>
  <!-- ═══════════════════════════════════════════════════════════════════════ -->
  <!-- INLINE MODE                                                            -->
  <!-- ═══════════════════════════════════════════════════════════════════════ -->
  <div
    v-if="mode === 'inline'"
    :class="['syncagent-cc-container', className]"
    :style="{
      display: 'flex',
      flexDirection: 'column',
      width: '100%',
      height: '100%',
      borderRadius: '12px',
      border: `1px solid ${theme.border}`,
      overflow: 'hidden',
      background: theme.background,
      fontFamily: FONT_FAMILY,
      '--syncagent-focus-color': theme.accent,
    }"
    role="region"
    aria-label="Customer chat"
  >
    <!-- Header -->
    <div
      class="syncagent-cc-header"
      :style="{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '16px 20px',
        background: theme.accent,
        borderRadius: '12px 12px 0 0',
        flexShrink: 0,
      }"
      aria-label="Chat header"
    >
      <div :style="{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, flex: 1 }">
        <h2 :style="{ fontSize: '15px', fontWeight: 700, color: theme.userBubbleText, margin: 0, lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }">{{ title }}</h2>
        <p :style="{ fontSize: '12.5px', fontWeight: 400, color: theme.userBubbleText, opacity: 0.85, margin: 0, lineHeight: 1.4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }">{{ subtitle }}</p>
      </div>
    </div>

    <!-- Guest Form (inline mode) -->
    <div
      v-if="!isIdentified"
      class="syncagent-cc-guest-form-container"
      :style="{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '24px', background: theme.background }"
    >
      <form
        novalidate
        aria-label="Guest identification form"
        :style="{ display: 'flex', flexDirection: 'column', gap: '16px' }"
        @submit.prevent="handleGuestSubmit"
      >
        <h3 :style="{ fontSize: '18px', fontWeight: 600, color: theme.text, margin: 0 }">{{ guestFormTitle }}</h3>
        <p :style="{ fontSize: '14px', color: theme.textSecondary, margin: 0 }">{{ guestFormSubtitle }}</p>

        <div :style="{ display: 'flex', flexDirection: 'column', gap: '4px' }">
          <label for="syncagent-guest-name-inline" :style="{ fontSize: '13px', fontWeight: 500, color: theme.text }">Name</label>
          <input
            id="syncagent-guest-name-inline"
            v-model="guestName"
            type="text"
            required
            :placeholder="guestFormNamePlaceholder"
            :aria-invalid="!!guestErrors.name"
            :aria-describedby="guestErrors.name ? 'syncagent-guest-name-error-inline' : undefined"
            :style="{ padding: '10px 14px', fontSize: '14px', color: theme.text, backgroundColor: theme.inputBackground, border: `1px solid ${guestErrors.name ? '#ef4444' : theme.inputBorder}`, borderRadius: '8px', outline: 'none' }"
          />
          <span v-if="guestErrors.name" id="syncagent-guest-name-error-inline" role="alert" :style="{ fontSize: '12px', color: '#ef4444' }">{{ guestErrors.name }}</span>
        </div>

        <div :style="{ display: 'flex', flexDirection: 'column', gap: '4px' }">
          <label for="syncagent-guest-email-inline" :style="{ fontSize: '13px', fontWeight: 500, color: theme.text }">Email</label>
          <input
            id="syncagent-guest-email-inline"
            v-model="guestEmail"
            type="email"
            required
            :placeholder="guestFormEmailPlaceholder"
            :aria-invalid="!!guestErrors.email"
            :aria-describedby="guestErrors.email ? 'syncagent-guest-email-error-inline' : undefined"
            :style="{ padding: '10px 14px', fontSize: '14px', color: theme.text, backgroundColor: theme.inputBackground, border: `1px solid ${guestErrors.email ? '#ef4444' : theme.inputBorder}`, borderRadius: '8px', outline: 'none' }"
          />
          <span v-if="guestErrors.email" id="syncagent-guest-email-error-inline" role="alert" :style="{ fontSize: '12px', color: '#ef4444' }">{{ guestErrors.email }}</span>
        </div>

        <div :style="{ display: 'flex', flexDirection: 'column', gap: '4px' }">
          <label for="syncagent-guest-phone-inline" :style="{ fontSize: '13px', fontWeight: 500, color: theme.text }">Phone</label>
          <input
            id="syncagent-guest-phone-inline"
            v-model="guestPhone"
            type="tel"
            :placeholder="guestFormPhonePlaceholder"
            :style="{ padding: '10px 14px', fontSize: '14px', color: theme.text, backgroundColor: theme.inputBackground, border: `1px solid ${theme.inputBorder}`, borderRadius: '8px', outline: 'none' }"
          />
        </div>

        <button
          type="submit"
          :style="{ padding: '12px', fontSize: '14px', fontWeight: 600, color: theme.userBubbleText, backgroundColor: theme.accent, border: 'none', borderRadius: '8px', cursor: 'pointer' }"
        >{{ guestFormSubmitText }}</button>
      </form>
    </div>

    <!-- Chat UI (inline mode) -->
    <div
      v-else
      ref="chatContainerRef"
      :style="{ flex: 1, display: 'flex', flexDirection: 'column', background: theme.background, overflow: 'hidden' }"
      data-testid="customer-chat-ui"
    >
      <!-- Message List -->
      <div
        ref="messageListRef"
        role="log"
        aria-live="polite"
        aria-label="Chat messages"
        aria-relevant="additions"
        :style="{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', background: theme.background }"
      >
        <!-- Welcome message -->
        <div
          v-if="effectiveWelcomeMessage"
          :style="{ padding: '12px 16px', borderRadius: '4px 16px 16px 16px', background: theme.assistantBubble, color: theme.assistantBubbleText, fontSize: '14px', lineHeight: 1.6, maxWidth: '85%', alignSelf: 'flex-start' }"
          aria-label="Welcome message"
        >{{ effectiveWelcomeMessage }}</div>

        <!-- Messages -->
        <template v-for="msg in displayMessages" :key="msg.id">
          <div
            v-if="msg.role === 'user'"
            :style="{ padding: '10px 16px', borderRadius: '16px 4px 16px 16px', background: theme.userBubble, color: theme.userBubbleText, fontSize: '14px', lineHeight: 1.6, maxWidth: '80%', alignSelf: 'flex-end', wordBreak: 'break-word' }"
          >{{ msg.content }}</div>
          <div
            v-else-if="msg.role === 'assistant'"
            :style="{ padding: '10px 16px', borderRadius: '4px 16px 16px 16px', background: theme.assistantBubble, color: theme.assistantBubbleText, fontSize: '14px', lineHeight: 1.6, maxWidth: '85%', alignSelf: 'flex-start', wordBreak: 'break-word' }"
          >{{ msg.content }}</div>
          <div
            v-else
            role="status"
            :style="{ padding: '8px 14px', borderRadius: '8px', background: darkMode ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.03)', border: `1px solid ${theme.border}`, color: theme.textSecondary, fontSize: '12.5px', lineHeight: 1.5, textAlign: 'center', alignSelf: 'center', maxWidth: '90%', fontStyle: 'italic' }"
          >
            <span v-if="msg.systemType === 'escalation'">🔄 </span>
            <span v-if="msg.systemType === 'resolution'">✓ </span>
            {{ msg.content }}
          </div>
        </template>

        <!-- Loading indicator -->
        <div
          v-if="isLoading"
          role="status"
          aria-label="Loading response"
          :style="{ display: 'flex', alignItems: 'center', gap: '4px', padding: '10px 16px', borderRadius: '4px 16px 16px 16px', background: theme.assistantBubble, alignSelf: 'flex-start', maxWidth: '80px' }"
        >
          <span class="syncagent-cc-dot syncagent-cc-dot-1" :style="{ width: '8px', height: '8px', borderRadius: '50%', background: theme.textSecondary }" />
          <span class="syncagent-cc-dot syncagent-cc-dot-2" :style="{ width: '8px', height: '8px', borderRadius: '50%', background: theme.textSecondary }" />
          <span class="syncagent-cc-dot syncagent-cc-dot-3" :style="{ width: '8px', height: '8px', borderRadius: '50%', background: theme.textSecondary }" />
        </div>
      </div>

      <!-- Satisfaction Rating (inline mode) -->
      <div v-if="isResolved" :style="{ padding: '8px 16px' }">
        <div
          role="group"
          aria-label="Rate your experience"
          :style="{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', padding: '16px', borderRadius: '12px', backgroundColor: theme.surface, border: `1px solid ${theme.border}` }"
        >
          <p :style="{ fontSize: '14px', fontWeight: 500, color: theme.text, margin: 0 }">
            {{ ratingSubmitted ? 'Rating submitted' : 'How was your experience?' }}
          </p>
          <div
            role="radiogroup"
            aria-label="Rating from 1 to 5 stars"
            :style="{ display: 'flex', gap: '4px', alignItems: 'center' }"
            @mouseleave="() => { if (!ratingSubmitted && !ratingSubmitting) hoveredStar = null; }"
          >
            <button
              v-for="(_, idx) in 5"
              :key="idx"
              type="button"
              role="radio"
              :aria-checked="selectedStar === idx + 1"
              :aria-label="`${idx + 1} star${idx + 1 > 1 ? 's' : ''}`"
              :tabindex="ratingSubmitted ? -1 : (selectedStar ? (selectedStar === idx + 1 ? 0 : -1) : (idx === 0 ? 0 : -1))"
              :disabled="ratingSubmitted"
              :style="{
                background: 'none',
                border: 'none',
                padding: '4px',
                cursor: ratingSubmitted || ratingSubmitting ? 'default' : 'pointer',
                fontSize: '28px',
                lineHeight: 1,
                color: (hoveredStar !== null ? idx + 1 <= hoveredStar : idx + 1 <= (selectedStar || 0)) ? theme.accent : theme.border,
                transition: 'color 0.15s ease, transform 0.15s ease',
                transform: (hoveredStar !== null ? idx + 1 <= hoveredStar : idx + 1 <= (selectedStar || 0)) && !(ratingSubmitted || ratingSubmitting) ? 'scale(1.1)' : 'scale(1)',
                opacity: (ratingSubmitted || ratingSubmitting) && !ratingSubmitted ? 0.6 : 1,
                outline: 'none',
                borderRadius: '4px',
              }"
              @mouseenter="() => { if (!ratingSubmitted && !ratingSubmitting) hoveredStar = idx + 1; }"
              @click="() => handleRateConversation(idx + 1)"
              @keydown="(e) => handleStarKeydown(e, idx)"
            >{{ (hoveredStar !== null ? idx + 1 <= hoveredStar : idx + 1 <= (selectedStar || 0)) ? '★' : '☆' }}</button>
          </div>
          <p v-if="ratingConfirmation && ratingSubmitted" role="status" aria-live="polite" :style="{ fontSize: '13px', fontWeight: 500, color: theme.textSecondary, margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }">
            <span aria-hidden="true">✓</span> {{ ratingConfirmation }}
          </p>
          <p v-if="ratingError && !ratingSubmitted" role="alert" :style="{ fontSize: '13px', fontWeight: 500, color: '#ef4444', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }">
            <span aria-hidden="true">⚠</span> {{ ratingError }}
            <button
              type="button"
              :style="{ background: 'none', border: 'none', color: theme.accent, cursor: 'pointer', fontSize: '13px', fontWeight: 600, padding: '2px 6px', borderRadius: '4px', textDecoration: 'underline', outline: 'none' }"
              aria-label="Retry rating submission"
              @click="() => { if (selectedStar !== null) handleRateConversation(selectedStar); }"
            >Retry</button>
          </p>
        </div>
      </div>

      <!-- Escalation Banner (inline mode) -->
      <div
        v-if="isEscalated && !isResolved"
        role="status"
        aria-live="polite"
        aria-label="Escalation status"
        :style="{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 16px',
          backgroundColor: darkMode ? `${theme.accent}1a` : `${theme.accent}12`,
          borderTop: `1px solid ${darkMode ? `${theme.accent}33` : `${theme.accent}28`}`,
          borderBottom: `1px solid ${darkMode ? `${theme.accent}33` : `${theme.accent}28`}`,
          fontSize: '13px',
          lineHeight: '1.4',
          color: theme.text,
        }"
      >
        <span :style="{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '24px', height: '24px', borderRadius: '50%', backgroundColor: theme.accent, flexShrink: 0 }" aria-hidden="true">
          <svg :style="{ width: '14px', height: '14px', color: theme.userBubbleText }" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        </span>
        <span :style="{ fontWeight: 500, color: theme.textSecondary }">
          You are now connected with a <span :style="{ color: theme.accent, fontWeight: 600 }">human agent</span>. They will assist you shortly.
        </span>
      </div>

      <!-- Message Input (inline mode) -->
      <form
        role="form"
        aria-label="Message input"
        :style="{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '12px 16px',
          borderTop: `1px solid ${theme.border}`,
          background: theme.surface,
          borderRadius: '0 0 12px 12px',
          flexShrink: 0,
        }"
        @submit.prevent="handleSendMessage"
      >
        <input
          type="text"
          v-model="messageInput"
          :placeholder="placeholder"
          :disabled="isLoading"
          aria-label="Type your message"
          :aria-disabled="isLoading"
          :style="{
            flex: 1,
            padding: '10px 14px',
            fontSize: '14px',
            lineHeight: '1.5',
            color: theme.text,
            backgroundColor: theme.inputBackground,
            border: `1px solid ${theme.inputBorder}`,
            borderRadius: '8px',
            outline: 'none',
            minWidth: 0,
          }"
          @keydown="handleInputKeydown"
        />
        <button
          type="submit"
          :disabled="!canSend"
          aria-label="Send message"
          :aria-disabled="!canSend"
          :style="{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '36px',
            height: '36px',
            borderRadius: '8px',
            border: 'none',
            backgroundColor: canSend ? theme.accent : theme.border,
            color: canSend ? theme.userBubbleText : theme.textSecondary,
            cursor: canSend ? 'pointer' : 'not-allowed',
            flexShrink: 0,
            outline: 'none',
            opacity: isLoading ? 0.6 : 1,
          }"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
        </button>
      </form>
    </div>
  </div>

  <!-- ═══════════════════════════════════════════════════════════════════════ -->
  <!-- FLOATING MODE                                                          -->
  <!-- ═══════════════════════════════════════════════════════════════════════ -->
  <template v-else>
    <!-- Toggle Button (FAB) -->
    <button
      type="button"
      class="syncagent-cc-toggle-btn"
      :style="{
        position: 'fixed',
        bottom: '20px',
        ...(position === 'bottom-right' ? { right: '20px' } : { left: '20px' }),
        width: '56px',
        height: '56px',
        borderRadius: '50%',
        backgroundColor: theme.accent,
        color: theme.userBubbleText,
        border: 'none',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
        zIndex: 9999,
        outline: 'none',
      }"
      :aria-label="isOpen ? 'Close chat' : 'Open chat'"
      :aria-expanded="isOpen"
      @click="togglePanel"
    >
      <!-- Close icon when open -->
      <svg
        v-if="isOpen"
        :style="{ width: '24px', height: '24px', transition: 'transform 0.2s ease', transform: 'rotate(90deg)' }"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
      >
        <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
      </svg>
      <!-- Chat icon when closed -->
      <svg
        v-else
        :style="{ width: '24px', height: '24px', transition: 'transform 0.2s ease' }"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
      >
        <path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
      </svg>
    </button>

    <!-- Floating Panel -->
    <div
      v-if="isOpen"
      :class="['syncagent-cc-panel', className]"
      :style="{
        position: 'fixed',
        bottom: '88px',
        ...(position === 'bottom-right' ? { right: '20px' } : { left: '20px' }),
        width: '380px',
        maxWidth: 'calc(100vw - 40px)',
        height: '520px',
        maxHeight: 'calc(100vh - 120px)',
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '12px',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.12), 0 2px 8px rgba(0, 0, 0, 0.08)',
        border: `1px solid ${theme.border}`,
        overflow: 'hidden',
        background: theme.background,
        zIndex: 9998,
        fontFamily: FONT_FAMILY,
        '--syncagent-focus-color': theme.accent,
      }"
      role="region"
      aria-label="Customer chat"
    >
      <!-- Header with close button -->
      <div
        class="syncagent-cc-header"
        :style="{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '16px 20px',
          background: theme.accent,
          borderRadius: '12px 12px 0 0',
          flexShrink: 0,
        }"
        aria-label="Chat header"
      >
        <div :style="{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, flex: 1 }">
          <h2 :style="{ fontSize: '15px', fontWeight: 700, color: theme.userBubbleText, margin: 0, lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }">{{ title }}</h2>
          <p :style="{ fontSize: '12.5px', fontWeight: 400, color: theme.userBubbleText, opacity: 0.85, margin: 0, lineHeight: 1.4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }">{{ subtitle }}</p>
        </div>
        <button
          type="button"
          :style="{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            border: 'none',
            background: 'rgba(255, 255, 255, 0.2)',
            color: theme.userBubbleText,
            cursor: 'pointer',
            fontSize: '16px',
            lineHeight: 1,
            flexShrink: 0,
            marginLeft: '12px',
            outline: 'none',
          }"
          aria-label="Close chat"
          @click="closePanel"
        >✕</button>
      </div>

      <!-- Guest Form (floating mode) -->
      <div
        v-if="!isIdentified"
        class="syncagent-cc-guest-form-container"
        :style="{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '24px', background: theme.background }"
      >
        <form
          novalidate
          aria-label="Guest identification form"
          :style="{ display: 'flex', flexDirection: 'column', gap: '16px' }"
          @submit.prevent="handleGuestSubmit"
        >
          <h3 :style="{ fontSize: '18px', fontWeight: 600, color: theme.text, margin: 0 }">{{ guestFormTitle }}</h3>
          <p :style="{ fontSize: '14px', color: theme.textSecondary, margin: 0 }">{{ guestFormSubtitle }}</p>

          <div :style="{ display: 'flex', flexDirection: 'column', gap: '4px' }">
            <label for="syncagent-guest-name-floating" :style="{ fontSize: '13px', fontWeight: 500, color: theme.text }">Name</label>
            <input
              id="syncagent-guest-name-floating"
              v-model="guestName"
              type="text"
              required
              :placeholder="guestFormNamePlaceholder"
              :aria-invalid="!!guestErrors.name"
              :aria-describedby="guestErrors.name ? 'syncagent-guest-name-error-floating' : undefined"
              :style="{ padding: '10px 14px', fontSize: '14px', color: theme.text, backgroundColor: theme.inputBackground, border: `1px solid ${guestErrors.name ? '#ef4444' : theme.inputBorder}`, borderRadius: '8px', outline: 'none' }"
            />
            <span v-if="guestErrors.name" id="syncagent-guest-name-error-floating" role="alert" :style="{ fontSize: '12px', color: '#ef4444' }">{{ guestErrors.name }}</span>
          </div>

          <div :style="{ display: 'flex', flexDirection: 'column', gap: '4px' }">
            <label for="syncagent-guest-email-floating" :style="{ fontSize: '13px', fontWeight: 500, color: theme.text }">Email</label>
            <input
              id="syncagent-guest-email-floating"
              v-model="guestEmail"
              type="email"
              required
              :placeholder="guestFormEmailPlaceholder"
              :aria-invalid="!!guestErrors.email"
              :aria-describedby="guestErrors.email ? 'syncagent-guest-email-error-floating' : undefined"
              :style="{ padding: '10px 14px', fontSize: '14px', color: theme.text, backgroundColor: theme.inputBackground, border: `1px solid ${guestErrors.email ? '#ef4444' : theme.inputBorder}`, borderRadius: '8px', outline: 'none' }"
            />
            <span v-if="guestErrors.email" id="syncagent-guest-email-error-floating" role="alert" :style="{ fontSize: '12px', color: '#ef4444' }">{{ guestErrors.email }}</span>
          </div>

          <div :style="{ display: 'flex', flexDirection: 'column', gap: '4px' }">
            <label for="syncagent-guest-phone-floating" :style="{ fontSize: '13px', fontWeight: 500, color: theme.text }">Phone</label>
            <input
              id="syncagent-guest-phone-floating"
              v-model="guestPhone"
              type="tel"
              :placeholder="guestFormPhonePlaceholder"
              :style="{ padding: '10px 14px', fontSize: '14px', color: theme.text, backgroundColor: theme.inputBackground, border: `1px solid ${theme.inputBorder}`, borderRadius: '8px', outline: 'none' }"
            />
          </div>

          <button
            type="submit"
            :style="{ padding: '12px', fontSize: '14px', fontWeight: 600, color: theme.userBubbleText, backgroundColor: theme.accent, border: 'none', borderRadius: '8px', cursor: 'pointer' }"
          >{{ guestFormSubmitText }}</button>
        </form>
      </div>

      <!-- Chat UI (floating mode) -->
      <div
        v-else
        ref="chatContainerRef"
        :style="{ flex: 1, display: 'flex', flexDirection: 'column', background: theme.background, overflow: 'hidden' }"
        data-testid="customer-chat-ui"
      >
        <!-- Message List -->
        <div
          ref="messageListRef"
          role="log"
          aria-live="polite"
          aria-label="Chat messages"
          aria-relevant="additions"
          :style="{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', background: theme.background }"
        >
          <!-- Welcome message -->
          <div
            v-if="effectiveWelcomeMessage"
            :style="{ padding: '12px 16px', borderRadius: '4px 16px 16px 16px', background: theme.assistantBubble, color: theme.assistantBubbleText, fontSize: '14px', lineHeight: 1.6, maxWidth: '85%', alignSelf: 'flex-start' }"
            aria-label="Welcome message"
          >{{ effectiveWelcomeMessage }}</div>

          <!-- Messages -->
          <template v-for="msg in displayMessages" :key="msg.id">
            <div
              v-if="msg.role === 'user'"
              :style="{ padding: '10px 16px', borderRadius: '16px 4px 16px 16px', background: theme.userBubble, color: theme.userBubbleText, fontSize: '14px', lineHeight: 1.6, maxWidth: '80%', alignSelf: 'flex-end', wordBreak: 'break-word' }"
            >{{ msg.content }}</div>
            <div
              v-else-if="msg.role === 'assistant'"
              :style="{ padding: '10px 16px', borderRadius: '4px 16px 16px 16px', background: theme.assistantBubble, color: theme.assistantBubbleText, fontSize: '14px', lineHeight: 1.6, maxWidth: '85%', alignSelf: 'flex-start', wordBreak: 'break-word' }"
            >{{ msg.content }}</div>
            <div
              v-else
              role="status"
              :style="{ padding: '8px 14px', borderRadius: '8px', background: darkMode ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.03)', border: `1px solid ${theme.border}`, color: theme.textSecondary, fontSize: '12.5px', lineHeight: 1.5, textAlign: 'center', alignSelf: 'center', maxWidth: '90%', fontStyle: 'italic' }"
            >
              <span v-if="msg.systemType === 'escalation'">🔄 </span>
              <span v-if="msg.systemType === 'resolution'">✓ </span>
              {{ msg.content }}
            </div>
          </template>

          <!-- Loading indicator -->
          <div
            v-if="isLoading"
            role="status"
            aria-label="Loading response"
            :style="{ display: 'flex', alignItems: 'center', gap: '4px', padding: '10px 16px', borderRadius: '4px 16px 16px 16px', background: theme.assistantBubble, alignSelf: 'flex-start', maxWidth: '80px' }"
          >
            <span class="syncagent-cc-dot syncagent-cc-dot-1" :style="{ width: '8px', height: '8px', borderRadius: '50%', background: theme.textSecondary }" />
            <span class="syncagent-cc-dot syncagent-cc-dot-2" :style="{ width: '8px', height: '8px', borderRadius: '50%', background: theme.textSecondary }" />
            <span class="syncagent-cc-dot syncagent-cc-dot-3" :style="{ width: '8px', height: '8px', borderRadius: '50%', background: theme.textSecondary }" />
          </div>
        </div>

        <!-- Satisfaction Rating (floating mode) -->
        <div v-if="isResolved" :style="{ padding: '8px 16px' }">
          <div
            role="group"
            aria-label="Rate your experience"
            :style="{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', padding: '16px', borderRadius: '12px', backgroundColor: theme.surface, border: `1px solid ${theme.border}` }"
          >
            <p :style="{ fontSize: '14px', fontWeight: 500, color: theme.text, margin: 0 }">
              {{ ratingSubmitted ? 'Rating submitted' : 'How was your experience?' }}
            </p>
            <div
              role="radiogroup"
              aria-label="Rating from 1 to 5 stars"
              :style="{ display: 'flex', gap: '4px', alignItems: 'center' }"
              @mouseleave="() => { if (!ratingSubmitted && !ratingSubmitting) hoveredStar = null; }"
            >
              <button
                v-for="(_, idx) in 5"
                :key="idx"
                type="button"
                role="radio"
                :aria-checked="selectedStar === idx + 1"
                :aria-label="`${idx + 1} star${idx + 1 > 1 ? 's' : ''}`"
                :tabindex="ratingSubmitted ? -1 : (selectedStar ? (selectedStar === idx + 1 ? 0 : -1) : (idx === 0 ? 0 : -1))"
                :disabled="ratingSubmitted"
                :style="{
                  background: 'none',
                  border: 'none',
                  padding: '4px',
                  cursor: ratingSubmitted || ratingSubmitting ? 'default' : 'pointer',
                  fontSize: '28px',
                  lineHeight: 1,
                  color: (hoveredStar !== null ? idx + 1 <= hoveredStar : idx + 1 <= (selectedStar || 0)) ? theme.accent : theme.border,
                  transition: 'color 0.15s ease, transform 0.15s ease',
                  transform: (hoveredStar !== null ? idx + 1 <= hoveredStar : idx + 1 <= (selectedStar || 0)) && !(ratingSubmitted || ratingSubmitting) ? 'scale(1.1)' : 'scale(1)',
                  opacity: (ratingSubmitted || ratingSubmitting) && !ratingSubmitted ? 0.6 : 1,
                  outline: 'none',
                  borderRadius: '4px',
                }"
                @mouseenter="() => { if (!ratingSubmitted && !ratingSubmitting) hoveredStar = idx + 1; }"
                @click="() => handleRateConversation(idx + 1)"
                @keydown="(e) => handleStarKeydown(e, idx)"
              >{{ (hoveredStar !== null ? idx + 1 <= hoveredStar : idx + 1 <= (selectedStar || 0)) ? '★' : '☆' }}</button>
            </div>
            <p v-if="ratingConfirmation && ratingSubmitted" role="status" aria-live="polite" :style="{ fontSize: '13px', fontWeight: 500, color: theme.textSecondary, margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }">
              <span aria-hidden="true">✓</span> {{ ratingConfirmation }}
            </p>
            <p v-if="ratingError && !ratingSubmitted" role="alert" :style="{ fontSize: '13px', fontWeight: 500, color: '#ef4444', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }">
              <span aria-hidden="true">⚠</span> {{ ratingError }}
              <button
                type="button"
                :style="{ background: 'none', border: 'none', color: theme.accent, cursor: 'pointer', fontSize: '13px', fontWeight: 600, padding: '2px 6px', borderRadius: '4px', textDecoration: 'underline', outline: 'none' }"
                aria-label="Retry rating submission"
                @click="() => { if (selectedStar !== null) handleRateConversation(selectedStar); }"
              >Retry</button>
            </p>
          </div>
        </div>

        <!-- Escalation Banner (floating mode) -->
        <div
          v-if="isEscalated && !isResolved"
          role="status"
          aria-live="polite"
          aria-label="Escalation status"
          :style="{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 16px',
            backgroundColor: darkMode ? `${theme.accent}1a` : `${theme.accent}12`,
            borderTop: `1px solid ${darkMode ? `${theme.accent}33` : `${theme.accent}28`}`,
            borderBottom: `1px solid ${darkMode ? `${theme.accent}33` : `${theme.accent}28`}`,
            fontSize: '13px',
            lineHeight: '1.4',
            color: theme.text,
          }"
        >
          <span :style="{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '24px', height: '24px', borderRadius: '50%', backgroundColor: theme.accent, flexShrink: 0 }" aria-hidden="true">
            <svg :style="{ width: '14px', height: '14px', color: theme.userBubbleText }" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </span>
          <span :style="{ fontWeight: 500, color: theme.textSecondary }">
            You are now connected with a <span :style="{ color: theme.accent, fontWeight: 600 }">human agent</span>. They will assist you shortly.
          </span>
        </div>

        <!-- Message Input (floating mode) -->
        <form
          role="form"
          aria-label="Message input"
          :style="{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '12px 16px',
            borderTop: `1px solid ${theme.border}`,
            background: theme.surface,
            borderRadius: '0 0 12px 12px',
            flexShrink: 0,
          }"
          @submit.prevent="handleSendMessage"
        >
          <input
            type="text"
            v-model="messageInput"
            :placeholder="placeholder"
            :disabled="isLoading"
            aria-label="Type your message"
            :aria-disabled="isLoading"
            :style="{
              flex: 1,
              padding: '10px 14px',
              fontSize: '14px',
              lineHeight: '1.5',
              color: theme.text,
              backgroundColor: theme.inputBackground,
              border: `1px solid ${theme.inputBorder}`,
              borderRadius: '8px',
              outline: 'none',
              minWidth: 0,
            }"
            @keydown="handleInputKeydown"
          />
          <button
            type="submit"
            :disabled="!canSend"
            aria-label="Send message"
            :aria-disabled="!canSend"
            :style="{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: canSend ? theme.accent : theme.border,
              color: canSend ? theme.userBubbleText : theme.textSecondary,
              cursor: canSend ? 'pointer' : 'not-allowed',
              flexShrink: 0,
              outline: 'none',
              opacity: isLoading ? 0.6 : 1,
            }"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </form>
      </div>
    </div>
  </template>
</template>

<style scoped>
/* ─── Accessibility: Focus Indicators ──────────────────────────────────────── */
/* Visible focus indicators: 2px outline with minimum 3:1 contrast ratio
   against adjacent colors. Uses the accent color which is guaranteed by the
   theme engine to have >= 3:1 contrast against the background. */

/* Generic focus indicator for all interactive elements within the component */
:deep(input:focus-visible),
:deep(button:focus-visible),
:deep(textarea:focus-visible),
:deep(select:focus-visible),
:deep([tabindex]:focus-visible) {
  outline: 2px solid var(--syncagent-focus-color, #6366f1);
  outline-offset: 2px;
}

/* Input fields get inset focus ring */
:deep(input[type="text"]:focus-visible),
:deep(input[type="email"]:focus-visible),
:deep(input[type="tel"]:focus-visible) {
  outline: 2px solid var(--syncagent-focus-color, #6366f1);
  outline-offset: -2px;
}

/* Rating star buttons */
:deep([role="radio"]:focus-visible) {
  outline: 2px solid var(--syncagent-focus-color, #6366f1);
  outline-offset: 2px;
  border-radius: 4px;
}

/* ─── Animations ───────────────────────────────────────────────────────────── */

@keyframes syncagent-dot-bounce {
  0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
  40% { transform: scale(1); opacity: 1; }
}

.syncagent-cc-dot {
  animation: syncagent-dot-bounce 1.4s infinite ease-in-out both;
}

.syncagent-cc-dot-1 {
  animation-delay: 0s;
}

.syncagent-cc-dot-2 {
  animation-delay: 0.16s;
}

.syncagent-cc-dot-3 {
  animation-delay: 0.32s;
}

.syncagent-cc-toggle-btn:hover {
  transform: scale(1.05);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2);
}

.syncagent-cc-toggle-btn:active {
  transform: scale(0.95);
}

.syncagent-cc-toggle-btn:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

.syncagent-cc-panel {
  animation: syncagent-panel-slide-in 0.2s ease-out;
}

@keyframes syncagent-panel-slide-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* ─── Reduced Motion ───────────────────────────────────────────────────────── */

@media (prefers-reduced-motion: reduce) {
  .syncagent-cc-dot {
    animation: none;
    opacity: 0.7;
  }

  .syncagent-cc-panel {
    animation: none;
  }

  .syncagent-cc-toggle-btn:hover {
    transform: none;
  }

  .syncagent-cc-toggle-btn:active {
    transform: none;
  }
}

/* ─── Screen Reader Only ───────────────────────────────────────────────────── */
/* Visually hidden but accessible to screen readers */

.syncagent-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border-width: 0;
}
</style>
