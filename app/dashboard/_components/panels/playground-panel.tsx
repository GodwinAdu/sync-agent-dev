"use client";

import { useState, useRef, useCallback } from "react";

interface PlaygroundPanelProps {
  projectId: string;
  apiKeyPrefix: string;
  dbType: string;
}

interface Message {
  role: "user" | "assistant";
  content: string;
}

export function PlaygroundPanel({ projectId, apiKeyPrefix, dbType }: PlaygroundPanelProps) {
  const [connectionString, setConnectionString] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [showSetup, setShowSetup] = useState(true);
  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const startPlayground = () => {
    if (!apiKey.trim() || !connectionString.trim()) {
      setError("Both API key and connection string are required");
      return;
    }
    setShowSetup(false);
    setError("");
  };

  const sendMessage = useCallback(async () => {
    if (!input.trim() || isLoading) return;

    const userMsg: Message = { role: "user", content: input.trim() };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setInput("");
    setIsLoading(true);
    setError("");
    setStatus("Connecting...");

    const placeholder: Message = { role: "assistant", content: "" };
    setMessages([...updated, placeholder]);

    abortRef.current = new AbortController();
    let fullText = "";

    try {
      const res = await fetch("/api/v1/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          messages: updated.map((m) => ({
            id: Math.random().toString(36).slice(2),
            role: m.role,
            parts: [{ type: "text", text: m.content }],
          })),
          connectionString,
        }),
        signal: abortRef.current.signal,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split("\n")) {
          const trimmed = line.trim();
          if (trimmed.startsWith("__sa_status:")) {
            try {
              const s = JSON.parse(trimmed.slice("__sa_status:".length));
              setStatus(s.label || s.step);
            } catch {}
          } else if (trimmed.startsWith("0:")) {
            try {
              const parsed = JSON.parse(trimmed.substring(2));
              if (typeof parsed === "string") {
                fullText += parsed;
                setMessages((prev) => {
                  const next = [...prev];
                  next[next.length - 1] = { role: "assistant", content: fullText };
                  return next;
                });
              }
            } catch {}
          } else if (!trimmed.startsWith("__sa_") && !trimmed.startsWith("data:") && !trimmed.startsWith("event:") && !/^\d+:/.test(trimmed) && trimmed !== "") {
            fullText += line + "\n";
            setMessages((prev) => {
              const next = [...prev];
              next[next.length - 1] = { role: "assistant", content: fullText };
              return next;
            });
          }
        }
      }

      // Final update
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = { role: "assistant", content: fullText || "(empty response)" };
        return next;
      });
    } catch (e: any) {
      if (e.name !== "AbortError") {
        setError(e.message);
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          return last?.content === "" ? prev.slice(0, -1) : prev;
        });
      }
    } finally {
      setIsLoading(false);
      setStatus("");
      abortRef.current = null;
      setTimeout(scrollToBottom, 50);
    }
  }, [input, isLoading, messages, apiKey, connectionString]);

  const stop = () => abortRef.current?.abort();
  const reset = () => { setMessages([]); setError(""); };

  if (showSetup) {
    return (
      <div className="space-y-4">
        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
          <p className="text-sm text-blue-700 dark:text-blue-300 font-medium mb-1">🧪 Test your agent</p>
          <p className="text-xs text-blue-600 dark:text-blue-400">
            Enter your API key and database connection string to test the agent right here in the dashboard.
            Your connection string is only used for this session and is never stored.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">API Key</label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="sa_..."
            className="w-full px-4 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm font-mono"
          />
          <p className="text-xs text-[var(--muted-foreground)] mt-1">
            Use one of your project&apos;s API keys (prefix: {apiKeyPrefix}...)
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Connection String</label>
          <input
            type="password"
            value={connectionString}
            onChange={(e) => setConnectionString(e.target.value)}
            placeholder={
              dbType === "mongodb" ? "mongodb+srv://user:pass@cluster/db" :
              dbType === "postgresql" ? "postgresql://user:pass@host:5432/db" :
              dbType === "mysql" ? "mysql://user:pass@host:3306/db" :
              "Your database connection string"
            }
            className="w-full px-4 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm font-mono"
          />
          <p className="text-xs text-[var(--muted-foreground)] mt-1">
            Sent directly to the agent at runtime — never stored.
          </p>
        </div>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <button
          onClick={startPlayground}
          disabled={!apiKey.trim() || !connectionString.trim()}
          className="px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-lg font-semibold text-sm hover:opacity-90 disabled:opacity-50"
        >
          Start Testing
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[500px] border border-[var(--border)] rounded-xl overflow-hidden bg-[var(--background)]">
      {/* Header */}
      <div className="px-4 py-3 bg-gradient-to-r from-emerald-500 to-teal-600 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-white font-semibold text-sm">🧪 Playground</span>
          {status && <span className="text-white/70 text-xs animate-pulse">● {status}</span>}
        </div>
        <div className="flex gap-2">
          <button onClick={reset} className="text-xs text-white/80 hover:text-white bg-white/15 px-2.5 py-1 rounded-md">Clear</button>
          <button onClick={() => setShowSetup(true)} className="text-xs text-white/80 hover:text-white bg-white/15 px-2.5 py-1 rounded-md">⚙️ Config</button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center text-[var(--muted-foreground)]">
            <p className="text-2xl mb-2">✦</p>
            <p className="text-sm">Ask anything about your database</p>
            <div className="flex gap-2 mt-4 flex-wrap justify-center">
              {["Show all collections", "Count total records", "Show recent entries"].map((s) => (
                <button
                  key={s}
                  onClick={() => { setInput(s); }}
                  className="text-xs px-3 py-1.5 rounded-full border border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10 transition"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] px-3.5 py-2.5 rounded-xl text-sm leading-relaxed ${
              msg.role === "user"
                ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-br-sm"
                : "bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] rounded-bl-sm"
            }`}>
              <span className="whitespace-pre-wrap">{msg.content || "..."}</span>
              {isLoading && i === messages.length - 1 && msg.role === "assistant" && (
                <span className="inline-block w-1.5 h-4 bg-emerald-500 ml-0.5 animate-pulse rounded-sm" />
              )}
            </div>
          </div>
        ))}
        {error && (
          <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t border-[var(--border)] shrink-0">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
            placeholder="Ask about your data..."
            disabled={isLoading}
            className="flex-1 px-3.5 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20"
          />
          {isLoading ? (
            <button onClick={stop} className="px-4 py-2.5 bg-red-100 text-red-600 border border-red-200 rounded-lg text-sm font-medium">Stop</button>
          ) : (
            <button
              onClick={sendMessage}
              disabled={!input.trim()}
              className="px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-lg text-sm font-medium disabled:opacity-50"
            >
              Send
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
