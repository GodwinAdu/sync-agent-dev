import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as fc from "fast-check";
import { SyncAgentClient } from "./client";

/**
 * Property 1: Config with externalUserId enables dual mode
 *
 * For any valid SyncAgentConfig with a non-empty externalUserId string,
 * the constructed SyncAgentClient SHALL allow customerChat() to be called
 * without throwing a configuration error.
 *
 * **Validates: Requirements 1.1, 1.5**
 */
describe("Feature: dual-mode-sdk-simplification, Property 1: Config with externalUserId enables dual mode", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          conversationId: "conv_123",
          response: "Hello!",
          escalated: false,
          autoReply: false,
          flowActive: false,
          resolved: false,
        }),
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("customerChat() does not throw a config error when externalUserId is a non-empty string", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1 }).filter((s) => s.trim().length > 0),
        async (externalUserId, apiKey) => {
          const client = new SyncAgentClient({
            apiKey,
            toolsOnly: true,
            externalUserId,
          });

          // customerChat() should NOT throw a config error.
          // The config guards are synchronous and throw before fetch is called.
          // With a mocked fetch, the call should succeed without config errors.
          const result = await client.customerChat("test message");

          // If we get here, no config error was thrown - the property holds
          expect(result).toBeDefined();
          expect(result.conversationId).toBe("conv_123");
        }
      ),
      { numRuns: 100 }
    );
  });

  it("customerChat() does not throw a config error even when customerMode is explicitly false", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1 }).filter((s) => s.trim().length > 0),
        async (externalUserId, apiKey) => {
          // Even with customerMode: false, externalUserId presence should enable dual mode
          // (Requirement 1.5: customerMode is ignored when externalUserId is present)
          const client = new SyncAgentClient({
            apiKey,
            toolsOnly: true,
            externalUserId,
            customerMode: false,
          });

          const result = await client.customerChat("test message");

          expect(result).toBeDefined();
          expect(result.conversationId).toBe("conv_123");
        }
      ),
      { numRuns: 100 }
    );
  });
});
