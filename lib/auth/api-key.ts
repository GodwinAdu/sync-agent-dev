import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { connectPlatformDB } from "../db/platform";
import Project from "../models/project";
import RequestLog from "../models/request-log";
import type { IProject } from "../models/project";

export interface AuthResult {
  project: IProject;
  /** What this key may do: the project's operations, limited further by the key's own. */
  operations: string[];
  logRequest: (data: { status: number; latencyMs: number; toolsUsed?: string[]; error?: string | null; tokensUsed?: number; userMessage?: string | null; keyPrefix?: string | null; failedTool?: string | null }) => void;
}

// bcrypt is slow on purpose, and a waiting chat asks every few seconds. A key that was
// right for a stored hash stays right for it; a revoked key has no stored hash any more.
const checkedKeys = new Map<string, string>();

async function matches(key: string, hash: string): Promise<boolean> {
  const digest = createHash("sha256").update(key).digest("base64");
  if (checkedKeys.get(digest) === hash) return true;
  if (!(await bcrypt.compare(key, hash))) return false;
  if (checkedKeys.size >= 1000) checkedKeys.clear();
  checkedKeys.set(digest, hash);
  return true;
}

/** `count: false` is for requests that only ask for news, which shouldn't count as usage. */
export async function authenticateApiKey(request: Request, { count = true } = {}): Promise<AuthResult | Response> {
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
  if (!keyEntry || !(await matches(key, keyEntry.key))) {
    return new Response(JSON.stringify({ error: "Invalid API key" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (count) {
    // Count requests per month, for the dashboard
    const now = new Date();
    const periodStart = project.usage?.periodStart ?? now;
    const isNewMonth = now.getFullYear() !== periodStart.getFullYear() || now.getMonth() !== periodStart.getMonth();

    if (isNewMonth) {
      project.usage = { requestsThisMonth: 0, periodStart: now };
    }

    // Increment usage and update last used
    project.usage.requestsThisMonth += 1;
    keyEntry.lastUsedAt = now;
    await project.save();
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

  const keyOperations: string[] = keyEntry.operations ?? [];
  const operations = project.allowedOperations.filter((op: string) => keyOperations.length === 0 || keyOperations.includes(op));

  return { project, operations, logRequest };
}
