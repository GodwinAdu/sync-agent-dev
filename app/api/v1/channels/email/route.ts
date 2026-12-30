import { NextRequest } from "next/server";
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

  // Extract the recipient address to identify the project
  const toAddress = extractInboundAddress(payload);
  if (!toAddress) {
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
        "credentials.inboundAddress": String(toAddress),
      },
    },
  });

  if (!project) {
    return Response.json({ error: "No project found for this email address" }, { status: 404 });
  }

  // Normalize the message and process through the full Customer Agent pipeline
  const router = new ChannelRouter();
  const message = router.normalize("email", payload);

  // Process through Customer Agent pipeline (includes sentiment analysis,
  // escalation detection, AI response, and outbound delivery)
  processChannelMessage(project, message, router).catch((err) => {
    console.error("[Email Channel] Pipeline error:", err.message);
  });

  return Response.json({ received: true });
}

/**
 * Extract the inbound email address from the payload.
 * Supports multiple email provider payload formats.
 */
function extractInboundAddress(payload: any): string | null {
  // Direct "to" field
  if (typeof payload?.to === "string") {
    // Could be "Name <email>" format or just "email"
    const match = payload.to.match(/<([^>]+)>/) || [null, payload.to];
    return match[1] || payload.to;
  }

  // Envelope recipient
  if (payload?.envelope?.to) {
    const recipients = Array.isArray(payload.envelope.to)
      ? payload.envelope.to
      : [payload.envelope.to];
    // Find the inbound.syncagent.io address
    return recipients.find((r: unknown) => String(r).includes("inbound.syncagent.io")) || recipients[0];
  }

  // Recipient field (some providers)
  if (payload?.recipient) {
    return payload.recipient;
  }

  return null;
}
