import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { tool } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { SQLiteConnector } from "../connectors/sqlite";
import supportAgent from "../../../agents/support.agent";
import { openJob, sealJob } from "../job";
import { supportModel, type ModelJob, type ModelReport } from "../support-model";
import { customerDatabase, customerDatabaseTools } from "./customer-database";
import { kernovaEmbeddings } from "./embeddings";
import { writeReply } from "./reply";

const usage = { promptTokens: 1, completionTokens: 1, totalTokens: 2 };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("writeReply", () => {
  const tools = {
    order_status: tool({ description: "Order status", inputSchema: z.object({ id: z.number() }), execute: async ({ id }) => ({ id, status: "shipped" }) }),
  };

  it("answers after using a tool", async () => {
    const model = vi.fn()
      .mockResolvedValueOnce({ content: "", usage, toolCalls: [{ id: "c1", name: "order_status", arguments: { id: 7 } }] })
      .mockResolvedValueOnce({ content: "It has shipped.", usage });
    const reply = await writeReply({ system: "Help", messages: [{ role: "user", content: "Where is order 7?" }], tools, model });
    expect(reply).toEqual({ text: "It has shipped.", toolsUsed: ["order_status"], tokens: 4 });
    expect(model.mock.calls[1][0].messages.at(-1).content).toContain("shipped");
  });

  it("sends pictures along with the text", async () => {
    const model = vi.fn().mockResolvedValue({ content: "A cat", usage });
    await writeReply({
      system: "Help", tools: {}, model,
      messages: [{ role: "user", content: [{ type: "text", text: "What is this?" }, { type: "image", image: new URL("https://x.test/a.png") }] }],
    });
    expect(model.mock.calls[0][0].messages[1]).toEqual({
      role: "user",
      content: "What is this?",
      parts: [{ type: "text", text: "What is this?" }, { type: "image", url: "https://x.test/a.png" }],
    });
  });

  it("fails when the model says nothing, so the customer is offered a person", async () => {
    await expect(writeReply({ system: "", messages: [], tools: {}, model: async () => ({ content: " ", usage }) })).rejects.toThrow("no text");
  });
});

describe("supportModel", () => {
  const agentAnswers = (pieces: string[], report: ModelReport) => {
    vi.stubEnv("JWT_SECRET", "test-secret");
    const lines = [...pieces.map((content) => ({ choices: [{ delta: { content } }] })), { status: JSON.stringify(report) }];
    const fetchMock = vi.fn(async (_url: string, _init: any) => new Response(lines.map((l) => `data: ${JSON.stringify(l)}\n\n`).join("")));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  };

  it("streams the text and returns the whole reply, without showing the request", async () => {
    const reply = { content: " Hi Ama", usage, toolCalls: [{ id: "c", name: "t", arguments: {} }], providerData: { a: 1 } };
    const fetchMock = agentAnswers(["Hi ", "Ama"], { reply });
    let text = "";
    const request = { messages: [{ role: "user" as const, content: "I am Ama" }], temperature: 0.3 };
    expect(await supportModel()({ ...request, onText: (t) => { text += t; } })).toEqual(reply);
    expect(text).toBe("Hi Ama");
    const [url, { body }] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/agents\/support\/stream$/);
    expect(body).not.toContain("Ama");
    expect(openJob<ModelJob>("model", JSON.parse(body).context.job)).toEqual(request);
  });

  it("passes on the model's error", async () => {
    agentAnswers([], { error: "All models failed" });
    await expect(supportModel()({ messages: [] })).rejects.toThrow("All models failed");
  });
});

describe("the support agent", () => {
  const run = async (model: any) => {
    vi.stubEnv("JWT_SECRET", "test-secret");
    const status = vi.fn();
    const shown = await supportAgent.handler!({ data: { job: sealJob("model", { messages: [] }) }, model, status, emit: vi.fn() } as any);
    return { shown, report: JSON.parse(status.mock.calls[0][0]) };
  };

  it("shows nothing of its own when the model only asks for a tool", async () => {
    const reply = { content: "", usage, toolCalls: [{ id: "c", name: "t", arguments: {} }] };
    expect(await run(async () => reply)).toEqual({ shown: "", report: { reply } });
  });

  it("reports a failure instead of throwing it", async () => {
    expect(await run(async () => { throw new Error("busy"); })).toEqual({ shown: "", report: { error: "busy" } });
  });
});

describe("customer database tools", () => {
  it("show a customer only their own rows, without sensitive values", async () => {
    const dir = mkdtempSync(join(tmpdir(), "syncagent-"));
    const db = new Database(join(dir, "a.db"));
    db.exec("CREATE TABLE users (userId TEXT, name TEXT, password TEXT); INSERT INTO users VALUES ('u1','Ama','hunter2'),('u2','Kofi','x')");
    db.close();
    const connector = new SQLiteConnector(join(dir, "a.db"));
    await connector.connect();
    try {
      const project: any = { allowedCollections: [], blockedCollections: [] };
      const schema = await connector.discoverSchema();
      const database = customerDatabase({ project, connector, schema, conversation: { externalUserId: "u1", metadata: {} }, operations: ["read"] });
      const { data } = await customerDatabaseTools(database, "p1", "c1").query_documents.execute({ collection: "users", filter: {} });
      expect(data).toEqual([{ userId: "u1", name: "Ama", password: "••••••••" }]);
    } finally {
      await connector.disconnect();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("kernovaEmbeddings", () => {
  const embedder = () => {
    const fetchMock = vi.fn(async (_url: any, init: any) => {
      const { input } = JSON.parse(init.body);
      return Response.json({ data: [input].flat().map((_: string, index: number) => ({ index, embedding: [index, 1] })), usage: {} });
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  };

  it("uses OpenAI's small model unless told otherwise", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test");
    const fetchMock = embedder();
    expect(await kernovaEmbeddings.generateEmbeddings(["a", "b"])).toEqual([[0, 1], [1, 1]]);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).model).toBe("text-embedding-3-small");
  });

  it("uses the provider and model of SYNCAGENT_EMBEDDINGS", async () => {
    vi.stubEnv("SYNCAGENT_EMBEDDINGS", "mistral:mistral-embed");
    vi.stubEnv("MISTRAL_API_KEY", "test");
    const fetchMock = embedder();
    expect(await kernovaEmbeddings.generateEmbedding("a")).toEqual([0, 1]);
    expect(String(fetchMock.mock.calls[0][0])).toContain("mistral");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).model).toBe("mistral-embed");
  });
});
