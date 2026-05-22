import { Injectable, OnDestroy, signal } from "@angular/core";
import { Subject } from "rxjs";
import type { Message } from "@syncagent/js";

/**
 * Message type received from Pusher channel — extends Message with a required `id` field.
 */
export interface PusherMessage extends Message {
  id: string;
  timestamp?: string;
}

/** Polling interval in milliseconds when Pusher is disconnected */
const POLLING_INTERVAL_MS = 5000;

/**
 * Internal Angular service managing Pusher subscription for real-time human agent messages.
 * Falls back to polling when Pusher connection fails.
 *
 * @internal Not exported from the package barrel — used by SyncAgentCustomerChatComponent.
 */
@Injectable()
export class PusherService implements OnDestroy {
  private pusher: any = null;
  private channel: any = null;
  private pollingInterval: ReturnType<typeof setInterval> | null = null;
  private existingIds = new Set<string>();
  private cancelled = false;

  /** Whether Pusher is currently connected */
  readonly isConnected = signal(false);

  /** Emits new (deduplicated) messages received via Pusher */
  readonly newMessage$ = new Subject<PusherMessage>();

  /**
   * Connect to a Pusher channel for real-time messages.
   *
   * @param pusherKey - Pusher app key
   * @param cluster - Pusher cluster (e.g. "us2")
   * @param conversationId - The conversation channel to subscribe to
   * @param existingIds - Set of existing message IDs for deduplication
   */
  connect(pusherKey: string, cluster: string, conversationId: string, existingIds: Set<string>): void {
    // Disconnect any existing connection first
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
  disconnect(): void {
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

  ngOnDestroy(): void {
    this.disconnect();
    this.newMessage$.complete();
  }

  /**
   * Update the set of existing message IDs for deduplication.
   * Call this when new messages arrive from other sources (e.g. API responses).
   */
  updateExistingIds(ids: Set<string>): void {
    this.existingIds = new Set(ids);
  }

  private startPolling(): void {
    if (this.pollingInterval !== null) return;

    this.pollingInterval = setInterval(() => {
      // Polling mode — the parent component handles the actual API call.
      // We signal via isConnected(false) that we're in polling/fallback mode.
    }, POLLING_INTERVAL_MS);
  }

  private stopPolling(): void {
    if (this.pollingInterval !== null) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
  }

  private async initPusher(pusherKey: string, cluster: string, channelName: string): Promise<void> {
    try {
      // Dynamic import to keep pusher-js optional
      const PusherModule = await import("pusher-js");
      const Pusher = (PusherModule as any).default || PusherModule;

      if (this.cancelled) return;

      const pusher = new Pusher(pusherKey, { cluster });
      this.pusher = pusher;

      // Track connection state changes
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

      // Subscribe to the conversation channel
      const channel = pusher.subscribe(channelName);
      this.channel = channel;

      // Listen for new messages on the channel
      channel.bind("new-message", (data: PusherMessage) => {
        if (this.cancelled) return;

        // Deduplicate: skip if message ID already exists
        if (data.id && this.existingIds.has(data.id)) {
          return;
        }

        // Add to existing IDs to prevent future duplicates
        this.existingIds.add(data.id);

        this.newMessage$.next(data);
      });

      channel.bind("pusher:subscription_error", () => {
        if (this.cancelled) return;
        this.isConnected.set(false);
        this.startPolling();
      });
    } catch {
      // If Pusher fails to load or initialize, fall back to polling
      if (this.cancelled) return;
      this.isConnected.set(false);
      this.startPolling();
    }
  }
}
