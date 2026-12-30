import { createConnector, type CollectionSchema, type DBConnector } from "./connectors";
import { ScopedConnector } from "./connectors/scoped";
import { CLIENT_TOOL_PREFIX, clientToolSet, type ClientToolCalls } from "./client-tools";
import { COMPACT_AT, TRIM_AT, WARN_AT, compactHistory, sizeOf, toChatMessages, trimHistory } from "./history";
import type { DatabaseJob } from "./job";
import { runLoop, type LoopResult } from "./loop";
import type { ChatMessage, Model } from "./model";
import { AgentOrchestrator } from "./orchestrator";
import { databaseKey, loadSchema } from "./schema-cache";
import { hideSensitiveSamples, isSensitive, maskSensitive } from "./sensitive-fields";
import { buildSystemPrompt, buildToolsOnlyPrompt } from "./system-prompt";
import { createAdvancedTools } from "./tools/advanced";
import { WRITE_TOOLS, requireConfirmation, writeScope, type PendingWriteStore } from "./tools/confirm-writes";
import { createAgentTools } from "./tools/database";
import { actionLine, dataLine, statusLine, toolCallsLine } from "./wire";

export interface Abilities {
  model: Model;
  /** Sends a piece of the reply: text, or one of the lines in wire.ts. */
  emit: (chunk: string) => void;
  /** Aborted when the person who asked is gone. */
  signal: AbortSignal;
  connect?: (cacheKey: string, dbType: string, connectionString: string) => Promise<DBConnector>;
  pendingWrites?: PendingWriteStore;
  timeoutMs?: number;
}

/** For the request log. */
export interface Report {
  status: number;
  toolsUsed: string[];
  tokensUsed: number;
  error: string | null;
}

const MAX_TOKENS = 8192;
const TEMPERATURE = 0.3;

/** Does one job and streams the reply. Errors are part of the reply, so this never throws. */
export async function runDatabaseAgent(job: DatabaseJob, project: any, can: Abilities): Promise<Report> {
  const { emit } = can;
  const timeout = AbortSignal.timeout(can.timeoutMs ?? 90_000);
  const signal = AbortSignal.any([timeout, can.signal]);
  const report: Report = { status: 200, toolsUsed: [], tokensUsed: 0, error: null };
  const count = (result: LoopResult) => {
    report.toolsUsed = [...new Set([...report.toolsUsed, ...result.toolsUsed])];
    report.tokensUsed += result.tokens;
  };

  try {
    const database = job.toolsOnly ? null : await openDatabase(job, project, can);
    const clientTools = clientToolSet(job.clientTools);
    const tools = { ...clientTools, ...database?.tools };
    const system = database
      ? buildSystemPrompt(project.name, project.dbType, database.schema, job.operations, job.filter, job.context, job.systemInstruction, job.confirmWrites, job.language, job.sensitiveFields)
      : buildToolsOnlyPrompt(project.name, job.clientTools ?? {}, job.context, job.systemInstruction, job.language);

    emit(statusLine("thinking", "Thinking..."));
    const history = await fitHistory(toChatMessages(job.messages), system.length, can);
    const settings = { model: can.model, maxTokens: MAX_TOKENS, temperature: TEMPERATURE, signal, onText: emit };
    const result = await runLoop({ ...settings, system, messages: [...history, ...(job.earlier ?? [])], tools, maxSteps: 80 });
    count(result);

    if (result.pending.length > 0) {
      // Custom tools run in the developer's app, which then continues the turn
      const pending: ClientToolCalls = {
        turnId: job.turnId,
        calls: result.pending.map((c) => ({ id: c.id, name: c.name.slice(CLIENT_TOOL_PREFIX.length), args: c.arguments })),
        messages: [...(job.earlier ?? []), ...result.messages],
      };
      emit(toolCallsLine(pending));
    } else if (!result.text.trim() && (job.earlier || result.toolsUsed.some(isWrite))) {
      // Starting over could repeat a change that was already made
      emit("The actions above finished, but the AI returned no summary. Please ask for the result.");
    } else if (!result.text.trim()) {
      // Too much context, or the model got confused: try once more with less
      const retry = await runLoop({
        ...settings,
        system: "You are SyncAgent, an AI database assistant. Answer the user's question. If you need data, use the available tools.",
        messages: history.slice(-2),
        tools: database?.tools ?? {},
        maxSteps: 20,
      });
      count(retry);
      if (!retry.text.trim()) {
        emit("\n⚠️ The AI returned an empty response. Please start a **New Conversation** to continue.\n");
        emit(actionLine({ type: "force_compact" }));
      }
    }
    emit(statusLine("done", "Done"));
  } catch (error: any) {
    const timedOut = timeout.aborted || /timeout|timed out/i.test(error?.message ?? "");
    report.status = timedOut ? 504 : 500;
    report.error = timedOut
      ? "Request timed out — the database or AI took too long to respond. Please try again."
      : error?.message || String(error);
    emit(`\nError: ${report.error}\n`);
  }
  return report;
}

const LISTS_VALUES = new Set(["field_distribution", "get_distinct_values", "find_duplicates"]);
const isWrite = (tool: string) => WRITE_TOOLS.includes(tool) || tool === "confirm_write";

/** Connects, reads the schema, and makes the tools this job may use. */
async function openDatabase(job: DatabaseJob, project: any, can: Abilities) {
  const { emit } = can;
  const connectionString = job.connectionString!;
  const cacheKey = databaseKey(project._id, connectionString);
  emit(statusLine("connecting", "Connecting to database..."));
  const connector = await (can.connect ?? cachedConnector)(cacheKey, project.dbType, connectionString);

  // Tools only ever get the scoped connector, which enforces every limit
  const scoped = new ScopedConnector(connector, {
    schema: hideSensitiveSamples(await loadSchema(project, connector, connectionString), job.sensitiveFields),
    operations: job.operations,
    allowedCollections: project.allowedCollections,
    blockedCollections: project.blockedCollections,
    mandatoryFilter: job.filter,
  });
  const defaultLimit = typeof job.maxResults === "number" && job.maxResults > 0 ? job.maxResults : 50;
  let tools: Record<string, any> = { ...createAgentTools(scoped, defaultLimit), ...createAdvancedTools(scoped) };
  if (job.confirmWrites) {
    tools = requireConfirmation(tools, {
      projectId: String(project._id),
      scope: writeScope("chat", job.keyPrefix, cacheKey, job.filter),
      requestId: job.turnId,
      store: can.pendingWrites,
    });
  }

  const orchestrator = new AgentOrchestrator();
  orchestrator.setEventCallback((event) => emit(statusLine(event.type, event.message)));
  // A missing table or column can mean the schema changed: read it again for the next turn
  orchestrator.setSchemaRefresher(() => {
    emit(statusLine("schema", "Refreshing schema..."));
    return loadSchema(project, connector, connectionString, { refresh: true });
  });

  const schema: CollectionSchema[] = scoped.schema;
  return {
    schema,
    tools: Object.fromEntries(
      Object.entries(tools).map(([name, tool]) => {
        const execute = orchestrator.wrapToolExecute(name, tool.execute, schema);
        return [name, {
          ...tool,
          execute: async (args: any) => {
            // These tools list a field's values without its name, so masking by name would miss them
            const listed = LISTS_VALUES.has(name) ? [args.fields ?? args.field].flat() : [];
            const hidden = listed.find((field) => isSensitive(field, job.sensitiveFields));
            if (hidden !== undefined) return { success: false, error: `The values of "${hidden}" are hidden` };
            emit(statusLine("querying", toolLabel(name, args)));
            const result: any = maskSensitive(await execute(args), job.sensitiveFields);
            if (result?.success && result.data && (name === "query_documents" || name === "aggregate_documents")) {
              emit(dataLine({ tool: name, collection: args.collection, data: result.data, count: result.count }));
            }
            return compressToolResult(result);
          },
        }];
      })
    ),
  };
}

function toolLabel(name: string, args: any): string {
  switch (name) {
    case "query_documents": return `Querying ${args.collection}...`;
    case "count_documents": return `Counting ${args.collection}...`;
    case "aggregate_documents": return `Aggregating ${args.collection}...`;
    case "create_document": return `Creating record in ${args.collection}...`;
    case "update_document": return `Updating ${args.collection}...`;
    case "delete_document": return `Deleting from ${args.collection}...`;
    case "get_schema": return "Reading schema...";
    default: return `Running ${name}...`;
  }
}

/** Shortens a long conversation, and tells the app when it does or soon will. */
async function fitHistory(messages: ChatMessage[], systemSize: number, can: Abilities): Promise<ChatMessage[]> {
  const size = sizeOf(messages) + systemSize;
  if (size > TRIM_AT) {
    can.emit(statusLine("context_warning", "⚠️ Context too large — trimming old messages to continue."));
    return trimHistory(messages, TRIM_AT - systemSize);
  }
  if (size > COMPACT_AT) {
    can.emit(statusLine("compacting", "Compacting conversation history..."));
    const compacted = await compactHistory(messages, can.model);
    can.emit(actionLine({ type: "context_compacted", originalSize: messages.length, newSize: compacted.length }));
    return compacted;
  }
  if (size > WARN_AT) can.emit(actionLine({ type: "context_warning", charEstimate: size, threshold: COMPACT_AT }));
  return messages;
}

const MAX_RESULT_CHARS = 3000;
const MAX_RESULT_ROWS = 10;

/** Shortens a result for the model, so that it can use many tools in one turn. The app gets all of it. */
export function compressToolResult(result: any): any {
  if (!Array.isArray(result?.data)) return result;
  const total = result.data.length;
  const compressed = { ...result, data: result.data.slice(0, MAX_RESULT_ROWS).map(trimRecord) };
  if (total > MAX_RESULT_ROWS) {
    compressed.truncated = true;
    compressed.totalCount = result.count || total;
    compressed.count = MAX_RESULT_ROWS;
    compressed.note = `Showing ${MAX_RESULT_ROWS} of ${total}. Ask for more or refine your query.`;
  }
  const size = JSON.stringify(compressed, (_key, value) => (typeof value === "bigint" ? String(value) : value)).length;
  if (size > MAX_RESULT_CHARS) {
    const keep = Math.max(3, Math.floor(MAX_RESULT_CHARS / (size / compressed.data.length)));
    if (keep < compressed.data.length) {
      compressed.data = compressed.data.slice(0, keep);
      compressed.truncated = true;
      compressed.note = `Result too large. Showing ${keep} records. Use count_documents for totals or refine your query.`;
    }
  }
  return compressed;
}

function trimRecord(record: any): any {
  if (!record || typeof record !== "object") return record;
  return Object.fromEntries(
    Object.entries(record).map(([key, value]) => {
      if (typeof value === "string" && value.length > 150) return [key, value.slice(0, 150) + "..."];
      if (Array.isArray(value) && value.length > 5) return [key, value.slice(0, 5)];
      return [key, value];
    })
  );
}

// ── Open connections, kept for a while between requests ─────────────────────

const connections = new Map<string, { connector: DBConnector; expiresAt: number }>();
const KEEP_MS = 2 * 60 * 1000;
const MAX_CONNECTIONS = 50;

async function cachedConnector(cacheKey: string, dbType: string, connectionString: string): Promise<DBConnector> {
  const oldestFirst = [...connections].sort((a, b) => a[1].expiresAt - b[1].expiresAt);
  oldestFirst.forEach(([key, entry], i) => {
    if (entry.expiresAt >= Date.now() && connections.size - i <= MAX_CONNECTIONS) return;
    connections.delete(key);
    Promise.resolve(entry.connector.disconnect?.()).catch(() => {});
  });

  const cached = connections.get(cacheKey);
  if (cached) return cached.connector;
  const connector = createConnector(dbType, connectionString);
  await connector.connect();
  connections.set(cacheKey, { connector, expiresAt: Date.now() + KEEP_MS });
  return connector;
}
