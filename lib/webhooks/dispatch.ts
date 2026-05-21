import crypto from "crypto";
import Webhook, { IWebhook } from "../models/webhook";
import User from "../models/user";
import Project from "../models/project";
import { connectPlatformDB } from "../db/platform";
import { sendMail } from "../email/mailer";
import { usageAlertEmail } from "../email/templates";

// --- Types ---

export type ConversationWebhookEvent =
  | "conversation.created"
  | "conversation.escalated"
  | "conversation.resolved"
  | "conversation.db_operation";

export interface ConversationCreatedPayload {
  conversationId: string;
  projectId: string;
  customerIdentifier: string;
  channel: string;
  timestamp: string; // ISO 8601
}

export interface ConversationEscalatedPayload {
  conversationId: string;
  escalationReason: string;
  ruleId: string;
}

export interface ConversationResolvedPayload {
  conversationId: string;
  resolvedBy: "ai" | "human";
  durationSeconds: number;
  satisfactionScore: number | null;
}

export interface ConversationDbOperationPayload {
  conversationId: string;
  operationType: "read" | "create" | "update" | "delete";
  collection: string;
  success: boolean;
}

export type WebhookPayload =
  | ConversationCreatedPayload
  | ConversationEscalatedPayload
  | ConversationResolvedPayload
  | ConversationDbOperationPayload
  | Record<string, any>;

// --- HMAC Signature ---

/**
 * Compute HMAC-SHA256 signature for a webhook payload body using the endpoint secret.
 */
export function computeSignature(secret: string, body: string): string {
  return crypto.createHmac("sha256", secret).update(body).digest("hex");
}

// --- Retry Backoff ---

/**
 * Calculate exponential backoff delay for a given attempt number.
 * Attempt 1 → 5s, Attempt 2 → 25s, Attempt 3 → 125s
 * Formula: 5 * 5^(attempt - 1) seconds
 */
export function calculateBackoffMs(attempt: number): number {
  return 5 * Math.pow(5, attempt - 1) * 1000;
}

// --- Payload Construction ---

/**
 * Build the payload for a conversation.created event.
 */
export function buildConversationCreatedPayload(data: {
  conversationId: string;
  projectId: string;
  customerIdentifier: string;
  channel: string;
}): ConversationCreatedPayload {
  return {
    conversationId: data.conversationId,
    projectId: data.projectId,
    customerIdentifier: data.customerIdentifier,
    channel: data.channel,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Build the payload for a conversation.escalated event.
 */
export function buildConversationEscalatedPayload(data: {
  conversationId: string;
  escalationReason: string;
  ruleId: string;
}): ConversationEscalatedPayload {
  return {
    conversationId: data.conversationId,
    escalationReason: data.escalationReason,
    ruleId: data.ruleId,
  };
}

/**
 * Build the payload for a conversation.resolved event.
 */
export function buildConversationResolvedPayload(data: {
  conversationId: string;
  resolvedBy: "ai" | "human";
  durationSeconds: number;
  satisfactionScore: number | null;
}): ConversationResolvedPayload {
  return {
    conversationId: data.conversationId,
    resolvedBy: data.resolvedBy,
    durationSeconds: data.durationSeconds,
    satisfactionScore: data.satisfactionScore,
  };
}

/**
 * Build the payload for a conversation.db_operation event.
 */
export function buildConversationDbOperationPayload(data: {
  conversationId: string;
  operationType: "read" | "create" | "update" | "delete";
  collection: string;
  success: boolean;
}): ConversationDbOperationPayload {
  return {
    conversationId: data.conversationId,
    operationType: data.operationType,
    collection: data.collection,
    success: data.success,
  };
}

// --- Endpoint Filtering ---

/**
 * Filter webhook endpoints to only those that are active and subscribed to the event type.
 */
export function filterEndpoints(
  endpoints: Pick<IWebhook, "isActive" | "events">[],
  event: string
): Pick<IWebhook, "isActive" | "events">[] {
  return endpoints.filter(
    (endpoint) => endpoint.isActive && endpoint.events.includes(event)
  );
}

// --- Delivery with Retry ---

/**
 * Deliver a webhook to a single endpoint with retry logic.
 * Retries up to 3 times with exponential backoff (5s, 25s, 125s).
 * A delivery is considered failed if the endpoint returns a non-2xx status or times out after 10s.
 */
export async function deliverWebhook(
  url: string,
  secret: string,
  event: string,
  payload: Record<string, any>,
  maxAttempts: number = 3
): Promise<{ success: boolean; attempts: number; lastError?: string }> {
  const body = JSON.stringify({ event, timestamp: new Date().toISOString(), data: payload });
  const signature = computeSignature(secret, body);

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-SyncAgent-Signature": signature,
          "X-SyncAgent-Event": event,
        },
        body,
        signal: AbortSignal.timeout(10_000),
      });

      if (response.ok) {
        return { success: true, attempts: attempt };
      }

      // Non-2xx response — retry if attempts remain
      if (attempt < maxAttempts) {
        const delayMs = calculateBackoffMs(attempt);
        await sleep(delayMs);
      } else {
        return {
          success: false,
          attempts: attempt,
          lastError: `HTTP ${response.status}: ${response.statusText}`,
        };
      }
    } catch (error: any) {
      // Network error or timeout — retry if attempts remain
      if (attempt < maxAttempts) {
        const delayMs = calculateBackoffMs(attempt);
        await sleep(delayMs);
      } else {
        return {
          success: false,
          attempts: attempt,
          lastError: error?.message || "Request failed",
        };
      }
    }
  }

  return { success: false, attempts: maxAttempts, lastError: "Max retries exceeded" };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// --- Main Dispatch Function ---

/**
 * Fire a webhook event to all active endpoints subscribed to the event type.
 * For conversation events, uses retry logic with exponential backoff.
 * For usage events, also sends email notifications.
 */
export async function fireWebhook(projectId: string, event: string, payload: Record<string, any>) {
  try {
    await connectPlatformDB();

    // Find active endpoints subscribed to this event
    const hooks = await Webhook.find({ projectId, events: event, isActive: true }).lean();

    const isConversationEvent = event.startsWith("conversation.");

    for (const hook of hooks) {
      if (isConversationEvent) {
        // Use retry logic for conversation events
        deliverWebhook(hook.url, hook.secret, event, payload).catch(() => {});
      } else {
        // Legacy behavior for non-conversation events (fire-and-forget, no retry)
        const body = JSON.stringify({ event, timestamp: new Date().toISOString(), data: payload });
        const signature = computeSignature(hook.secret, body);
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

// --- Convenience Functions for Conversation Events ---

/**
 * Fire a conversation.created webhook event.
 */
export async function fireConversationCreated(data: {
  projectId: string;
  conversationId: string;
  customerIdentifier: string;
  channel: string;
}) {
  const payload = buildConversationCreatedPayload(data);
  await fireWebhook(data.projectId, "conversation.created", payload);
}

/**
 * Fire a conversation.escalated webhook event.
 */
export async function fireConversationEscalated(data: {
  projectId: string;
  conversationId: string;
  escalationReason: string;
  ruleId: string;
}) {
  const payload = buildConversationEscalatedPayload(data);
  await fireWebhook(data.projectId, "conversation.escalated", payload);
}

/**
 * Fire a conversation.resolved webhook event.
 */
export async function fireConversationResolved(data: {
  projectId: string;
  conversationId: string;
  resolvedBy: "ai" | "human";
  durationSeconds: number;
  satisfactionScore: number | null;
}) {
  const payload = buildConversationResolvedPayload(data);
  await fireWebhook(data.projectId, "conversation.resolved", payload);
}

/**
 * Fire a conversation.db_operation webhook event.
 */
export async function fireConversationDbOperation(data: {
  projectId: string;
  conversationId: string;
  operationType: "read" | "create" | "update" | "delete";
  collection: string;
  success: boolean;
}) {
  const payload = buildConversationDbOperationPayload(data);
  await fireWebhook(data.projectId, "conversation.db_operation", payload);
}
