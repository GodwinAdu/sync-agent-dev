// @vitest-environment jsdom

/**
 * Unit tests for React useDualChat() hook
 *
 * Tests:
 * - useDualChat() returns an object with `db` and `support` keys
 * - useDualChat() throws when called outside <SyncAgentProvider>
 * - db.sendMessage does not affect support state and vice versa
 *
 * Validates: Requirements 3.2, 3.3, 3.5
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderHook, act } from "@testing-library/react";
import { useDualChat } from "./use-dual-chat";
import { SyncAgentProvider } from "./provider";

// Mock fetch globally to prevent real network calls
const mockFetch = vi.fn();

beforeEach(() => {
  mockFetch.mockReset();
  vi.stubGlobal("fetch", mockFetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * Helper: creates a wrapper component with SyncAgentProvider configured for dual mode
 */
function createWrapper(configOverrides = {}) {
  const config = {
    apiKey: "sa_test_key_123",
    toolsOnly: true,
    externalUserId: "user_ext_001",
    ...configOverrides,
  };

  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <SyncAgentProvider config={config}>
        {children}
      </SyncAgentProvider>
    );
  };
}

describe("useDualChat() hook", () => {
  describe("return shape", () => {
    it("returns an object with `db` and `support` keys", () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useDualChat(), { wrapper });

      expect(result.current).toHaveProperty("db");
      expect(result.current).toHaveProperty("support");
    });

    it("db contains expected state and methods from useSyncAgent", () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useDualChat(), { wrapper });

      const { db } = result.current;
      expect(db).toHaveProperty("messages");
      expect(db).toHaveProperty("isLoading");
      expect(db).toHaveProperty("error");
      expect(db).toHaveProperty("status");
      expect(db).toHaveProperty("lastData");
      expect(db).toHaveProperty("sendMessage");
      expect(db).toHaveProperty("stop");
      expect(db).toHaveProperty("reset");
      expect(typeof db.sendMessage).toBe("function");
      expect(typeof db.stop).toBe("function");
      expect(typeof db.reset).toBe("function");
    });

    it("support contains expected state and methods from useCustomerChat", () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useDualChat(), { wrapper });

      const { support } = result.current;
      expect(support).toHaveProperty("messages");
      expect(support).toHaveProperty("conversationId");
      expect(support).toHaveProperty("isLoading");
      expect(support).toHaveProperty("isEscalated");
      expect(support).toHaveProperty("isResolved");
      expect(support).toHaveProperty("error");
      expect(support).toHaveProperty("welcomeMessage");
      expect(support).toHaveProperty("sendMessage");
      expect(support).toHaveProperty("rateConversation");
      expect(support).toHaveProperty("reset");
      expect(typeof support.sendMessage).toBe("function");
      expect(typeof support.rateConversation).toBe("function");
      expect(typeof support.reset).toBe("function");
    });
  });

  describe("provider requirement", () => {
    it("throws when called outside <SyncAgentProvider>", () => {
      // renderHook without a wrapper that provides SyncAgentProvider
      expect(() => {
        renderHook(() => useDualChat());
      }).toThrow("useDualChat must be used within a <SyncAgentProvider>");
    });
  });

  describe("mode state isolation", () => {
    it("db.sendMessage does not affect support state", async () => {
      // Mock fetch to return a valid streaming response for db chat
      mockFetch.mockResolvedValueOnce(
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(
                new TextEncoder().encode(
                  'data: {"type":"token","content":"Hello"}\n\ndata: {"type":"complete","content":"Hello from DB"}\n\n'
                )
              );
              controller.close();
            },
          }),
          { status: 200, headers: { "Content-Type": "text/event-stream" } }
        )
      );

      const wrapper = createWrapper();
      const { result } = renderHook(() => useDualChat(), { wrapper });

      // Capture initial support state
      const initialSupportMessages = result.current.support.messages;
      const initialSupportConversationId = result.current.support.conversationId;
      const initialSupportIsEscalated = result.current.support.isEscalated;
      const initialSupportIsResolved = result.current.support.isResolved;

      // Send a message via db mode
      await act(async () => {
        await result.current.db.sendMessage("What tables exist?");
      });

      // Support state should remain unchanged
      expect(result.current.support.conversationId).toBe(initialSupportConversationId);
      expect(result.current.support.isEscalated).toBe(initialSupportIsEscalated);
      expect(result.current.support.isResolved).toBe(initialSupportIsResolved);
      // Support messages should still be empty (no cross-contamination)
      expect(result.current.support.messages).toEqual(initialSupportMessages);
    });

    it("support.sendMessage does not affect db state", async () => {
      // Mock fetch to return a valid customer chat response
      mockFetch.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            conversationId: "conv_123",
            response: "How can I help you?",
            escalated: false,
            resolved: false,
            flowActive: true,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

      const wrapper = createWrapper();
      const { result } = renderHook(() => useDualChat(), { wrapper });

      // Capture initial db state
      const initialDbMessages = result.current.db.messages;
      const initialDbStatus = result.current.db.status;
      const initialDbLastData = result.current.db.lastData;

      // Send a message via support mode
      await act(async () => {
        await result.current.support.sendMessage("I need help");
      });

      // DB state should remain unchanged
      expect(result.current.db.status).toBe(initialDbStatus);
      expect(result.current.db.lastData).toBe(initialDbLastData);
      // DB messages should still be empty (no cross-contamination)
      expect(result.current.db.messages).toEqual(initialDbMessages);
    });
  });
});
