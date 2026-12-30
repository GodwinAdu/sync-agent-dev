import { NextRequest } from "next/server";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import { ChannelRouter } from "@/lib/agent/customer/channel-router";
import { processChannelMessage } from "@/lib/agent/customer/channel-pipeline";
import { channelCredentials, signedBy, validSlackSignature } from "@/lib/agent/customer/webhook-signatures";
import { parseJson } from "@/lib/net/parse-json";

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

  const payload = parseJson(body);
  if (!payload) return Response.json({ error: "Invalid JSON" }, { status: 400 });

  // Slack calls this while you set the address up, before the project has a secret
  if (payload.type === "url_verification") {
    return Response.json({ challenge: String(payload.challenge) });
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

  // The project is the one whose Slack app signed this message
  const connected = await Project.find({
    "customerAgent.enabled": true,
    "customerAgent.channels": { $elemMatch: { type: "slack", status: "connected" } },
  });
  const signed = connected.filter((candidate) =>
    signedBy([channelCredentials(candidate, "slack").signingSecret], (secret) => validSlackSignature(secret, body, timestamp, signature))
  );
  if (signed.length === 0) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  // One Slack app can serve several workspaces, each with its own project
  const project =
    signed.find((candidate) => channelCredentials(candidate, "slack").teamId === teamId) ??
    (signed.length === 1 && !channelCredentials(signed[0], "slack").teamId ? signed[0] : null);
  if (!project) {
    return Response.json({ error: "No project found for this Slack workspace" }, { status: 404 });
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
