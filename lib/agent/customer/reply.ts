import { runLoop } from "../loop";
import type { ChatMessage, Model } from "../model";
import { supportModel } from "../support-model";
import type { MultiPartMessage } from "../attachments";

const TIME_LIMIT_MS = 90_000;

/** Writes the support agent's reply to a customer, using the tools it was given. */
export async function writeReply(options: {
  system: string;
  messages: MultiPartMessage[];
  tools: Record<string, any>;
  onText?: (text: string) => void;
  model?: Model;
}): Promise<{ text: string; toolsUsed: string[]; tokens: number }> {
  const signal = AbortSignal.timeout(TIME_LIMIT_MS);
  const { text, toolsUsed, tokens } = await runLoop({
    model: options.model ?? supportModel(signal),
    system: options.system,
    messages: options.messages.map(toChatMessage),
    tools: options.tools,
    maxSteps: 10,
    maxTokens: 4096,
    temperature: 0.3,
    signal,
    onText: options.onText ?? (() => {}),
  });
  if (!text.trim()) throw new Error("The model returned no text");
  return { text, toolsUsed, tokens };
}

/** Kernova keeps a message's text in `content`, and pictures beside it in `parts`. */
export function toChatMessage({ role, content }: MultiPartMessage): ChatMessage {
  const author = role === "assistant" ? "assistant" : "user";
  if (typeof content === "string") return { role: author, content };
  const text = content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n\n");
  if (!content.some((part) => part.type === "image")) return { role: author, content: text };
  return {
    role: author,
    content: text,
    parts: content.map((part) => (part.type === "text" ? part : { type: "image" as const, url: part.image.toString() })),
  };
}
