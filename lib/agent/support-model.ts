import { askAgent } from "./ask-agent";
import type { Model } from "./model";
import type { AgentModelReply, AgentModelRequest } from "@kernova/framework";

export type ModelJob = Omit<AgentModelRequest, "onText">;
export type ModelReport = { reply: AgentModelReply; error?: undefined } | { reply?: undefined; error: string };

/** Kernova's model, for work that runs in the web app: see agents/support.agent.ts. */
export function supportModel(signal: AbortSignal = AbortSignal.timeout(90_000)): Model {
  return async ({ onText, ...request }) => {
    const pieces = askAgent<ModelReport>("support", "model", request satisfies ModelJob, signal);
    let next = await pieces.next();
    for (; !next.done; next = await pieces.next()) onText?.(next.value);
    if (!next.value) throw new Error("The agent server stopped before the model had answered");
    if (next.value.error !== undefined) throw new Error(next.value.error);
    return next.value.reply;
  };
}

/** A short answer to one question, without tools. */
export async function askSupportModel(instructions: string, question: string): Promise<string> {
  const { content } = await supportModel()({
    messages: [{ role: "system", content: instructions }, { role: "user", content: question }],
    temperature: 0,
  });
  return content.trim();
}
