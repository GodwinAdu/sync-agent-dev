// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { SyncAgentClient } from "@syncagent/js";
import { useCustomerChat } from "./use-customer-chat";

let watched: any;
const stop = vi.fn();
let reply: { response: string; escalated: boolean };
let client: SyncAgentClient;

beforeEach(() => {
  watched = undefined;
  stop.mockClear();
  client = new SyncAgentClient({ endpoint: "/api/syncagent", customerMode: true, externalUserId: "u1" });
  vi.spyOn(client, "watchConversation").mockImplementation((id, options) => { watched = { id, ...options }; return stop; });
  vi.spyOn(client, "customerChatStream").mockImplementation(async (_text, options: any) => {
    if (reply.escalated) options.onEscalated();
    return { conversationId: "c1", autoReply: false, flowActive: false, resolved: false, ...reply };
  });
});
afterEach(() => vi.restoreAllMocks());

const show = (messages: any[]) => messages.map((m) => `${m.role}: ${m.content}`);

it("shows what a person writes between the customer's messages, and ends when it is resolved", async () => {
  const onEscalated = vi.fn();
  const onResolved = vi.fn();
  const { result, unmount } = renderHook(() => useCustomerChat({ client, externalUserId: "u1", onEscalated, onResolved }));

  reply = { response: "Connecting you", escalated: true };
  await act(() => result.current.sendMessage("a person please"));
  await waitFor(() => expect(watched?.id).toBe("c1"));

  act(() => watched.onMessage({ id: "m1", content: "Hi, this is Ama", timestamp: "" }));
  reply = { response: "", escalated: true };
  await act(() => result.current.sendMessage("thanks"));
  act(() => watched.onMessage({ id: "m2", content: "Solved?", timestamp: "" }));
  expect(show(result.current.messages)).toEqual([
    "user: a person please", "assistant: Connecting you", "assistant: Hi, this is Ama", "user: thanks", "assistant: Solved?",
  ]);
  expect(onEscalated).toHaveBeenCalledTimes(1);
  expect(client.watchConversation).toHaveBeenCalledTimes(1);

  act(() => watched.onResolved());
  expect(result.current).toMatchObject({ isResolved: true, isEscalated: false });
  expect(onResolved).toHaveBeenCalledWith("c1");

  reply = { response: "Welcome back", escalated: false };
  await act(() => result.current.sendMessage("one more thing"));
  expect(result.current.isResolved).toBe(false);
  unmount();
  expect(stop).toHaveBeenCalled();
});

it("keeps a reply that is being written apart from a person's message", async () => {
  const { result } = renderHook(() => useCustomerChat({ client, externalUserId: "u1" }));
  reply = { response: "Connecting you", escalated: true };
  await act(() => result.current.sendMessage("help"));

  let finish!: () => void;
  vi.mocked(client.customerChatStream).mockImplementation(async (_t, options: any) => {
    options.onToken("Someone will ");
    await new Promise<void>((r) => { finish = r; });
    options.onToken("be with you");
    return { conversationId: "c1", response: "Someone will be with you", escalated: true, autoReply: false, flowActive: false, resolved: false };
  });
  let sending!: Promise<void>;
  await act(async () => { sending = result.current.sendMessage("hello?"); });
  act(() => watched.onMessage({ id: "m1", content: "I'm here", timestamp: "" }));
  await act(async () => { finish(); await sending; });
  expect(show(result.current.messages).slice(-3)).toEqual(["user: hello?", "assistant: I'm here", "assistant: Someone will be with you"]);
});
