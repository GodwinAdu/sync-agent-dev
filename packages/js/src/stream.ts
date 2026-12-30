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

/** Custom tools the model wants to run, and what is needed to go on afterwards. */
export interface ToolCallsEvent {
  turnId: string;
  calls: { id: string; name: string; args: Record<string, any> }[];
  messages: unknown[];
}

export interface StreamHandlers {
  onText?: (text: string) => void;
  onStatus?: (event: StatusEvent) => void;
  onData?: (event: ToolData) => void;
  onAction?: (event: ActionEvent) => void;
  onToolCalls?: (event: ToolCallsEvent) => void;
}

const MARKER = "\n__sa_";

/**
 * Splits a reply into its text and its events. Text is passed on exactly as sent.
 * An event is a line of its own, "__sa_<name>:<json>". Network chunks can end
 * anywhere, so a line that might still become an event is held back until it's clear.
 */
export class StreamParser {
  // The leading newline lets an event on the very first line be found like any other
  private buffer = "\n";
  private started = false;

  constructor(private handlers: StreamHandlers) {}

  push(chunk: string): void {
    this.buffer += chunk;
    for (;;) {
      const start = this.buffer.indexOf(MARKER);
      if (start === -1) {
        const keep = this.partialMarker();
        this.text(this.buffer.slice(0, this.buffer.length - keep));
        this.buffer = this.buffer.slice(this.buffer.length - keep);
        return;
      }
      const end = this.buffer.indexOf("\n", start + 1);
      if (end === -1) {
        this.text(this.buffer.slice(0, start));
        this.buffer = this.buffer.slice(start);
        return;
      }
      this.text(this.buffer.slice(0, start));
      this.event(this.buffer.slice(start + 1, end));
      // The newline that ends one event can begin the next
      const rest = this.buffer.slice(end);
      this.buffer = MARKER.startsWith(rest.slice(0, MARKER.length)) || rest.startsWith(MARKER) ? rest : rest.slice(1);
      if (this.buffer === rest) this.eventNewline = true;
    }
  }

  /** Call when the stream ends. */
  end(): void {
    if (this.buffer.startsWith(MARKER)) this.event(this.buffer.slice(1));
    else this.text(this.buffer);
    this.buffer = "";
  }

  private eventNewline = false;

  /** How many characters at the end could be the start of a marker. */
  private partialMarker(): number {
    for (let n = Math.min(MARKER.length - 1, this.buffer.length); n > 0; n--) {
      if (this.buffer.endsWith(MARKER.slice(0, n))) return n;
    }
    return 0;
  }

  private text(text: string): void {
    if (!text) return;
    // Drop a newline that only belongs to the framing
    if (!this.started || this.eventNewline) {
      this.started = true;
      this.eventNewline = false;
      if (text.startsWith("\n")) text = text.slice(1);
    }
    if (text) this.handlers.onText?.(text);
  }

  private event(line: string): void {
    this.started = true;
    this.eventNewline = false;
    const colon = line.indexOf(":");
    let body: any;
    try {
      body = JSON.parse(line.slice(colon + 1));
    } catch {
      return;
    }
    switch (line.slice(0, colon)) {
      case "__sa_status": return this.handlers.onStatus?.(body);
      case "__sa_data": return this.handlers.onData?.(body);
      case "__sa_action": return this.handlers.onAction?.(body);
      case "__sa_tool_calls": return this.handlers.onToolCalls?.(body);
    }
  }
}

/** Read a whole response body through a StreamParser. */
export async function readStream(response: Response, handlers: StreamHandlers): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");
  const decoder = new TextDecoder();
  const parser = new StreamParser(handlers);
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parser.push(decoder.decode(value, { stream: true }));
  }
  parser.push(decoder.decode());
  parser.end();
}
