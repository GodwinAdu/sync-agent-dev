/** Parse plain text stream — extracts text tokens and status events */
export interface StatusEvent {
  step: "connecting" | "schema" | "thinking" | "querying" | "writing" | "done";
  label: string;
}

export interface ParsedChunk {
  tokens: string[];
  status?: StatusEvent;
}

const STATUS_PREFIX = "__sa_status:";

export function parseDataStreamChunk(chunk: string): string[] {
  return parseChunk(chunk).tokens;
}

export function parseChunkFull(chunk: string): ParsedChunk {
  return parseChunk(chunk);
}

function parseChunk(chunk: string): ParsedChunk {
  if (!chunk) return { tokens: [] };

  const tokens: string[] = [];
  let status: StatusEvent | undefined;
  const lines = chunk.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Status event line
    if (trimmed.startsWith(STATUS_PREFIX)) {
      try {
        status = JSON.parse(trimmed.slice(STATUS_PREFIX.length));
      } catch {}
      continue;
    }

    // Skip SSE metadata
    if (trimmed.startsWith("data:") || trimmed.startsWith("event:") || trimmed.startsWith("id:") || trimmed === "") {
      continue;
    }

    // Data stream format 0:"text"
    if (/^\d+:/.test(trimmed)) {
      if (trimmed.startsWith("0:")) {
        try {
          const parsed = JSON.parse(trimmed.substring(2));
          if (typeof parsed === "string") tokens.push(parsed);
        } catch {}
      }
      continue;
    }

    // Plain text
    tokens.push(line + (i < lines.length - 1 ? "\n" : ""));
  }

  return { tokens, status };
}
