import { after, NextRequest } from "next/server";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import { ChannelRouter } from "@/lib/agent/customer/channel-router";
import { processChannelMessage } from "@/lib/agent/customer/channel-pipeline";
import { signedBy, validEmailSignature } from "@/lib/agent/customer/webhook-signatures";
import { parseJson } from "@/lib/net/parse-json";

/**
 * Inbound email webhook handler.
 *
 * Receives forwarded emails from the email provider (e.g., SendGrid Inbound Parse,
 * Mailgun Routes, or similar). Validates the webhook signature, normalizes the
 * email payload, routes through the Customer Agent pipeline, and delivers
 * responses back via email.
 *
 * Requirements: 2.2, 2.7, 9.1-9.4
 */

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get("x-webhook-signature") || "";
  const timestamp = request.headers.get("x-webhook-timestamp") || "";

  // Validate webhook signature
  if (!signedBy([process.env.EMAIL_WEBHOOK_SECRET], (secret) => validEmailSignature(secret, body, timestamp, signature))) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  const payload = parseJson(body);

  if (isAutomatic(payload)) return Response.json({ received: true });

  const recipients = inboundAddresses(payload);
  if (recipients.length === 0) {
    return Response.json({ error: "Missing recipient address" }, { status: 400 });
  }

  await connectPlatformDB();

  // Find the project with this inbound email address configured
  const project = await Project.findOne({
    "customerAgent.enabled": true,
    "customerAgent.channels": {
      $elemMatch: {
        type: "email",
        status: "connected",
        "credentials.inboundAddress": { $in: recipients },
      },
    },
  });

  if (!project) {
    return Response.json({ error: "No project found for this email address" }, { status: 404 });
  }

  // Normalize the message and process through the full Customer Agent pipeline
  const router = new ChannelRouter();
  const message = router.normalize("email", payload);

  // The provider waits for this response, so the answer is written afterwards
  after(() =>
    processChannelMessage(project, message).catch((err) => console.error("[Email Channel] No answer:", err.message))
  );

  return Response.json({ received: true });
}

/** Every address the mail was sent to, in the formats of the usual providers. */
function inboundAddresses(payload: any): string[] {
  const found = [payload?.to, payload?.envelope?.to, payload?.recipient].flat().filter((v) => typeof v === "string");
  return found.flatMap((text: string) => text.match(/[^\s<>,;"]+@[^\s<>,;"]+/g) ?? []).map((a: string) => a.toLowerCase());
}

/** Bounces and out-of-office notes. Answering them could start two programs writing to each other forever. */
function isAutomatic(payload: any): boolean {
  const sender = String(payload?.from || payload?.sender || payload?.fromEmail || "");
  if (!sender || /(^|<|\s)(mailer-daemon|postmaster|no-?reply|do-?not-?reply)@/i.test(sender)) return true;
  const headers = typeof payload?.headers === "string" ? payload.headers : JSON.stringify(payload?.headers ?? "");
  return /auto-submitted["\s:,]+(?!no\b)[a-z]/i.test(headers) || /precedence["\s:,]+(bulk|junk|list|auto_reply)/i.test(headers);
}
