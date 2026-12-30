import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createServer } from "node:net";

vi.unmock("@/lib/net/safe-fetch");
import { channelSenders, plainText, splitText } from "./channel-senders";

const calls: { url: string; init: any }[] = [];
let answer: { status?: number; body: any };

beforeEach(() => {
  calls.length = 0;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: any) => {
    calls.push({ url, init });
    return Response.json(answer.body, { status: answer.status ?? 200 });
  }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("splitText", () => {
  it("cuts at spaces, keeps all the words and never halves an emoji", () => {
    const text = Array.from({ length: 200 }, (_, i) => `word${i}`).join(" ");
    const parts = splitText(text, 100);
    expect(parts.every((p) => p.length > 0 && p.length <= 100)).toBe(true);
    expect(parts.join(" ")).toBe(text);
    const emoji = splitText("a" + "😀".repeat(50), 20);
    expect(emoji.join("")).toBe("a" + "😀".repeat(50));
    expect(emoji.every((p) => p.length <= 20 && p.isWellFormed())).toBe(true);
    expect(splitText("  ", 10)).toEqual([]);
  });
});

it("plainText removes what phones would show as symbols", () => {
  expect(plainText("## Hours\n**Open** daily, see [our site](https://x.test/a)")).toBe("Hours\nOpen daily, see our site (https://x.test/a)");
  expect(plainText("**Open**", "*")).toBe("*Open*");
});

describe("WhatsApp", () => {
  const credentials = { phoneNumberId: "123", accessToken: "token" };

  it("sends a text, in parts when it is long", async () => {
    answer = { body: { messages: [{ id: "wamid" }] } };
    expect(await channelSenders.whatsapp.send(credentials, "233200000000", "**Hi** " + "x ".repeat(3000), {})).toEqual({ success: true });
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toMatch(/^https:\/\/graph\.facebook\.com\/v[\d.]+\/123\/messages$/);
    expect(calls[0].init.headers.Authorization).toBe("Bearer token");
    expect(JSON.parse(calls[0].init.body)).toMatchObject({ messaging_product: "whatsapp", to: "233200000000", type: "text", text: { body: expect.stringMatching(/^\*Hi\*/) } });
  });

  it("says why it was refused, and whether to try again", async () => {
    answer = { status: 400, body: { error: { code: 131047, message: "Re-engagement message" } } };
    expect(await channelSenders.whatsapp.send(credentials, "1", "Hi", {})).toMatchObject({ success: false, permanent: true, error: expect.stringContaining("24 hours") });
    answer = { status: 503, body: {} };
    expect(await channelSenders.whatsapp.send(credentials, "1", "Hi", {})).toMatchObject({ success: false, permanent: false });
    answer = { status: 401, body: { error: { message: "Bad token" } } };
    await expect(channelSenders.whatsapp.verify(credentials)).rejects.toThrow("Bad token");
  });

  it("doesn't repeat the first part when a later one fails", async () => {
    let n = 0;
    vi.stubGlobal("fetch", async () => (++n === 1 ? Response.json({}) : Response.json({}, { status: 503 })));
    expect(await channelSenders.whatsapp.send(credentials, "1", "x ".repeat(3000), {})).toMatchObject({ success: false, permanent: true });
  });
});

it("SMS goes through Twilio", async () => {
  answer = { status: 201, body: { sid: "SM1" } };
  const credentials = { accountSid: "AC1", authToken: "secret", phoneNumber: "+15550001111" };
  expect(await channelSenders.sms.send(credentials, "+15552223333", "**Hi**", {})).toEqual({ success: true });
  expect(calls[0].url).toBe("https://api.twilio.com/2010-04-01/Accounts/AC1/Messages.json");
  expect(calls[0].init.headers.Authorization).toBe(`Basic ${Buffer.from("AC1:secret").toString("base64")}`);
  expect(Object.fromEntries(calls[0].init.body)).toEqual({ To: "+15552223333", From: "+15550001111", Body: "Hi" });
});

describe("Slack", () => {
  const sent = () => JSON.parse(calls.at(-1)!.init.body);

  it("answers in a thread in a channel, and directly in a direct message", async () => {
    answer = { body: { ok: true } };
    await channelSenders.slack.send({ botToken: "xoxb" }, "U1", "**Hi**", { channelId: "C1", messageId: "10.1" });
    expect(sent()).toEqual({ channel: "C1", markdown_text: "**Hi**", thread_ts: "10.1" });
    await channelSenders.slack.send({ botToken: "xoxb" }, "U1", "Hi", { channelId: "C1", messageId: "10.2", threadTs: "9.9" });
    expect(sent().thread_ts).toBe("9.9");
    await channelSenders.slack.send({ botToken: "xoxb" }, "U1", "Hi", { channelId: "D1", messageId: "10.1" });
    expect(sent()).toEqual({ channel: "D1", markdown_text: "Hi" });
  });

  it("notices a refusal that comes with status 200", async () => {
    answer = { body: { ok: false, error: "not_in_channel" } };
    expect(await channelSenders.slack.send({ botToken: "xoxb" }, "U1", "Hi", {})).toEqual({ success: false, error: "Slack: not_in_channel", permanent: true });
    await expect(channelSenders.slack.verify({ botToken: "xoxb" })).rejects.toThrow("not_in_channel");
    answer = { body: { ok: true, team_id: "T1" } };
    expect(await channelSenders.slack.verify({ botToken: "xoxb" })).toEqual({ teamId: "T1" });
  });
});

describe("Email", () => {
  /** Just enough SMTP to receive one mail. */
  async function withMailServer(run: (port: number) => Promise<void>) {
    let received = "";
    const server = createServer((socket) => {
      let inData = false;
      socket.write("220 test\r\n");
      socket.on("error", () => {});
      socket.on("data", (chunk) => {
        const text = chunk.toString();
        received += text;
        if (inData) {
          if (received.endsWith("\r\n.\r\n")) { inData = false; socket.write("250 ok\r\n"); }
        } else if (/^EHLO/i.test(text)) socket.write("250-test\r\n250 AUTH PLAIN\r\n");
        else if (/^AUTH/i.test(text)) socket.write("235 ok\r\n");
        else if (/^DATA/i.test(text)) { inData = true; socket.write("354 go\r\n"); }
        else if (/^QUIT/i.test(text)) socket.end("221 bye\r\n");
        else socket.write("250 ok\r\n");
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    try { await run((server.address() as any).port); } finally { server.close(); }
    return received;
  }
  const credentials = (port: number) => ({
    smtpHost: "127.0.0.1", smtpPort: String(port), smtpUser: "bot@shop.test", smtpPass: "p", inboundAddress: "help@in.shop.test",
  });

  it("answers in the customer's thread, and asks for replies at the inbound address", async () => {
    vi.stubEnv("ALLOW_PRIVATE_NETWORK", "true");
    const mail = await withMailServer(async (port) => {
      const result = await channelSenders.email.send(credentials(port), "ama@example.com", "Your **order** left.", { subject: "Order 7", messageId: "<m1@example.com>" });
      expect(result).toEqual({ success: true });
      await channelSenders.email.verify(credentials(port));
    });
    for (const line of ["RCPT TO:<ama@example.com>", "From: bot@shop.test", "Reply-To: help@in.shop.test", "Subject: Re: Order 7", "In-Reply-To: <m1@example.com>", "Auto-Submitted: auto-replied", "Your order left."]) {
      expect(mail).toContain(line);
    }
  });

  it("doesn't connect to a server on the private network", async () => {
    const mail = await withMailServer(async (port) => {
      await expect(channelSenders.email.verify(credentials(port))).rejects.toThrow(/private or internal/);
    });
    expect(mail).toBe("");
  });
});
