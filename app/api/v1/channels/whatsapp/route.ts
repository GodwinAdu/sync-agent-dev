import { after, NextRequest } from "next/server";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import { ChannelRouter } from "@/lib/agent/customer/channel-router";
import { processChannelMessage } from "@/lib/agent/customer/channel-pipeline";
import { channelCredentials, signedBy, validMetaSignature } from "@/lib/agent/customer/webhook-signatures";
import { parseJson } from "@/lib/net/parse-json";

/**
 * WhatsApp Business API webhook handler.
 *
 * Handles:
 * - GET: Webhook verification challenge (required by Meta)
 * - POST: Incoming message notifications
 *
 * Validates the webhook signature using the app secret,
 * normalizes the payload, routes through the Customer Agent pipeline,
 * and delivers responses back through WhatsApp.
 *
 * Requirements: 2.1, 2.7, 9.1-9.4
 */

/**
 * GET handler for WhatsApp webhook verification.
 * Meta sends a GET request with a challenge to verify the endpoint.
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  // Verify token matches our configured verify token
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (verifyToken && mode === "subscribe" && token === verifyToken) {
    return new Response(challenge || "", { status: 200 });
  }

  return Response.json({ error: "Verification failed" }, { status: 403 });
}

/**
 * POST handler for incoming WhatsApp messages.
 * Routes through the full Customer Agent pipeline and delivers responses back.
 */
export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get("x-hub-signature-256") || "";

  const payload = parseJson(body);

  // WhatsApp sends status updates and messages — only process messages
  const entry = payload?.entry?.[0];
  const changes = entry?.changes?.[0];
  const value = changes?.value;

  if (!value?.messages || value.messages.length === 0) {
    // Status update or other non-message notification — acknowledge
    return Response.json({ received: true });
  }

  // Extract the phone number ID to identify which project this belongs to
  const phoneNumberId = value.metadata?.phone_number_id;
  if (!phoneNumberId) {
    return Response.json({ error: "Missing phone number ID" }, { status: 400 });
  }

  await connectPlatformDB();

  // Find the project with this WhatsApp phone number ID configured
  const project = await Project.findOne({
    "customerAgent.enabled": true,
    "customerAgent.channels": {
      $elemMatch: {
        type: "whatsapp",
        status: "connected",
        "credentials.phoneNumberId": String(phoneNumberId),
      },
    },
  });

  if (!project) {
    return Response.json({ error: "No project found for this phone number" }, { status: 404 });
  }

  const secrets = [channelCredentials(project, "whatsapp").appSecret, process.env.WHATSAPP_APP_SECRET];
  if (!signedBy(secrets, (secret) => validMetaSignature(secret, body, signature))) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  // One notification can carry several messages
  const router = new ChannelRouter();
  const messages = payload.entry
    .flatMap((e: any) => e?.changes ?? [])
    .map((change: any) => change?.value)
    .filter((v: any) => String(v?.metadata?.phone_number_id) === String(phoneNumberId))
    .flatMap((v: any) => (v.messages ?? []).map((m: any) => ({ ...v, messages: [m] })))
    // Reactions and notices aren't something to answer
    .filter((v: any) => !["reaction", "system", "unsupported"].includes(v.messages[0]?.type))
    .map((v: any) => router.normalize("whatsapp", { entry: [{ changes: [{ value: v }] }] }));

  // Meta waits for this response, so the answers are written afterwards
  after(async () => {
    for (const message of messages) {
      await processChannelMessage(project, message).catch((err) => console.error("[WhatsApp Channel] No answer:", err.message));
    }
  });

  return Response.json({ received: true });
}
