import type { ToolData } from "./types";

export interface StatusEvent {
  step: "connecting" | "schema" | "thinking" | "querying" | "writing" | "done";
  label: string;
}

export interface ActionEvent {
  type: "context_warning" | "context_compacted" | "force_compact";
  charEstimate?: number;
  threshold?: number;
  originalSize?: number;
  newSize?: number;
}

export interface ParsedChunk {
  tokens: string[];
  status?: StatusEvent;
  data?: ToolData;
  action?: ActionEvent;
}

const STATUS_PREFIX = "__sa_status:";
const DATA_PREFIX   = "__sa_data:";
const ACTION_PREFIX = "__sa_action:";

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
  let data: ToolData | undefined;
  let action: ActionEvent | undefined;
  const lines = chunk.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith(STATUS_PREFIX)) {
      try { status = JSON.parse(trimmed.slice(STATUS_PREFIX.length)); } catch {}
      continue;
    }

    if (trimmed.startsWith(DATA_PREFIX)) {
      try { data = JSON.parse(trimmed.slice(DATA_PREFIX.length)); } catch {}
      continue;
    }

    if (trimmed.startsWith(ACTION_PREFIX)) {
      try { action = JSON.parse(trimmed.slice(ACTION_PREFIX.length)); } catch {}
      continue;
    }

    if (trimmed.startsWith("data:") || trimmed.startsWith("event:") || trimmed.startsWith("id:") || trimmed === "") {
      continue;
    }

    if (/^\d+:/.test(trimmed)) {
      if (trimmed.startsWith("0:")) {
        try {
          const parsed = JSON.parse(trimmed.substring(2));
          if (typeof parsed === "string") tokens.push(parsed);
        } catch {}
      }
      continue;
    }

    tokens.push(line + (i < lines.length - 1 ? "\n" : ""));
  }

  return { tokens, status, data, action };
}
