import { sealJob, type DatabaseJob } from "./job";
import type { Report } from "./database-agent";

/**
 * Asks the database agent (agents/database.agent.ts) through Kernova's agent server. Yields its
 * reply as it's written, and returns its report. `input` says nothing about the request because
 * Kernova may record it.
 */
export async function* askDatabaseAgent(job: DatabaseJob, signal: AbortSignal): AsyncGenerator<string, Report | null> {
  const apiKey = process.env.KERNOVA_API_KEY;
  let response: Response;
  try {
    response = await fetch(`${process.env.KERNOVA_URL || "http://localhost:4555"}/agents/database/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(apiKey && { Authorization: `Bearer ${apiKey}` }) },
      body: JSON.stringify({ input: "Answer the user", context: { job: sealJob(job) }, store: false }),
      signal,
    });
  } catch (error: any) {
    if (signal.aborted) throw error;
    console.error("[SyncAgent] The agent server didn't answer:", error?.cause?.message ?? error?.message);
    throw new Error("The agent server isn't running. Start SyncAgent with \"npm run dev\" or \"npm start\", which run both.");
  }
  if (!response.ok || !response.body) {
    const body: any = await response.json().catch(() => ({}));
    throw new Error(typeof body.error === "string" ? body.error : `The agent server answered ${response.status}`);
  }

  let report: Report | null = null;
  for await (const event of readEvents(response.body)) {
    if (typeof event.error === "string") throw new Error(event.error);
    if (typeof event.status === "string") report = readReport(event.status) ?? report;
    const text = event.choices?.[0]?.delta?.content;
    if (typeof text === "string" && text) yield text;
  }
  return report;
}

function readReport(status: string): Report | null {
  try {
    const value = JSON.parse(status);
    return typeof value?.status === "number" ? value : null;
  } catch {
    return null;
  }
}

/** The JSON of each `data:` line in a stream of server-sent events. */
export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<any> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      const lines = (rest + (done ? decoder.decode() + "\n" : decoder.decode(value, { stream: true }))).split("\n");
      rest = lines.pop()!;
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        try {
          yield JSON.parse(line.slice(5));
        } catch {
          // [DONE], or a ping
        }
      }
      if (done) return;
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}
