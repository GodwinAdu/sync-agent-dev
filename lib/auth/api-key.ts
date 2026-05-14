import bcrypt from "bcryptjs";
import { connectPlatformDB } from "../db/platform";
import Project from "../models/project";
import User from "../models/user";
import RequestLog from "../models/request-log";
import { PLAN_LIMITS } from "../models/plans";
import { fireWebhook } from "../webhooks/dispatch";
import type { IProject } from "../models/project";

export interface AuthResult {
  project: IProject;
  logRequest: (data: { status: number; latencyMs: number; toolsUsed?: string[]; error?: string | null; tokensUsed?: number; userMessage?: string | null; keyPrefix?: string | null; failedTool?: string | null }) => void;
}

export async function authenticateApiKey(request: Request): Promise<AuthResult | Response> {
  const key = request.headers.get("authorization")?.replace("Bearer ", "").trim();
  if (!key) {
    return new Response(JSON.stringify({ error: "Missing API key. Pass it as: Authorization: Bearer sa_..." }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  await connectPlatformDB();

  const prefix = key.substring(0, 12);
  const project = await Project.findOne({ "apiKeys.prefix": prefix, isActive: true });

  if (!project) {
    return new Response(JSON.stringify({ error: "Invalid API key" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const keyEntry = project.apiKeys.find((k: any) => k.prefix === prefix);
  if (!keyEntry || !(await bcrypt.compare(key, keyEntry.key))) {
    return new Response(JSON.stringify({ error: "Invalid API key" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Check usage limits
  const now = new Date();
  const periodStart = project.usage?.periodStart ?? now;
  const isNewMonth = now.getFullYear() !== periodStart.getFullYear() || now.getMonth() !== periodStart.getMonth();

  if (isNewMonth) {
    project.usage = { requestsThisMonth: 0, periodStart: now };
  }

  const limits = PLAN_LIMITS[project.plan] || PLAN_LIMITS.free;

  // Trial period: check user's trial, not project's
  const user = await User.findById(project.userId);
  const isOnTrial = user &&
    project.plan === "free" &&
    user.trialEndsAt &&
    new Date(user.trialEndsAt) > now;

  const effectiveLimits = isOnTrial
    ? { requests: 500, collections: Infinity }
    : limits;

  // Enforce request limit
  if (effectiveLimits.requests !== Infinity && project.usage.requestsThisMonth >= effectiveLimits.requests) {
    return new Response(JSON.stringify({
      error: isOnTrial
        ? "Trial request limit reached (500). Create a free account or upgrade to continue."
        : "Monthly request limit reached",
      used: project.usage.requestsThisMonth,
      limit: effectiveLimits.requests,
      plan: isOnTrial ? "trial" : project.plan,
      upgrade_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard`,
    }), {
      status: 429,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Enforce collection limit
  if (effectiveLimits.collections !== Infinity) {
    const cachedCollections = Object.keys(project.schemaCache || {}).length;
    if (cachedCollections > effectiveLimits.collections) {
      return new Response(JSON.stringify({
        error: `Collection limit reached. Your ${project.plan} plan allows ${effectiveLimits.collections} collections, but your database has ${cachedCollections}. Upgrade to access all collections.`,
        limit: effectiveLimits.collections,
        found: cachedCollections,
        plan: project.plan,
        upgrade_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard`,
      }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  // Increment usage and update last used
  const prevCount = project.usage.requestsThisMonth;
  project.usage.requestsThisMonth += 1;
  keyEntry.lastUsedAt = now;
  await project.save();

  // Check usage thresholds and fire webhooks
  if (effectiveLimits.requests !== Infinity) {
    const prevPct = prevCount / effectiveLimits.requests;
    const newPct = project.usage.requestsThisMonth / effectiveLimits.requests;
    const thresholds = [
      { pct: 0.5, event: "usage.50" },
      { pct: 0.8, event: "usage.80" },
      { pct: 1.0, event: "usage.100" },
    ];
    for (const t of thresholds) {
      if (prevPct < t.pct && newPct >= t.pct) {
        fireWebhook(project._id.toString(), t.event, {
          projectId: project._id.toString(),
          projectName: project.name,
          used: project.usage.requestsThisMonth,
          limit: effectiveLimits.requests,
          plan: project.plan,
          percentage: Math.round(newPct * 100),
        });
      }
    }
  }

  // Return a logRequest helper so the chat route can log after completion
  const projectId = project._id;
  function logRequest(data: { status: number; latencyMs: number; toolsUsed?: string[]; error?: string | null; tokensUsed?: number; userMessage?: string | null; keyPrefix?: string | null; failedTool?: string | null }) {
    RequestLog.create({
      projectId,
      status: data.status,
      latencyMs: data.latencyMs,
      toolsUsed: data.toolsUsed || [],
      error: data.error || null,
      tokensUsed: data.tokensUsed || 0,
      userMessage: data.userMessage || null,
      keyPrefix: data.keyPrefix || null,
      failedTool: data.failedTool || null,
    }).catch((err) => {
      console.error("[RequestLog] Failed to log request:", err.message);
    }); // non-blocking
  }

  return { project, logRequest };
}
