"use client";

// src/provider.tsx
import { createContext, useContext, useMemo } from "react";
import { SyncAgentClient } from "@syncagent/js";
import { jsx } from "react/jsx-runtime";
var SyncAgentContext = createContext(null);
function SyncAgentProvider({
  config,
  children
}) {
  const client = useMemo(
    () => new SyncAgentClient(config),
    [config.apiKey, config.connectionString]
  );
  return /* @__PURE__ */ jsx(SyncAgentContext.Provider, { value: client, children });
}
function useSyncAgentClient() {
  const client = useContext(SyncAgentContext);
  if (!client) throw new Error("useSyncAgentClient must be used within <SyncAgentProvider>");
  return client;
}

// src/use-sync-agent.ts
import { useState, useCallback, useRef } from "react";
function useSyncAgent(options = {}) {
  let client;
  try {
    client = options.client || useSyncAgentClient();
  } catch {
    if (!options.client) throw new Error("Provide a client via options or wrap in <SyncAgentProvider>");
    client = options.client;
  }
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);
  const sendMessage = useCallback(
    async (content) => {
      if (!content.trim() || isLoading) return;
      const userMsg = { role: "user", content };
      const updated = [...messages, userMsg];
      setMessages(updated);
      setIsLoading(true);
      setError(null);
      const placeholder = { role: "assistant", content: "" };
      setMessages([...updated, placeholder]);
      abortRef.current = new AbortController();
      try {
        await client.chat(updated, {
          signal: abortRef.current.signal,
          onToken: (token) => {
            placeholder.content += token;
            setMessages((prev) => {
              const next = [...prev];
              next[next.length - 1] = { ...placeholder };
              return next;
            });
          },
          onComplete: (text) => {
            setMessages((prev) => {
              const next = [...prev];
              next[next.length - 1] = { role: "assistant", content: text };
              return next;
            });
          }
        });
      } catch (e) {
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
        abortRef.current = null;
      }
    },
    [client, messages, isLoading]
  );
  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);
  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setError(null);
    setIsLoading(false);
  }, []);
  return { messages, isLoading, error, sendMessage, stop, reset };
}

// src/chat.tsx
import { useState as useState2, useRef as useRef2, useEffect } from "react";
import { Fragment, jsx as jsx2, jsxs } from "react/jsx-runtime";
function ChatInner({
  mode = "floating",
  position = "bottom-right",
  defaultOpen = false,
  title = "\u2728 AI Assistant",
  placeholder = "Ask about your data...",
  welcomeMessage = "Ask me anything about your data. I can query, create, update, and analyze your database.",
  accentColor = "#10b981",
  className,
  style: customStyle
}) {
  const { messages, isLoading, sendMessage } = useSyncAgent();
  const [isOpen, setIsOpen] = useState2(defaultOpen);
  const [input, setInput] = useState2("");
  const messagesEndRef = useRef2(null);
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendMessage(input);
    setInput("");
  };
  const panel = /* @__PURE__ */ jsxs("div", { style: { ...styles.panel, ...mode === "inline" ? styles.panelInline : {}, ...customStyle }, className, children: [
    /* @__PURE__ */ jsxs("div", { style: { ...styles.header, background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -20)})` }, children: [
      /* @__PURE__ */ jsx2("span", { children: title }),
      mode === "floating" && /* @__PURE__ */ jsx2("button", { style: styles.closeBtn, onClick: () => setIsOpen(false), children: "\xD7" })
    ] }),
    /* @__PURE__ */ jsxs("div", { style: styles.messages, children: [
      messages.length === 0 && /* @__PURE__ */ jsx2("div", { style: styles.welcome, children: /* @__PURE__ */ jsx2("p", { style: { fontSize: 14, color: "#9ca3af" }, children: welcomeMessage }) }),
      messages.map((msg, i) => /* @__PURE__ */ jsx2(
        "div",
        {
          style: {
            ...styles.msg,
            ...msg.role === "user" ? { ...styles.msgUser, background: accentColor } : styles.msgAi
          },
          children: msg.content || (isLoading && i === messages.length - 1 ? "..." : "")
        },
        i
      )),
      /* @__PURE__ */ jsx2("div", { ref: messagesEndRef })
    ] }),
    /* @__PURE__ */ jsxs("form", { style: styles.form, onSubmit: handleSubmit, children: [
      /* @__PURE__ */ jsx2(
        "input",
        {
          style: styles.input,
          value: input,
          onChange: (e) => setInput(e.target.value),
          placeholder,
          disabled: isLoading
        }
      ),
      /* @__PURE__ */ jsx2(
        "button",
        {
          type: "submit",
          disabled: isLoading || !input.trim(),
          style: { ...styles.sendBtn, background: accentColor },
          children: "Send"
        }
      )
    ] })
  ] });
  if (mode === "inline") return panel;
  const isLeft = position === "bottom-left";
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    isOpen && /* @__PURE__ */ jsx2("div", { style: { ...styles.floatingPanel, ...isLeft ? { left: 24, right: "auto" } : {} }, children: panel }),
    /* @__PURE__ */ jsx2(
      "button",
      {
        onClick: () => setIsOpen(!isOpen),
        style: {
          ...styles.fab,
          background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -20)})`,
          ...isLeft ? { left: 24, right: "auto" } : {}
        },
        children: /* @__PURE__ */ jsx2("svg", { width: "28", height: "28", viewBox: "0 0 24 24", fill: "white", children: /* @__PURE__ */ jsx2("path", { d: "M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z" }) })
      }
    )
  ] });
}
function SyncAgentChat({ config, ...props }) {
  if (config) {
    return /* @__PURE__ */ jsx2(SyncAgentProvider, { config, children: /* @__PURE__ */ jsx2(ChatInner, { ...props }) });
  }
  return /* @__PURE__ */ jsx2(ChatInner, { ...props });
}
function adjustColor(hex, amount) {
  const num = parseInt(hex.replace("#", ""), 16);
  const r = Math.min(255, Math.max(0, (num >> 16 & 255) + amount));
  const g = Math.min(255, Math.max(0, (num >> 8 & 255) + amount));
  const b = Math.min(255, Math.max(0, (num & 255) + amount));
  return `#${(r << 16 | g << 8 | b).toString(16).padStart(6, "0")}`;
}
var styles = {
  fab: {
    position: "fixed",
    bottom: 24,
    right: 24,
    zIndex: 99999,
    width: 56,
    height: 56,
    borderRadius: "50%",
    border: "none",
    cursor: "pointer",
    boxShadow: "0 4px 20px rgba(0,0,0,0.2)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center"
  },
  floatingPanel: {
    position: "fixed",
    bottom: 96,
    right: 24,
    zIndex: 99998,
    width: 400,
    maxWidth: "calc(100vw - 48px)"
  },
  panel: {
    height: 560,
    maxHeight: "calc(100vh - 120px)",
    background: "#fff",
    borderRadius: 16,
    boxShadow: "0 8px 40px rgba(0,0,0,0.15)",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    fontFamily: "system-ui, -apple-system, sans-serif"
  },
  panelInline: {
    height: "100%",
    maxHeight: "none",
    borderRadius: 12,
    boxShadow: "0 2px 12px rgba(0,0,0,0.1)"
  },
  header: {
    padding: "16px",
    color: "white",
    fontWeight: 600,
    fontSize: 15,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between"
  },
  closeBtn: {
    background: "none",
    border: "none",
    color: "white",
    cursor: "pointer",
    padding: 4,
    fontSize: 20
  },
  messages: {
    flex: 1,
    overflowY: "auto",
    padding: 16,
    display: "flex",
    flexDirection: "column",
    gap: 12
  },
  welcome: { textAlign: "center", padding: "40px 20px" },
  msg: {
    maxWidth: "85%",
    padding: "10px 14px",
    borderRadius: 12,
    fontSize: 14,
    lineHeight: 1.5,
    wordBreak: "break-word",
    whiteSpace: "pre-wrap"
  },
  msgUser: {
    alignSelf: "flex-end",
    color: "white",
    borderBottomRightRadius: 4
  },
  msgAi: {
    alignSelf: "flex-start",
    background: "#f3f4f6",
    color: "#1f2937",
    borderBottomLeftRadius: 4
  },
  form: {
    padding: "12px 16px",
    borderTop: "1px solid #e5e7eb",
    display: "flex",
    gap: 8
  },
  input: {
    flex: 1,
    padding: "10px 14px",
    border: "1px solid #d1d5db",
    borderRadius: 10,
    fontSize: 14,
    outline: "none"
  },
  sendBtn: {
    padding: "10px 16px",
    color: "white",
    border: "none",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 600,
    fontSize: 14
  }
};

// src/index.ts
import { SyncAgentClient as SyncAgentClient2 } from "@syncagent/js";
export {
  SyncAgentChat,
  SyncAgentClient2 as SyncAgentClient,
  SyncAgentProvider,
  useSyncAgent,
  useSyncAgentClient
};
