import { expect, it, vi } from "vitest";
import { effectScope } from "vue";
import { SyncAgentClient } from "@syncagent/js";
import { useCustomerChat } from "../customer-chat";

it("shows what a person writes, and stops with the component", async () => {
  const client = new SyncAgentClient({ endpoint: "/api/syncagent", customerMode: true, externalUserId: "u1" });
  const stop = vi.fn();
  const watch = vi.spyOn(client, "watchConversation").mockReturnValue(stop);
  vi.spyOn(client, "customerChat").mockImplementation(async (_text, options) => {
    options!.onEscalated!();
    return { conversationId: "c1", response: "Connecting you", escalated: true, autoReply: false, flowActive: false, resolved: false };
  });
  const onEscalated = vi.fn();
  const onResolved = vi.fn();
  const scope = effectScope();
  const chat = scope.run(() => useCustomerChat({ client, externalUserId: "u1", onEscalated, onResolved }))!;

  await chat.sendMessage("help");
  await chat.sendMessage("hello?");
  expect(onEscalated).toHaveBeenCalledTimes(1);
  expect(watch).toHaveBeenCalledTimes(1);
  const [id, options] = watch.mock.calls[0];
  expect(id).toBe("c1");
  options.onMessage({ id: "m1", content: "Hi, this is Ama", timestamp: "" });
  expect(chat.messages.value.at(-1)).toEqual({ role: "assistant", content: "Hi, this is Ama" });

  options.onResolved!();
  expect([chat.isResolved.value, chat.isEscalated.value]).toEqual([true, false]);
  expect(onResolved).toHaveBeenCalledWith("c1");

  await chat.sendMessage("again");
  expect(watch.mock.lastCall![1].after).toBe("m1");
  stop.mockClear();
  scope.stop();
  expect(stop).toHaveBeenCalledTimes(1);
});
