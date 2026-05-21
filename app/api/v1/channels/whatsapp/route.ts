import { NextRequest } from "next/server";
import crypto from "crypto";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import { ChannelRouter } from "@/lib/agent/customer/channel-router";
import { processChannelMessage } from "@/lib/agent/customer/channel-pipeline";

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

  if (mode === "subscribe" && token === verifyToken) {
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

  // Validate webhook signature
  if (!verifyWhatsAppSignature(body, signature)) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  const payload = JSON.parse(body);

  // WhatsApp sends status updates and messages — only process messages
  const entry = payload.entry?.[0];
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
        "credentials.phoneNumberId": phoneNumberId,
      },
    },
  });

  if (!project) {
    return Response.json({ error: "No project found for this phone number" }, { status: 404 });
  }

  // Normalize the message and process through the full Customer Agent pipeline
  const router = new ChannelRouter();
  const message = router.normalize("whatsapp", payload);

  // Process through Customer Agent pipeline (includes sentiment analysis,
  // escalation detection, AI response, and outbound delivery)
  processChannelMessage(project, message, router).catch((err) => {
    console.error("[WhatsApp Channel] Pipeline error:", err.message);
  });

  // Acknowledge receipt immediately (WhatsApp requires fast response)
  return Response.json({ received: true });
}

/**
 * Verify the WhatsApp webhook signature using HMAC-SHA256.
 * Meta signs payloads with the app secret.
 */
function verifyWhatsAppSignature(body: string, signature: string): boolean {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) {
    // If no secret is configured, skip verification (development mode)
    return true;
  }

  if (!signature) {
    return false;
  }

  const expectedSignature =
    "sha256=" +
    crypto.createHmac("sha256", appSecret).update(body).digest("hex");

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}
