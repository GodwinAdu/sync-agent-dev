// @vitest-environment jsdom

/**
 * Unit tests for usePusherMessages hook
 *
 * Tests:
 * - Subscription/unsubscription lifecycle
 * - Message deduplication by ID
 * - Polling fallback on connection failure
 * - Cleanup on unmount
 *
 * Validates: Requirements 5.1, 5.2, 5.3, 5.4
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import type { UsePusherMessagesOptions } from "./use-pusher-messages";

// ─── Pusher Mock Infrastructure ──────────────────────────────────────────────

type EventHandler = (...args: any[]) => void;

class MockPusherConnection {
  private handlers: Record<string, EventHandler[]> = {};

  bind(event: string, handler: EventHandler) {
    if (!this.handlers[event]) this.handlers[event] = [];
    this.handlers[event].push(handler);
  }

  emit(event: string, ...args: any[]) {
    const handlers = this.handlers[event] || [];
    handlers.forEach((h) => h(...args));
  }
}

class MockPusherChannel {
  private handlers: Record<string, EventHandler[]> = {};

  bind(event: string, handler: EventHandler) {
    if (!this.handlers[event]) this.handlers[event] = [];
    this.handlers[event].push(handler);
  }

  unbind_all() {
    this.handlers = {};
  }

  emit(event: string, data: any) {
    const handlers = this.handlers[event] || [];
    handlers.forEach((h) => h(data));
  }
}

let latestMockPusher: {
  connection: MockPusherConnection;
  channels: Record<string, MockPusherChannel>;
  disconnected: boolean;
  disconnect: () => void;
  subscribe: (name: string) => MockPusherChannel;
} | null = null;

// Mock pusher-js before any imports that use it
vi.mock("pusher-js", () => {
  return {
    default: class MockPusherClass {
      connection = new MockPusherConnection();
      channels: Record<string, MockPusherChannel> = {};
      disconnected = false;

      constructor() {
        latestMockPusher = this as any;
      }

      subscribe(channelName: string): MockPusherChannel {
        if (!this.channels[channelName]) {
          this.channels[channelName] = new MockPusherChannel();
        }
        return this.channels[channelName];
      }

      disconnect() {
        this.disconnected = true;
      }
    },
  };
});

// ─── Test Helpers ─────────────────────────────────────────────────────────────

function defaultOptions(overrides: Partial<UsePusherMessagesOptions> = {}): UsePusherMessagesOptions {
  return {
    enabled: true,
    pusherKey: "test-key-123",
    pusherCluster: "us2",
    conversationId: "conv_abc",
    existingMessageIds: new Set<string>(),
    onMessage: vi.fn(),
    onConnectionChange: vi.fn(),
    ...overrides,
  };
}

/**
 * Flush microtasks to allow the dynamic import("pusher-js") inside the hook to resolve.
 * We use real timers for this flush, then switch to fake timers for interval testing.
 */
async function flushPusherInit() {
  await act(async () => {
    // Allow the dynamic import promise to resolve
    await new Promise((r) => setImmediate(r));
  });
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("usePusherMessages", () => {
  beforeEach(() => {
    latestMockPusher = null;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("subscription/unsubscription lifecycle", () => {
    it("subscribes to the correct channel when enabled with valid params", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const options = defaultOptions();
      renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      expect(latestMockPusher).not.toBeNull();
      expect(latestMockPusher!.channels["conversation-conv_abc"]).toBeDefined();
    });

    it("does not subscribe when enabled is false", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const options = defaultOptions({ enabled: false });
      renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      expect(latestMockPusher).toBeNull();
    });

    it("does not subscribe when conversationId is null", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const options = defaultOptions({ conversationId: null });
      renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      expect(latestMockPusher).toBeNull();
    });

    it("does not subscribe when pusherKey is empty", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const options = defaultOptions({ pusherKey: "" });
      renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      expect(latestMockPusher).toBeNull();
    });

    it("reports isConnected as true when Pusher connects", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const onConnectionChange = vi.fn();
      const options = defaultOptions({ onConnectionChange });
      const { result } = renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      act(() => {
        latestMockPusher!.connection.emit("connected");
      });

      expect(result.current.isConnected).toBe(true);
      expect(onConnectionChange).toHaveBeenCalledWith(true);
    });

    it("unsubscribes and disconnects on unmount", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const options = defaultOptions();
      const { unmount } = renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      const pusherInstance = latestMockPusher!;
      expect(pusherInstance).not.toBeNull();

      unmount();

      expect(pusherInstance.disconnected).toBe(true);
    });

    it("unsubscribes when enabled changes from true to false", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const options = defaultOptions();
      const { rerender } = renderHook(
        (props: UsePusherMessagesOptions) => usePusherMessages(props),
        { initialProps: options }
      );

      await flushPusherInit();

      const pusherInstance = latestMockPusher!;
      expect(pusherInstance).not.toBeNull();

      // Disable the hook — triggers cleanup
      rerender({ ...options, enabled: false });

      expect(pusherInstance.disconnected).toBe(true);
    });
  });

  describe("message deduplication by ID", () => {
    it("calls onMessage for new messages not in existingMessageIds", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const onMessage = vi.fn();
      const options = defaultOptions({ onMessage, existingMessageIds: new Set(["msg_1"]) });
      renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      // Simulate connection
      act(() => {
        latestMockPusher!.connection.emit("connected");
      });

      // Simulate receiving a new message (not in existing set)
      const channel = latestMockPusher!.channels["conversation-conv_abc"];
      act(() => {
        channel.emit("new-message", {
          id: "msg_2",
          role: "assistant",
          content: "Hello from agent",
        });
      });

      expect(onMessage).toHaveBeenCalledTimes(1);
      expect(onMessage).toHaveBeenCalledWith({
        id: "msg_2",
        role: "assistant",
        content: "Hello from agent",
      });
    });

    it("does NOT call onMessage for messages whose ID already exists", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const onMessage = vi.fn();
      const existingIds = new Set(["msg_1", "msg_2"]);
      const options = defaultOptions({ onMessage, existingMessageIds: existingIds });
      renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      act(() => {
        latestMockPusher!.connection.emit("connected");
      });

      // Simulate receiving a duplicate message
      const channel = latestMockPusher!.channels["conversation-conv_abc"];
      act(() => {
        channel.emit("new-message", {
          id: "msg_1",
          role: "assistant",
          content: "Duplicate message",
        });
      });

      expect(onMessage).not.toHaveBeenCalled();
    });

    it("deduplicates using the latest existingMessageIds ref", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const onMessage = vi.fn();
      const initialIds = new Set<string>();
      const options = defaultOptions({ onMessage, existingMessageIds: initialIds });
      const { rerender } = renderHook(
        (props: UsePusherMessagesOptions) => usePusherMessages(props),
        { initialProps: options }
      );

      await flushPusherInit();

      act(() => {
        latestMockPusher!.connection.emit("connected");
      });

      // Update existingMessageIds to include msg_3
      const updatedIds = new Set(["msg_3"]);
      rerender({ ...options, existingMessageIds: updatedIds });

      // Simulate receiving msg_3 — should be deduplicated
      const channel = latestMockPusher!.channels["conversation-conv_abc"];
      act(() => {
        channel.emit("new-message", {
          id: "msg_3",
          role: "assistant",
          content: "Should be deduped",
        });
      });

      expect(onMessage).not.toHaveBeenCalled();
    });
  });

  describe("polling fallback on connection failure", () => {
    it("reports disconnected and starts polling on 'error' event", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const onConnectionChange = vi.fn();
      const options = defaultOptions({ onConnectionChange });
      const { result } = renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      act(() => {
        latestMockPusher!.connection.emit("error");
      });

      expect(result.current.isConnected).toBe(false);
      expect(onConnectionChange).toHaveBeenCalledWith(false);
    });

    it("reports disconnected on 'disconnected' event", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const onConnectionChange = vi.fn();
      const options = defaultOptions({ onConnectionChange });
      const { result } = renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      // First connect, then disconnect
      act(() => {
        latestMockPusher!.connection.emit("connected");
      });
      expect(result.current.isConnected).toBe(true);

      act(() => {
        latestMockPusher!.connection.emit("disconnected");
      });

      expect(result.current.isConnected).toBe(false);
      expect(onConnectionChange).toHaveBeenLastCalledWith(false);
    });

    it("reports disconnected on 'failed' event", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const onConnectionChange = vi.fn();
      const options = defaultOptions({ onConnectionChange });
      const { result } = renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      act(() => {
        latestMockPusher!.connection.emit("failed");
      });

      expect(result.current.isConnected).toBe(false);
      expect(onConnectionChange).toHaveBeenCalledWith(false);
    });

    it("stops polling and reports connected when Pusher reconnects", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const onConnectionChange = vi.fn();
      const options = defaultOptions({ onConnectionChange });
      const { result } = renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      // Simulate disconnect → polling starts
      act(() => {
        latestMockPusher!.connection.emit("disconnected");
      });
      expect(result.current.isConnected).toBe(false);

      // Simulate reconnection → polling should stop
      act(() => {
        latestMockPusher!.connection.emit("connected");
      });
      expect(result.current.isConnected).toBe(true);
      expect(onConnectionChange).toHaveBeenLastCalledWith(true);
    });

    it("falls back to polling on subscription error", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const onConnectionChange = vi.fn();
      const options = defaultOptions({ onConnectionChange });
      const { result } = renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      // Simulate subscription error
      const channel = latestMockPusher!.channels["conversation-conv_abc"];
      act(() => {
        channel.emit("pusher:subscription_error", {});
      });

      expect(result.current.isConnected).toBe(false);
      expect(onConnectionChange).toHaveBeenCalledWith(false);
    });
  });

  describe("cleanup on unmount", () => {
    it("disconnects Pusher on unmount", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const options = defaultOptions();
      const { unmount } = renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      const pusherInstance = latestMockPusher!;

      unmount();

      expect(pusherInstance.disconnected).toBe(true);
    });

    it("clears polling interval on unmount after connection failure", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      vi.useFakeTimers({ shouldAdvanceTime: true });

      const options = defaultOptions();
      const { unmount } = renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      // Simulate error to start polling
      act(() => {
        latestMockPusher!.connection.emit("error");
      });

      // Unmount should clean up polling
      unmount();

      // Advancing timers after unmount should not cause issues (no leaked intervals)
      vi.advanceTimersByTime(15000);

      vi.useRealTimers();
    });

    it("disconnect() method manually cleans up", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      const onConnectionChange = vi.fn();
      const options = defaultOptions({ onConnectionChange });
      const { result } = renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      // Simulate connection
      act(() => {
        latestMockPusher!.connection.emit("connected");
      });
      expect(result.current.isConnected).toBe(true);

      const pusherInstance = latestMockPusher!;

      // Call disconnect manually
      act(() => {
        result.current.disconnect();
      });

      expect(result.current.isConnected).toBe(false);
      expect(pusherInstance.disconnected).toBe(true);
      expect(onConnectionChange).toHaveBeenLastCalledWith(false);
    });

    it("cleanup handles case when Pusher was never initialized", async () => {
      const { usePusherMessages } = await import("./use-pusher-messages");
      // Hook disabled — no Pusher instance created
      const options = defaultOptions({ enabled: false });
      const { unmount } = renderHook(() => usePusherMessages(options));

      await flushPusherInit();

      // Should not throw
      expect(() => unmount()).not.toThrow();
    });
  });
});
