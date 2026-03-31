/** Parse plain text stream from toTextStreamResponse */
export function parseDataStreamChunk(chunk: string): string[] {
  // toTextStreamResponse sends raw plain text — return the chunk as-is
  // but skip empty chunks and SSE metadata lines
  if (!chunk) return [];

  const tokens: string[] = [];
  const lines = chunk.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Skip SSE metadata lines
    if (trimmed.startsWith("data:") || trimmed.startsWith("event:") || trimmed.startsWith("id:") || trimmed === "") {
      continue;
    }

    // Data stream format lines (0:"text") — extract the text
    if (/^\d+:/.test(trimmed)) {
      if (trimmed.startsWith("0:")) {
        try {
          const parsed = JSON.parse(trimmed.substring(2));
          if (typeof parsed === "string") tokens.push(parsed);
        } catch {}
      }
      continue;
    }

    // Plain text — preserve newlines between lines
    tokens.push(line + (i < lines.length - 1 ? "\n" : ""));
  }

  return tokens;
}
