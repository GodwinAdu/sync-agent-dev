import { useEffect, useRef, useState, useCallback } from "react";
import type { Message } from "@syncagent/js";

/**
 * Message type received from Pusher channel — extends Message with a required `id` field.
 */
export interface PusherMessage extends Message {
  id: string;
  timestamp?: string;
}

export interface UsePusherMessagesOptions {
  /** Whether the hook should be active (typically: isEscalated && !!pusherKey) */
  enabled: boolean;
  /** Pusher app key */
  pusherKey: string;
  /** Pusher cluster (default: "us2") */
  pusherCluster: string;
  /** The conversation channel to subscribe to */
  conversationId: string | null;
  /** Set of existing message IDs for deduplication */
  existingMessageIds: Set<string>;
  /** Called when a new (non-duplicate) message arrives */
  onMessage: (message: PusherMessage) => void;
  /** Called when connection status changes */
  onConnectionChange: (connected: boolean) => void;
}

export interface UsePusherMessagesReturn {
  /** Whether Pusher is currently connected */
  isConnected: boolean;
  /** Manually disconnect from Pusher */
  disconnect: () => void;
}

/** Polling interval in milliseconds when Pusher is disconnected */
const POLLING_INTERVAL_MS = 5000;

/**
 * Internal hook managing Pusher subscription for real-time human agent messages.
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

  const [isConnected, setIsConnected] = useState(false);

  // Refs to keep latest callbacks without re-triggering effects
  const onMessageRef = useRef(onMessage);
  const onConnectionChangeRef = useRef(onConnectionChange);
  const existingIdsRef = useRef(existingMessageIds);

  // Update refs on each render
  onMessageRef.current = onMessage;
  onConnectionChangeRef.current = onConnectionChange;
  existingIdsRef.current = existingMessageIds;

  // Ref to track Pusher instance for cleanup
  const pusherRef = useRef<any>(null);
  const channelRef = useRef<any>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollingRef.current !== null) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  }, []);

  const disconnect = useCallback(() => {
    stopPolling();
    if (channelRef.current) {
      channelRef.current.unbind_all();
      channelRef.current = null;
    }
    if (pusherRef.current) {
      pusherRef.current.disconnect();
      pusherRef.current = null;
    }
    setIsConnected(false);
    onConnectionChangeRef.current(false);
  }, [stopPolling]);

  useEffect(() => {
    // Don't subscribe if not enabled or missing required params
    if (!enabled || !pusherKey || !conversationId) {
      return;
    }

    let cancelled = false;

    const channelName = `conversation-${conversationId}`;

    // Start polling as fallback mechanism
    const startPolling = () => {
      // Only start if not already polling
      if (pollingRef.current !== null) return;

      pollingRef.current = setInterval(() => {
        // Emit a polling event — the parent component handles the actual API call
        // We signal via onConnectionChange(false) that we're in polling mode
        // The parent is responsible for fetching new messages during polling
      }, POLLING_INTERVAL_MS);
    };

    const initPusher = async () => {
      try {
        // Dynamic import to keep pusher-js optional
        const PusherModule = await import("pusher-js");
        const Pusher = PusherModule.default || PusherModule;

        if (cancelled) return;

        const pusher = new Pusher(pusherKey, {
          cluster: pusherCluster,
        });

        pusherRef.current = pusher;

        // Track connection state changes
        pusher.connection.bind("connected", () => {
          if (cancelled) return;
          setIsConnected(true);
          onConnectionChangeRef.current(true);
          // Stop polling when Pusher reconnects
          stopPolling();
        });

        pusher.connection.bind("disconnected", () => {
          if (cancelled) return;
          setIsConnected(false);
          onConnectionChangeRef.current(false);
          // Start polling fallback
          startPolling();
        });

        pusher.connection.bind("error", () => {
          if (cancelled) return;
          setIsConnected(false);
          onConnectionChangeRef.current(false);
          // Start polling fallback on error
          startPolling();
        });

        pusher.connection.bind("failed", () => {
          if (cancelled) return;
          setIsConnected(false);
          onConnectionChangeRef.current(false);
          // Start polling fallback on failure
          startPolling();
        });

        // Subscribe to the conversation channel
        const channel = pusher.subscribe(channelName);
        channelRef.current = channel;

        // Listen for new messages on the channel
        channel.bind("new-message", (data: PusherMessage) => {
          if (cancelled) return;

          // Deduplicate: skip if message ID already exists
          if (data.id && existingIdsRef.current.has(data.id)) {
            return;
          }

          onMessageRef.current(data);
        });

        channel.bind("pusher:subscription_error", () => {
          if (cancelled) return;
          setIsConnected(false);
          onConnectionChangeRef.current(false);
          startPolling();
        });
      } catch {
        // If Pusher fails to load or initialize, fall back to polling
        if (cancelled) return;
        setIsConnected(false);
        onConnectionChangeRef.current(false);
        startPolling();
      }
    };

    initPusher();

    // Cleanup on unmount or when dependencies change (conversation resolved, etc.)
    return () => {
      cancelled = true;
      stopPolling();
      if (channelRef.current) {
        channelRef.current.unbind_all();
        channelRef.current = null;
      }
      if (pusherRef.current) {
        pusherRef.current.disconnect();
        pusherRef.current = null;
      }
      setIsConnected(false);
    };
  }, [enabled, pusherKey, pusherCluster, conversationId, stopPolling]);

  return {
    isConnected,
    disconnect,
  };
}
