import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encryptSecret } from "../crypto/secrets";
import { askDatabaseAgent } from "./ask-agent";
import { openJob, sealJob, type DatabaseJob } from "./job";

const job: DatabaseJob = {
  projectId: "p1", operations: ["read"], keyPrefix: "sa_test", connectionString: "postgres://admin:s3cret@db/shop",
  messages: [{ role: "user", content: "How much does Ama owe?" }], turnId: "t1", filter: {}, sensitiveFields: [],
};
const report = { status: 200, toolsUsed: ["query_documents"], tokensUsed: 12, error: null };

beforeEach(() => {
  vi.stubEnv("ENCRYPTION_KEY", "");
  vi.stubEnv("JWT_SECRET", "test-secret");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("sealed jobs", () => {
  it("opens what it sealed", () => {
    expect(openJob("database", sealJob("database", job))).toEqual(job);
  });

  it("refuses anything else", () => {
    const sealed = sealJob("database", job);
    const changed = Buffer.from(sealed, "base64");
    changed[40] ^= 1;
    for (const bad of [undefined, "", JSON.stringify(job), changed.toString("base64"), sealJob("model", job), encryptSecret(JSON.stringify({ job, expiresAt: 9e15 })).slice(7)]) {
      expect(() => openJob("database", bad)).toThrow(/didn't come from/);
    }
    vi.stubEnv("JWT_SECRET", "another-secret");
    expect(() => openJob("database", sealed)).toThrow(/didn't come from/);
  });

  it("refuses an old one", () => {
    vi.useFakeTimers();
    const sealed = sealJob("database", job);
    vi.advanceTimersByTime(61_000);
    expect(() => openJob("database", sealed)).toThrow(/expired/);
  });
});

describe("askDatabaseAgent", () => {
  /** An agent server that sends these bytes, cut into small pieces */
  const answer = (text: string, status = 200) => {
    const bytes = new TextEncoder().encode(text);
    const fetchMock = vi.fn(async (_url: string, _init: any) => new Response(new ReadableStream({
      start(c) { for (let i = 0; i < bytes.length; i += 7) c.enqueue(bytes.slice(i, i + 7)); c.close(); },
    }), { status }));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  };
  const read = async () => {
    const pieces = askDatabaseAgent(job, new AbortController().signal);
    let text = "";
    for (;;) {
      const next = await pieces.next();
      if (next.done) return { text, report: next.value };
      text += next.value;
    }
  };
  const line = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;

  it("gives the text and the report", async () => {
    answer(line({ choices: [{ delta: { content: "GH₵ 5" } }] }) + ": ping\n\n" + line({ choices: [{ delta: { content: "0\n" } }] }) + line({ status: JSON.stringify(report) }) + "data: [DONE]\n\n");
    expect(await read()).toEqual({ text: "GH₵ 50\n", report });
  });

  it("sends nothing readable about the request, and asks Kernova not to keep it", async () => {
    const fetchMock = answer("");
    await read();
    const { body } = fetchMock.mock.calls[0][1];
    expect(body).not.toMatch(/s3cret|Ama|sa_test/);
    expect(JSON.parse(body)).toMatchObject({ store: false });
  });

  it("explains a failure", async () => {
    answer(line({ error: "This request has expired" }));
    await expect(read()).rejects.toThrow("This request has expired");
    answer(JSON.stringify({ error: "Unauthorized" }), 401);
    await expect(read()).rejects.toThrow("Unauthorized");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", async () => { throw new TypeError("fetch failed"); });
    await expect(read()).rejects.toThrow(/agent server isn't running/);
  });
});
