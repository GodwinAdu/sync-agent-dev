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
  const [isOpen, setIsOpen] = (0, import_react3.useState)(defaultOpen);
  const [input, setInput] = (0, import_react3.useState)("");
  const messagesEndRef = (0, import_react3.useRef)(null);
  (0, import_react3.useEffect)(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendMessage(input);
    setInput("");
  };
  const panel = /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { ...styles.panel, ...mode === "inline" ? styles.panelInline : {}, ...customStyle }, className, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { ...styles.header, background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -20)})` }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: title }),
      mode === "floating" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { style: styles.closeBtn, onClick: () => setIsOpen(false), children: "\xD7" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: styles.messages, children: [
      messages.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: styles.welcome, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: { fontSize: 14, color: "#9ca3af" }, children: welcomeMessage }) }),
      messages.map((msg, i) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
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
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { ref: messagesEndRef })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("form", { style: styles.form, onSubmit: handleSubmit, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        "input",
        {
          style: styles.input,
          value: input,
          onChange: (e) => setInput(e.target.value),
          placeholder,
          disabled: isLoading
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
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
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
    isOpen && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { ...styles.floatingPanel, ...isLeft ? { left: 24, right: "auto" } : {} }, children: panel }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
      "button",
      {
        onClick: () => setIsOpen(!isOpen),
        style: {
          ...styles.fab,
          background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -20)})`,
          ...isLeft ? { left: 24, right: "auto" } : {}
        },
        children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "28", height: "28", viewBox: "0 0 24 24", fill: "white", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z" }) })
      }
    )
  ] });
}
function SyncAgentChat({ config, ...props }) {
  if (config) {
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(SyncAgentProvider, { config, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ChatInner, { ...props }) });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ChatInner, { ...props });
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
var import_js2 = require("@syncagent/js");
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  SyncAgentChat,
  SyncAgentClient,
  SyncAgentProvider,
  useSyncAgent,
  useSyncAgentClient
});
