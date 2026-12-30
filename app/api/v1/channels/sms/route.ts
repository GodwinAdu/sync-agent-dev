import { NextRequest } from "next/server";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import { ChannelRouter } from "@/lib/agent/customer/channel-router";
import { processChannelMessage } from "@/lib/agent/customer/channel-pipeline";
import { channelCredentials, signedBy, validTwilioSignature } from "@/lib/agent/customer/webhook-signatures";

/**
 * Twilio SMS webhook handler.
 *
 * Receives incoming SMS messages from Twilio. Validates the request
 * signature using Twilio's X-Twilio-Signature header, normalizes the
 * payload, routes through the Customer Agent pipeline, and delivers
 * responses back via SMS.
 *
 * Requirements: 2.3, 2.7, 9.1-9.4
 */

export async function POST(request: NextRequest) {
  // Twilio sends a form, and its signature covers the form's fields
  const payload = Object.fromEntries(new URLSearchParams(await request.text()));
  const signature = request.headers.get("x-twilio-signature") || "";

  // Extract the "To" number to identify which project this belongs to
  const toNumber = payload.To;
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

  // Behind a proxy the request's own address isn't the one Twilio called and signed
  const { pathname, search } = request.nextUrl;
  const urls = [request.url, ...(process.env.NEXT_PUBLIC_APP_URL ? [new URL(pathname + search, process.env.NEXT_PUBLIC_APP_URL).href] : [])];
  const secrets = [channelCredentials(project, "sms").authToken, process.env.TWILIO_AUTH_TOKEN];
  if (!signedBy(secrets, (secret) => urls.some((url) => validTwilioSignature(secret, url, payload, signature)))) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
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
