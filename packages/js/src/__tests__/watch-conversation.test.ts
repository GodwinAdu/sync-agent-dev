import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SyncAgentClient } from "../client";

const asked: { url: string; body: any }[] = [];
let answers: any[];

beforeEach(() => {
  vi.useFakeTimers();
  asked.length = 0;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: any) => {
    asked.push({ url, body: JSON.parse(init.body) });
    const next = answers.shift() ?? { status: "human_assigned", messages: [] };
    return next.fail ? Response.json({ error: "down" }, { status: 503 }) : Response.json(next);
  }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const client = () => new SyncAgentClient({ endpoint: "/api/syncagent", customerMode: true, externalUserId: "u1" });
const agent = (id: string) => ({ id, content: `text ${id}`, timestamp: "2026-12-30T00:00:00Z" });

it("brings a person's messages once, and stops when the conversation is resolved", async () => {
  answers = [{ status: "pending_handoff", messages: [] }, { status: "human_assigned", messages: [agent("m1"), agent("m2")] }, { status: "resolved", messages: [agent("m3")] }];
  const got: string[] = [];
  const onResolved = vi.fn();
  client().watchConversation("c1", { onMessage: (m) => got.push(m.id), onResolved });
  await vi.advanceTimersByTimeAsync(60_000);
  expect(got).toEqual(["m1", "m2", "m3"]);
  expect(onResolved).toHaveBeenCalledTimes(1);
  expect(asked).toHaveLength(3);
  expect(asked[2]).toEqual({ url: "/api/syncagent/conversations/c1/updates", body: { externalUserId: "u1", after: "m2" } });
});

it("goes on after a failure, and asks less often", async () => {
  answers = [{ fail: true }, { fail: true }, { status: "human_assigned", messages: [agent("m1")] }];
  const onMessage = vi.fn();
  const stop = client().watchConversation("c1", { onMessage, interval: 1000 });
  await vi.advanceTimersByTimeAsync(2500);
  expect(asked).toHaveLength(2);
  await vi.advanceTimersByTimeAsync(4000);
  expect(onMessage).toHaveBeenCalledTimes(1);
  stop();
});

it("says nothing more after it is stopped, even when an answer is on its way", async () => {
  answers = [{ status: "human_assigned", messages: [agent("m1")] }];
  const onMessage = vi.fn();
  client().watchConversation("c1", { onMessage })();
  await vi.advanceTimersByTimeAsync(20_000);
  expect(onMessage).not.toHaveBeenCalled();
  expect(asked).toHaveLength(1);
});
