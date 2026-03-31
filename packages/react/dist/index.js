"use client";
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  SyncAgentChat: () => SyncAgentChat,
  SyncAgentClient: () => import_js2.SyncAgentClient,
  SyncAgentProvider: () => SyncAgentProvider,
  useSyncAgent: () => useSyncAgent,
  useSyncAgentClient: () => useSyncAgentClient
});
module.exports = __toCommonJS(index_exports);

// src/provider.tsx
var import_react = require("react");
var import_js = require("@syncagent/js");
var import_jsx_runtime = require("react/jsx-runtime");
var SyncAgentContext = (0, import_react.createContext)(null);
function SyncAgentProvider({
  config,
  children
}) {
  const client = (0, import_react.useMemo)(
    () => new import_js.SyncAgentClient(config),
    [config.apiKey, config.connectionString]
  );
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SyncAgentContext.Provider, { value: client, children });
}
function useSyncAgentClient() {
  const client = (0, import_react.useContext)(SyncAgentContext);
  if (!client) throw new Error("useSyncAgentClient must be used within <SyncAgentProvider>");
  return client;
}

// src/use-sync-agent.ts
var import_react2 = require("react");
function useSyncAgent(options = {}) {
  let client;
  try {
    client = options.client || useSyncAgentClient();
  } catch {
    if (!options.client) throw new Error("Provide a client via options or wrap in <SyncAgentProvider>");
    client = options.client;
  }
  const [messages, setMessages] = (0, import_react2.useState)([]);
  const [isLoading, setIsLoading] = (0, import_react2.useState)(false);
  const [error, setError] = (0, import_react2.useState)(null);
  const abortRef = (0, import_react2.useRef)(null);
  const sendMessage = (0, import_react2.useCallback)(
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
  const stop = (0, import_react2.useCallback)(() => {
    abortRef.current?.abort();
  }, []);
  const reset = (0, import_react2.useCallback)(() => {
    abortRef.current?.abort();
    setMessages([]);
    setError(null);
    setIsLoading(false);
  }, []);
  return { messages, isLoading, error, sendMessage, stop, reset };
}

// src/chat.tsx
var import_react3 = require("react");
var import_jsx_runtime2 = require("react/jsx-runtime");
function renderMarkdown(text) {
  return text.replace(/```[\w]*\n?([\s\S]*?)```/g, `<pre style="background:#1e1e2e;color:#cdd6f4;padding:12px 14px;border-radius:8px;overflow-x:auto;font-size:12px;line-height:1.6;margin:8px 0;font-family:'Fira Code','Cascadia Code',monospace">$1</pre>`).replace(/`([^`]+)`/g, '<code style="background:rgba(0,0,0,0.08);padding:2px 6px;border-radius:4px;font-size:12px;font-family:monospace">$1</code>').replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>").replace(/^### (.+)$/gm, '<div style="font-weight:700;font-size:13px;margin:10px 0 4px">$1</div>').replace(/^## (.+)$/gm, '<div style="font-weight:700;font-size:14px;margin:12px 0 4px">$1</div>').replace(/^# (.+)$/gm, '<div style="font-weight:700;font-size:15px;margin:12px 0 6px">$1</div>').replace(/\|(.+)\|\n\|[-| :]+\|\n((?:\|.+\|\n?)+)/g, (_, header, rows) => {
    const ths = header.split("|").filter((c) => c.trim()).map((c) => `<th style="padding:6px 10px;text-align:left;font-weight:600;border-bottom:2px solid rgba(0,0,0,0.1)">${c.trim()}</th>`).join("");
    const trs = rows.trim().split("\n").map((row) => {
      const tds = row.split("|").filter((c) => c.trim()).map((c) => `<td style="padding:6px 10px;border-bottom:1px solid rgba(0,0,0,0.06)">${c.trim()}</td>`).join("");
      return `<tr>${tds}</tr>`;
    }).join("");
    return `<div style="overflow-x:auto;margin:8px 0"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
  }).replace(/^[-*] (.+)$/gm, '<li style="margin:2px 0;padding-left:4px">$1</li>').replace(/(<li[^>]*>.*<\/li>\n?)+/g, (m) => `<ul style="margin:6px 0;padding-left:18px;list-style:disc">${m}</ul>`).replace(/^\d+\. (.+)$/gm, '<li style="margin:2px 0;padding-left:4px">$1</li>').replace(/\n\n/g, "<br/><br/>").replace(/\n/g, "<br/>");
}
function TypingDots({ color }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { display: "inline-flex", gap: 4, alignItems: "center", padding: "2px 0" }, children: [0, 1, 2].map((i) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: {
    width: 6,
    height: 6,
    borderRadius: "50%",
    background: color,
    animation: "sa-bounce 1.2s infinite",
    animationDelay: `${i * 0.2}s`,
    display: "inline-block"
  } }, i)) });
}
function CopyBtn({ text }) {
  const [copied, setCopied] = (0, import_react3.useState)(false);
  const copy = (0, import_react3.useCallback)(() => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }, [text]);
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: copy, title: "Copy", style: {
    background: "none",
    border: "none",
    cursor: "pointer",
    padding: "2px 6px",
    borderRadius: 4,
    fontSize: 11,
    color: "#9ca3af",
    opacity: 0.7,
    transition: "opacity 0.15s"
  }, children: copied ? "\u2713" : "\u2398" });
}
function MessageBubble({
  role,
  content,
  isStreaming,
  accentColor,
  timestamp
}) {
  const isUser = role === "user";
  const timeStr = timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: {
    display: "flex",
    flexDirection: "column",
    alignItems: isUser ? "flex-end" : "flex-start",
    gap: 3,
    maxWidth: "88%",
    alignSelf: isUser ? "flex-end" : "flex-start"
  }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: {
      display: "flex",
      alignItems: "center",
      gap: 6,
      flexDirection: isUser ? "row-reverse" : "row"
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: {
        width: 24,
        height: 24,
        borderRadius: "50%",
        background: isUser ? accentColor : "linear-gradient(135deg,#6366f1,#8b5cf6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 11,
        color: "white",
        fontWeight: 700,
        flexShrink: 0
      }, children: isUser ? "U" : "\u2726" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 11, color: "#9ca3af", fontWeight: 500 }, children: isUser ? "You" : "SyncAgent" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 10, color: "#d1d5db" }, children: timeStr })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: {
      padding: "10px 14px",
      borderRadius: isUser ? "16px 4px 16px 16px" : "4px 16px 16px 16px",
      background: isUser ? accentColor : "#f8fafc",
      color: isUser ? "white" : "#1e293b",
      fontSize: 13.5,
      lineHeight: 1.6,
      wordBreak: "break-word",
      border: isUser ? "none" : "1px solid #e2e8f0",
      boxShadow: isUser ? `0 2px 8px ${accentColor}33` : "0 1px 4px rgba(0,0,0,0.06)",
      position: "relative"
    }, children: isStreaming && !content ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(TypingDots, { color: accentColor }) : isUser ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { whiteSpace: "pre-wrap" }, children: content }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { dangerouslySetInnerHTML: { __html: renderMarkdown(content) } }) }),
    !isUser && content && !isStreaming && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { paddingLeft: 30 }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(CopyBtn, { text: content }) })
  ] });
}
function Suggestions({ items, onSelect, accentColor }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { display: "flex", flexWrap: "wrap", gap: 6, padding: "0 16px 12px" }, children: items.map((s2) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => onSelect(s2), style: {
    padding: "5px 12px",
    borderRadius: 20,
    fontSize: 12,
    cursor: "pointer",
    border: `1px solid ${accentColor}44`,
    background: `${accentColor}0d`,
    color: accentColor,
    fontWeight: 500,
    transition: "all 0.15s"
  }, children: s2 }, s2)) });
}
function ChatInner({
  mode = "floating",
  position = "bottom-right",
  defaultOpen = false,
  title = "SyncAgent",
  subtitle = "AI Database Assistant",
  placeholder = "Ask anything about your data...",
  welcomeMessage = "Hi! I can query, analyze, and manage your database using natural language. What would you like to know?",
  accentColor = "#10b981",
  className,
  style: customStyle,
  suggestions = ["Show all records", "Count total entries", "Show recent activity"]
}) {
  const { messages, isLoading, error, sendMessage, stop, reset } = useSyncAgent();
  const [isOpen, setIsOpen] = (0, import_react3.useState)(defaultOpen);
  const [input, setInput] = (0, import_react3.useState)("");
  const [timestamps] = (0, import_react3.useState)(() => /* @__PURE__ */ new Map());
  const messagesEndRef = (0, import_react3.useRef)(null);
  const inputRef = (0, import_react3.useRef)(null);
  const msgCount = (0, import_react3.useRef)(0);
  if (messages.length > msgCount.current) {
    for (let i = msgCount.current; i < messages.length; i++) {
      if (!timestamps.has(i)) timestamps.set(i, /* @__PURE__ */ new Date());
    }
    msgCount.current = messages.length;
  }
  (0, import_react3.useEffect)(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);
  (0, import_react3.useEffect)(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 100);
  }, [isOpen]);
  const handleSend = (0, import_react3.useCallback)(() => {
    const text = input.trim();
    if (!text || isLoading) return;
    setInput("");
    sendMessage(text);
  }, [input, isLoading, sendMessage]);
  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };
  const showSuggestions = messages.length === 0 && suggestions.length > 0;
  const panel = /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: {
    ...s.panel,
    ...mode === "inline" ? s.panelInline : {},
    ...customStyle
  }, className, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("style", { children: `
        @keyframes sa-bounce {
          0%,80%,100% { transform: translateY(0); opacity:0.4 }
          40% { transform: translateY(-5px); opacity:1 }
        }
        @keyframes sa-fadein {
          from { opacity:0; transform:translateY(6px) }
          to   { opacity:1; transform:translateY(0) }
        }
        .sa-msg-wrap { animation: sa-fadein 0.2s ease }
        .sa-input:focus { outline:none; border-color:${accentColor} !important; box-shadow:0 0 0 3px ${accentColor}22 !important }
        .sa-send:hover:not(:disabled) { opacity:0.88; transform:scale(1.04) }
        .sa-send:disabled { opacity:0.4; cursor:not-allowed }
        .sa-fab-btn:hover { transform:scale(1.08) }
      ` }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: {
      padding: "14px 16px",
      background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -30)})`,
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      flexShrink: 0
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", alignItems: "center", gap: 10 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: {
          width: 34,
          height: 34,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.2)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 16
        }, children: "\u2726" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { color: "white", fontWeight: 700, fontSize: 14, lineHeight: 1.2 }, children: title }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { color: "rgba(255,255,255,0.75)", fontSize: 11 }, children: subtitle })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", gap: 4 }, children: [
        messages.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: reset, title: "Clear chat", style: {
          background: "rgba(255,255,255,0.15)",
          border: "none",
          color: "white",
          cursor: "pointer",
          borderRadius: 6,
          padding: "4px 8px",
          fontSize: 11
        }, children: "Clear" }),
        mode === "floating" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => setIsOpen(false), style: {
          background: "rgba(255,255,255,0.15)",
          border: "none",
          color: "white",
          cursor: "pointer",
          borderRadius: 6,
          padding: "4px 8px",
          fontSize: 16,
          lineHeight: 1
        }, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: s.messages, children: [
      messages.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: s.welcome, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: {
          width: 48,
          height: 48,
          borderRadius: "50%",
          margin: "0 auto 12px",
          background: `linear-gradient(135deg, ${accentColor}22, ${accentColor}44)`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 22
        }, children: "\u2726" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: { fontSize: 14, color: "#64748b", lineHeight: 1.6, maxWidth: 260, margin: "0 auto" }, children: welcomeMessage })
      ] }),
      messages.map((msg, i) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sa-msg-wrap", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        MessageBubble,
        {
          role: msg.role,
          content: msg.content,
          isStreaming: isLoading && i === messages.length - 1 && msg.role === "assistant",
          accentColor,
          timestamp: timestamps.get(i) ?? /* @__PURE__ */ new Date()
        }
      ) }, i)),
      error && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: {
        padding: "10px 14px",
        borderRadius: 10,
        fontSize: 13,
        background: "#fef2f2",
        color: "#dc2626",
        border: "1px solid #fecaca",
        alignSelf: "flex-start"
      }, children: [
        "\u26A0\uFE0F ",
        error.message
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { ref: messagesEndRef })
    ] }),
    showSuggestions && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
      Suggestions,
      {
        items: suggestions,
        onSelect: (s2) => {
          setInput(s2);
          inputRef.current?.focus();
        },
        accentColor
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: {
      padding: "10px 12px",
      borderTop: "1px solid #f1f5f9",
      background: "#fff",
      flexShrink: 0
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: {
        display: "flex",
        gap: 8,
        alignItems: "flex-end",
        background: "#f8fafc",
        borderRadius: 12,
        border: "1px solid #e2e8f0",
        padding: "6px 6px 6px 12px",
        transition: "border-color 0.15s, box-shadow 0.15s"
      }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "textarea",
          {
            ref: inputRef,
            className: "sa-input",
            value: input,
            onChange: (e) => {
              setInput(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
            },
            onKeyDown: handleKeyDown,
            placeholder,
            disabled: isLoading,
            rows: 1,
            style: {
              flex: 1,
              background: "none",
              border: "none",
              resize: "none",
              fontSize: 13.5,
              lineHeight: 1.5,
              color: "#1e293b",
              fontFamily: "inherit",
              padding: 0,
              maxHeight: 120,
              outline: "none"
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", gap: 4, alignItems: "flex-end", flexShrink: 0 }, children: [
          isLoading && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: stop, title: "Stop", style: {
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#dc2626",
            borderRadius: 8,
            padding: "6px 10px",
            cursor: "pointer",
            fontSize: 12,
            fontWeight: 600
          }, children: "\u25A0 Stop" }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "button",
            {
              className: "sa-send",
              onClick: handleSend,
              disabled: isLoading || !input.trim(),
              style: {
                width: 34,
                height: 34,
                borderRadius: 8,
                border: "none",
                background: input.trim() && !isLoading ? accentColor : "#e2e8f0",
                color: input.trim() && !isLoading ? "white" : "#94a3b8",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "all 0.15s",
                flexShrink: 0
              },
              children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "currentColor", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" }) })
            }
          )
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { textAlign: "center", marginTop: 6, fontSize: 10, color: "#cbd5e1" }, children: [
        "Powered by ",
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { color: accentColor, fontWeight: 600 }, children: "SyncAgent" }),
        " \xB7 Enter to send \xB7 Shift+Enter for new line"
      ] })
    ] })
  ] });
  if (mode === "inline") return panel;
  const isLeft = position === "bottom-left";
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: {
      position: "fixed",
      bottom: 88,
      zIndex: 99998,
      ...isLeft ? { left: 20 } : { right: 20 },
      width: 420,
      maxWidth: "calc(100vw - 40px)",
      transition: "opacity 0.25s, transform 0.25s",
      opacity: isOpen ? 1 : 0,
      transform: isOpen ? "translateY(0) scale(1)" : "translateY(16px) scale(0.96)",
      pointerEvents: isOpen ? "auto" : "none"
    }, children: panel }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
      "button",
      {
        className: "sa-fab-btn",
        onClick: () => setIsOpen(!isOpen),
        style: {
          position: "fixed",
          bottom: 20,
          zIndex: 99999,
          ...isLeft ? { left: 20 } : { right: 20 },
          width: 56,
          height: 56,
          borderRadius: "50%",
          border: "none",
          background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -30)})`,
          cursor: "pointer",
          boxShadow: `0 4px 20px ${accentColor}55, 0 2px 8px rgba(0,0,0,0.15)`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "transform 0.2s, box-shadow 0.2s"
        },
        children: [
          isOpen ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "22", height: "22", viewBox: "0 0 24 24", fill: "white", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" }) }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "24", height: "24", viewBox: "0 0 24 24", fill: "white", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z" }) }),
          !isOpen && messages.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: {
            position: "absolute",
            top: 2,
            right: 2,
            width: 12,
            height: 12,
            borderRadius: "50%",
            background: "#ef4444",
            border: "2px solid white"
          } })
        ]
      }
    )
  ] });
}
var s = {
  panel: {
    height: 580,
    maxHeight: "calc(100vh - 110px)",
    background: "#ffffff",
    borderRadius: 18,
    boxShadow: "0 20px 60px rgba(0,0,0,0.15), 0 4px 20px rgba(0,0,0,0.08)",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    border: "1px solid rgba(0,0,0,0.06)"
  },
  panelInline: {
    height: "100%",
    maxHeight: "none",
    borderRadius: 14,
    boxShadow: "0 2px 16px rgba(0,0,0,0.08)"
  },
  messages: {
    flex: 1,
    overflowY: "auto",
    padding: "16px 16px 8px",
    display: "flex",
    flexDirection: "column",
    gap: 14,
    scrollbarWidth: "thin"
  },
  welcome: {
    textAlign: "center",
    padding: "32px 20px",
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center"
  }
};
function adjustColor(hex, amount) {
  const num = parseInt(hex.replace("#", ""), 16);
  const r = Math.min(255, Math.max(0, (num >> 16 & 255) + amount));
  const g = Math.min(255, Math.max(0, (num >> 8 & 255) + amount));
  const b = Math.min(255, Math.max(0, (num & 255) + amount));
  return `#${(r << 16 | g << 8 | b).toString(16).padStart(6, "0")}`;
}
function SyncAgentChat({ config, ...props }) {
  if (config) {
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(SyncAgentProvider, { config, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ChatInner, { ...props }) });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ChatInner, { ...props });
}

// src/index.ts
var import_js2 = require("@syncagent/js");
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  SyncAgentChat,
  SyncAgentClient,
  SyncAgentProvider,
  useSyncAgent,
  useSyncAgentClient
});
