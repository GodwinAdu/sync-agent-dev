import { describe, it, expect } from "vitest";
import { StreamParser } from "../stream";

function parse(chunks: string[]) {
  let text = "";
  const events: any[] = [];
  const parser = new StreamParser({
    onText: (t) => { text += t; },
    onStatus: (e) => events.push(["status", e.step]),
    onData: (e) => events.push(["data", e.count]),
    onToolCalls: (e) => events.push(["tools", e.calls.length]),
  });
  chunks.forEach((c) => parser.push(c));
  parser.end();
  return { text, events };
}

const status = (step: string) => `\n__sa_status:${JSON.stringify({ step, label: "x" })}\n`;

describe("StreamParser", () => {
  const stream =
    status("connecting") + status("thinking") +
    "Hello  world\n\n1: one\nid: 5\ndata: yes\n" +
    `\n__sa_data:${JSON.stringify({ tool: "q", collection: "c", data: [{ a: "line\nbreak" }], count: 1 })}\n` +
    "Bye.\n\n- a\n- b" + status("done");
  const expected = {
    text: "Hello  world\n\n1: one\nid: 5\ndata: yes\nBye.\n\n- a\n- b",
    events: [["status", "connecting"], ["status", "thinking"], ["data", 1], ["status", "done"]],
  };

  it("keeps spaces, blank lines and text that looks like a protocol", () => {
    expect(parse([stream])).toEqual(expected);
  });

  it("gives the same result however the network splits it", () => {
    for (let size = 1; size <= 40; size++) {
      const chunks = stream.match(new RegExp(`[\\s\\S]{1,${size}}`, "g"))!;
      expect(parse(chunks), `chunks of ${size}`).toEqual(expected);
    }
  });

  it("passes text on without waiting for the end of the line", () => {
    const seen: string[] = [];
    const parser = new StreamParser({ onText: (t) => seen.push(t) });
    parser.push("Hel");
    parser.push("lo");
    expect(seen.join("")).toBe("Hello");
  });

  it("keeps a reply that starts with a newline-free first line", () => {
    expect(parse(["A", "\n", "B"]).text).toBe("A\nB");
  });
});
