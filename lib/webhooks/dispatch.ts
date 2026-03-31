import crypto from "crypto";
import Webhook from "../models/webhook";
import { connectPlatformDB } from "../db/platform";

export async function fireWebhook(projectId: string, event: string, payload: Record<string, any>) {
  try {
    await connectPlatformDB();
    const hooks = await Webhook.find({ projectId, events: event, isActive: true }).lean();

    for (const hook of hooks) {
      const body = JSON.stringify({ event, timestamp: new Date().toISOString(), data: payload });
      const signature = crypto.createHmac("sha256", hook.secret).update(body).digest("hex");

      fetch(hook.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-SyncAgent-Signature": signature,
          "X-SyncAgent-Event": event,
        },
        body,
        signal: AbortSignal.timeout(10_000),
      }).catch(() => {}); // fire-and-forget
    }
  } catch {
    // non-blocking — never fail the main request
  }
}
