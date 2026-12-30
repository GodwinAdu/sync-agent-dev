"use server";

import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import Webhook from "@/lib/models/webhook";
import { getCurrentUser } from "@/lib/auth/session";

async function requireProjectAccess(projectId: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  await connectPlatformDB();
  const uid = (user as any)._id;
  const project = await Project.findOne({
    _id: projectId,
    isActive: true,
    $or: [{ userId: uid }, { members: { $elemMatch: { userId: uid, role: { $in: ["owner", "admin"] } } } }],
  });
  if (!project) throw new Error("Not found or insufficient permissions");
  return { user, project };
}

export async function createWebhook(projectId: string, url: string, events: string[]) {
  try {
    await requireProjectAccess(projectId);
    await connectPlatformDB();

    const webhook = await Webhook.create({ projectId, url, events });
    return {
      success: true,
      webhook: {
        id: webhook._id.toString(),
        url: webhook.url,
        events: webhook.events,
        secret: webhook.secret,
        isActive: webhook.isActive,
      },
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function getWebhooks(projectId: string) {
  try {
    await requireProjectAccess(projectId);
    await connectPlatformDB();

    const webhooks = await Webhook.find({ projectId }).sort({ createdAt: -1 }).lean();
    return {
      success: true,
      webhooks: webhooks.map((w: any) => ({
        id: w._id.toString(),
        url: w.url,
        events: w.events,
        secret: w.secret,
        isActive: w.isActive,
        createdAt: w.createdAt,
      })),
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function deleteWebhook(projectId: string, webhookId: string) {
  try {
    await requireProjectAccess(projectId);
    await connectPlatformDB();
    await Webhook.findOneAndDelete({ _id: webhookId, projectId });
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function toggleWebhook(projectId: string, webhookId: string) {
  try {
    await requireProjectAccess(projectId);
    await connectPlatformDB();
    const webhook = await Webhook.findOne({ _id: webhookId, projectId });
    if (!webhook) return { success: false, error: "Webhook not found" };
    webhook.isActive = !webhook.isActive;
    // Webhooks saved before plans were removed may still list usage.* events
    await webhook.save({ validateModifiedOnly: true });
    return { success: true, isActive: webhook.isActive };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
