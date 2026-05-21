/**
 * Task 8.1: Verify createDual() still works and emits deprecation warning
 *
 * Tests that SyncAgentClient.createDual() with valid config:
 * - Returns { db, support } with correct types (both SyncAgentClient instances)
 * - Emits a console.warn deprecation message
 *
 * **Validates: Requirements 7.1, 7.3**
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { SyncAgentClient } from "../client";

describe("createDual() backward compatibility", () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it("returns { db, support } with correct SyncAgentClient instances", () => {
    const result = SyncAgentClient.createDual({
      apiKey: "sa_test_key",
      connectionString: "postgresql://localhost:5432/testdb",
      externalUserId: "user_123",
    });

    expect(result).toHaveProperty("db");
    expect(result).toHaveProperty("support");
    expect(result.db).toBeInstanceOf(SyncAgentClient);
    expect(result.support).toBeInstanceOf(SyncAgentClient);
  });

  it("emits a deprecation console.warn when called", () => {
    SyncAgentClient.createDual({
      apiKey: "sa_test_key",
      connectionString: "postgresql://localhost:5432/testdb",
      externalUserId: "user_456",
    });

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(
      "[SyncAgent] createDual() is deprecated. Pass externalUserId directly to new SyncAgentClient() to enable both modes on a single instance."
    );
  });

  it("db client can call chat() without config errors", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      body: {
        getReader: () => ({
          read: vi.fn().mockResolvedValueOnce({
            done: false,
            value: new TextEncoder().encode('0:"Hello from DB"\n'),
          }).mockResolvedValueOnce({ done: true, value: undefined }),
        }),
      },
    });
    vi.stubGlobal("fetch", fetchMock);

    const { db } = SyncAgentClient.createDual({
      apiKey: "sa_test_key",
      connectionString: "postgresql://localhost:5432/testdb",
      externalUserId: "user_789",
    });

    // chat() should not throw a config error
    const result = await db.chat([{ role: "user", content: "Show all users" }]);
    expect(result).toBeDefined();
    expect(result.text).toBeDefined();

    vi.unstubAllGlobals();
  });

  it("support client can call customerChat() without config errors", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          conversationId: "conv_abc",
          response: "How can I help?",
          escalated: false,
          autoReply: false,
          flowActive: false,
          resolved: false,
        }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { support } = SyncAgentClient.createDual({
      apiKey: "sa_test_key",
      connectionString: "postgresql://localhost:5432/testdb",
      externalUserId: "user_789",
    });

    const result = await support.customerChat("I need help");
    expect(result).toBeDefined();
    expect(result.conversationId).toBe("conv_abc");
    expect(result.response).toBe("How can I help?");

    vi.unstubAllGlobals();
  });
});
