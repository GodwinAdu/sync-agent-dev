import { asSchema } from "ai";
import type { ChatMessage, Model, ToolCall } from "./model";

export interface LoopOptions {
  model: Model;
  system: string;
  /** The conversation, and what this turn has already done when it continues one. */
  messages: ChatMessage[];
  /** A tool without an execute function runs in the developer's app: calling it stops the loop. */
  tools: Record<string, any>;
  maxSteps: number;
  maxTokens?: number;
  temperature?: number;
  signal: AbortSignal;
  onText: (text: string) => void;
}

export interface LoopResult {
  text: string;
  /** What this run added to the conversation. */
  messages: ChatMessage[];
  /** Calls to tools that run in the developer's app. */
  pending: ToolCall[];
  toolsUsed: string[];
  tokens: number;
}

/** Calls the model, runs the tools it asks for, and repeats until it answers. */
export async function runLoop(options: LoopOptions): Promise<LoopResult> {
  const { model, tools, signal } = options;
  const specs = await Promise.all(
    Object.entries(tools).map(async ([name, tool]) => ({
      name,
      description: String(tool.description ?? name),
      parameters: (await asSchema(tool.inputSchema).jsonSchema) as any,
    }))
  );

  const result: LoopResult = { text: "", messages: [], pending: [], toolsUsed: [], tokens: 0 };
  const write = (text: string) => {
    result.text += text;
    options.onText(text);
  };

  for (let step = 0; step < options.maxSteps; step++) {
    signal.throwIfAborted();
    let streamed = "";
    const say = (text: string) => {
      if (!text || signal.aborted) return;
      // Text written before a tool ran and after it are separate paragraphs
      if (!streamed && result.text.trim() && !result.text.endsWith("\n")) write("\n\n");
      streamed += text;
      write(text);
    };

    const reply = await untilAborted(
      model({
        messages: [{ role: "system", content: options.system }, ...options.messages, ...result.messages],
        ...(specs.length > 0 && { tools: specs }),
        maxTokens: options.maxTokens,
        temperature: options.temperature,
        onText: say,
      }),
      signal
    );
    result.tokens += reply.usage?.totalTokens ?? 0;
    // A model that can't stream gives everything at the end
    if (!streamed) say(reply.content ?? "");
    if (!reply.toolCalls?.length) return result;

    result.messages.push({
      role: "assistant",
      content: reply.content ?? "",
      toolCalls: reply.toolCalls,
      ...(reply.providerData && { providerData: reply.providerData }),
    });
    // One at a time, so that changes happen in the order the model asked for them
    for (const call of reply.toolCalls) {
      signal.throwIfAborted();
      result.toolsUsed.push(call.name);
      const tool = Object.hasOwn(tools, call.name) ? tools[call.name] : undefined;
      if (tool && !tool.execute) {
        result.pending.push(call);
        continue;
      }
      const output = tool ? await untilAborted(runTool(tool, call), signal) : { success: false, error: `There is no tool called ${call.name}` };
      result.messages.push({ role: "tool", toolCallId: call.id, content: toJson(output) });
    }
    if (result.pending.length > 0) return result;
  }
  return result;
}

async function runTool(tool: any, call: ToolCall): Promise<unknown> {
  try {
    const schema = asSchema(tool.inputSchema);
    const checked = schema.validate ? await schema.validate(call.arguments ?? {}) : { success: true as const, value: call.arguments };
    if (!checked.success) return { success: false, error: `Wrong arguments: ${checked.error.message}` };
    return await tool.execute(checked.value);
  } catch (error: any) {
    return { success: false, error: error?.message || String(error) };
  }
}

/** JSON for the model and the browser. Databases return big integers, which JSON has no type for. */
export function toJson(value: unknown): string {
  return JSON.stringify(value, (_key, inner) => (typeof inner === "bigint" ? inner.toString() : inner)) ?? "null";
}

function untilAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = () => reject(signal.reason);
    if (signal.aborted) stop();
    signal.addEventListener("abort", stop, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", stop));
  });
}
