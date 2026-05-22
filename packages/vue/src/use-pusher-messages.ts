import { ref, watch, onUnmounted, type Ref } from "vue";
import type { Message } from "@syncagent/js";

/**
 * Message type received from Pusher channel — extends Message with a required `id` field.
 */
export interface PusherMessage extends Message {
  id: string;
  timestamp?: string;
}

export interface UsePusherMessagesOptions {
  /** Whether the composable should be active (typically: isEscalated && !!pusherKey) */
  enabled: Ref<boolean>;
  /** Pusher app key */
  pusherKey: string;
  /** Pusher cluster (default: "us2") */
  pusherCluster: string;
  /** The conversation channel to subscribe to */
  conversationId: Ref<string | null>;
  /** Set of existing message IDs for deduplication */
  existingMessageIds: Ref<Set<string>>;
  /** Called when a new (non-duplicate) message arrives */
  onMessage: (message: PusherMessage) => void;
  /** Called when connection status changes */
  onConnectionChange?: (connected: boolean) => void;
}

export interface UsePusherMessagesReturn {
  /** Whether Pusher is currently connected */
  isConnected: Ref<boolean>;
  /** Manually disconnect from Pusher */
  disconnect: () => void;
}

/** Polling interval in milliseconds when Pusher is disconnected */
const POLLING_INTERVAL_MS = 5000;

/**
 * Internal composable managing Pusher subscription for real-time human agent messages.
 * Falls back to polling when Pusher connection fails.
 *
 * @internal Not exported from the package — used by SyncAgentCustomerChat component.
 */
export function usePusherMessages(options: UsePusherMessagesOptions): UsePusherMessagesReturn {
  const {
    enabled,
    pusherKey,
    pusherCluster,
    conversationId,
    existingMessageIds,
    onMessage,
    onConnectionChange,
  } = options;

  const isConnected = ref(false);

  // Internal state for Pusher instance and channel
  let pusherInstance: any = null;
  let channelInstance: any = null;
  let pollingInterval: ReturnType<typeof setInterval> | null = null;
  let cancelled = false;

  function stopPolling() {
    if (pollingInterval !== null) {
      clearInterval(pollingInterval);
      pollingInterval = null;
    }
  }

  function startPolling() {
    if (pollingInterval !== null) return;

    pollingInterval = setInterval(() => {
      // Polling mode — the parent component handles the actual API call.
      // We signal via onConnectionChange(false) that we're in polling mode.
    }, POLLING_INTERVAL_MS);
  }

  function disconnect() {
    stopPolling();
    if (channelInstance) {
      channelInstance.unbind_all();
      channelInstance = null;
    }
    if (pusherInstance) {
      pusherInstance.disconnect();
      pusherInstance = null;
    }
    isConnected.value = false;
    onConnectionChange?.(false);
  }

  async function initPusher(convId: string) {
    cancelled = false;
    const channelName = `conversation-${convId}`;

    try {
      // Dynamic import to keep pusher-js optional
      const PusherModule = await import("pusher-js");
      const Pusher = (PusherModule as any).default || PusherModule;

      if (cancelled) return;

      const pusher = new Pusher(pusherKey, {
        cluster: pusherCluster,
      });

      pusherInstance = pusher;

      // Track connection state changes
      pusher.connection.bind("connected", () => {
        if (cancelled) return;
        isConnected.value = true;
        onConnectionChange?.(true);
        // Stop polling when Pusher reconnects
        stopPolling();
      });

      pusher.connection.bind("disconnected", () => {
        if (cancelled) return;
        isConnected.value = false;
        onConnectionChange?.(false);
        startPolling();
      });

      pusher.connection.bind("error", () => {
        if (cancelled) return;
        isConnected.value = false;
        onConnectionChange?.(false);
        startPolling();
      });

      pusher.connection.bind("failed", () => {
        if (cancelled) return;
        isConnected.value = false;
        onConnectionChange?.(false);
        startPolling();
      });

      // Subscribe to the conversation channel
      const channel = pusher.subscribe(channelName);
      channelInstance = channel;

      // Listen for new messages on the channel
      channel.bind("new-message", (data: PusherMessage) => {
        if (cancelled) return;

        // Deduplicate: skip if message ID already exists
        if (data.id && existingMessageIds.value.has(data.id)) {
          return;
        }

        onMessage(data);
      });

      channel.bind("pusher:subscription_error", () => {
        if (cancelled) return;
        isConnected.value = false;
        onConnectionChange?.(false);
        startPolling();
      });
    } catch {
      // If Pusher fails to load or initialize, fall back to polling
      if (cancelled) return;
      isConnected.value = false;
      onConnectionChange?.(false);
      startPolling();
    }
  }

  // Watch for changes in enabled state and conversationId to connect/disconnect
  watch(
    [enabled, conversationId],
    ([isEnabled, convId], [prevEnabled]) => {
      // Disconnect if no longer enabled or missing conversationId
      if (!isEnabled || !convId || !pusherKey) {
        if (prevEnabled) {
          disconnect();
        }
        return;
      }

      // Connect when enabled with a valid conversationId
      if (isEnabled && convId && pusherKey) {
        // Disconnect any existing connection first
        disconnect();
        initPusher(convId);
      }
    },
    { immediate: true }
  );

  // Cleanup on component unmount
  onUnmounted(() => {
    cancelled = true;
    disconnect();
  });

  return {
    isConnected,
    disconnect,
  };
}
