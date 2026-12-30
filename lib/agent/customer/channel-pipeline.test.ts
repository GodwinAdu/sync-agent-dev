import { beforeEach, describe, expect, it, vi } from "vitest";

const processMessage = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/platform", () => ({ connectPlatformDB: vi.fn() }));
vi.mock("@/lib/models/conversation", () => ({ default: { findOne: vi.fn(), create: vi.fn(), exists: vi.fn() } }));
vi.mock("@/lib/models/conversation-flow", () => ({ default: { find: () => ({ lean: async () => [] }) } }));
vi.mock("./customer-agent", () => ({ createCustomerAgent: () => ({ processMessage }) }));
vi.mock("@/lib/realtime/announce", () => ({ announceUpdate: vi.fn() }));
vi.mock("@/lib/webhooks/dispatch", () => ({ fireConversationCreated: async () => {} }));

import Conversation from "@/lib/models/conversation";
import { announceUpdate } from "@/lib/realtime/announce";
import { processChannelMessage } from "./channel-pipeline";
import { ChannelRouter, type ChannelMessage } from "./channel-router";

const db = Conversation as any;
const project = { _id: "p1" } as any;
let saved: any[];
const send = vi.fn();
const router = () => new ChannelRouter({ whatsapp: { send } });
const message = (id: string, content = "Hi"): ChannelMessage => ({
  channel: "whatsapp", senderId: "233", content, timestamp: new Date(), metadata: { messageId: id },
});

beforeEach(() => {
  saved = [];
  send.mockReset().mockResolvedValue({ success: true });
  processMessage.mockReset().mockResolvedValue({ content: "Hello", escalated: false });
  vi.mocked(announceUpdate).mockClear();
  db.exists.mockReset().mockImplementation(async (q: any) => saved.some((c) => c.messages.some((m: any) => m.externalId === q["messages.externalId"])));
  db.findOne.mockReset().mockImplementation((q: any) => ({ sort: () => ({ exec: async () => saved.find((c) => c.channel === q.channel) ?? null }) }));
  db.create.mockReset().mockImplementation(async (data: any) => {
    await new Promise((r) => setTimeout(r, 5));
    const doc = { _id: `c${saved.length + 1}`, ...data, save: vi.fn(async () => {}) };
    saved.push(doc);
    return doc;
  });
});

describe("processChannelMessage", () => {
  it("saves the reply and sends it to the customer", async () => {
    expect(await processChannelMessage(project, message("m1"), router())).toMatchObject({ delivered: true, response: "Hello" });
    expect(send).toHaveBeenCalledWith("233", "Hello", expect.objectContaining({ messageId: "m1" }));
    expect(saved[0].messages.map((m: any) => m.role)).toEqual(["user", "assistant"]);
    expect(saved[0].deliveryStatus).toBe("ok");
  });

  it("also sends the message that says a person will take over", async () => {
    processMessage.mockImplementation(async (conversation: any) => {
      conversation.status = "pending_handoff";
      return { content: "I'm connecting you with a human agent", escalated: true };
    });
    expect(await processChannelMessage(project, message("m1"), router())).toMatchObject({ escalated: true, delivered: true });
    expect(send).toHaveBeenCalledTimes(1);
    expect(announceUpdate).toHaveBeenCalledTimes(1);
  });

  it("sends nothing while a person answers", async () => {
    processMessage.mockResolvedValue({ content: "", escalated: false });
    await processChannelMessage(project, message("m1"), router());
    expect(send).not.toHaveBeenCalled();
    expect(saved[0].messages).toHaveLength(1);
  });

  it("answers a message once when the provider sends it again", async () => {
    await processChannelMessage(project, message("m1"), router());
    expect(await processChannelMessage(project, message("m1"), router())).toBeNull();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("keeps quick messages of one person in one conversation, in order", async () => {
    const seen: string[] = [];
    processMessage.mockImplementation(async (_c: any, text: string) => { seen.push(text); return { content: "ok", escalated: false }; });
    await Promise.all(["a", "b", "c"].map((text) => processChannelMessage(project, message(text, text), router())));
    expect(saved).toHaveLength(1);
    expect(seen).toEqual(["a", "b", "c"]);
  });

  it("doesn't repeat what the provider refused, and remembers why", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    send.mockResolvedValue({ success: false, error: "WhatsApp: bad number", permanent: true });
    expect(await processChannelMessage(project, message("m1"), router())).toMatchObject({ delivered: false });
    expect(send).toHaveBeenCalledTimes(1);
    expect(saved[0]).toMatchObject({ deliveryStatus: "failed", deliveryError: "WhatsApp: bad number" });
  });
});
