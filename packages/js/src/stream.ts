/** Parse AI SDK data stream format — extracts text from `0:"..."` lines */
export function parseDataStreamChunk(chunk: string): string[] {
  const tokens: string[] = [];
  const lines = chunk.split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || !trimmed.startsWith("0:")) continue;
    try {
      const parsed = JSON.parse(trimmed.substring(2));
      if (typeof parsed === "string") tokens.push(parsed);
    } catch {}
  }
  return tokens;
}
