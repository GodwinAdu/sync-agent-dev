import { NextRequest } from "next/server";
import crypto from "crypto";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import { ChannelRouter } from "@/lib/agent/customer/channel-router";
import { processChannelMessage } from "@/lib/agent/customer/channel-pipeline";

/**
 * Twilio SMS webhook handler.
 *
 * Receives incoming SMS messages from Twilio. Validates the request
 * signature using Twilio's X-Twilio-Signature header, normalizes the
 * payload, routes through the Customer Agent pipeline, and delivers
 * responses back via SMS.
 *
 * Twilio sends webhooks as application/x-www-form-urlencoded by default,
 * but we also support JSON payloads.
 *
 * Requirements: 2.3, 2.7, 9.1-9.4
 */

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") || "";
  let payload: Record<string, string>;
  let rawBody: string;

  if (contentType.includes("application/x-www-form-urlencoded")) {
    rawBody = await request.text();
    payload = Object.fromEntries(new URLSearchParams(rawBody));
  } else {
    rawBody = await request.text();
    payload = JSON.parse(rawBody);
  }

  const twilioSignature = request.headers.get("x-twilio-signature") || "";

  // Validate Twilio signature
  if (!verifyTwilioSignature(request.url, payload, twilioSignature)) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  // Extract the "To" number to identify which project this belongs to
  const toNumber = payload.To || payload.to;
  if (!toNumber) {
    return Response.json({ error: "Missing recipient number" }, { status: 400 });
  }

  await connectPlatformDB();

  // Find the project with this Twilio phone number configured
  const project = await Project.findOne({
    "customerAgent.enabled": true,
    "customerAgent.channels": {
      $elemMatch: {
        type: "sms",
        status: "connected",
        "credentials.phoneNumber": toNumber,
      },
    },
  });

  if (!project) {
    return Response.json({ error: "No project found for this phone number" }, { status: 404 });
  }

  // Normalize the message and process through the full Customer Agent pipeline
  const router = new ChannelRouter();
  const message = router.normalize("sms", payload);

  // Process through Customer Agent pipeline (includes sentiment analysis,
  // escalation detection, AI response, and outbound delivery)
  processChannelMessage(project, message, router).catch((err) => {
    console.error("[SMS Channel] Pipeline error:", err.message);
  });

  // Respond with empty TwiML to acknowledge receipt without sending a reply
  // (the pipeline will deliver the response asynchronously via the Channel Router)
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
    {
      status: 200,
      headers: { "Content-Type": "text/xml" },
    }
  );
}

/**
 * Verify the Twilio webhook signature.
 *
 * Twilio signs requests using HMAC-SHA1 over the full URL + sorted POST params.
 * See: https://www.twilio.com/docs/usage/security#validating-requests
 */
function verifyTwilioSignature(
  url: string,
  params: Record<string, string>,
  signature: string
): boolean {
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!authToken) {
    // If no auth token is configured, skip verification (development mode)
    return true;
  }

  if (!signature) {
    return false;
  }

  // Build the data string: URL + sorted params concatenated as key=value
  const sortedKeys = Object.keys(params).sort();
  let data = url;
  for (const key of sortedKeys) {
    data += key + params[key];
  }

  const expectedSignature = crypto
    .createHmac("sha1", authToken)
    .update(data)
    .digest("base64");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  } catch {
    return false;
  }
}
