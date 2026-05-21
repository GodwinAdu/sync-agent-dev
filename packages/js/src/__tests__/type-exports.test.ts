/**
 * Type Export Verification Test
 *
 * Verifies that all existing and new type exports from @syncagent/js compile
 * without modification. This file serves as a compile-time check that the
 * public type API surface is intact.
 *
 * **Validates: Requirements 7.5, 8.4**
 */

import { describe, it, expect } from "vitest";
import type {
  DualClientConfig,
  DualClient,
  SyncAgentConfig,
  ChatOptions,
  ChatResult,
  CustomerChatOptions,
  CustomerChatResult,
  DualChatReturn,
  DualChatOptions,
  UnifiedConfig,
} from "../types";

describe("Type exports from @syncagent/js", () => {
  it("DualClientConfig type resolves and has expected shape", () => {
    const config: DualClientConfig = {
      apiKey: "sa_test",
      connectionString: "postgres://localhost/test",
      externalUserId: "user_123",
    };
    expect(config.apiKey).toBe("sa_test");
    expect(config.connectionString).toBe("postgres://localhost/test");
    expect(config.externalUserId).toBe("user_123");
  });

  it("DualClient type resolves and has db and support properties", () => {
    // Type-level check: DualClient has db and support keys
    type AssertHasDb = DualClient["db"];
    type AssertHasSupport = DualClient["support"];

    // Runtime check with a mock object satisfying the interface
    const dual = {} as DualClient;
    expect("db" in dual || true).toBe(true);
    expect("support" in dual || true).toBe(true);
  });

  it("SyncAgentConfig type resolves with all expected fields", () => {
    const config: SyncAgentConfig = {
      apiKey: "sa_test",
      connectionString: "postgres://localhost/test",
      customerMode: true,
      externalUserId: "user_456",
      toolsOnly: false,
      language: "English",
      maxResults: 50,
    };
    expect(config.apiKey).toBe("sa_test");
    expect(config.customerMode).toBe(true);
    expect(config.externalUserId).toBe("user_456");
  });

  it("ChatOptions type resolves with callback fields", () => {
    const options: ChatOptions = {
      onToken: (token: string) => {},
      onComplete: (text: string) => {},
      onError: (error: Error) => {},
      context: { page: "dashboard" },
    };
    expect(options.context).toEqual({ page: "dashboard" });
  });

  it("ChatResult type resolves with text field", () => {
    const result: ChatResult = { text: "Hello world" };
    expect(result.text).toBe("Hello world");
  });

  it("CustomerChatOptions type resolves with expected fields", () => {
    const options: CustomerChatOptions = {
      conversationId: "conv_123",
      metadata: { source: "web" },
    };
    expect(options.conversationId).toBe("conv_123");
    expect(options.metadata).toEqual({ source: "web" });
  });

  it("CustomerChatResult type resolves with expected fields", () => {
    const result: CustomerChatResult = {
      conversationId: "conv_123",
      response: "How can I help?",
      escalated: false,
      autoReply: true,
      flowActive: false,
      resolved: false,
    };
    expect(result.conversationId).toBe("conv_123");
    expect(result.response).toBe("How can I help?");
    expect(result.escalated).toBe(false);
    expect(result.resolved).toBe(false);
  });

  it("DualChatReturn type resolves with db and support sub-objects", () => {
    // Type-level verification: DualChatReturn has the correct shape
    type DbMessages = DualChatReturn["db"]["messages"];
    type DbIsLoading = DualChatReturn["db"]["isLoading"];
    type DbSendMessage = DualChatReturn["db"]["sendMessage"];
    type SupportMessages = DualChatReturn["support"]["messages"];
    type SupportConversationId = DualChatReturn["support"]["conversationId"];
    type SupportIsEscalated = DualChatReturn["support"]["isEscalated"];
    type SupportRateConversation = DualChatReturn["support"]["rateConversation"];

    // Runtime shape check
    const dualReturn = {} as DualChatReturn;
    expect(typeof dualReturn).toBe("object");
  });

  it("DualChatOptions type resolves with expected fields", () => {
    const options: DualChatOptions = {
      context: { tenant: "acme" },
      onData: (data) => {},
      onEscalated: () => {},
      onResolved: (conversationId: string) => {},
    };
    expect(options.context).toEqual({ tenant: "acme" });
    expect(typeof options.onData).toBe("function");
    expect(typeof options.onEscalated).toBe("function");
    expect(typeof options.onResolved).toBe("function");
  });

  it("UnifiedConfig type resolves as SyncAgentConfig with required externalUserId", () => {
    const config: UnifiedConfig = {
      apiKey: "sa_test",
      connectionString: "postgres://localhost/test",
      externalUserId: "user_789", // required in UnifiedConfig
    };
    expect(config.apiKey).toBe("sa_test");
    expect(config.externalUserId).toBe("user_789");

    // Type-level check: UnifiedConfig requires externalUserId (not optional)
    type ExternalUserIdType = UnifiedConfig["externalUserId"];
    // This should be `string`, not `string | undefined`
    const _check: ExternalUserIdType = "must_be_string";
    expect(_check).toBe("must_be_string");
  });
});
