/** Parse AI SDK stream — handles both plain text and data stream `0:"..."` format */
export function parseDataStreamChunk(chunk: string): string[] {
  const tokens: string[] = [];
  const lines = chunk.split("\n");

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Data stream format: 0:"text"
    if (trimmed.startsWith("0:")) {
      try {
        const parsed = JSON.parse(trimmed.substring(2));
        if (typeof parsed === "string") {
          tokens.push(parsed);
          continue;
        }
      } catch {}
    }

    // Skip non-text data stream lines (tool calls, metadata, etc.)
    if (/^\d+:/.test(trimmed) || trimmed.startsWith("data:") || trimmed.startsWith("event:")) {
      continue;
    }

    // Plain text stream — the line itself is the token
    tokens.push(line);
  }

  return tokens;
}
