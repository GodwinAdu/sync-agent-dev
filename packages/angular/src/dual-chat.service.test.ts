/**
 * Unit tests for Angular DualChatService
 *
 * Tests:
 * - sendDbMessage() throws before configure() is called
 * - sendSupportMessage() throws without externalUserId in config
 * - Signals and observables update correctly for each mode independently
 *
 * **Validates: Requirements 5.3, 5.4, 5.5**
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock @angular/core signal to work outside Angular's DI
vi.mock("@angular/core", () => {
  function createSignal<T>(initial: T) {
    let value = initial;
    const getter: any = () => value;
    getter.set = (v: T) => { value = v; };
    getter.update = (fn: (v: T) => T) => { value = fn(value); };
    return getter;
  }
  return {
    Injectable: () => (target: any) => target,
    signal: createSignal,
  };
});

// Mock @syncagent/js SyncAgentClient
vi.mock("@syncagent/js", () => {
  class MockSyncAgentClient {
    private config: any;
    constructor(config: any) {
      if (!config.apiKey) throw new Error("SyncAgent: apiKey is required");
      if (!config.connectionString && !config.toolsOnly) throw new Error("SyncAgent: connectionString is required");
      this.config = config;
    }

    async chat(messages: any[], options: any = {}) {
      const text = "db response";
      options.onToken?.(text);
      options.onComplete?.(text);
      return { text };
    }

    async customerChat(message: string, options: any = {}) {
      return {
        conversationId: "conv-123",
        response: "support response",
        escalated: false,
        resolved: false,
        flowActive: false,
      };
    }
  }

  return {
    SyncAgentClient: MockSyncAgentClient,
  };
});

import { DualChatService } from "./dual-chat.service";

describe("DualChatService", () => {
  let service: DualChatService;

  beforeEach(() => {
    service = new DualChatService();
  });

  describe("before configure() is called", () => {
    it("sendDbMessage() throws 'DualChatService: call configure() first'", async () => {
      await expect(service.sendDbMessage("hello")).rejects.toThrow(
        "DualChatService: call configure() first"
      );
    });

    it("sendSupportMessage() throws 'DualChatService: call configure() first'", async () => {
      await expect(service.sendSupportMessage("help")).rejects.toThrow(
        "DualChatService: call configure() first"
      );
    });

    it("stop() throws 'DualChatService: call configure() first'", () => {
      expect(() => service.stop()).toThrow("DualChatService: call configure() first");
    });

    it("reset() throws 'DualChatService: call configure() first'", () => {
      expect(() => service.reset()).toThrow("DualChatService: call configure() first");
    });
  });

  describe("sendSupportMessage() without externalUserId", () => {
    it("throws 'DualChatService: externalUserId is required for customer chat'", async () => {
      service.configure({
        apiKey: "sa_test_key",
        toolsOnly: true,
        // No externalUserId
      });

      await expect(service.sendSupportMessage("help me")).rejects.toThrow(
        "DualChatService: externalUserId is required for customer chat"
      );
    });

    it("throws when externalUserId is empty string", async () => {
      service.configure({
        apiKey: "sa_test_key",
        toolsOnly: true,
        externalUserId: "",
      });

      await expect(service.sendSupportMessage("help me")).rejects.toThrow(
        "DualChatService: externalUserId is required for customer chat"
      );
    });
  });

  describe("signals update correctly for DB mode", () => {
    beforeEach(() => {
      service.configure({
        apiKey: "sa_test_key",
        toolsOnly: true,
        externalUserId: "user-1",
      });
    });

    it("dbMessages signal starts empty", () => {
      expect(service.dbMessages()).toEqual([]);
    });

    it("dbIsLoading signal starts as false", () => {
      expect(service.dbIsLoading()).toBe(false);
    });

    it("dbError signal starts as null", () => {
      expect(service.dbError()).toBeNull();
    });

    it("sendDbMessage updates dbMessages with user and assistant messages", async () => {
      await service.sendDbMessage("test query");

      const msgs = service.dbMessages();
      expect(msgs.length).toBeGreaterThanOrEqual(2);
      expect(msgs[0]).toEqual({ role: "user", content: "test query" });
      expect(msgs[msgs.length - 1].role).toBe("assistant");
    });

    it("sendDbMessage does not affect support signals", async () => {
      await service.sendDbMessage("test query");

      expect(service.supportMessages()).toEqual([]);
      expect(service.supportIsLoading()).toBe(false);
      expect(service.supportError()).toBeNull();
      expect(service.supportConversationId()).toBeNull();
    });
  });

  describe("signals update correctly for support mode", () => {
    beforeEach(() => {
      service.configure({
        apiKey: "sa_test_key",
        toolsOnly: true,
        externalUserId: "user-1",
      });
    });

    it("supportMessages signal starts empty", () => {
      expect(service.supportMessages()).toEqual([]);
    });

    it("supportIsLoading signal starts as false", () => {
      expect(service.supportIsLoading()).toBe(false);
    });

    it("supportConversationId signal starts as null", () => {
      expect(service.supportConversationId()).toBeNull();
    });

    it("supportIsEscalated signal starts as false", () => {
      expect(service.supportIsEscalated()).toBe(false);
    });

    it("supportIsResolved signal starts as false", () => {
      expect(service.supportIsResolved()).toBe(false);
    });

    it("sendSupportMessage updates supportMessages and supportConversationId", async () => {
      await service.sendSupportMessage("I need help");

      const msgs = service.supportMessages();
      expect(msgs.length).toBe(2);
      expect(msgs[0]).toEqual({ role: "user", content: "I need help" });
      expect(msgs[1]).toEqual({ role: "assistant", content: "support response" });
      expect(service.supportConversationId()).toBe("conv-123");
    });

    it("sendSupportMessage does not affect db signals", async () => {
      await service.sendSupportMessage("I need help");

      expect(service.dbMessages()).toEqual([]);
      expect(service.dbIsLoading()).toBe(false);
      expect(service.dbError()).toBeNull();
    });
  });

  describe("observables update correctly for DB mode", () => {
    beforeEach(() => {
      service.configure({
        apiKey: "sa_test_key",
        toolsOnly: true,
        externalUserId: "user-1",
      });
    });

    it("dbMessages$ emits updated messages after sendDbMessage", async () => {
      const emitted: any[][] = [];
      const sub = service.dbMessages$.subscribe((msgs) => emitted.push(msgs));

      await service.sendDbMessage("test query");
      sub.unsubscribe();

      // Should have emitted at least the final state with user + assistant messages
      const lastEmission = emitted[emitted.length - 1];
      expect(lastEmission.length).toBeGreaterThanOrEqual(2);
      expect(lastEmission[0]).toEqual({ role: "user", content: "test query" });
    });

    it("dbIsLoading$ emits true then false during sendDbMessage", async () => {
      const loadingStates: boolean[] = [];
      const sub = service.dbIsLoading$.subscribe((v) => loadingStates.push(v));

      await service.sendDbMessage("test query");
      sub.unsubscribe();

      // Should have gone false -> true -> false
      expect(loadingStates[0]).toBe(false); // initial
      expect(loadingStates).toContain(true);
      expect(loadingStates[loadingStates.length - 1]).toBe(false);
    });

    it("dbMessages$ does not emit support messages", async () => {
      const emitted: any[][] = [];
      const sub = service.dbMessages$.subscribe((msgs) => emitted.push(msgs));

      await service.sendSupportMessage("help");
      sub.unsubscribe();

      // Only the initial empty emission
      expect(emitted.every((msgs) => msgs.length === 0)).toBe(true);
    });
  });

  describe("observables update correctly for support mode", () => {
    beforeEach(() => {
      service.configure({
        apiKey: "sa_test_key",
        toolsOnly: true,
        externalUserId: "user-1",
      });
    });

    it("supportMessages$ emits updated messages after sendSupportMessage", async () => {
      const emitted: any[][] = [];
      const sub = service.supportMessages$.subscribe((msgs) => emitted.push(msgs));

      await service.sendSupportMessage("help me");
      sub.unsubscribe();

      const lastEmission = emitted[emitted.length - 1];
      expect(lastEmission.length).toBe(2);
      expect(lastEmission[0]).toEqual({ role: "user", content: "help me" });
      expect(lastEmission[1]).toEqual({ role: "assistant", content: "support response" });
    });

    it("supportIsLoading$ emits true then false during sendSupportMessage", async () => {
      const loadingStates: boolean[] = [];
      const sub = service.supportIsLoading$.subscribe((v) => loadingStates.push(v));

      await service.sendSupportMessage("help me");
      sub.unsubscribe();

      expect(loadingStates[0]).toBe(false); // initial
      expect(loadingStates).toContain(true);
      expect(loadingStates[loadingStates.length - 1]).toBe(false);
    });

    it("supportMessages$ does not emit db messages", async () => {
      const emitted: any[][] = [];
      const sub = service.supportMessages$.subscribe((msgs) => emitted.push(msgs));

      await service.sendDbMessage("query");
      sub.unsubscribe();

      expect(emitted.every((msgs) => msgs.length === 0)).toBe(true);
    });
  });

  describe("reset() clears all state", () => {
    beforeEach(async () => {
      service.configure({
        apiKey: "sa_test_key",
        toolsOnly: true,
        externalUserId: "user-1",
      });
      await service.sendDbMessage("db query");
      await service.sendSupportMessage("support msg");
    });

    it("resets all db signals", () => {
      service.reset();
      expect(service.dbMessages()).toEqual([]);
      expect(service.dbIsLoading()).toBe(false);
      expect(service.dbError()).toBeNull();
    });

    it("resets all support signals", () => {
      service.reset();
      expect(service.supportMessages()).toEqual([]);
      expect(service.supportIsLoading()).toBe(false);
      expect(service.supportError()).toBeNull();
      expect(service.supportConversationId()).toBeNull();
      expect(service.supportIsEscalated()).toBe(false);
      expect(service.supportIsResolved()).toBe(false);
    });
  });
});
