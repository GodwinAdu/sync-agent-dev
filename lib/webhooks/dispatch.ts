import crypto from "crypto";
import Webhook from "../models/webhook";
import User from "../models/user";
import Project from "../models/project";
import { connectPlatformDB } from "../db/platform";
import { sendMail } from "../email/mailer";
import { usageAlertEmail } from "../email/templates";

export async function fireWebhook(projectId: string, event: string, payload: Record<string, any>) {
  try {
    await connectPlatformDB();

    // Fire HTTP webhooks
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
      }).catch(() => {});
    }

    // Send usage alert emails for threshold events
    if (["usage.50", "usage.80", "usage.100"].includes(event)) {
      const project = await Project.findById(projectId).select("userId name").lean() as any;
      if (project) {
        const owner = await User.findById(project.userId).select("name email").lean() as any;
        if (owner) {
          const tpl = usageAlertEmail({
            ownerName: owner.name,
            projectName: payload.projectName,
            used: payload.used,
            limit: payload.limit,
            percentage: payload.percentage,
            plan: payload.plan,
          });
          sendMail(owner.email, tpl.subject, tpl.html).catch(() => {});
        }
      }
    }
  } catch {
    // non-blocking
  }
}
