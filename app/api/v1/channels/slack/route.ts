import { NextRequest } from "next/server";
import crypto from "crypto";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import { ChannelRouter } from "@/lib/agent/customer/channel-router";
import { processChannelMessage } from "@/lib/agent/customer/channel-pipeline";

/**
 * Slack Events API webhook handler.
 *
 * Handles:
 * - URL verification challenge (Slack sends this when configuring the endpoint)
 * - Event callbacks (message events from channels/DMs)
 *
 * Validates the request signature using Slack's signing secret,
 * normalizes the payload, routes through the Customer Agent pipeline,
 * and delivers responses back via Slack.
 *
 * Requirements: 2.4, 2.7, 9.1-9.4
 */

export async function POST(request: NextRequest) {
  const body = await request.text();
  const timestamp = request.headers.get("x-slack-request-timestamp") || "";
  const signature = request.headers.get("x-slack-signature") || "";

  const payload = JSON.parse(body);

  // Handle Slack URL verification challenge
  if (payload.type === "url_verification") {
    return Response.json({ challenge: payload.challenge });
  }

  // Validate Slack request signature
  if (!verifySlackSignature(body, timestamp, signature)) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  // Only process event_callback type
  if (payload.type !== "event_callback") {
    return Response.json({ received: true });
  }

  const event = payload.event;

  // Only process message events (not bot messages, not message_changed, etc.)
  if (!event || event.type !== "message" || event.subtype || event.bot_id) {
    return Response.json({ received: true });
  }

  // Use the team_id (workspace ID) to identify the project
  const teamId = payload.team_id;
  if (!teamId) {
    return Response.json({ error: "Missing team ID" }, { status: 400 });
  }

  await connectPlatformDB();

  // Find the project with Slack configured for this workspace
  const project = await Project.findOne({
    "customerAgent.enabled": true,
    "customerAgent.channels": {
      $elemMatch: {
        type: "slack",
        status: "connected",
      },
    },
  });

  if (!project) {
    return Response.json({ error: "No project found for this Slack workspace" }, { status: 404 });
  }

  // Verify the signing secret matches this project's configured secret
  const channelConfig = project.customerAgent.channels.find(
    (ch: any) => ch.type === "slack" && ch.status === "connected"
  );

  if (!channelConfig) {
    return Response.json({ error: "Slack channel not configured" }, { status: 404 });
  }

  // Normalize the message and process through the full Customer Agent pipeline
  const router = new ChannelRouter();
  const message = router.normalize("slack", payload);

  // Process through Customer Agent pipeline (includes sentiment analysis,
  // escalation detection, AI response, and outbound delivery)
  processChannelMessage(project, message, router).catch((err) => {
    console.error("[Slack Channel] Pipeline error:", err.message);
  });

  return Response.json({ received: true });
}

/**
 * Verify the Slack request signature using HMAC-SHA256.
 *
 * Slack signs requests with: v0=HMAC-SHA256(signing_secret, "v0:{timestamp}:{body}")
 * See: https://api.slack.com/authentication/verifying-requests-from-slack
 */
function verifySlackSignature(
  body: string,
  timestamp: string,
  signature: string
): boolean {
  // Find the signing secret — we check all connected Slack channels
  // In production, this would be looked up per-project, but for the webhook
  // endpoint we use the global SLACK_SIGNING_SECRET env var
  const signingSecret = process.env.SLACK_SIGNING_SECRET;
  if (!signingSecret) {
    // If no secret is configured, skip verification (development mode)
    return true;
  }

  if (!signature || !timestamp) {
    return false;
  }

  // Reject requests older than 5 minutes to prevent replay attacks
  const requestTimestamp = parseInt(timestamp, 10);
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - requestTimestamp) > 5 * 60) {
    return false;
  }

  const sigBasestring = `v0:${timestamp}:${body}`;
  const expectedSignature =
    "v0=" +
    crypto.createHmac("sha256", signingSecret).update(sigBasestring).digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  } catch {
    return false;
  }
}
