import { randomUUID } from "node:crypto";
import { authenticateApiKey } from "@/lib/auth/api-key";
import { askDatabaseAgent } from "@/lib/agent/ask-agent";
import { continuationMessages } from "@/lib/agent/client-tools";
import type { DatabaseJob } from "@/lib/agent/job";
import { DEFAULT_SENSITIVE_FIELDS } from "@/lib/agent/sensitive-fields";

export const maxDuration = 120;

// ── CORS headers for cross-origin SDK usage ──────────────────────────────────
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * Detect if the request should be routed to the customer agent pipeline.
 * Returns true if the project has customer agent mode enabled AND the request
 * includes a `customerMode: true` flag or the project is configured to use
 * customer agent mode by default for widget requests.
 *
 * Requirements: 1.1
 */
function shouldRouteToCustomerAgent(project: any, body: any): boolean {
  // Explicit customer mode flag from the SDK/widget
  if (body.customerMode === true) {
    return project.customerAgent?.enabled === true;
  }
  return false;
}

// Per-key rate limiter: max 5 concurrent requests per API key prefix
const rateLimiter = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW = 10_000; // 10 seconds
const RATE_LIMIT_MAX = 5;

function checkRateLimit(prefix: string): boolean {
  const now = Date.now();
  const entry = rateLimiter.get(prefix);
  if (!entry || entry.resetAt < now) {
    rateLimiter.set(prefix, { count: 1, resetAt: now + RATE_LIMIT_WINDOW });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count++;
  return true;
}

function releaseRateLimit(prefix: string) {
  const entry = rateLimiter.get(prefix);
  if (entry) entry.count = Math.max(0, entry.count - 1);
}

export async function POST(request: Request) {
  const auth = await authenticateApiKey(request);
  if (auth instanceof Response) {
    // Add CORS headers to auth error responses
    const headers = new Headers(auth.headers);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
    return new Response(auth.body, { status: auth.status, headers });
  }

  const { project, operations: keyOperations, logRequest } = auth;
  const body = await request.json();

  // ── Customer Agent Mode Detection ──────────────────────────────────────────
  // If the project has customer agent mode enabled and the request indicates
  // customer mode, redirect to the customer-chat pipeline.
  // Requirements: 1.1
  if (shouldRouteToCustomerAgent(project, body)) {
    const { message, conversationId, externalUserId, connectionString, filter, metadata } = body;
    const customerMessage = message || body.messages?.filter((m: any) => m.role === "user").pop()?.parts?.[0]?.text || "";

    if (!customerMessage) {
      return Response.json(
        { error: "message is required for customer agent mode" },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Forward to the customer-chat endpoint internally
    const customerChatUrl = new URL("/api/v1/customer-chat", request.url);
    const customerRequest = new Request(customerChatUrl, {
      method: "POST",
      headers: request.headers,
      body: JSON.stringify({
        message: customerMessage,
        conversationId,
        externalUserId,
        connectionString: connectionString || body.connectionString,
        filter,
        metadata,
      }),
    });

    // Import and call the customer-chat handler directly to avoid network hop
    const { POST: customerChatHandler } = await import("@/app/api/v1/customer-chat/route");
    return customerChatHandler(customerRequest);
  }

  const { messages, connectionString, clientTools, filter, operations, toolsOnly, context, systemInstruction, confirmWrites, language, maxResults } = body;
  const sensitiveFields: string[] = Array.isArray(body.sensitiveFields) ? body.sensitiveFields.map(String) : DEFAULT_SENSITIVE_FIELDS;
  const continuation = continuationMessages(body.continuation);
  // One id for the whole turn, also when it goes on after a custom tool
  const turnId = continuation?.turnId ?? randomUUID();
  const startTime = Date.now();
  const mandatoryFilter: Record<string, any> = (filter && typeof filter === "object" && !Array.isArray(filter)) ? filter : {};

  // Extract key prefix early — needed for per-key scoping and rate limiting
  const keyPrefix = request.headers.get("authorization")?.replace("Bearer ", "").substring(0, 12) || "";

  // Intersect client-requested operations with project's allowed operations
  // Client can only restrict further — never grant more than the project allows
  const effectiveOps: string[] = Array.isArray(operations)
    ? keyOperations.filter((op) => operations.includes(op))
    : keyOperations;

  if (!messages || !Array.isArray(messages)) {
    logRequest({ status: 400, latencyMs: Date.now() - startTime, error: "messages array is required" });
    return Response.json({ error: "messages array is required" }, { status: 400, headers: CORS_HEADERS });
  }

  // Extract user's last message for logging
  const lastUserMessage = messages.filter((m: any) => m.role === "user").pop();
  const userMessageText = lastUserMessage?.parts?.[0]?.text || lastUserMessage?.content || null;

  // toolsOnly mode requires client tools; otherwise connectionString is needed
  const hasClientTools = clientTools && typeof clientTools === "object" && Object.keys(clientTools).length > 0;
  if (!connectionString && !(toolsOnly && hasClientTools)) {
    logRequest({ status: 400, latencyMs: Date.now() - startTime, error: "connectionString is required" });
    return Response.json({ error: "connectionString is required — pass it via the SDK config, or use toolsOnly with custom tools" }, { status: 400, headers: CORS_HEADERS });
  }

  // Rate limit: max 5 requests per 10s per API key
  if (!checkRateLimit(keyPrefix)) {
    logRequest({ status: 429, latencyMs: Date.now() - startTime, error: "Rate limit exceeded" });
    return Response.json({ error: "Too many requests. Please wait a moment before sending another message." }, { status: 429, headers: CORS_HEADERS });
  }

  const job: DatabaseJob = {
    projectId: String(project._id),
    operations: effectiveOps,
    keyPrefix,
    connectionString,
    messages,
    turnId,
    earlier: continuation?.messages,
    clientTools,
    toolsOnly: toolsOnly === true && Boolean(hasClientTools),
    filter: mandatoryFilter,
    context,
    systemInstruction,
    confirmWrites: Boolean(confirmWrites),
    language,
    maxResults,
    sensitiveFields,
  };

  // The agent stops by itself after 90 seconds; this is for an agent server that hangs
  const gone = new AbortController();
  const signal = AbortSignal.any([gone.signal, request.signal, AbortSignal.timeout(110_000)]);
  const encoder = new TextEncoder();
  const reply = new ReadableStream({
    async start(controller) {
      const send = (text: string) => { if (!signal.aborted) controller.enqueue(encoder.encode(text)); };
      const log = { userMessage: typeof userMessageText === "string" ? userMessageText.slice(0, 500) : null, keyPrefix };
      try {
        // Kernova drops the newline a reply starts with, and the SDKs need it before a status line
        send("\n");
        const pieces = askDatabaseAgent(job, signal);
        let next = await pieces.next();
        for (; !next.done; next = await pieces.next()) send(next.value);
        logRequest({ status: 200, ...next.value, latencyMs: Date.now() - startTime, ...log });
      } catch (e: any) {
        if (gone.signal.aborted || request.signal.aborted) {
          logRequest({ status: 499, latencyMs: Date.now() - startTime, error: "The client left before the reply was finished", ...log });
          return;
        }
        const timedOut = e.name === "TimeoutError";
        const error = timedOut ? "Request timed out — the database or AI took too long to respond. Please try again." : e.message;
        controller.enqueue(encoder.encode(`\nError: ${error}\n`));
        logRequest({ status: timedOut ? 504 : 500, latencyMs: Date.now() - startTime, error, ...log });
      } finally {
        releaseRateLimit(keyPrefix);
        if (!gone.signal.aborted) controller.close();
      }
    },
    cancel() {
      gone.abort();
    },
  });

  return new Response(reply, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff", ...CORS_HEADERS },
  });
}
