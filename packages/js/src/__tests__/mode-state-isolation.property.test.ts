/**
 * Property 4: Mode state isolation
 *
 * For any sequence of interleaved chat() and customerChat() calls on a single
 * SyncAgentClient instance, the messages array passed to chat() SHALL never be
 * modified by customerChat() calls, and the conversationId managed by customerChat()
 * SHALL never be affected by chat() calls.
 *
 * **Validates: Requirements 2.5, 2.6, 3.3, 4.3**
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fc from "fast-check";
import { SyncAgentClient } from "../client";
import type { Message } from "../types";

describe("Feature: dual-mode-sdk-simplification, Property 4: Mode state isolation", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let customerChatCallCount: number;

  beforeEach(() => {
    customerChatCallCount = 0;

    fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/api/v1/chat")) {
        // Simulate a streaming response for chat()
        const encoder = new TextEncoder();
        const stream = new ReadableStream({
          start(controller) {
            controller.enqueue(encoder.encode("0:\"Hello from DB\"\n"));
            controller.close();
          },
        });
        return Promise.resolve({
          ok: true,
          body: { getReader: () => stream.getReader() },
        });
      }

      if (url.includes("/api/v1/customer-chat")) {
        customerChatCallCount++;
        // Each customerChat call returns a unique conversationId
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              conversationId: `conv_${customerChatCallCount}`,
              response: `Support reply ${customerChatCallCount}`,
              escalated: false,
              autoReply: false,
              flowActive: false,
              resolved: false,
            }),
        });
      }

      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });

    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  /**
   * Arbitrary for a call action: either a chat() call or a customerChat() call.
   */
  const callActionArb = fc.oneof(
    fc.constant("chat" as const),
    fc.constant("customerChat" as const)
  );

  /**
   * Arbitrary for a sequence of interleaved calls (3-15 calls).
   */
  const callSequenceArb = fc.array(callActionArb, { minLength: 3, maxLength: 15 });

  /**
   * Arbitrary for a Message object.
   */
  const messageArb: fc.Arbitrary<Message> = fc.record({
    role: fc.oneof(fc.constant("user" as const), fc.constant("assistant" as const)),
    content: fc.string({ minLength: 1, maxLength: 100 }),
  });

  /**
   * Arbitrary for a messages array (1-5 messages).
   */
  const messagesArb = fc.array(messageArb, { minLength: 1, maxLength: 5 });

  it("chat() messages array is never modified by customerChat() calls", async () => {
    await fc.assert(
      fc.asyncProperty(
        callSequenceArb,
        messagesArb,
        fc.string({ minLength: 1, maxLength: 30 }),
        async (sequence, initialMessages, customerMessage) => {
          customerChatCallCount = 0;

          const client = new SyncAgentClient({
            apiKey: "sa_test_key",
            toolsOnly: true,
            externalUserId: "user_123",
          });

          // Deep copy the initial messages to compare later
          const messagesCopy = JSON.parse(JSON.stringify(initialMessages));
          // The messages array that will be passed to chat()
          const chatMessages: Message[] = [...initialMessages];

          for (const action of sequence) {
            if (action === "chat") {
              // Take a snapshot before the call
              const beforeCall = JSON.parse(JSON.stringify(chatMessages));
              await client.chat(chatMessages);
              // Verify the messages array was not mutated by the chat call itself
              // (chat() should not modify the input array)
              expect(chatMessages.length).toBe(beforeCall.length);
              for (let i = 0; i < chatMessages.length; i++) {
                expect(chatMessages[i].role).toBe(beforeCall[i].role);
                expect(chatMessages[i].content).toBe(beforeCall[i].content);
              }
            } else {
              await client.customerChat(customerMessage);
            }
          }

          // After all interleaved calls, the original messages array should be unchanged
          expect(chatMessages.length).toBe(messagesCopy.length);
          for (let i = 0; i < chatMessages.length; i++) {
            expect(chatMessages[i].role).toBe(messagesCopy[i].role);
            expect(chatMessages[i].content).toBe(messagesCopy[i].content);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("customerChat() conversationId is independent from chat() calls", async () => {
    await fc.assert(
      fc.asyncProperty(
        callSequenceArb,
        messagesArb,
        fc.string({ minLength: 1, maxLength: 30 }),
        async (sequence, chatMessages, customerMessage) => {
          customerChatCallCount = 0;

          const client = new SyncAgentClient({
            apiKey: "sa_test_key",
            toolsOnly: true,
            externalUserId: "user_456",
          });

          // Track all conversationIds returned by customerChat()
          const conversationIds: string[] = [];
          let expectedCustomerChatCount = 0;

          for (const action of sequence) {
            if (action === "chat") {
              await client.chat(chatMessages);
            } else {
              expectedCustomerChatCount++;
              const result = await client.customerChat(customerMessage);
              conversationIds.push(result.conversationId);
              // Each customerChat call should return a valid conversationId
              expect(result.conversationId).toBeDefined();
              expect(result.conversationId.length).toBeGreaterThan(0);
            }
          }

          // Verify that the number of conversationIds matches the number of customerChat calls
          expect(conversationIds.length).toBe(expectedCustomerChatCount);

          // Verify that chat() calls did not produce any conversationIds
          // (conversationIds only come from customerChat)
          const chatCallCount = sequence.filter((a) => a === "chat").length;
          const customerCallCount = sequence.filter((a) => a === "customerChat").length;
          expect(conversationIds.length).toBe(customerCallCount);

          // Verify each conversationId is unique and sequential (from our mock)
          for (let i = 0; i < conversationIds.length; i++) {
            expect(conversationIds[i]).toBe(`conv_${i + 1}`);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("interleaved calls do not share request bodies between modes", { timeout: 15000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        callSequenceArb,
        messagesArb,
        fc.string({ minLength: 1, maxLength: 50 }),
        async (sequence, chatMessages, customerMessage) => {
          customerChatCallCount = 0;

          const client = new SyncAgentClient({
            apiKey: "sa_test_key",
            toolsOnly: true,
            externalUserId: "user_789",
          });

          for (const action of sequence) {
            if (action === "chat") {
              await client.chat(chatMessages);
            } else {
              await client.customerChat(customerMessage);
            }
          }

          // Inspect all fetch calls to verify isolation
          const calls = fetchMock.mock.calls;

          for (const [url, options] of calls) {
            const body = JSON.parse(options.body);

            if (url.includes("/api/v1/chat")) {
              // chat() requests should have a messages array, never externalUserId
              expect(body.messages).toBeDefined();
              expect(Array.isArray(body.messages)).toBe(true);
              expect(body.externalUserId).toBeUndefined();
              expect(body.conversationId).toBeUndefined();
            }

            if (url.includes("/api/v1/customer-chat")) {
              // customerChat() requests should have message string and externalUserId,
              // never a messages array
              expect(body.message).toBeDefined();
              expect(body.externalUserId).toBe("user_789");
              expect(body.messages).toBeUndefined();
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
