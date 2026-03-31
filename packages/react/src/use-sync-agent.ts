import { useState, useCallback, useRef } from "react";
import { SyncAgentClient, type Message } from "@syncagent/js";
import { useSyncAgentClient } from "./provider";

interface UseSyncAgentOptions {
  client?: SyncAgentClient;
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
  const abortRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(
    async (content: string) => {
      if (!content.trim() || isLoading) return;

      const userMsg: Message = { role: "user", content };
      const updated = [...messages, userMsg];
      setMessages(updated);
      setIsLoading(true);
      setError(null);
      setStatus(null);

      const placeholder: Message = { role: "assistant", content: "" };
      setMessages([...updated, placeholder]);

      abortRef.current = new AbortController();

      try {
        await client.chat(updated, {
          signal: abortRef.current.signal,
          onStatus: (step, label) => setStatus({ step, label }),
          onToken: (token) => {
            placeholder.content += token;
            setMessages((prev) => {
              const next = [...prev];
              next[next.length - 1] = { ...placeholder };
              return next;
            });
          },
          onComplete: (text) => {
            setStatus(null);
            setMessages((prev) => {
              const next = [...prev];
              next[next.length - 1] = { role: "assistant", content: text };
              return next;
            });
          },
        });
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
    [client, messages, isLoading]
  );

  const stop = useCallback(() => { abortRef.current?.abort(); }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setError(null);
    setIsLoading(false);
    setStatus(null);
  }, []);

  return { messages, isLoading, error, status, sendMessage, stop, reset };
}
