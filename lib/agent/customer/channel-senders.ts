import nodemailer from "nodemailer";
import { resolvePublicHost } from "@/lib/net/safe-fetch";
import type { DeliveryResult } from "./channel-router";

/** Sends messages through the channels' providers, and checks a channel's credentials with them. */

type Credentials = Record<string, string>;

export interface ChannelSender {
  send(credentials: Credentials, to: string, text: string, metadata: Record<string, any>): Promise<DeliveryResult>;
  /** Throws, with a reason the user can act on, when the credentials don't work. May return more credentials to save. */
  verify(credentials: Credentials): Promise<Credentials | void>;
}

export type OutboundChannel = "whatsapp" | "email" | "sms" | "slack";

const TIMEOUT_MS = 15_000;
const GRAPH_URL = "https://graph.facebook.com/v26.0";
const TWILIO_URL = "https://api.twilio.com/2010-04-01/Accounts";

/** A refusal isn't worth repeating, unless the provider is busy or has a problem of its own. */
const worthRetrying = (status: number) => status === 429 || status >= 500;

/** Split a long text at a line or a word, because every provider has a limit. */
export function splitText(text: string, limit: number): string[] {
  const parts: string[] = [];
  let rest = text.trim();
  while (rest.length > limit) {
    const slice = rest.slice(0, limit + 1);
    let end = Math.max(slice.lastIndexOf("\n"), slice.lastIndexOf(" "));
    if (end < limit / 2) {
      end = limit;
      // Never cut an emoji in two
      if (/[\uD800-\uDBFF]/.test(rest[end - 1])) end--;
    }
    parts.push(rest.slice(0, end).trimEnd());
    rest = rest.slice(end).trimStart();
  }
  if (rest) parts.push(rest);
  return parts;
}

/** The model answers in Markdown, which phones and mail programs show as symbols. */
export function plainText(markdown: string, bold = ""): string {
  return markdown
    .replace(/^#{1,6}\s+(.+)$/gm, `${bold}$1${bold}`)
    .replace(/\*\*(.+?)\*\*/g, `${bold}$1${bold}`)
    .replace(/!?\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => (label === url ? url : `${label} (${url})`));
}

/** Send the parts in order. Only a first part that failed can be sent again without repeating anything. */
async function sendParts(parts: string[], send: (part: string) => Promise<DeliveryResult>): Promise<DeliveryResult> {
  for (const [index, part] of parts.entries()) {
    const result = await send(part);
    if (!result.success) return index === 0 ? result : { ...result, permanent: true };
  }
  return { success: true };
}

const failed = (error: string, status: number): DeliveryResult => ({ success: false, error, permanent: !worthRetrying(status) });

async function call(url: string, init: RequestInit): Promise<{ status: number; ok: boolean; data: any }> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  return { status: response.status, ok: response.ok, data: await response.json().catch(() => ({})) };
}

const json = (token: string, body?: unknown): RequestInit => ({
  method: body ? "POST" : "GET",
  headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json; charset=utf-8" } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

const whatsapp: ChannelSender = {
  send: ({ phoneNumberId, accessToken }, to, text) =>
    sendParts(splitText(plainText(text, "*"), 4096), async (body) => {
      const { status, ok, data } = await call(
        `${GRAPH_URL}/${encodeURIComponent(phoneNumberId)}/messages`,
        json(accessToken, { messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: { body } })
      );
      if (ok) return { success: true };
      if (data.error?.code === 131047) {
        return failed("WhatsApp only allows a reply within 24 hours of the customer's last message", 400);
      }
      return failed(`WhatsApp: ${data.error?.message || `HTTP ${status}`}`, status);
    }),
  async verify({ phoneNumberId, accessToken }) {
    const { status, ok, data } = await call(`${GRAPH_URL}/${encodeURIComponent(phoneNumberId)}?fields=id`, json(accessToken));
    if (!ok) throw new Error(data.error?.message || `HTTP ${status}`);
  },
};

const twilioAuth = (sid: string, token: string) => `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`;

const sms: ChannelSender = {
  send: ({ accountSid, authToken, phoneNumber }, to, text) =>
    sendParts(splitText(plainText(text), 1600), async (body) => {
      const { status, ok, data } = await call(`${TWILIO_URL}/${encodeURIComponent(accountSid)}/Messages.json`, {
        method: "POST",
        headers: { Authorization: twilioAuth(accountSid, authToken) },
        body: new URLSearchParams({ To: to, From: phoneNumber, Body: body }),
      });
      return ok ? { success: true } : failed(`Twilio: ${data.message || `HTTP ${status}`}`, status);
    }),
  async verify({ accountSid, authToken }) {
    const { status, ok, data } = await call(`${TWILIO_URL}/${encodeURIComponent(accountSid)}.json`, {
      headers: { Authorization: twilioAuth(accountSid, authToken) },
    });
    if (!ok) throw new Error(data.message || `HTTP ${status}`);
  },
};

const slack: ChannelSender = {
  send: ({ botToken }, to, text, metadata) =>
    sendParts(splitText(text, 12_000), async (markdown_text) => {
      const channel = metadata.channelId || to;
      // In a channel the answer goes in a thread, so it doesn't get in everybody's way
      const thread = metadata.threadTs || (String(channel).startsWith("D") ? undefined : metadata.messageId);
      const { status, data } = await call(
        "https://slack.com/api/chat.postMessage",
        json(botToken, { channel, markdown_text, ...(thread && { thread_ts: thread }) })
      );
      if (data.ok) return { success: true };
      return failed(`Slack: ${data.error || `HTTP ${status}`}`, data.error === "internal_error" ? 500 : status);
    }),
  async verify({ botToken }) {
    const { status, data } = await call("https://slack.com/api/auth.test", json(botToken, {}));
    if (!data.ok) throw new Error(data.error || `HTTP ${status}`);
    // Tells this workspace's messages from those of others that use the same app
    return { teamId: data.team_id };
  },
};

/** Users enter the mail server themselves, so it gets the same check as other addresses from users. */
async function mailServer({ smtpHost, smtpPort, smtpUser, smtpPass }: Credentials) {
  const port = Number(smtpPort);
  return nodemailer.createTransport({
    host: await resolvePublicHost(smtpHost),
    port,
    secure: port === 465,
    // Without encryption the password would travel in the open
    requireTLS: port !== 465 && process.env.ALLOW_PRIVATE_NETWORK !== "true",
    tls: { servername: smtpHost },
    auth: { user: smtpUser, pass: smtpPass },
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  });
}

const email: ChannelSender = {
  async send(credentials, to, text, metadata) {
    const transport = await mailServer(credentials);
    const subject = String(metadata.subject || "Your message");
    try {
      await transport.sendMail({
        from: credentials.fromAddress || credentials.smtpUser,
        to,
        // The customer's answer has to come back here, not to the mailbox that sends
        replyTo: credentials.inboundAddress,
        subject: /^re:/i.test(subject) ? subject : `Re: ${subject}`,
        text: plainText(text),
        ...(metadata.messageId && { inReplyTo: metadata.messageId, references: metadata.messageId }),
        // Keeps out-of-office programs from answering, which could go on forever
        headers: { "Auto-Submitted": "auto-replied" },
      });
      return { success: true };
    } catch (error: any) {
      // 4xx means "try later" in SMTP; 5xx and a wrong password are final
      const permanent = error.responseCode >= 500 || error.code === "EAUTH" || error.code === "EENVELOPE";
      return { success: false, error: `Email: ${error.message}`, permanent };
    } finally {
      transport.close();
    }
  },
  async verify(credentials) {
    const transport = await mailServer(credentials);
    try {
      await transport.verify();
    } finally {
      transport.close();
    }
  },
};

export const channelSenders: Record<OutboundChannel, ChannelSender> = { whatsapp, email, sms, slack };
