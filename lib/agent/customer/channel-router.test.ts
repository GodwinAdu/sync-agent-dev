import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  ChannelRouter,
  ChannelMessage,
  IChannelAdapter,
  DeliveryResult,
  calculateRetryDelay,
} from "./channel-router";

// Mock mongoose and the Conversation model
vi.mock("@/lib/models/conversation", () => {
  const mockSave = vi.fn().mockResolvedValue(undefined);
  const mockConversation = {
    _id: "conv-123",
    projectId: "proj-1",
    externalUserId: "user-1",
    messages: [],
    metadata: {},
    channel: "whatsapp",
    status: "open",
    deliveryStatus: null,
    deliveryError: null,
    save: mockSave,
  };

  return {
    default: {
      findOne: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue(null),
        }),
      }),
      create: vi.fn().mockResolvedValue(mockConversation),
    },
    IConversation: {},
    IConversationMessage: {},
  };
});

describe("ChannelRouter", () => {
  let router: ChannelRouter;

  beforeEach(() => {
    router = new ChannelRouter();
    vi.clearAllMocks();
  });

  describe("normalize()", () => {
    it("should throw for unsupported channels", () => {
      expect(() => router.normalize("telegram", {})).toThrow(
        'Unsupported channel: "telegram"'
      );
    });

    describe("WhatsApp normalization", () => {
      it("should normalize a text message", () => {
        const payload = {
          entry: [
            {
              changes: [
                {
                  value: {
                    contacts: [{ wa_id: "5511999999999", profile: { name: "John" } }],
                    messages: [
                      {
                        id: "msg-1",
                        from: "5511999999999",
                        timestamp: "1700000000",
                        type: "text",
                        text: { body: "Hello, I need help" },
                      },
                    ],
                  },
                },
              ],
            },
          ],
        };

        const result = router.normalize("whatsapp", payload);

        expect(result.channel).toBe("whatsapp");
        expect(result.senderId).toBe("5511999999999");
        expect(result.content).toBe("Hello, I need help");
        expect(result.timestamp).toEqual(new Date(1700000000000));
        expect(result.metadata.contactName).toBe("John");
        expect(result.metadata.messageId).toBe("msg-1");
        expect(result.attachments).toBeUndefined();
      });

      it("should handle image attachments with placeholder", () => {
        const payload = {
          entry: [
            {
              changes: [
                {
                  value: {
                    contacts: [{ wa_id: "5511999999999" }],
                    messages: [
                      {
                        id: "msg-2",
                        from: "5511999999999",
                        timestamp: "1700000000",
                        type: "image",
                        image: { id: "media-123" },
                        caption: "Check this out",
                      },
                    ],
                  },
                },
              ],
            },
          ],
        };

        const result = router.normalize("whatsapp", payload);

        expect(result.content).toContain("Check this out");
        expect(result.content).toContain("[Attachment: image]");
        expect(result.attachments).toHaveLength(1);
        expect(result.attachments![0].type).toBe("image");
        expect(result.attachments![0].url).toBe("media-123");
      });
    });

    describe("Email normalization", () => {
      it("should normalize an email payload", () => {
        const payload = {
          from: "customer@example.com",
          subject: "Order issue",
          text: "My order hasn't arrived",
          threadId: "thread-abc",
          messageId: "email-msg-1",
          timestamp: "2024-01-15T10:00:00Z",
        };

        const result = router.normalize("email", payload);

        expect(result.channel).toBe("email");
        expect(result.senderId).toBe("customer@example.com");
        expect(result.content).toBe("My order hasn't arrived");
        expect(result.metadata.subject).toBe("Order issue");
        expect(result.metadata.threadId).toBe("thread-abc");
      });

      it("should handle email attachments", () => {
        const payload = {
          from: "customer@example.com",
          text: "See attached",
          attachments: [
            { filename: "receipt.pdf", contentType: "application/pdf", url: "https://files/receipt.pdf" },
          ],
        };

        const result = router.normalize("email", payload);

        expect(result.content).toContain("See attached");
        expect(result.content).toContain("[Attachment: receipt.pdf]");
        expect(result.attachments).toHaveLength(1);
        expect(result.attachments![0].type).toBe("application/pdf");
      });
    });

    describe("SMS normalization", () => {
      it("should normalize a Twilio SMS payload", () => {
        const payload = {
          From: "+15551234567",
          Body: "Help me with my account",
          MessageSid: "SM123",
          AccountSid: "AC456",
          To: "+15559876543",
          NumMedia: "0",
        };

        const result = router.normalize("sms", payload);

        expect(result.channel).toBe("sms");
        expect(result.senderId).toBe("+15551234567");
        expect(result.content).toBe("Help me with my account");
        expect(result.metadata.messageSid).toBe("SM123");
      });

      it("should handle MMS attachments", () => {
        const payload = {
          From: "+15551234567",
          Body: "Photo of the issue",
          NumMedia: "1",
          MediaUrl0: "https://api.twilio.com/media/img.jpg",
          MediaContentType0: "image/jpeg",
        };

        const result = router.normalize("sms", payload);

        expect(result.content).toContain("Photo of the issue");
        expect(result.content).toContain("[Attachment: image/jpeg]");
        expect(result.attachments).toHaveLength(1);
      });
    });

    describe("Slack normalization", () => {
      it("should normalize a Slack event payload", () => {
        const payload = {
          event: {
            type: "message",
            user: "U12345",
            text: "Can someone help?",
            ts: "1700000000.000000",
            channel: "C67890",
          },
          team_id: "T11111",
        };

        const result = router.normalize("slack", payload);

        expect(result.channel).toBe("slack");
        expect(result.senderId).toBe("U12345");
        expect(result.content).toBe("Can someone help?");
        expect(result.metadata.channelId).toBe("C67890");
        expect(result.metadata.teamId).toBe("T11111");
      });
    });

    describe("Discord normalization", () => {
      it("should normalize a Discord message payload", () => {
        const payload = {
          id: "discord-msg-1",
          author: { id: "user-discord-1", username: "JohnDoe" },
          content: "I have a question",
          channel_id: "ch-123",
          guild_id: "guild-456",
          timestamp: "2024-01-15T10:00:00Z",
        };

        const result = router.normalize("discord", payload);

        expect(result.channel).toBe("discord");
        expect(result.senderId).toBe("user-discord-1");
        expect(result.content).toBe("I have a question");
        expect(result.metadata.channelId).toBe("ch-123");
        expect(result.metadata.guildId).toBe("guild-456");
        expect(result.metadata.username).toBe("JohnDoe");
      });

      it("should handle Discord attachments", () => {
        const payload = {
          author: { id: "user-1" },
          content: "Here's the file",
          attachments: [
            { filename: "log.txt", content_type: "text/plain", url: "https://cdn.discord/log.txt" },
          ],
        };

        const result = router.normalize("discord", payload);

        expect(result.content).toContain("Here's the file");
        expect(result.content).toContain("[Attachment: log.txt]");
        expect(result.attachments).toHaveLength(1);
      });
    });

    it("should always set a non-empty content string", () => {
      // Empty WhatsApp message
      const payload = {
        entry: [{ changes: [{ value: { contacts: [{ wa_id: "123" }], messages: [{ type: "text", text: { body: "" } }] } }] }],
      };

      const result = router.normalize("whatsapp", payload);
      expect(result.content.length).toBeGreaterThan(0);
    });
  });

  describe("deliverOutbound()", () => {
    it("should return error when no adapter is registered", async () => {
      const conversation = {
        channel: "whatsapp",
        externalUserId: "user-1",
        metadata: { senderId: "user-1" },
      } as any;

      const result = await router.deliverOutbound(conversation, "Hello!");

      expect(result.success).toBe(false);
      expect(result.error).toContain("No adapter registered");
    });

    it("should deliver via the correct channel adapter", async () => {
      const mockAdapter: IChannelAdapter = {
        send: vi.fn().mockResolvedValue({ success: true }),
      };
      router.registerAdapter("whatsapp", mockAdapter);

      const conversation = {
        channel: "whatsapp",
        externalUserId: "5511999999999",
        metadata: { senderId: "5511999999999" },
      } as any;

      const result = await router.deliverOutbound(conversation, "Your order is on the way!");

      expect(result.success).toBe(true);
      expect(mockAdapter.send).toHaveBeenCalledWith(
        "5511999999999",
        "Your order is on the way!",
        expect.any(Object)
      );
    });

    it("should return error when no recipient ID is found", async () => {
      const mockAdapter: IChannelAdapter = {
        send: vi.fn().mockResolvedValue({ success: true }),
      };
      router.registerAdapter("email", mockAdapter);

      const conversation = {
        channel: "email",
        externalUserId: null,
        metadata: {},
      } as any;

      const result = await router.deliverOutbound(conversation, "Hello!");

      expect(result.success).toBe(false);
      expect(result.error).toContain("No recipient identifier");
    });

    it("should catch adapter exceptions and return error", async () => {
      const mockAdapter: IChannelAdapter = {
        send: vi.fn().mockRejectedValue(new Error("Network timeout")),
      };
      router.registerAdapter("slack", mockAdapter);

      const conversation = {
        channel: "slack",
        externalUserId: "U12345",
        metadata: {},
      } as any;

      const result = await router.deliverOutbound(conversation, "Hello!");

      expect(result.success).toBe(false);
      expect(result.error).toBe("Network timeout");
    });
  });

  describe("retryDelivery()", () => {
    let mockAdapter: IChannelAdapter;
    let testRouter: TestableChannelRouter;

    beforeEach(() => {
      mockAdapter = {
        send: vi.fn().mockResolvedValue({ success: false, error: "Service unavailable" }),
      };
      testRouter = new TestableChannelRouter({ whatsapp: mockAdapter });
    });

    it("should mark conversation as failed after exceeding max attempts", async () => {
      const conversation = {
        channel: "whatsapp",
        externalUserId: "user-1",
        metadata: {},
        deliveryStatus: null,
        deliveryError: null,
        save: vi.fn().mockResolvedValue(undefined),
      } as any;

      const result = await testRouter.retryDelivery(conversation, "Hello!", 4);

      expect(result.success).toBe(false);
      expect(conversation.deliveryStatus).toBe("failed");
      expect(conversation.deliveryError).toContain("failed after 3 retry attempts");
    });

    it("should mark conversation as failed on the 3rd failed attempt", async () => {
      const conversation = {
        channel: "whatsapp",
        externalUserId: "user-1",
        metadata: {},
        deliveryStatus: null,
        deliveryError: null,
        save: vi.fn().mockResolvedValue(undefined),
      } as any;

      const result = await testRouter.retryDelivery(conversation, "Hello!", 3);

      expect(result.success).toBe(false);
      expect(conversation.deliveryStatus).toBe("failed");
      expect(conversation.deliveryError).toContain("Service unavailable");
    });

    it("should succeed if delivery works on retry", async () => {
      mockAdapter.send = vi.fn().mockResolvedValue({ success: true });

      const conversation = {
        channel: "whatsapp",
        externalUserId: "user-1",
        metadata: {},
        deliveryStatus: null,
        deliveryError: null,
        save: vi.fn().mockResolvedValue(undefined),
      } as any;

      const result = await testRouter.retryDelivery(conversation, "Hello!", 1);

      expect(result.success).toBe(true);
    });

    it("should apply exponential backoff delays", async () => {
      const conversation = {
        channel: "whatsapp",
        externalUserId: "user-1",
        metadata: {},
        deliveryStatus: null,
        deliveryError: null,
        save: vi.fn().mockResolvedValue(undefined),
      } as any;

      await testRouter.retryDelivery(conversation, "Hello!", 1);
      expect(testRouter.lastDelay).toBe(5000); // 5s * 5^0

      await testRouter.retryDelivery(conversation, "Hello!", 2);
      expect(testRouter.lastDelay).toBe(25000); // 5s * 5^1

      await testRouter.retryDelivery(conversation, "Hello!", 3);
      expect(testRouter.lastDelay).toBe(125000); // 5s * 5^2
    });
  });

  describe("calculateRetryDelay()", () => {
    it("should return 5000ms for attempt 1", () => {
      expect(calculateRetryDelay(1)).toBe(5000);
    });

    it("should return 25000ms for attempt 2", () => {
      expect(calculateRetryDelay(2)).toBe(25000);
    });

    it("should return 125000ms for attempt 3", () => {
      expect(calculateRetryDelay(3)).toBe(125000);
    });
  });
});

/**
 * Testable subclass that overrides delay to be instant and records the delay value.
 */
class TestableChannelRouter extends ChannelRouter {
  public lastDelay = 0;

  protected override delay(ms: number): Promise<void> {
    this.lastDelay = ms;
    return Promise.resolve();
  }
}
