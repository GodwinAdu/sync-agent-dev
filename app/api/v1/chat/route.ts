import { openai } from "@ai-sdk/openai";
import { generateText, streamText, convertToModelMessages, stepCountIs } from "ai";
import { authenticateApiKey } from "@/lib/auth/api-key";
import { createConnector } from "@/lib/agent/connectors";
import { createAgentTools } from "@/lib/agent/tools/database";
import { createAdvancedTools } from "@/lib/agent/tools/advanced";
import { buildSystemPrompt } from "@/lib/agent/system-prompt";
import { AgentOrchestrator } from "@/lib/agent/orchestrator";
import type { CollectionSchema } from "@/lib/agent/connectors";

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

// ── Token management ─────────────────────────────────────────────────────────
// ~4 chars per token for English text is a reasonable estimate
const CHARS_PER_TOKEN = 4;
const TOKEN_WARN_THRESHOLD = 80_000;  // ~20k tokens — warn the user
const TOKEN_AUTO_COMPACT   = 110_000; // ~27k tokens — auto-compact before sending
const TOKEN_HARD_LIMIT     = 140_000; // ~35k tokens — force trim oldest messages

function estimateTokenChars(messages: any[]): number {
  return messages.reduce((sum: number, m: any) => {
    if (typeof m.content === "string") return sum + m.content.length;
    if (m.parts) return sum + m.parts.reduce((s: number, p: any) => s + (p.text?.length || JSON.stringify(p.result || "").length || 0), 0);
    return sum;
  }, 0);
}

/**
 * Summarize older messages into a single compact message.
 * Keeps the last `keepRecent` messages intact.
 */
async function compactHistory(messages: any[], keepRecent = 6): Promise<{ messages: any[]; compacted: boolean }> {
  if (messages.length <= keepRecent + 2) return { messages, compacted: false };

  const old = messages.slice(0, -keepRecent);
  const recent = messages.slice(-keepRecent);

  // Build a text summary of old messages for the AI to compress
  const oldText = old.map((m: any) => {
    const role = m.role || "unknown";
    const text = typeof m.content === "string" ? m.content
      : m.parts?.map((p: any) => p.text || JSON.stringify(p.result || "").slice(0, 300)).join(" ") || "";
    return `${role}: ${text.slice(0, 500)}`;
  }).join("\n");

  try {
    const result = await generateText({
      model: openai("gpt-4o-mini"),
      prompt: `Summarize this conversation history in 2-3 concise sentences. Focus on what was discussed, what data was queried, and any important results. Be factual and brief:\n\n${oldText.slice(0, 4000)}`,
      temperature: 0.1,
      maxOutputTokens: 200,
    });

    const summaryMsg = {
      id: "summary_" + Date.now(),
      role: "assistant",
      parts: [{ type: "text", text: `📋 **Conversation summary:** ${result.text}` }],
    };

    return { messages: [summaryMsg, ...recent], compacted: true };
  } catch {
    // If summarization fails, just trim old messages
    return { messages: recent, compacted: true };
  }
}

/**
 * Hard trim: just keep the most recent messages to stay under the limit.
 */
function hardTrimMessages(messages: any[], targetChars: number): any[] {
  let total = 0;
  const result: any[] = [];
  // Walk backwards, keep messages until we hit the budget
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    const size = typeof m.content === "string" ? m.content.length
      : m.parts?.reduce((s: number, p: any) => s + (p.text?.length || JSON.stringify(p.result || "").length || 0), 0) || 0;
    if (total + size > targetChars && result.length >= 2) break;
    total += size;
    result.unshift(m);
  }
  return result;
}

const connectorCache = new Map<string, { connector: any; expiresAt: number }>();
const CACHE_TTL = 2 * 60 * 1000;
const CACHE_MAX_SIZE = 50;

// Periodically prune expired entries to prevent unbounded growth
function pruneConnectorCache() {
  const now = Date.now();
  for (const [key, entry] of connectorCache) {
    if (entry.expiresAt < now) {
      try { entry.connector.disconnect?.(); } catch {}
      connectorCache.delete(key);
    }
  }
  // Hard cap: if still too large, evict oldest entries
  if (connectorCache.size > CACHE_MAX_SIZE) {
    const entries = [...connectorCache.entries()].sort((a, b) => a[1].expiresAt - b[1].expiresAt);
    const toRemove = entries.slice(0, connectorCache.size - CACHE_MAX_SIZE);
    for (const [key, entry] of toRemove) {
      try { entry.connector.disconnect?.(); } catch {}
      connectorCache.delete(key);
    }
  }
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

async function getConnector(cacheKey: string, dbType: string, connectionString: string) {
  pruneConnectorCache();
  const cached = connectorCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.connector;

  const connector = createConnector(dbType, connectionString);
  await connector.connect();
  connectorCache.set(cacheKey, { connector, expiresAt: Date.now() + CACHE_TTL });
  return connector;
}

const STATUS_PREFIX = "__sa_status:";
function statusLine(step: string, label: string): string {
  return `\n${STATUS_PREFIX}${JSON.stringify({ step, label })}\n`;
}

/**
 * Compress a tool result to fit within a token budget.
 * - Arrays: cap at 10 records, trim each record's fields
 * - Objects: trim long string values
 * - Total JSON size capped at 3000 chars (~750 tokens)
 * This lets the agent chain 30+ tools without blowing up context.
 */
const MAX_RESULT_CHARS = 3000;
const MAX_RESULT_ROWS = 10;

function compressToolResult(result: any, toolName: string): any {
  if (!result || typeof result !== "object") return result;

  // If it has a data array (query results), compress it
  if (result.data && Array.isArray(result.data)) {
    const totalRows = result.data.length;
    // Keep only first N rows
    if (totalRows > MAX_RESULT_ROWS) {
      result.data = result.data.slice(0, MAX_RESULT_ROWS);
      result.truncated = true;
      result.totalCount = result.count || totalRows;
      result.count = MAX_RESULT_ROWS;
      result.note = `Showing ${MAX_RESULT_ROWS} of ${totalRows}. Ask for more or refine your query.`;
    }
    // Trim long field values within each record
    result.data = result.data.map((row: any) => trimRecord(row));
  }

  // Final safety: if the entire result JSON is still too large, summarize it
  const json = JSON.stringify(result);
  if (json.length > MAX_RESULT_CHARS) {
    // For query results, reduce further
    if (result.data && Array.isArray(result.data)) {
      const keep = Math.max(3, Math.floor(MAX_RESULT_CHARS / (json.length / result.data.length)));
      result.data = result.data.slice(0, keep);
      result.truncated = true;
      result.note = `Result too large. Showing ${keep} records. Use count_documents for totals or refine your query.`;
    }
  }

  return result;
}

function trimRecord(record: any): any {
  if (!record || typeof record !== "object") return record;
  const trimmed: any = {};
  for (const [key, value] of Object.entries(record)) {
    if (typeof value === "string" && value.length > 150) {
      trimmed[key] = value.slice(0, 150) + "...";
    } else if (Array.isArray(value) && value.length > 5) {
      trimmed[key] = value.slice(0, 5);
    } else {
      trimmed[key] = value;
    }
  }
  return trimmed;
}

export async function POST(request: Request) {
  const auth = await authenticateApiKey(request);
  if (auth instanceof Response) {
    // Add CORS headers to auth error responses
    const headers = new Headers(auth.headers);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
    return new Response(auth.body, { status: auth.status, headers });
  }

  const { project, logRequest } = auth;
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

  const { messages, connectionString, clientTools, filter, operations, toolsOnly, context, systemInstruction, confirmWrites, language, maxResults, sensitiveFields } = body;
  const startTime = Date.now();
  const mandatoryFilter: Record<string, any> = (filter && typeof filter === "object" && !Array.isArray(filter)) ? filter : {};

  // Extract key prefix early — needed for per-key scoping and rate limiting
  const keyPrefix = request.headers.get("authorization")?.replace("Bearer ", "").substring(0, 12) || "";

  // Intersect client-requested operations with project's allowed operations
  // Client can only restrict further — never grant more than the project allows
  // Per-key scoping: if the key has operations set, intersect with those too
  const keyEntry = project.apiKeys.find((k: any) => k.prefix === keyPrefix);
  const keyOps: string[] | null = (keyEntry?.operations && keyEntry.operations.length > 0) ? keyEntry.operations as string[] : null;
  let projectOps: string[] = [...project.allowedOperations];
  if (keyOps) {
    projectOps = projectOps.filter((op) => keyOps.includes(op));
  }
  const effectiveOps: string[] = operations && Array.isArray(operations)
    ? projectOps.filter((op) => operations.includes(op))
    : projectOps;

  // Determine which AI model to use
  const ALLOWED_MODELS = ["gpt-4o-mini", "gpt-4o", "gpt-4-turbo"];
  const projectModel = project.aiModel && ALLOWED_MODELS.includes(project.aiModel) ? project.aiModel : "gpt-4o-mini";
  // Only enterprise/custom plans can use non-default models
  const effectiveModel = (project.plan === "enterprise") ? projectModel : "gpt-4o-mini";

  // Extract user's last message for logging
  const lastUserMessage = messages.filter((m: any) => m.role === "user").pop();
  const userMessageText = lastUserMessage?.parts?.[0]?.text || lastUserMessage?.content || null;

  if (!messages || !Array.isArray(messages)) {
    logRequest({ status: 400, latencyMs: Date.now() - startTime, error: "messages array is required" });
    return Response.json({ error: "messages array is required" }, { status: 400, headers: CORS_HEADERS });
  }
  // toolsOnly mode requires client tools; otherwise connectionString is needed
  const hasClientTools = clientTools && typeof clientTools === "object" && Object.keys(clientTools).length > 0;
  if (!connectionString && !(toolsOnly && hasClientTools)) {
    logRequest({ status: 400, latencyMs: Date.now() - startTime, error: "connectionString is required" });
    return Response.json({ error: "connectionString is required — pass it via the SDK config, or use toolsOnly with custom tools" }, { status: 400, headers: CORS_HEADERS });
  }

  try {
    const cacheKey = connectionString ? `${project._id}_${simpleHash(connectionString)}` : `${project._id}_toolsonly`;
    const encoder = new TextEncoder();

    // Rate limit: max 5 requests per 10s per API key
    if (!checkRateLimit(keyPrefix)) {
      logRequest({ status: 429, latencyMs: Date.now() - startTime, error: "Rate limit exceeded" });
      return Response.json({ error: "Too many requests. Please wait a moment before sending another message." }, { status: 429 });
    }

    // Run the agent work and stream status + response
    const requestTimeout = AbortSignal.timeout(90_000);
    const responseStream = new ReadableStream({
      async start(controller) {
        try {
          // When toolsOnly is true, skip DB connection and schema entirely
          const useToolsOnly = toolsOnly === true && clientTools && Object.keys(clientTools).length > 0;

          let connector: any = null;
          let schema: CollectionSchema[] = [];

          if (!useToolsOnly) {
            connector = await getConnector(cacheKey, project.dbType, connectionString);
            controller.enqueue(encoder.encode(statusLine("connecting", "Connecting to database...")));
            // Schema discovery
            const cacheAge = project.schemaCachedAt
              ? Date.now() - new Date(project.schemaCachedAt).getTime()
              : Infinity;

            const hasFreshCache =
              cacheAge < 5 * 60 * 1000 &&
              project.schemaCache &&
              Object.keys(project.schemaCache).length > 0;

            if (hasFreshCache) {
              schema = Object.values(project.schemaCache) as CollectionSchema[];
            } else {
              controller.enqueue(encoder.encode(statusLine("schema", "Discovering schema...")));
              schema = await connector.discoverSchema();
              if (schema.length > 0) {
                project.schemaCache = Object.fromEntries(schema.map((s: CollectionSchema) => [s.name, s]));
                project.schemaCachedAt = new Date();
                await project.save();
              }
            }

            // Filter schema to only show allowed collections to the agent
            const allowed = project.allowedCollections as string[];
            const blocked = project.blockedCollections as string[];
            if (allowed.length > 0 || blocked.length > 0) {
              schema = schema.filter((s) => {
                const name = s.name.toLowerCase();
                if (blocked.some((b: string) => b.toLowerCase() === name)) return false;
                if (allowed.length > 0 && !allowed.some((a: string) => a.toLowerCase() === name)) return false;
                return true;
              });
            }
          }

          let allDatabaseTools: Record<string, any> = {};
          if (!useToolsOnly && connector) {
            const defaultLimit = (typeof maxResults === "number" && maxResults > 0) ? maxResults : 50;
            const tools = createAgentTools(
              connector, schema,
              effectiveOps,
              project.allowedCollections,
              project.blockedCollections,
              mandatoryFilter,
              defaultLimit
            );
            const advancedTools = createAdvancedTools(connector, schema, effectiveOps, mandatoryFilter);
            allDatabaseTools = { ...tools, ...advancedTools };
          }

          const systemPrompt = useToolsOnly
            ? buildToolsOnlyPrompt(project.name, clientTools, context, systemInstruction, language)
            : buildSystemPrompt(project.name, project.dbType, schema, effectiveOps, mandatoryFilter, context, systemInstruction, confirmWrites, language, sensitiveFields);

          // Set up the orchestrator for self-healing tool execution
          const orchestrator = new AgentOrchestrator();
          orchestrator.setEventCallback((event) => {
            controller.enqueue(encoder.encode(statusLine(event.type, event.message)));
          });
          // Auto-refresh schema when a tool hits a "collection not found" type error
          if (!useToolsOnly && connector) {
            orchestrator.setSchemaRefresher(async () => {
              controller.enqueue(encoder.encode(statusLine("schema", "Refreshing schema...")));
              const freshSchema = await connector.discoverSchema();
              if (freshSchema.length > 0) {
                schema = freshSchema;
                project.schemaCache = Object.fromEntries(freshSchema.map((s: CollectionSchema) => [s.name, s]));
                project.schemaCachedAt = new Date();
                await project.save();
              }
              return freshSchema;
            });
          }

          let allTools = { ...allDatabaseTools };
          if (clientTools && typeof clientTools === "object") {
            for (const [name, def] of Object.entries(clientTools) as [string, any][]) {
              allTools[`client_${name}`] = {
                description: def.description || name,
                inputSchema: jsonSchemaFromParams(def.inputSchema || {}),
                execute: async (args: any) => ({ __clientToolCall: true, name, args }),
              };
            }
          }

          // Wrap tools with: status emission + orchestrator self-healing
          const instrumentedTools: Record<string, any> = {};
          for (const [name, toolDef] of Object.entries(allTools)) {
            // Wrap the raw execute with orchestrator recovery
            const selfHealingExecute = orchestrator.wrapToolExecute(name, toolDef.execute, schema);

            instrumentedTools[name] = {
              ...toolDef,
              execute: async (args: any) => {
                const label = name === "query_documents"     ? `Querying ${args.collection}...`
                            : name === "count_documents"     ? `Counting ${args.collection}...`
                            : name === "aggregate_documents" ? `Aggregating ${args.collection}...`
                            : name === "create_document"     ? `Creating record in ${args.collection}...`
                            : name === "update_document"     ? `Updating ${args.collection}...`
                            : name === "delete_document"     ? `Deleting from ${args.collection}...`
                            : name === "get_schema"          ? "Reading schema..."
                            : `Running ${name}...`;
                controller.enqueue(encoder.encode(statusLine("querying", label)));
                // Self-healing execute: retries on throw, returns structured error on failure
                const result = await selfHealingExecute(args);
                // Emit structured data for read tools
                if (result?.success && result?.data && ["query_documents","aggregate_documents"].includes(name)) {
                  const dataLine = `\n__sa_data:${JSON.stringify({ tool: name, collection: args.collection, data: result.data, count: result.count })}\n`;
                  controller.enqueue(encoder.encode(dataLine));
                }
                // Compress tool results to prevent context overflow during multi-step tasks
                return compressToolResult(result, name);
              },
            };
          }

          controller.enqueue(encoder.encode(statusLine("thinking", "Thinking...")));

          // ── Token management: estimate, warn, compact, trim ──────────────
          let processedMessages = messages;
          const charEstimate = estimateTokenChars(messages) + systemPrompt.length;
          console.log(`[SyncAgent] Message chars: ${estimateTokenChars(messages)}, System prompt chars: ${systemPrompt.length}, Total: ${charEstimate}, Messages count: ${messages.length}`);

          if (charEstimate > TOKEN_HARD_LIMIT) {
            controller.enqueue(encoder.encode(statusLine("context_warning", "⚠️ Context too large — trimming old messages to continue.")));
            processedMessages = hardTrimMessages(messages, TOKEN_HARD_LIMIT - systemPrompt.length);
            console.log(`[SyncAgent] Hard trimmed: ${messages.length} → ${processedMessages.length} messages`);
          } else if (charEstimate > TOKEN_AUTO_COMPACT) {
            controller.enqueue(encoder.encode(statusLine("compacting", "Compacting conversation history...")));
            const { messages: compacted } = await compactHistory(messages);
            processedMessages = compacted;
            controller.enqueue(encoder.encode(`\n__sa_action:${JSON.stringify({ type: "context_compacted", originalSize: messages.length, newSize: compacted.length })}\n`));
            console.log(`[SyncAgent] Auto-compacted: ${messages.length} → ${compacted.length} messages`);
          } else if (charEstimate > TOKEN_WARN_THRESHOLD) {
            controller.enqueue(encoder.encode(`\n__sa_action:${JSON.stringify({ type: "context_warning", charEstimate, threshold: TOKEN_AUTO_COMPACT })}\n`));
          }

          const result = streamText({
            model: openai(effectiveModel),
            system: systemPrompt,
            messages: await convertToModelMessages(processedMessages),
            tools: instrumentedTools,
            maxOutputTokens: 8192,
            temperature: 0.3,
            stopWhen: stepCountIs(80),
            abortSignal: requestTimeout,
          });

          // Pipe the text stream to the client, tracking actual content length
          let textLength = 0;
          const reader = result.toTextStreamResponse().body?.getReader();
          const decoder = new TextDecoder();
          if (reader) {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              controller.enqueue(value);
              // toTextStreamResponse() returns plain text — count all non-status bytes
              const chunk = decoder.decode(value, { stream: true });
              for (const line of chunk.split("\n")) {
                const trimmed = line.trim();
                // Skip our own status/data/action lines
                if (trimmed.startsWith(STATUS_PREFIX) || trimmed.startsWith("__sa_data:") || trimmed.startsWith("__sa_action:")) continue;
                textLength += trimmed.length;
              }
            }
          }

          // If the model produced no actual text, it's an empty response
          // This can happen when context is too large or the model gets confused
          if (textLength === 0) {
            console.log(`[SyncAgent] Empty response detected. Retrying with trimmed context...`);
            // Retry with just the last 2 messages and a shorter system prompt
            try {
              const retryMessages = processedMessages.slice(-2);
              const retryResult = streamText({
                model: openai("gpt-4o-mini"),
                system: "You are SyncAgent, an AI database assistant. Answer the user's question. If you need data, use the available tools.",
                messages: await convertToModelMessages(retryMessages),
                tools: instrumentedTools,
                maxOutputTokens: 8192,
                temperature: 0.3,
                stopWhen: stepCountIs(20),
                abortSignal: requestTimeout,
              });
              const retryReader = retryResult.toTextStreamResponse().body?.getReader();
              let retryHasText = false;
              if (retryReader) {
                while (true) {
                  const { done, value } = await retryReader.read();
                  if (done) break;
                  controller.enqueue(value);
                  const retryChunk = decoder.decode(value, { stream: true });
                  for (const line of retryChunk.split("\n")) {
                    if (line.startsWith("0:")) retryHasText = true;
                  }
                }
              }
              if (!retryHasText) {
                controller.enqueue(encoder.encode(
                  "\n⚠️ The AI returned an empty response. " +
                  "Please start a **New Conversation** to continue.\n"
                ));
                controller.enqueue(encoder.encode(`\n__sa_action:${JSON.stringify({ type: "force_compact" })}\n`));
              }
            } catch (retryErr: any) {
              console.log(`[SyncAgent] Retry also failed: ${retryErr.message}`);
              controller.enqueue(encoder.encode(`\nError: ${retryErr.message}\n`));
            }
          }

          controller.enqueue(encoder.encode(statusLine("done", "Done")));
          logRequest({ status: 200, latencyMs: Date.now() - startTime, toolsUsed: Object.keys(allTools), userMessage: userMessageText?.slice(0, 500), keyPrefix });
        } catch (e: any) {
          const isTimeout = e.name === "TimeoutError" || e.message?.includes("timeout");
          const msg = isTimeout ? "Request timed out — the database or AI took too long to respond. Please try again." : e.message;
          controller.enqueue(encoder.encode(`\nError: ${msg}\n`));
          logRequest({ status: isTimeout ? 504 : 500, latencyMs: Date.now() - startTime, error: msg });
        } finally {
          releaseRateLimit(keyPrefix);
          controller.close();
        }
      },
    });

    return new Response(responseStream, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff", ...CORS_HEADERS },
    });
  } catch (e: any) {
    logRequest({ status: 500, latencyMs: Date.now() - startTime, error: e.message });
    return Response.json({ error: `Agent error: ${e.message}` }, { status: 500, headers: CORS_HEADERS });
  }
}

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36);
}

function jsonSchemaFromParams(params: Record<string, any>) {
  const properties: Record<string, any> = {};
  const required: string[] = [];
  for (const [key, val] of Object.entries(params)) {
    properties[key] = { type: val.type || "string", description: val.description };
    if (val.enum) properties[key].enum = val.enum;
    if (val.required !== false) required.push(key);
  }
  return { type: "object" as const, properties, required };
}

function buildToolsOnlyPrompt(projectName: string, clientTools: Record<string, any>, context?: Record<string, any>, systemInstruction?: string, language?: string): string {
  const toolList = Object.entries(clientTools)
    .map(([name, def]: [string, any]) => `- client_${name}: ${def.description || name}`)
    .join("\n");

  const contextBlock = context && Object.keys(context).length > 0
    ? `\nUSER CONTEXT\n${Object.entries(context).map(([k, v]) => `- ${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join("\n")}\nUse this context to understand what the user is looking at and personalize responses. Reference it when relevant.\n`
    : "";

  const instructionBlock = systemInstruction
    ? `\nCUSTOM INSTRUCTIONS\n${systemInstruction}\n`
    : "";

  return `You are SyncAgent — AI assistant for "${projectName}".
${instructionBlock}
You ONLY have access to the custom tools provided below. Do NOT attempt any database operations.
Use these tools to fulfill the user's requests. If a request cannot be handled by the available tools, explain what tools are available and suggest how the user can rephrase their request.
${contextBlock}
AVAILABLE TOOLS
${toolList}

RULES
- ONLY call the tools listed above. You have no other capabilities.
- Be direct and concise. Use markdown for formatting.
- If a tool fails, explain the error in plain English and suggest alternatives.
- Chain multiple tool calls when needed to complete complex tasks.${language ? `\n- ALWAYS respond in ${language}. Every word of your response must be in ${language}.` : ""}`;
}
