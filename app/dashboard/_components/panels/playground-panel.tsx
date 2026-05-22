"use client";

import { useState, useRef, useCallback } from "react";

interface PlaygroundPanelProps {
  projectId: string;
  apiKeyPrefix: string;
  dbType: string;
}

interface Message {
  role: "user" | "assistant" | "system";
  content: string;
}

type PlaygroundMode = "database" | "customer";

export function PlaygroundPanel({ projectId, apiKeyPrefix, dbType }: PlaygroundPanelProps) {
  const [connectionString, setConnectionString] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [showSetup, setShowSetup] = useState(true);
  const [mode, setMode] = useState<PlaygroundMode>("database");
  // Customer chat state
  const [externalUserId, setExternalUserId] = useState("test-user-001");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [isEscalated, setIsEscalated] = useState(false);
  const [isResolved, setIsResolved] = useState(false);
  const [rating, setRating] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const startPlayground = () => {
    if (!apiKey.trim()) {
      setError("API key is required");
      return;
    }
    if (mode === "database" && !connectionString.trim()) {
      setError("Connection string is required for database mode");
      return;
    }
    // Customer mode: connectionString is optional
    setShowSetup(false);
    setError("");
  };

  const sendCustomerMessage = useCallback(async () => {
    if (!input.trim() || isLoading) return;

    const userMsg: Message = { role: "user", content: input.trim() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);
    setError("");
    setStatus("Sending...");

    try {
      const res = await fetch("/api/v1/customer-chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          message: input.trim(),
          ...(connectionString.trim() && { connectionString }),
          externalUserId,
          ...(conversationId && { conversationId }),
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }

      const data = await res.json();

      // Store conversation ID for subsequent messages
      if (data.conversationId) {
        setConversationId(data.conversationId);
      }

      // Show welcome message if present
      if (data.welcomeMessage) {
        setMessages((prev) => [...prev, { role: "system", content: `💬 ${data.welcomeMessage}` }]);
      }

      // Show the response
      if (data.response) {
        setMessages((prev) => [...prev, { role: "assistant", content: data.response }]);
      }

      // Handle escalation
      if (data.escalated) {
        setIsEscalated(true);
        setMessages((prev) => [...prev, { role: "system", content: "🔄 Conversation escalated to a human agent" }]);
      }

      // Handle resolution
      if (data.resolved) {
        setIsResolved(true);
        setMessages((prev) => [...prev, { role: "system", content: "✓ Conversation resolved" }]);
      }

      // Show flow info if active
      if (data.flowActive && data.flowSession) {
        setStatus(`Flow: ${data.flowSession.flowId}`);
      }

      // Show sources if available
      if (data.sources && data.sources.length > 0) {
        const sourceNames = data.sources.map((s: any) => s.documentTitle).join(", ");
        setMessages((prev) => [...prev, { role: "system", content: `📚 Sources: ${sourceNames}` }]);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsLoading(false);
      setStatus("");
      setTimeout(scrollToBottom, 50);
    }
  }, [input, isLoading, apiKey, connectionString, externalUserId, conversationId]);

  const submitRating = async (value: number) => {
    if (!conversationId || rating !== null) return;
    try {
      const res = await fetch(`/api/v1/conversations/${conversationId}/rate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ rating: value }),
      });
      if (res.ok) {
        setRating(value);
        setMessages((prev) => [...prev, { role: "system", content: `⭐ Rated ${value}/5 — Thank you!` }]);
      }
    } catch {}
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
  const reset = () => { setMessages([]); setError(""); setConversationId(null); setIsEscalated(false); setIsResolved(false); setRating(null); };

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

        {/* Mode toggle */}
        <div>
          <label className="block text-sm font-medium mb-2">Mode</label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMode("database")}
              className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-medium border transition ${
                mode === "database"
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                  : "bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)] hover:border-[var(--muted-foreground)]"
              }`}
            >
              🗄️ Database Agent
            </button>
            <button
              type="button"
              onClick={() => setMode("customer")}
              className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-medium border transition ${
                mode === "customer"
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                  : "bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)] hover:border-[var(--muted-foreground)]"
              }`}
            >
              💬 Customer Chat
            </button>
          </div>
          <p className="text-xs text-[var(--muted-foreground)] mt-1.5">
            {mode === "database"
              ? "Query your database using natural language — for admin/internal tools."
              : "Test the customer support pipeline — persona, knowledge base, flows, and escalation."}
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
          <label className="block text-sm font-medium mb-1">
            Connection String
            {mode === "customer" && <span className="text-xs text-[var(--muted-foreground)] ml-1">(optional)</span>}
          </label>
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
            {mode === "customer"
              ? "Optional — when provided, the agent can also query your database. Without it, the agent uses only persona, knowledge base, flows, and escalation."
              : "Sent directly to the agent at runtime — never stored."}
          </p>
        </div>

        {/* Customer chat specific fields */}
        {mode === "customer" && (
          <div>
            <label className="block text-sm font-medium mb-1">External User ID</label>
            <input
              type="text"
              value={externalUserId}
              onChange={(e) => setExternalUserId(e.target.value)}
              placeholder="test-user-001"
              className="w-full px-4 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm font-mono"
            />
            <p className="text-xs text-[var(--muted-foreground)] mt-1">
              Simulates an authenticated customer. Conversations are scoped to this ID.
            </p>
          </div>
        )}

        {error && <p className="text-sm text-red-500">{error}</p>}

        <button
          onClick={startPlayground}
          disabled={!apiKey.trim() || (mode === "database" && !connectionString.trim())}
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
      <div className={`px-4 py-3 flex items-center justify-between shrink-0 ${
        mode === "customer"
          ? "bg-gradient-to-r from-indigo-500 to-purple-600"
          : "bg-gradient-to-r from-emerald-500 to-teal-600"
      }`}>
        <div className="flex items-center gap-2">
          <span className="text-white font-semibold text-sm">
            {mode === "customer" ? "💬 Customer Chat" : "🧪 Playground"}
          </span>
          {status && <span className="text-white/70 text-xs animate-pulse">● {status}</span>}
          {mode === "customer" && isEscalated && !isResolved && (
            <span className="text-xs bg-white/20 text-white px-2 py-0.5 rounded-full">Escalated</span>
          )}
          {mode === "customer" && isResolved && (
            <span className="text-xs bg-white/20 text-white px-2 py-0.5 rounded-full">Resolved</span>
          )}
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
            <p className="text-2xl mb-2">{mode === "customer" ? "💬" : "✦"}</p>
            <p className="text-sm">{mode === "customer" ? "Test your customer support agent" : "Ask anything about your database"}</p>
            <div className="flex gap-2 mt-4 flex-wrap justify-center">
              {(mode === "customer"
                ? ["How do I reset my password?", "I need help with my order", "What are your business hours?"]
                : ["Show all collections", "Count total records", "Show recent entries"]
              ).map((s) => (
                <button
                  key={s}
                  onClick={() => { setInput(s); }}
                  className={`text-xs px-3 py-1.5 rounded-full border transition ${
                    mode === "customer"
                      ? "border-indigo-500/30 text-indigo-600 hover:bg-indigo-500/10"
                      : "border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            {mode === "customer" && (
              <p className="text-xs text-[var(--muted-foreground)] mt-4 max-w-xs">
                Testing as: <span className="font-mono text-[var(--foreground)]">{externalUserId}</span>
                {conversationId && <><br />Conv: <span className="font-mono">{conversationId.slice(0, 8)}...</span></>}
              </p>
            )}
          </div>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : msg.role === "system" ? "justify-center" : "justify-start"}`}>
            {msg.role === "system" ? (
              <div className="px-3 py-1.5 rounded-lg bg-[var(--muted)] text-xs text-[var(--muted-foreground)] italic max-w-[90%]">
                {msg.content}
              </div>
            ) : (
              <div className={`max-w-[80%] px-3.5 py-2.5 rounded-xl text-sm leading-relaxed ${
                msg.role === "user"
                  ? mode === "customer"
                    ? "bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-br-sm"
                    : "bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-br-sm"
                  : "bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] rounded-bl-sm"
              }`}>
                <span className="whitespace-pre-wrap">{msg.content || "..."}</span>
                {isLoading && i === messages.length - 1 && msg.role === "assistant" && (
                  <span className={`inline-block w-1.5 h-4 ml-0.5 animate-pulse rounded-sm ${
                    mode === "customer" ? "bg-indigo-500" : "bg-emerald-500"
                  }`} />
                )}
              </div>
            )}
          </div>
        ))}

        {/* Rating widget (customer mode, after resolution) */}
        {mode === "customer" && isResolved && rating === null && (
          <div className="flex justify-center">
            <div className="p-4 bg-[var(--card)] border border-[var(--border)] rounded-xl text-center">
              <p className="text-sm font-medium mb-2">How was your experience?</p>
              <div className="flex gap-1 justify-center">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onClick={() => submitRating(star)}
                    className="text-2xl hover:scale-110 transition-transform px-1"
                    title={`${star} star${star > 1 ? "s" : ""}`}
                  >
                    ☆
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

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
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                mode === "customer" ? sendCustomerMessage() : sendMessage();
              }
            }}
            placeholder={mode === "customer" ? "Ask a support question..." : "Ask about your data..."}
            disabled={isLoading}
            className="flex-1 px-3.5 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20"
          />
          {isLoading && mode === "database" ? (
            <button onClick={stop} className="px-4 py-2.5 bg-red-100 text-red-600 border border-red-200 rounded-lg text-sm font-medium">Stop</button>
          ) : (
            <button
              onClick={mode === "customer" ? sendCustomerMessage : sendMessage}
              disabled={!input.trim() || isLoading}
              className={`px-4 py-2.5 text-white rounded-lg text-sm font-medium disabled:opacity-50 ${
                mode === "customer"
                  ? "bg-gradient-to-r from-indigo-500 to-purple-600"
                  : "bg-gradient-to-r from-emerald-500 to-teal-600"
              }`}
            >
              Send
            </button>
          )}
        </div>
        {mode === "customer" && conversationId && (
          <p className="text-xs text-[var(--muted-foreground)] mt-1.5">
            Conv: {conversationId.slice(0, 12)}... · User: {externalUserId}
            {isEscalated && " · 🔄 Escalated"}
            {isResolved && " · ✓ Resolved"}
          </p>
        )}
      </div>
    </div>
  );
}
