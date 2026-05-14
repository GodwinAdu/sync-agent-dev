import { useState, useCallback, useRef } from "react";
import { SyncAgentClient, type Message, type ToolData } from "@syncagent/js";
import { useSyncAgentClient } from "./provider";
interface ActionEvent {
  type: string;
  [key: string]: any;
}

interface UseSyncAgentOptions {
  client?: SyncAgentClient;
  /** Extra context injected into every message */
  context?: Record<string, any>;
  /** Auto-detect page context from window.location (default: true in browser). Set false to disable. Overridden by the JS SDK's autoDetectPage config if set. */
  autoDetectPage?: boolean;
  /** Called when a DB tool returns structured data */
  onData?: (data: ToolData) => void;
  /** Called when the server signals a context action */
  onAction?: (action: ActionEvent) => void;
}

export function useSyncAgent(options: UseSyncAgentOptions = {}) {
  let client: SyncAgentClient;
  try {
    client = options.client || useSyncAgentClient();
  } catch {
    if (!options.client) throw new Error("Provide a client via options or wrap in <SyncAgentProvider>");
    client = options.client;
  }

  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [status, setStatus] = useState<{ step: string; label: string } | null>(null);
  const [lastData, setLastData] = useState<ToolData | null>(null);
  const [contextAlert, setContextAlert] = useState<"warning" | "force_compact" | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const isLoadingRef = useRef(false);

  // Keep ref in sync with state to avoid stale closures
  isLoadingRef.current = isLoading;

  const sendMessage = useCallback(
    async (content: string) => {
      if (!content.trim() || isLoadingRef.current) return;

      const userMsg: Message = { role: "user", content };
      const updated = [...messages, userMsg];
      setMessages(updated);
      setIsLoading(true);
      setError(null);
      setStatus(null);
      setLastData(null);

      const placeholder: Message = { role: "assistant", content: "" };
      setMessages([...updated, placeholder]);

      abortRef.current = new AbortController();

      // Track streaming content via ref to avoid mutating state objects directly
      const streamingContent = { text: "" };

      // Context is handled by the JS SDK client (autoDetectPage + developer context merge)
      // We just pass the developer's context through

      try {
        await client.chat(updated, {
          signal: abortRef.current.signal,
          context: options.context,
          onStatus: (step: string, label: string) => setStatus({ step, label }),
          onData: (data: any) => {
            setLastData(data);
            options.onData?.(data);
          },
          onAction: (action: ActionEvent) => {
            if (action.type === "context_warning") setContextAlert("warning");
            if (action.type === "force_compact") setContextAlert("force_compact");
            if (action.type === "context_compacted") setContextAlert(null);
            options.onAction?.(action);
          },
          onToken: (token: string) => {
            streamingContent.text += token;
            const current = streamingContent.text;
            setMessages((prev) => {
              const next = [...prev];
              next[next.length - 1] = { role: "assistant", content: current };
              return next;
            });
          },
          onComplete: (text: string) => {
            setStatus(null);
            setMessages((prev) => {
              const next = [...prev];
              next[next.length - 1] = { role: "assistant", content: text };
              return next;
            });
          },
        } as any);
      } catch (e: any) {
        if (e.name !== "AbortError") {
          const err = e instanceof Error ? e : new Error(String(e));
          setError(err);
          setMessages((prev) => {
            const last = prev[prev.length - 1];
            return last?.content === "" ? prev.slice(0, -1) : prev;
          });
        }
      } finally {
        setIsLoading(false);
        setStatus(null);
        abortRef.current = null;
      }
    },
    [client, messages, options.context]
  );

  const stop = useCallback(() => { abortRef.current?.abort(); }, []);

  const compactHistory = useCallback(() => {
    if (messages.length <= 6) return;
    const recent = messages.slice(-6);
    const oldSummary = messages.slice(0, -6)
      .map(m => `${m.role}: ${m.content.slice(0, 150)}`)
      .join("\n");
    const summaryMsg: Message = {
      role: "assistant",
      content: `📋 **Previous conversation summary:**\n${oldSummary}`,
    };
    setMessages([summaryMsg, ...recent]);
    setContextAlert(null);
  }, [messages]);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setError(null);
    setIsLoading(false);
    setStatus(null);
    setLastData(null);
    setContextAlert(null);
  }, []);

  return { messages, setMessages, isLoading, error, status, lastData, contextAlert, sendMessage, stop, reset, compactHistory };
}
