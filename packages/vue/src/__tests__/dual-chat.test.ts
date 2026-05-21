/**
 * Unit tests for Vue useDualChat() composable
 *
 * Tests:
 * - Returns reactive `db` and `support` objects
 * - Throws with null/undefined client
 * - Calling sendMessage on one mode does not modify the other mode's state
 *
 * Validates: Requirements 4.2, 4.3, 4.4
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { useDualChat } from "../dual-chat";
import type { DualClient } from "@syncagent/js";
import { SyncAgentClient } from "@syncagent/js";
import { isRef } from "vue";

/**
 * Creates a mock DualClient with two separate SyncAgentClient instances
 * using toolsOnly: true to avoid connectionString validation.
 */
function createMockDualClient(): DualClient {
  const db = new SyncAgentClient({
    apiKey: "sa_test_db_key",
    toolsOnly: true,
  });

  const support = new SyncAgentClient({
    apiKey: "sa_test_support_key",
    toolsOnly: true,
    customerMode: true,
    externalUserId: "user_123",
  });

  return { db, support };
}

describe("Vue useDualChat() composable", () => {
  describe("returns reactive db and support objects", () => {
    it("should return an object with db and support keys", () => {
      const client = createMockDualClient();
      const result = useDualChat({ client });

      expect(result).toHaveProperty("db");
      expect(result).toHaveProperty("support");
    });

    it("db should have reactive messages, isLoading, error, status, lastData refs", () => {
      const client = createMockDualClient();
      const { db } = useDualChat({ client });

      expect(isRef(db.messages)).toBe(true);
      expect(isRef(db.isLoading)).toBe(true);
      expect(isRef(db.error)).toBe(true);
      expect(isRef(db.status)).toBe(true);
      expect(isRef(db.lastData)).toBe(true);
    });

    it("db should have sendMessage, stop, and reset functions", () => {
      const client = createMockDualClient();
      const { db } = useDualChat({ client });

      expect(typeof db.sendMessage).toBe("function");
      expect(typeof db.stop).toBe("function");
      expect(typeof db.reset).toBe("function");
    });

    it("support should have reactive messages, conversationId, isLoading, isEscalated, isResolved, error, welcomeMessage refs", () => {
      const client = createMockDualClient();
      const { support } = useDualChat({ client });

      expect(isRef(support.messages)).toBe(true);
      expect(isRef(support.conversationId)).toBe(true);
      expect(isRef(support.isLoading)).toBe(true);
      expect(isRef(support.isEscalated)).toBe(true);
      expect(isRef(support.isResolved)).toBe(true);
      expect(isRef(support.error)).toBe(true);
      expect(isRef(support.welcomeMessage)).toBe(true);
    });

    it("support should have sendMessage, rateConversation, and reset functions", () => {
      const client = createMockDualClient();
      const { support } = useDualChat({ client });

      expect(typeof support.sendMessage).toBe("function");
      expect(typeof support.rateConversation).toBe("function");
      expect(typeof support.reset).toBe("function");
    });

    it("db and support should have correct initial state values", () => {
      const client = createMockDualClient();
      const { db, support } = useDualChat({ client });

      // DB initial state
      expect(db.messages.value).toEqual([]);
      expect(db.isLoading.value).toBe(false);
      expect(db.error.value).toBeNull();
      expect(db.status.value).toBeNull();
      expect(db.lastData.value).toBeNull();

      // Support initial state
      expect(support.messages.value).toEqual([]);
      expect(support.conversationId.value).toBeNull();
      expect(support.isLoading.value).toBe(false);
      expect(support.isEscalated.value).toBe(false);
      expect(support.isResolved.value).toBe(false);
      expect(support.error.value).toBeNull();
      expect(support.welcomeMessage.value).toBeNull();
    });
  });

  describe("throws with null/undefined client", () => {
    it("should throw when client is null", () => {
      expect(() => {
        useDualChat({ client: null as any });
      }).toThrow("useDualChat: a valid DualClient instance is required");
    });

    it("should throw when client is undefined", () => {
      expect(() => {
        useDualChat({ client: undefined as any });
      }).toThrow("useDualChat: a valid DualClient instance is required");
    });
  });

  describe("mode state isolation", () => {
    it("calling db.sendMessage should not modify support state", async () => {
      const client = createMockDualClient();

      // Mock the chat method on the db client to simulate a response
      vi.spyOn(client.db as any, "chat").mockImplementation(
        async (_messages: any, options: any) => {
          options?.onToken?.("Hello ");
          options?.onToken?.("world");
          options?.onComplete?.("Hello world");
          return { text: "Hello world" };
        }
      );

      const { db, support } = useDualChat({ client });

      // Capture support state before db.sendMessage
      const supportMessagesBefore = [...support.messages.value];
      const supportIsLoadingBefore = support.isLoading.value;
      const supportConversationIdBefore = support.conversationId.value;
      const supportIsEscalatedBefore = support.isEscalated.value;
      const supportIsResolvedBefore = support.isResolved.value;

      // Send a message on db mode
      await db.sendMessage("Show me all users");

      // Verify support state is unchanged
      expect(support.messages.value).toEqual(supportMessagesBefore);
      expect(support.isLoading.value).toBe(supportIsLoadingBefore);
      expect(support.conversationId.value).toBe(supportConversationIdBefore);
      expect(support.isEscalated.value).toBe(supportIsEscalatedBefore);
      expect(support.isResolved.value).toBe(supportIsResolvedBefore);

      // Verify db state was updated
      expect(db.messages.value.length).toBeGreaterThan(0);
    });

    it("calling support.sendMessage should not modify db state", async () => {
      const client = createMockDualClient();

      // Mock the customerChat method on the support client
      vi.spyOn(client.support as any, "customerChat").mockResolvedValue({
        conversationId: "conv_abc",
        response: "How can I help you?",
        escalated: false,
        autoReply: false,
        flowActive: false,
        resolved: false,
      });

      const { db, support } = useDualChat({ client });

      // Capture db state before support.sendMessage
      const dbMessagesBefore = [...db.messages.value];
      const dbIsLoadingBefore = db.isLoading.value;
      const dbErrorBefore = db.error.value;
      const dbStatusBefore = db.status.value;
      const dbLastDataBefore = db.lastData.value;

      // Send a message on support mode
      await support.sendMessage("I need help with my order");

      // Verify db state is unchanged
      expect(db.messages.value).toEqual(dbMessagesBefore);
      expect(db.isLoading.value).toBe(dbIsLoadingBefore);
      expect(db.error.value).toBe(dbErrorBefore);
      expect(db.status.value).toBe(dbStatusBefore);
      expect(db.lastData.value).toBe(dbLastDataBefore);

      // Verify support state was updated
      expect(support.messages.value.length).toBeGreaterThan(0);
      expect(support.conversationId.value).toBe("conv_abc");
    });

    it("interleaved calls should maintain independent state", async () => {
      const client = createMockDualClient();

      // Mock both methods
      vi.spyOn(client.db as any, "chat").mockImplementation(
        async (_messages: any, options: any) => {
          options?.onToken?.("DB response");
          options?.onComplete?.("DB response");
          return { text: "DB response" };
        }
      );

      vi.spyOn(client.support as any, "customerChat").mockResolvedValue({
        conversationId: "conv_xyz",
        response: "Support response",
        escalated: false,
        autoReply: false,
        flowActive: false,
        resolved: false,
      });

      const { db, support } = useDualChat({ client });

      // Send on support first
      await support.sendMessage("Help me");

      // Then send on db
      await db.sendMessage("Query users");

      // Verify each mode has its own messages
      const dbMessages = db.messages.value;
      const supportMessages = support.messages.value;

      // DB should have user message + assistant response
      expect(dbMessages.some((m) => m.content === "Query users")).toBe(true);
      expect(dbMessages.some((m) => m.content === "DB response")).toBe(true);
      expect(dbMessages.some((m) => m.content === "Help me")).toBe(false);

      // Support should have user message + assistant response
      expect(supportMessages.some((m) => m.content === "Help me")).toBe(true);
      expect(supportMessages.some((m) => m.content === "Support response")).toBe(true);
      expect(supportMessages.some((m) => m.content === "Query users")).toBe(false);
    });
  });
});
