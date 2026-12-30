// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import { GET } from "./route";

const sa = () => (window as any).SyncAgent;
const fetchMock = vi.fn();

function reply(text: string, size: number): Response {
  const bytes = new TextEncoder().encode(text);
  return new Response(
    new ReadableStream({
      start(c) {
        for (let i = 0; i < bytes.length; i += size) c.enqueue(bytes.slice(i, i + size));
        c.close();
      },
    })
  );
}

async function ask(question: string) {
  const input = document.getElementById("sa-input") as HTMLTextAreaElement;
  input.value = question;
  document.getElementById("sa-send")!.click();
  await vi.waitFor(() => expect((document.getElementById("sa-send") as HTMLButtonElement).disabled).toBe(false));
  return JSON.parse(fetchMock.mock.lastCall![1].body);
}

describe("widget script", () => {
  beforeAll(async () => {
    vi.stubGlobal("fetch", fetchMock);
    const script = await (await GET(new Request("https://agent.example/api/v1/widget"))).text();
    new Function(script)();
  });

  beforeEach(() => {
    fetchMock.mockReset();
    sa().clearHistory();
  });

  it.each([1, 2, 3, 7, 1000])("shows the text and hides the events, %i bytes at a time", async (size) => {
    sa().init({ endpoint: "/api/syncagent/", persistKey: "test" });
    fetchMock.mockImplementation(async () =>
      reply('\n__sa_status:{"step":"thinking","label":"Thinking"}\nTotal: é\n\nSecond _line_\n__sa_data:{"a":1}\n\n__sa_action:{"type":"x"}\n', size)
    );
    const body = await ask("How many orders?");
    const saved = JSON.parse(localStorage.getItem("sa_chat_test")!);
    expect(saved.at(-1).content).toBe("Total: é\n\nSecond _line_");
    expect(body.messages.at(-1).parts[0].text).toBe("How many orders?");
  });

  it("sends no key to the site's own endpoint", async () => {
    sa().init({ endpoint: "/api/syncagent" });
    fetchMock.mockImplementation(async () => reply("Hi", 10));
    await ask("Hello");
    const [url, options] = fetchMock.mock.lastCall!;
    expect(url).toBe("/api/syncagent/chat");
    expect(options.headers.Authorization).toBeUndefined();
    expect(() => sa().init({ endpoint: "/x", connectionString: "mongodb://x" })).toThrow("on your server");
  });

  it("keeps one random id for a support visitor, also when rating", async () => {
    sa().init({ apiKey: "sa_key", customerMode: true });
    fetchMock.mockImplementation(async () => Response.json({ response: "Hi", conversationId: "c1" }));
    const { externalUserId } = await ask("Hello");
    expect(externalUserId).toMatch(/^guest_[0-9a-f]{32}$/);
    expect(fetchMock.mock.lastCall![1].headers.Authorization).toBe("Bearer sa_key");

    sa().showRating("c1");
    (document.querySelector("#sa-rating-stars button") as HTMLElement).click();
    expect(fetchMock.mock.lastCall![0]).toBe("https://agent.example/api/v1/conversations/c1/rate");
    expect(JSON.parse(fetchMock.mock.lastCall![1].body)).toEqual({ rating: 1, externalUserId });
  });

  it("shows what a person writes, and asks for a rating when they are done", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      sa().init({ endpoint: "/api/syncagent", customerMode: true, subtitle: "Support", persistKey: "person" });
      let updates: any = { status: "human_assigned", messages: [{ id: "m1", content: "Hi, this is <b>Ama</b>", timestamp: "2026-12-30T10:00:00Z" }] };
      let response = "Connecting you";
      fetchMock.mockImplementation(async (url: string) =>
        Response.json(url.endsWith("/updates") ? updates : { response, conversationId: "c9", escalated: true })
      );
      const { externalUserId } = await ask("A person please");
      await vi.advanceTimersByTimeAsync(1000);
      expect(fetchMock.mock.lastCall![0]).toBe("/api/syncagent/conversations/c9/updates");
      expect(document.getElementById("sa-msgs")!.textContent).toContain("Hi, this is <b>Ama</b>");
      expect(document.getElementById("sa-subtitle")!.textContent).toBe("Connected to our team");

      // No reply from the assistant any more, so no empty bubble either
      response = "";
      await ask("Thanks");
      expect(JSON.parse(localStorage.getItem("sa_chat_person")!).map((m: any) => m.content)).toEqual([
        "A person please", "Connecting you", "Hi, this is <b>Ama</b>", "Thanks",
      ]);

      updates = { status: "resolved", messages: [] };
      await vi.advanceTimersByTimeAsync(4000);
      expect(JSON.parse(fetchMock.mock.lastCall![1].body)).toEqual({ externalUserId, after: "m1" });
      expect(document.getElementById("sa-rating-stars")).not.toBeNull();
      const asked = fetchMock.mock.calls.length;
      await vi.advanceTimersByTimeAsync(60_000);
      expect(fetchMock.mock.calls.length).toBe(asked);
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows HTML in a reply as text", async () => {
    sa().init({ endpoint: "/api/syncagent" });
    fetchMock.mockImplementation(async () => reply("<img src=x onerror=alert(1)>", 100));
    await ask("Hello");
    expect(document.querySelector("#sa-msgs img")).toBeNull();
  });
});
