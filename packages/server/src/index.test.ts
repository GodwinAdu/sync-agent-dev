import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createServer } from "node:http";
import { createSyncAgentHandler, toNodeHandler, type Access } from "./index";

const SECRET = "postgresql://app:hunter2@db/app";
const calls: { url: string; headers: any; body: any }[] = [];
const realFetch = globalThis.fetch;

function make(access: Access | null | (() => Access | null)) {
  return createSyncAgentHandler({
    apiKey: "sa_key",
    connectionString: SECRET,
    baseUrl: "https://agent.test/",
    authorize: () => (typeof access === "function" ? access() : access),
  });
}
const post = (path: string, body: unknown, headers: Record<string, string> = { "content-type": "application/json" }) =>
  new Request(`https://app.test/api/syncagent/${path}`, { method: "POST", headers, body: JSON.stringify(body) });

beforeEach(() => {
  calls.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
  globalThis.fetch = vi.fn(async (url: any, init: any) => {
    if (!String(url).startsWith("https://agent.test")) return realFetch(url, init);
    calls.push({ url: String(url), headers: init.headers, body: JSON.parse(init.body) });
    return new Response("Hello\n\nthere", { headers: { "x-conversation-id": "c1", "x-internal": "no", "content-type": "text/plain" } });
  }) as any;
});
afterEach(() => { globalThis.fetch = realFetch; vi.restoreAllMocks(); });

describe("createSyncAgentHandler", () => {
  it("adds the secrets and the user's limits, and ignores the browser's", async () => {
    const handler = make({ database: { filter: { orgId: "a" } } });
    const response = await handler(post("chat", {
      messages: [], context: { page: 1 },
      connectionString: "postgresql://evil", filter: { orgId: "b" }, operations: ["delete"], confirmWrites: false,
      sensitiveFields: [], customerMode: true, externalUserId: "victim",
    }));
    expect(await response.text()).toBe("Hello\n\nthere");
    expect(calls[0].url).toBe("https://agent.test/api/v1/chat");
    expect(calls[0].headers.Authorization).toBe("Bearer sa_key");
    expect(calls[0].body).toEqual({
      messages: [], context: { page: 1 }, connectionString: SECRET,
      filter: { orgId: "a" }, operations: ["read"], confirmWrites: true,
    });
    expect(response.headers.get("x-conversation-id")).toBe("c1");
    expect(response.headers.get("x-internal")).toBeNull();
  });

  it("only offers the agents authorize() lists", async () => {
    expect((await make(null)(post("chat", {}))).status).toBe(401);
    expect((await make({ support: {} })(post("chat", {}))).status).toBe(403);
    expect((await make({ database: { filter: null } })(post("customer-chat", {}))).status).toBe(403);
    expect((await make({})(post("schema", {}))).status).toBe(404);
    expect(calls).toHaveLength(0);
  });

  it("stops when the filter is missing, empty or undefined, instead of opening everything", async () => {
    for (const filter of [undefined, {}, { orgId: undefined }] as any[]) {
      expect((await make({ database: { filter } })(post("chat", {}))).status).toBe(500);
    }
    expect((await make({ support: { filter: { orgId: undefined } } })(post("customer-chat", {}))).status).toBe(500);
    expect(calls).toHaveLength(0);
    expect((await make({ database: { filter: null } })(post("chat", { messages: [] }))).status).toBe(200);
  });

  it("takes the customer from authorize(), and lets a visitor only be a guest", async () => {
    await make({ support: { externalUserId: "u1" } })(post("customer-chat/stream", { message: "hi", externalUserId: "u2", filter: { x: 1 } }));
    expect(calls[0].body).toMatchObject({ externalUserId: "u1", message: "hi" });
    expect(calls[0].body.filter).toBeUndefined();
    await make({ support: {} })(post("customer-chat", { message: "hi", externalUserId: "u2" }));
    expect(calls[1].body.externalUserId).toBeUndefined();
    await make({ support: {} })(post("customer-chat", { message: "hi", externalUserId: "guest_ab12" }));
    expect(calls[2].body.externalUserId).toBe("guest_ab12");
    await make({ support: { externalUserId: "u1" } })(post("conversations/abc/rate", { rating: 5, externalUserId: "u2" }));
    expect(calls[3]).toMatchObject({ url: "https://agent.test/api/v1/conversations/abc/rate", body: { rating: 5, externalUserId: "u1" } });
    await make({ support: { externalUserId: "u1" } })(post("conversations/abc/updates", { after: "m1", externalUserId: "u2", rating: 5 }));
    expect(calls[4]).toMatchObject({ url: "https://agent.test/api/v1/conversations/abc/updates" });
    expect(calls[4].body).toEqual({ after: "m1", externalUserId: "u1" });
    expect((await make({ support: {} })(post("conversations/abc/updates", { externalUserId: "someone" }))).status).toBe(403);
  });

  it("refuses requests another site could send with the user's cookies", async () => {
    const response = await make({ database: { filter: null } })(post("chat", {}, { "content-type": "text/plain" }));
    expect(response.status).toBe(415);
  });

  it("keeps error details out of the reply", async () => {
    const response = await make(() => { throw new Error(`can't reach ${SECRET}`); })(post("chat", {}));
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("hunter2");
  });

  it("serves node:http and Express-style requests", async () => {
    const node = toNodeHandler(make({ database: { filter: { orgId: "a" } } }));
    const server = createServer(node);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    try {
      const { port } = server.address() as any;
      const response = await realFetch(`http://127.0.0.1:${port}/api/syncagent/chat`, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: ["é"] }),
      });
      expect(await response.text()).toBe("Hello\n\nthere");
      expect(calls[0].body).toMatchObject({ messages: ["é"], filter: { orgId: "a" } });
    } finally {
      server.close();
    }
  });
});

it("refuses to start without the address of SyncAgent, so the secrets can't go to another one", () => {
  expect(() => createSyncAgentHandler({ apiKey: "sa_key", authorize: () => null } as any)).toThrow(/baseUrl is required/);
});
