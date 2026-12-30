import type { ChatMessage, Model } from "./model";

// Sizes are in characters: about four to a token
export const WARN_AT = 80_000;
export const COMPACT_AT = 110_000;
export const TRIM_AT = 140_000;

/** The text of the SDK's messages, which hold it in `parts` or in `content`. */
export function toChatMessages(messages: any[]): ChatMessage[] {
  return messages
    .filter((m) => m?.role === "user" || m?.role === "assistant")
    .map((m) => ({
      role: m.role,
      content: Array.isArray(m.parts)
        ? m.parts.filter((p: any) => p?.type === "text" && typeof p.text === "string").map((p: any) => p.text).join("\n")
        : typeof m.content === "string" ? m.content : "",
    }))
    .filter((m) => m.content.trim() !== "");
}

export function sizeOf(messages: ChatMessage[]): number {
  return messages.reduce((sum, m) => sum + m.content.length, 0);
}

/** Replaces older messages with a short summary, and keeps the last ones as they are. */
export async function compactHistory(messages: ChatMessage[], model: Model, keepRecent = 6): Promise<ChatMessage[]> {
  if (messages.length <= keepRecent + 2) return messages;
  const recent = messages.slice(-keepRecent);
  const oldText = messages.slice(0, -keepRecent).map((m) => `${m.role}: ${m.content.slice(0, 500)}`).join("\n");
  try {
    const { content } = await model({
      messages: [{
        role: "user",
        content: `Summarize this conversation history in 2-3 concise sentences. Focus on what was discussed, what data was queried, and any important results. Be factual and brief:\n\n${oldText.slice(0, 4000)}`,
      }],
      temperature: 0.1,
      maxTokens: 1000,
    });
    if (!content.trim()) return recent;
    return [{ role: "assistant", content: `Summary of the earlier conversation: ${content.trim()}` }, ...recent];
  } catch {
    return recent;
  }
}

/** Keeps the most recent messages that fit, and always the last two. */
export function trimHistory(messages: ChatMessage[], maxChars: number): ChatMessage[] {
  let total = 0;
  let start = messages.length;
  while (start > 0) {
    total += messages[start - 1].content.length;
    if (total > maxChars && messages.length - start >= 2) break;
    start--;
  }
  return messages.slice(start);
}
