import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StreamParser } from "../../packages/js/src/stream";
import { continuationMessages } from "./client-tools";
import { SQLiteConnector } from "./connectors/sqlite";
import { compressToolResult, runDatabaseAgent, type Abilities } from "./database-agent";
import type { DatabaseJob } from "./job";
import type { AgentModelReply, AgentModelRequest } from "@kernova/framework";
import type { PendingWriteRecord } from "./tools/confirm-writes";

vi.mock("@/lib/models/project", () => ({ default: { updateOne: vi.fn() } }));

const usage = { promptTokens: 5, completionTokens: 5, totalTokens: 10 };
const says = (content: string): AgentModelReply => ({ content, usage });
const calls = (...list: [string, Record<string, unknown>][]): AgentModelReply => ({
  content: "",
  usage,
  toolCalls: list.map(([name, args], i) => ({ id: `call_${i}`, name, arguments: args })),
});

let dir: string;
let file: string;
let connector: SQLiteConnector;
let pending: PendingWriteRecord[];
let projects = 0;
let project: any;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "syncagent-"));
  file = join(dir, "shop.db");
  const db = new Database(file);
  db.exec(`
    CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, shop TEXT, password TEXT);
    INSERT INTO customers (name, shop, password) VALUES ('Ama', 'a', 'hunter2'), ('Kofi', 'a', 'x'), ('Esi', 'b', 'y');
  `);
  db.close();
  connector = new SQLiteConnector(file);
  await connector.connect();
  pending = [];
  project = { _id: `p${++projects}`, name: "Shop", dbType: "sqlite", allowedCollections: [], blockedCollections: [] };
});

afterEach(async () => {
  await connector.disconnect();
  rmSync(dir, { recursive: true, force: true });
});

const names = () => {
  const db = new Database(file, { readonly: true });
  const rows = db.prepare("SELECT name FROM customers ORDER BY id").all().map((r: any) => r.name);
  db.close();
  return rows;
};

/** Runs one job with a model that gives these answers in turn. */
async function run(job: Partial<DatabaseJob>, script: (AgentModelReply | Error)[], can: Partial<Abilities> = {}) {
  const requests: AgentModelRequest[] = [];
  let raw = "";
  const report = await runDatabaseAgent(
    {
      projectId: project._id, operations: ["read", "create", "update", "delete"], keyPrefix: "sa_test", connectionString: file,
      messages: [{ role: "user", parts: [{ type: "text", text: "Hello" }] }], turnId: "turn-1", filter: {}, sensitiveFields: ["password"], ...job,
    },
    project,
    {
      model: async (request) => {
        requests.push(structuredClone({ ...request, onText: undefined }));
        const next = script.shift();
        if (!next) throw new Error("The script has no more answers");
        if (next instanceof Error) throw next;
        return next;
      },
      emit: (chunk) => { raw += chunk; },
      signal: new AbortController().signal,
      connect: async () => connector,
      pendingWrites: {
        save: async (record) => { pending.push(record); },
        take: async (match) => {
          const at = pending.findIndex((r) => r.id === match.id && r.scope === match.scope && r.requestId !== match.notRequestId);
          return at < 0 ? null : pending.splice(at, 1)[0];
        },
      },
      ...can,
    }
  );

  // Read the reply with the SDK's own parser
  const seen = { text: "", status: [] as string[], data: [] as any[], actions: [] as any[], toolCalls: null as any };
  const parser = new StreamParser({
    onText: (t) => { seen.text += t; },
    onStatus: (s) => { seen.status.push(s.step); },
    onData: (d) => { seen.data.push(d); },
    onAction: (a) => { seen.actions.push(a); },
    onToolCalls: (c) => { seen.toolCalls = c; },
  });
  parser.push(raw);
  parser.end();
  return { report, requests, raw, ...seen };
}

describe("database agent", () => {
  it("queries the database, sends the rows to the app, and answers", async () => {
    const r = await run({}, [calls(["query_documents", { collection: "customers", filter: { shop: "a" } }]), says("Ama and Kofi.")]);
    expect(r.text.trim()).toBe("Ama and Kofi.");
    expect(r.status).toEqual(["connecting", "thinking", "querying", "done"]);
    expect(r.data[0].data.map((c: any) => c.name)).toEqual(["Ama", "Kofi"]);
    expect(r.report).toEqual({ status: 200, toolsUsed: ["query_documents"], tokensUsed: 20, error: null });
    // The model gets its own call back, followed by the result
    expect(r.requests[1].messages.slice(-2)).toMatchObject([{ role: "assistant", toolCalls: [{ id: "call_0" }] }, { role: "tool", toolCallId: "call_0" }]);
  });

  it("hides sensitive values from the model and the app", async () => {
    const r = await run({}, [
      calls(
        ["query_documents", { collection: "customers" }],
        ["get_schema", {}],
        ["sample_data", { collection: "customers" }],
        ["cross_search", { searchTerm: "Ama" }],
        ["get_distinct_values", { collection: "customers", field: "password" }],
        ["field_distribution", { collection: "customers", field: "password" }],
        ["find_duplicates", { collection: "customers", fields: ["shop", "password"] }]
      ),
      says("Done"),
    ]);
    expect(r.report.toolsUsed).toHaveLength(7);
    expect(r.raw + JSON.stringify(r.requests)).not.toContain("hunter2");
  });

  it("keeps every query inside the tenant filter", async () => {
    const r = await run({ filter: { shop: "a" } }, [calls(["query_documents", { collection: "customers", filter: { shop: "b" } }]), says("None")]);
    expect(JSON.stringify(r.data) + r.requests[1].messages.at(-1)!.content).not.toContain("Esi");
  });

  it("offers no write tools to a read-only key, and refuses them when asked anyway", async () => {
    const r = await run({ operations: ["read"] }, [calls(["delete_document", { collection: "customers", filter: { id: 1 } }]), says("I can't")]);
    expect(r.requests[0].tools!.map((t) => t.name)).not.toContain("delete_document");
    expect(r.requests[1].messages.at(-1)!.content).toContain("no tool called delete_document");
    expect(names()).toEqual(["Ama", "Kofi", "Esi"]);
  });

  it("gives the model a JSON schema for each tool, and an error for wrong arguments", async () => {
    const r = await run({}, [calls(["query_documents", { collection: 7 }]), says("Sorry")]);
    const spec: any = r.requests[0].tools!.find((t) => t.name === "query_documents")!.parameters;
    expect(spec.type).toBe("object");
    expect(spec.properties.collection.type).toBe("string");
    expect(r.requests[1].messages.at(-1)!.content).toContain("Wrong arguments");
  });

  it("only proposes a change when confirmWrites is on, and makes it in a later turn", async () => {
    const add = { collection: "customers", document: { name: "Yaw", shop: "a" } };
    const first = await run({ confirmWrites: true }, [calls(["create_document", add]), says("Shall I?")]);
    expect(first.report.error).toBeNull();
    expect(names()).toHaveLength(3);
    const confirm = calls(["confirm_write", { confirmationId: pending[0].id }]);

    await run({ confirmWrites: true, turnId: "turn-1" }, [confirm, says("No")]);
    expect(names()).toHaveLength(3);
    await run({ confirmWrites: true, turnId: "turn-2" }, [confirm, says("Added")]);
    expect(names()).toEqual(["Ama", "Kofi", "Esi", "Yaw"]);
  });

  it("never starts over after a change, even when the model says nothing", async () => {
    const r = await run({}, [calls(["create_document", { collection: "customers", document: { name: "Yaw" } }]), says("")]);
    expect(r.text).toContain("no summary");
    expect(r.requests).toHaveLength(2);
    expect(names()).toHaveLength(4);
  });

  it("tries once more after an empty answer when nothing was changed", async () => {
    const r = await run({}, [says(""), says("Hi there")]);
    expect(r.text.trim()).toBe("Hi there");
    const twice = await run({}, [says(""), says(" ")]);
    expect(twice.actions).toEqual([{ type: "force_compact" }]);
  });

  it("hands custom tools to the app, and carries on with their results", async () => {
    const clientTools = { send_email: { description: "Send an email", inputSchema: { to: { type: "string" } } } };
    const first = await run({ clientTools }, [calls(["count_documents", { collection: "customers" }], ["client_send_email", { to: "ama" }])]);
    expect(first.toolCalls).toMatchObject({ turnId: "turn-1", calls: [{ id: "call_1", name: "send_email", args: { to: "ama" } }] });

    // The SDK sends this back as JSON
    const back = continuationMessages(JSON.parse(JSON.stringify({ ...first.toolCalls, results: [{ id: "call_1", name: "send_email", result: { sent: true } }] })))!;
    const second = await run({ clientTools, earlier: back.messages, turnId: back.turnId }, [says("Sent.")]);
    expect(second.text.trim()).toBe("Sent.");
    const [, , asked, counted, sent] = second.requests[0].messages;
    expect(asked.toolCalls!.map((c) => c.name)).toEqual(["count_documents", "client_send_email"]);
    expect(counted).toMatchObject({ role: "tool", toolCallId: "call_0" });
    expect(sent).toMatchObject({ role: "tool", toolCallId: "call_1", content: '{"sent":true}' });
  });

  it("uses no database in toolsOnly mode", async () => {
    const connect = vi.fn();
    const r = await run({ toolsOnly: true, connectionString: undefined, clientTools: { ping: {} } }, [says("Hi")], { connect });
    expect(connect).not.toHaveBeenCalled();
    expect(r.requests[0].tools!.map((t) => t.name)).toEqual(["client_ping"]);
  });

  it("streams text as it's written, without repeating it at the end", async () => {
    const r = await run({}, [], { model: async ({ onText }) => { onText!("One "); onText!("two"); return says("One two"); } });
    expect(r.text.trim()).toBe("One two");
  });

  it("reports a failure as part of the reply", async () => {
    const r = await run({}, [new Error("No model answered")]);
    expect(r.text).toContain("Error: No model answered");
    expect(r.report).toMatchObject({ status: 500, error: "No model answered" });
  });

  it("stops at the time limit, and when the person leaves", async () => {
    const never = { model: () => new Promise<never>(() => {}) };
    expect((await run({}, [], { ...never, timeoutMs: 50 })).report.status).toBe(504);
    const left = new AbortController();
    setTimeout(() => left.abort(), 50);
    expect((await run({}, [], { ...never, signal: left.signal })).report.error).toBeTruthy();
  });

  it("summarises a long conversation, and trims a very long one", async () => {
    const long = (n: number, size: number) => Array.from({ length: n }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: "x".repeat(size) }));
    const compacted = await run({ messages: long(12, 10_000) }, [says("They spoke about x."), says("Ok")]);
    expect(compacted.actions).toEqual([{ type: "context_compacted", originalSize: 12, newSize: 7 }]);
    expect(compacted.requests[1].messages[1].content).toContain("They spoke about x.");
    const trimmed = await run({ messages: long(30, 10_000) }, [says("Ok")]);
    expect(trimmed.status).toContain("context_warning");
    expect(trimmed.requests[0].messages.length).toBeLessThan(15);
  });
});

describe("compressToolResult", () => {
  it("shortens what the model gets and leaves the original as it is", () => {
    const result = { success: true, count: 40, data: Array.from({ length: 40 }, (_, i) => ({ id: BigInt(i), note: "n".repeat(500) })) };
    const short = compressToolResult(result);
    expect(short).toMatchObject({ truncated: true, totalCount: 40, count: 10 });
    expect(short.data[0].note).toHaveLength(153);
    expect(result.data).toHaveLength(40);
    expect(result.data[0].note).toHaveLength(500);
  });
});
