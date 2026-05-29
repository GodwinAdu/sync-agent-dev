"use client";
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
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
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  GuestIdentificationForm: () => GuestIdentificationForm,
  SyncAgentChat: () => SyncAgentChat,
  SyncAgentClient: () => import_js5.SyncAgentClient,
  SyncAgentCustomerChat: () => SyncAgentCustomerChat,
  SyncAgentProvider: () => SyncAgentProvider,
  detectPageContext: () => import_js5.detectPageContext,
  useCustomerChat: () => useCustomerChat,
  useDualChat: () => useDualChat,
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
  const configKey = (0, import_react.useMemo)(() => {
    const { onBeforeToolCall, onAfterToolCall, tools, ...rest } = config;
    return JSON.stringify(rest);
  }, [config]);
  const toolsRef = (0, import_react.useRef)(config.tools);
  toolsRef.current = config.tools;
  const client = (0, import_react.useMemo)(
    () => new import_js.SyncAgentClient(config),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [configKey]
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
  const [status, setStatus] = (0, import_react2.useState)(null);
  const [lastData, setLastData] = (0, import_react2.useState)(null);
  const [contextAlert, setContextAlert] = (0, import_react2.useState)(null);
  const abortRef = (0, import_react2.useRef)(null);
  const isLoadingRef = (0, import_react2.useRef)(false);
  isLoadingRef.current = isLoading;
  const sendMessage = (0, import_react2.useCallback)(
    async (content) => {
      if (!content.trim() || isLoadingRef.current) return;
      const userMsg = { role: "user", content };
      const updated = [...messages, userMsg];
      setMessages(updated);
      setIsLoading(true);
      setError(null);
      setStatus(null);
      setLastData(null);
      const placeholder = { role: "assistant", content: "" };
      setMessages([...updated, placeholder]);
      abortRef.current = new AbortController();
      const streamingContent = { text: "" };
      try {
        await client.chat(updated, {
          signal: abortRef.current.signal,
          context: options.context,
          onStatus: (step, label) => setStatus({ step, label }),
          onData: (data) => {
            setLastData(data);
            options.onData?.(data);
          },
          onAction: (action) => {
            if (action.type === "context_warning") setContextAlert("warning");
            if (action.type === "force_compact") setContextAlert("force_compact");
            if (action.type === "context_compacted") setContextAlert(null);
            options.onAction?.(action);
          },
          onToken: (token) => {
            streamingContent.text += token;
            const current = streamingContent.text;
            setMessages((prev) => {
              const next = [...prev];
              next[next.length - 1] = { role: "assistant", content: current };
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
        setStatus(null);
        abortRef.current = null;
      }
    },
    [client, messages, options.context]
  );
  const stop = (0, import_react2.useCallback)(() => {
    abortRef.current?.abort();
  }, []);
  const compactHistory = (0, import_react2.useCallback)(() => {
    if (messages.length <= 6) return;
    const recent = messages.slice(-6);
    const oldSummary = messages.slice(0, -6).map((m) => `${m.role}: ${m.content.slice(0, 150)}`).join("\n");
    const summaryMsg = {
      role: "assistant",
      content: `\u{1F4CB} **Previous conversation summary:**
${oldSummary}`
    };
    setMessages([summaryMsg, ...recent]);
    setContextAlert(null);
  }, [messages]);
  const reset = (0, import_react2.useCallback)(() => {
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

// src/use-customer-chat.ts
var import_react3 = require("react");
var import_js2 = require("@syncagent/js");
function useCustomerChat(options = {}) {
  let client;
  try {
    client = options.client || useSyncAgentClient();
  } catch {
    if (!options.client) throw new Error("Provide a client via options or wrap in <SyncAgentProvider>");
    client = options.client;
  }
  const [messages, setMessages] = (0, import_react3.useState)([]);
  const [conversationId, setConversationId] = (0, import_react3.useState)(null);
  const [isLoading, setIsLoading] = (0, import_react3.useState)(false);
  const [isEscalated, setIsEscalated] = (0, import_react3.useState)(false);
  const [isResolved, setIsResolved] = (0, import_react3.useState)(false);
  const [error, setError] = (0, import_react3.useState)(null);
  const [welcomeMessage, setWelcomeMessage] = (0, import_react3.useState)(null);
  const [isIdentified, setIsIdentified] = (0, import_react3.useState)(() => {
    if (options.externalUserId) return true;
    const stored = client.getGuestIdentity();
    return stored !== null;
  });
  const [guestIdentity, setGuestIdentity] = (0, import_react3.useState)(() => {
    return client.getGuestIdentity();
  });
  const isLoadingRef = (0, import_react3.useRef)(false);
  isLoadingRef.current = isLoading;
  (0, import_react3.useEffect)(() => {
    if (options.externalUserId) {
      setIsIdentified(true);
      return;
    }
    const stored = client.getGuestIdentity();
    if (stored) {
      setIsIdentified(true);
      setGuestIdentity(stored);
    }
  }, [client, options.externalUserId]);
  const identifyGuest = (0, import_react3.useCallback)(
    (data) => {
      const validation = (0, import_js2.validateGuestForm)(data);
      if (!validation.valid) {
        setError(new Error(Object.values(validation.errors).join(", ")));
        return;
      }
      const guestId = (0, import_js2.generateGuestIdentifier)(data.email);
      const identity = {
        name: data.name,
        email: data.email,
        phone: data.phone || null,
        guestId
      };
      client.setGuestIdentity(identity);
      setGuestIdentity(identity);
      setIsIdentified(true);
      setError(null);
      options.onGuestIdentified?.(identity);
      const guestFormConfig = client.getGuestFormConfig();
      guestFormConfig?.onSubmit?.(identity);
    },
    [client, options.onGuestIdentified]
  );
  const sendMessage = (0, import_react3.useCallback)(
    async (content, metadata) => {
      if (!isIdentified) {
        setError(new import_js2.GuestIdentificationRequiredError());
        return;
      }
      if (!content.trim() || isLoadingRef.current) return;
      const userMsg = { role: "user", content };
      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);
      setError(null);
      const chatOptions = {
        conversationId: conversationId || void 0,
        metadata,
        onEscalated: () => {
          setIsEscalated(true);
          options.onEscalated?.();
        },
        onResolved: (id) => {
          setIsResolved(true);
          options.onResolved?.(id);
        }
      };
      try {
        const streamingMsg = { role: "assistant", content: "" };
        setMessages((prev) => [...prev, streamingMsg]);
        const result = await client.customerChatStream(content, {
          ...chatOptions,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
          onToken: (token) => {
            setMessages((prev) => {
              const updated = [...prev];
              const lastIdx = updated.length - 1;
              if (lastIdx >= 0 && updated[lastIdx].role === "assistant") {
                updated[lastIdx] = { ...updated[lastIdx], content: updated[lastIdx].content + token };
              }
              return updated;
            });
          }
        });
        setConversationId(result.conversationId);
        if (result.welcomeMessage) {
          setWelcomeMessage(result.welcomeMessage);
        }
        if (result.response) {
          setMessages((prev) => {
            const updated = [...prev];
            const lastIdx = updated.length - 1;
            if (lastIdx >= 0 && updated[lastIdx].role === "assistant") {
              updated[lastIdx] = { ...updated[lastIdx], content: result.response };
            }
            return updated;
          });
        }
      } catch (e) {
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last && last.role === "assistant" && !last.content) {
            return prev.slice(0, -1);
          }
          return prev;
        });
        const err = e instanceof Error ? e : new Error(String(e));
        setError(err);
      } finally {
        setIsLoading(false);
      }
    },
    [client, conversationId, isIdentified, messages, options.onEscalated, options.onResolved]
  );
  const rateConversation = (0, import_react3.useCallback)(
    async (rating) => {
      if (!conversationId) {
        throw new Error("No active conversation to rate");
      }
      await client.rateConversation(conversationId, rating);
    },
    [client, conversationId]
  );
  const reset = (0, import_react3.useCallback)(() => {
    setMessages([]);
    setConversationId(null);
    setIsLoading(false);
    setIsEscalated(false);
    setIsResolved(false);
    setError(null);
    setWelcomeMessage(null);
  }, []);
  return {
    messages,
    conversationId,
    isLoading,
    isEscalated,
    isResolved,
    error,
    welcomeMessage,
    sendMessage,
    rateConversation,
    reset,
    isIdentified,
    guestIdentity,
    identifyGuest
  };
}

// src/use-dual-chat.ts
function useDualChat(options = {}) {
  let client;
  try {
    client = useSyncAgentClient();
  } catch {
    throw new Error("useDualChat must be used within a <SyncAgentProvider>");
  }
  const db = useSyncAgent({
    client,
    context: options.context,
    onData: options.onData
  });
  const support = useCustomerChat({
    client,
    onEscalated: options.onEscalated,
    onResolved: options.onResolved
  });
  return { db, support };
}

// src/chat.tsx
var import_react4 = require("react");
var import_jsx_runtime2 = require("react/jsx-runtime");
var LS = {
  load: (k) => {
    try {
      const r = localStorage.getItem(`sa_${k}`);
      return r ? JSON.parse(r) : null;
    } catch {
      return null;
    }
  },
  save: (k, v) => {
    try {
      localStorage.setItem(`sa_${k}`, JSON.stringify(v));
    } catch {
    }
  },
  del: (k) => {
    try {
      localStorage.removeItem(`sa_${k}`);
    } catch {
    }
  }
};
function adj(hex, amt) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = Math.min(255, Math.max(0, (n >> 16 & 255) + amt));
  const g = Math.min(255, Math.max(0, (n >> 8 & 255) + amt));
  const b = Math.min(255, Math.max(0, (n & 255) + amt));
  return `#${(r << 16 | g << 8 | b).toString(16).padStart(6, "0")}`;
}
function mdTableToCSV(text) {
  const m = text.match(/\|(.+)\|\r?\n\|[-| :]+\|\r?\n((?:\|.+\|\r?\n?)+)/);
  if (!m) return null;
  const headers = m[1].split("|").map((c) => c.trim()).filter(Boolean);
  const rows = m[2].trim().split("\n").map((row) => row.split("|").map((c) => c.trim()).filter(Boolean));
  const esc = (v) => `"${v.replace(/"/g, '""')}"`;
  return [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
}
function downloadCSV(csv) {
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "syncagent-export.csv";
  a.click();
  URL.revokeObjectURL(url);
}
function exportConversation(messages, title) {
  const md2 = messages.map((m) => `**${m.role === "user" ? "You" : "SyncAgent"}:**
${m.content}`).join("\n\n---\n\n");
  const blob = new Blob([`# ${title}

${md2}`], { type: "text/markdown" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "conversation.md";
  a.click();
  URL.revokeObjectURL(url);
}
function detectChartData(data) {
  if (!data?.data?.length) return null;
  const rows = data.data;
  const keys = Object.keys(rows[0]);
  const lk = keys.find((k) => typeof rows[0][k] === "string" || k === "_id");
  const vk = keys.find((k) => typeof rows[0][k] === "number" && k !== lk);
  if (!lk || !vk) return null;
  return rows.map((r) => ({ label: String(r[lk] ?? ""), value: Number(r[vk] ?? 0) }));
}
function getSuggestions(content) {
  const c = content.toLowerCase();
  if (c.includes("record") || c.includes("result") || c.includes("found")) return ["Show more details", "Export as CSV", "Filter by this month"];
  if (c.includes("count") || c.includes("total") || c.includes("how many")) return ["Show the actual records", "Break down by category", "Compare to last month"];
  if (c.includes("created") || c.includes("inserted") || c.includes("added")) return ["Show the new record", "Create another one", "List all records"];
  if (c.includes("updated") || c.includes("modified")) return ["Show the updated record", "Show recent changes"];
  if (c.includes("error") || c.includes("failed") || c.includes("not found")) return ["Try a different approach", "Show available collections"];
  if (c.includes("schema") || c.includes("collection") || c.includes("field")) return ["Query this collection", "Count all records"];
  return [];
}
function renderChecklist(text) {
  const lines = text.split("\n");
  if (!lines.some((l) => /^\s*[-*]?\s*\[(x| )\]/i.test(l))) return null;
  let total = 0, done = 0;
  const html = lines.map((line) => {
    const dm = line.match(/^(\s*[-*]?\s*)\[x\]\s*(.+)$/i);
    const tm = line.match(/^(\s*[-*]?\s*)\[ \]\s*(.+)$/);
    if (dm) {
      total++;
      done++;
      return `<div style="display:flex;align-items:center;gap:8px;padding:3px 0"><span style="width:16px;height:16px;border-radius:50%;background:#10b981;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:9px;color:white">\u2713</span><span style="font-size:13px;color:#64748b;text-decoration:line-through">${dm[2]}</span></div>`;
    }
    if (tm) {
      total++;
      return `<div style="display:flex;align-items:center;gap:8px;padding:3px 0"><span style="width:16px;height:16px;border-radius:50%;border:2px solid #cbd5e1;display:inline-block;flex-shrink:0"></span><span style="font-size:13px;color:#1e293b">${tm[2]}</span></div>`;
    }
    return `<span style="font-size:13px">${line}</span><br/>`;
  }).join("");
  return { html, total, done };
}
var SLASH_COMMANDS = [
  { cmd: "/query", label: "Query records", desc: "Search and filter records", prompt: "Show me all records where ", icon: "\u{1F50D}", category: "Read" },
  { cmd: "/count", label: "Count records", desc: "Count matching records", prompt: "How many records are in ", icon: "\u{1F522}", category: "Read" },
  { cmd: "/recent", label: "Recent records", desc: "Show the most recent entries", prompt: "Show me the most recent 10 records from ", icon: "\u{1F550}", category: "Read" },
  { cmd: "/top", label: "Top records", desc: "Show top N by a field", prompt: "Show me the top 10 records by ", icon: "\u{1F3C6}", category: "Read" },
  { cmd: "/search", label: "Search", desc: "Search by name or keyword", prompt: "Search for ", icon: "\u{1F50E}", category: "Read" },
  { cmd: "/aggregate", label: "Aggregate", desc: "Sum, average, group by", prompt: "Calculate the total ", icon: "\u{1F4CA}", category: "Read" },
  { cmd: "/summary", label: "Summary", desc: "Get a summary of a collection", prompt: "Give me a summary of the ", icon: "\u{1F4CB}", category: "Analytics" },
  { cmd: "/trend", label: "Trend", desc: "Show trend over time", prompt: "Show me the trend of ", icon: "\u{1F4C8}", category: "Analytics" },
  { cmd: "/compare", label: "Compare", desc: "Compare two time periods", prompt: "Compare this month vs last month for ", icon: "\u2696\uFE0F", category: "Analytics" },
  { cmd: "/breakdown", label: "Breakdown", desc: "Break down by a field", prompt: "Break down ", icon: "\u{1F5C2}\uFE0F", category: "Analytics" },
  { cmd: "/create", label: "Create record", desc: "Insert a new record", prompt: "Create a new record in ", icon: "\u2795", category: "Write" },
  { cmd: "/update", label: "Update record", desc: "Update an existing record", prompt: "Update the record where ", icon: "\u270F\uFE0F", category: "Write" },
  { cmd: "/delete", label: "Delete record", desc: "Delete a record (confirms first)", prompt: "Delete the record where ", icon: "\u{1F5D1}\uFE0F", category: "Write" },
  { cmd: "/schema", label: "Show schema", desc: "Show database collections and fields", prompt: "Show me the database schema", icon: "\u{1F5C4}\uFE0F", category: "Schema" },
  { cmd: "/fields", label: "Show fields", desc: "List fields in a collection", prompt: "What fields does the ", icon: "\u{1F4DD}", category: "Schema" },
  { cmd: "/today", label: "Today's data", desc: "Records created today", prompt: "Show me all records created today", icon: "\u{1F4C5}", category: "Quick" },
  { cmd: "/thismonth", label: "This month", desc: "Records from this month", prompt: "Show me all records from this month", icon: "\u{1F5D3}\uFE0F", category: "Quick" },
  { cmd: "/export", label: "Export data", desc: "Export results as CSV", prompt: "Show me all records from ", icon: "\u2B07\uFE0F", category: "Quick" },
  { cmd: "/help", label: "Help", desc: "What can the agent do?", prompt: "What can you help me with? Show all capabilities.", icon: "\u2753", category: "Quick" }
];
var SLASH_CATS = ["Quick", "Read", "Analytics", "Write", "Schema"];
function SlashMenu({ query, onSelect, accent }) {
  const filtered = SLASH_COMMANDS.filter((c) => c.cmd.includes(query.toLowerCase()) || c.label.toLowerCase().includes(query.toLowerCase()));
  const [sel, setSel] = (0, import_react4.useState)(0);
  (0, import_react4.useEffect)(() => {
    setSel(0);
  }, [query]);
  (0, import_react4.useEffect)(() => {
    const h = (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSel((s) => Math.min(s + 1, filtered.length - 1));
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSel((s) => Math.max(s - 1, 0));
      }
      if (e.key === "Tab" || e.key === "Enter") {
        e.preventDefault();
        if (filtered[sel]) onSelect(filtered[sel]);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [filtered, sel, onSelect]);
  if (!filtered.length) return null;
  const grouped = SLASH_CATS.map((cat) => ({ cat, items: filtered.filter((c) => c.category === cat) })).filter((g) => g.items.length > 0);
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { position: "absolute", bottom: "100%", left: 0, right: 0, marginBottom: 6, background: "#fff", borderRadius: 12, border: "1px solid #e2e8f0", boxShadow: "0 8px 32px rgba(0,0,0,.12)", overflow: "hidden", maxHeight: 280, overflowY: "auto", zIndex: 100 }, children: [
    grouped.map(({ cat, items }) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { padding: "6px 12px 3px", fontSize: 10, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: ".06em", background: "#f8fafc" }, children: cat }),
      items.map((c) => {
        const gi = filtered.indexOf(c);
        const isSel = gi === sel;
        return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
          "div",
          {
            onMouseEnter: () => setSel(gi),
            onClick: () => onSelect(c),
            style: { padding: "8px 12px", cursor: "pointer", display: "flex", alignItems: "center", gap: 10, background: isSel ? `${accent}0f` : "transparent", borderLeft: isSel ? `2px solid ${accent}` : "2px solid transparent", transition: "all .1s" },
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 15, width: 20, textAlign: "center", flexShrink: 0 }, children: c.icon }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { flex: 1, minWidth: 0 }, children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", alignItems: "center", gap: 6 }, children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 12.5, fontWeight: 600, color: "#1e293b" }, children: c.label }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("code", { style: { fontSize: 10, color: isSel ? accent : "#94a3b8", background: isSel ? `${accent}18` : "#f1f5f9", padding: "1px 5px", borderRadius: 4 }, children: c.cmd })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { fontSize: 11, color: "#94a3b8", marginTop: 1 }, children: c.desc })
              ] })
            ]
          },
          c.cmd
        );
      })
    ] }, cat)),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { padding: "6px 12px", fontSize: 10, color: "#cbd5e1", borderTop: "1px solid #f1f5f9", background: "#f8fafc" }, children: "\u2191\u2193 navigate \xB7 Tab/Enter select \xB7 Esc close" })
  ] });
}
function BarChart({ data, accent }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  const total = data.reduce((s, d) => s + d.value, 0);
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { margin: "10px 0", padding: "14px 16px", background: "white", borderRadius: 12, border: "1px solid #e2e8f0", boxShadow: "0 1px 4px rgba(0,0,0,.04)" }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 11, fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: ".04em" }, children: "Distribution" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { style: { fontSize: 11, color: "#94a3b8" }, children: [
        "Total: ",
        total.toLocaleString()
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { display: "flex", alignItems: "flex-end", gap: 4, height: 100 }, children: data.slice(0, 15).map((d, i) => {
      const pct = d.value / max * 85;
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, minWidth: 0 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 9, fontWeight: 600, color: "#64748b" }, children: d.value > 999 ? (d.value / 1e3).toFixed(1) + "k" : d.value }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "div",
          {
            style: { width: "100%", background: `linear-gradient(180deg,${accent},${adj(accent, -15)})`, borderRadius: "4px 4px 2px 2px", height: `${pct}px`, minHeight: 3, animation: "sa-bar-grow .4s ease-out", transformOrigin: "bottom", opacity: 0.85, transition: "opacity .15s" },
            title: `${d.label}: ${d.value.toLocaleString()}`,
            onMouseEnter: (e) => {
              e.target.style.opacity = "1";
            },
            onMouseLeave: (e) => {
              e.target.style.opacity = ".85";
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 8, color: "#94a3b8", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", width: "100%", textAlign: "center", lineHeight: 1.2 }, children: d.label })
      ] }, i);
    }) })
  ] });
}
var CSS = (accent) => `
  @keyframes sa-bounce{0%,80%,100%{transform:translateY(0);opacity:.35}40%{transform:translateY(-5px);opacity:1}}
  @keyframes sa-fadein{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
  @keyframes sa-slidein{from{opacity:0;transform:translateX(-12px)}to{opacity:1;transform:translateX(0)}}
  @keyframes sa-cursor{0%,100%{opacity:1}50%{opacity:0}}
  @keyframes sa-pulse{0%,100%{opacity:.6}50%{opacity:1}}
  @keyframes sa-shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
  @keyframes sa-bar-grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
  @keyframes sa-spin{to{transform:rotate(360deg)}}
  .sa-msg{animation:sa-fadein .28s cubic-bezier(.16,1,.3,1)}
  .sa-fab:hover{transform:scale(1.08)}.sa-fab:active{transform:scale(.96)}
  .sa-chip:hover{background:${accent}22!important;border-color:${accent}88!important;transform:translateY(-1px)}
  .sa-chip{transition:all .15s cubic-bezier(.16,1,.3,1)!important}
  .sa-send:hover:not(:disabled){filter:brightness(1.1);transform:scale(1.05)}
  .sa-send:disabled{opacity:.4;cursor:not-allowed}
  .sa-act:hover{opacity:1!important;background:rgba(0,0,0,.06)!important}
  .sa-react:hover{transform:scale(1.15)}
  .sa-scroll::-webkit-scrollbar{width:5px}
  .sa-scroll::-webkit-scrollbar-track{background:transparent}
  .sa-scroll::-webkit-scrollbar-thumb{background:rgba(0,0,0,.1);border-radius:10px}
  .sa-scroll::-webkit-scrollbar-thumb:hover{background:rgba(0,0,0,.2)}
  .sa-cursor{display:inline-block;width:2px;height:1em;background:${accent};margin-left:2px;vertical-align:text-bottom;animation:sa-cursor .7s infinite;border-radius:1px}

  /* \u2500\u2500 Tables \u2500\u2500 */
  .sa-md table{width:100%;border-collapse:separate;border-spacing:0;font-size:12.5px;margin:12px 0;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden}
  .sa-md thead{background:linear-gradient(135deg,${accent}08,${accent}14)}
  .sa-md th{padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:${accent};border-bottom:2px solid ${accent}22;white-space:nowrap}
  .sa-md td{padding:8px 12px;border-bottom:1px solid #f1f5f9;vertical-align:top;color:#334155;font-size:12.5px}
  .sa-md tr:last-child td{border-bottom:none}
  .sa-md tr:nth-child(even) td{background:#f8fafc}
  .sa-md tr:hover td{background:${accent}08}
  .sa-md td:first-child{font-weight:500;color:#1e293b}

  /* \u2500\u2500 Code blocks \u2500\u2500 */
  .sa-md .sa-code-block{position:relative;margin:12px 0;border-radius:12px;overflow:hidden;border:1px solid #1e293b}
  .sa-md .sa-code-header{display:flex;align-items:center;justify-content:space-between;padding:6px 12px;background:#1a1d27;border-bottom:1px solid #2d3348}
  .sa-md .sa-code-lang{font-size:10px;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:.06em}
  .sa-md .sa-code-copy{font-size:10px;color:#64748b;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.1);border-radius:5px;padding:2px 8px;cursor:pointer;transition:all .15s}
  .sa-md .sa-code-copy:hover{background:rgba(255,255,255,.15);color:#e2e8f0}
  .sa-md pre{background:#0f1117;color:#e2e8f0;padding:14px 16px;overflow-x:auto;font-size:12.5px;line-height:1.75;font-family:'JetBrains Mono','Fira Code',monospace;margin:0}
  .sa-md pre code{background:none;padding:0;color:inherit;font-size:inherit}
  .sa-md code{background:${accent}0d;color:${accent};padding:2px 7px;border-radius:5px;font-size:12px;font-family:'JetBrains Mono','Fira Code',monospace;font-weight:500;border:1px solid ${accent}18}

  /* \u2500\u2500 Typography \u2500\u2500 */
  .sa-md ul,.sa-md ol{margin:8px 0;padding-left:22px}
  .sa-md ul{list-style:none}
  .sa-md ul li{position:relative;margin:4px 0;line-height:1.65;padding-left:4px}
  .sa-md ul li::before{content:'';position:absolute;left:-14px;top:8px;width:5px;height:5px;border-radius:50%;background:${accent}}
  .sa-md ol li{margin:4px 0;line-height:1.65}
  .sa-md h1{font-size:17px;font-weight:800;margin:16px 0 8px;color:#0f172a;letter-spacing:-.02em}
  .sa-md h2{font-size:15px;font-weight:700;margin:14px 0 6px;color:#0f172a;letter-spacing:-.01em}
  .sa-md h3{font-size:13.5px;font-weight:600;margin:12px 0 4px;color:#1e293b}
  .sa-md p{margin:5px 0;line-height:1.7;color:#334155}
  .sa-md strong{font-weight:700;color:#0f172a}
  .sa-md em{font-style:italic;color:#475569}
  .sa-md blockquote{border-left:3px solid ${accent}44;padding:8px 14px;margin:10px 0;color:#64748b;font-style:italic;background:${accent}06;border-radius:0 8px 8px 0}
  .sa-md hr{border:none;border-top:1px solid #e2e8f0;margin:14px 0}
  .sa-md a{color:${accent};text-decoration:none;font-weight:500;border-bottom:1px solid ${accent}44}
  .sa-md a:hover{border-bottom-color:${accent}}

  /* \u2500\u2500 Status bar \u2500\u2500 */
  .sa-status-bar{animation:sa-slidein .2s ease-out}
  .sa-status-spinner{width:14px;height:14px;border:2px solid ${accent}33;border-top-color:${accent};border-radius:50%;animation:sa-spin .6s linear infinite}

  /* \u2500\u2500 Responsive \u2500\u2500 */
  @media(max-width:480px){
    .sa-panel-float{width:calc(100vw - 24px)!important;right:12px!important;left:12px!important;bottom:76px!important}
    .sa-panel{border-radius:14px!important;height:calc(100vh - 100px)!important;max-height:none!important}
  }
`;
function md(text) {
  let s = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    const l = lang || "code";
    const escaped = code.trimEnd();
    const copyId = `cb_${Math.random().toString(36).slice(2, 8)}`;
    return `<div class="sa-code-block"><div class="sa-code-header"><span class="sa-code-lang">${l}</span><button class="sa-code-copy" onclick="(function(){var c=document.getElementById('${copyId}');navigator.clipboard.writeText(c.textContent);var b=event.target;b.textContent='Copied!';setTimeout(function(){b.textContent='Copy'},1500)})()">Copy</button></div><pre><code id="${copyId}">${escaped}</code></pre></div>`;
  }).replace(/`([^`\n]+)`/g, "<code>$1</code>").replace(/^### (.+)$/gm, "<h3>$1</h3>").replace(/^## (.+)$/gm, "<h2>$1</h2>").replace(/^# (.+)$/gm, "<h1>$1</h1>").replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>").replace(/^> (.+)$/gm, "<blockquote>$1</blockquote>").replace(/^---$/gm, "<hr/>").replace(/\|(.+)\|\r?\n\|[-| :]+\|\r?\n((?:\|.+\|\r?\n?)+)/g, (_, h, b) => {
    const ths = h.split("|").filter((c) => c.trim()).map((c) => `<th>${c.trim()}</th>`).join("");
    const trs = b.trim().split("\n").map((r) => {
      const tds = r.split("|").filter((c) => c.trim()).map((c) => `<td>${c.trim()}</td>`).join("");
      return `<tr>${tds}</tr>`;
    }).join("");
    return `<div style="overflow-x:auto;margin:8px 0"><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
  }).replace(/(^\d+\. .+$\n?)+/gm, (match) => {
    const items = match.trim().split("\n").map((l) => l.replace(/^\d+\.\s+/, ""));
    return `<ol>${items.map((i) => `<li>${i}</li>`).join("")}</ol>`;
  }).replace(/^[-*+] (.+)$/gm, "<li>$1</li>").replace(/(<li>[\s\S]*?<\/li>\n?)+/g, (m) => {
    if (m.includes("<ol>")) return m;
    return `<ul>${m}</ul>`;
  }).replace(/\n\n+/g, "</p><p>").replace(/\n/g, "<br/>");
  return `<p>${s}</p>`;
}
function Dots({ color }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { display: "inline-flex", gap: 5, alignItems: "center", padding: "8px 4px" }, children: [0, 1, 2].map((i) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { width: 8, height: 8, borderRadius: "50%", background: color, display: "inline-block", animation: "sa-bounce 1.3s infinite", animationDelay: `${i * 0.15}s`, opacity: 0.7 } }, i)) });
}
function ActionBtn({ icon, label, onClick, active, activeColor }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("button", { className: "sa-act", onClick, style: { background: active ? `${activeColor || "#e2e8f0"}18` : "none", border: active ? `1px solid ${activeColor || "#e2e8f0"}44` : "1px solid transparent", cursor: "pointer", padding: "3px 8px", borderRadius: 6, fontSize: 11, color: active ? activeColor || "#64748b" : "#94a3b8", opacity: active ? 1 : 0.6, transition: "all .15s", display: "flex", alignItems: "center", gap: 4, fontWeight: active ? 600 : 400 }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 12 }, children: icon }),
    label
  ] });
}
function CopyBtn({ text }) {
  const [ok, setOk] = (0, import_react4.useState)(false);
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ActionBtn, { icon: ok ? "\u2713" : "\u2398", label: ok ? "Copied" : "Copy", onClick: () => {
    navigator.clipboard?.writeText(text).then(() => {
      setOk(true);
      setTimeout(() => setOk(false), 1600);
    });
  }, active: ok, activeColor: "#10b981" });
}
function Bubble({ role, content, streaming, accent, time, idx, reactions, onReact, onRetry, chartData, hasTable, isPinned, onPin, onFollowUp }) {
  const isUser = role === "user";
  const t = time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const cur = reactions[idx];
  const csv = hasTable ? mdTableToCSV(content) : null;
  const checklist = !isUser ? renderChecklist(content) : null;
  const followUps = !isUser && !streaming && content ? getSuggestions(content) : [];
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sa-msg", style: { display: "flex", flexDirection: "column", alignItems: isUser ? "flex-end" : "flex-start", gap: 5, maxWidth: isUser ? "85%" : "92%", alignSelf: isUser ? "flex-end" : "flex-start" }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", alignItems: "center", gap: 7, flexDirection: isUser ? "row-reverse" : "row" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { width: 28, height: 28, borderRadius: "50%", flexShrink: 0, background: isUser ? `linear-gradient(135deg,${accent},${adj(accent, -25)})` : "linear-gradient(135deg,#6366f1,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: "white", fontWeight: 700, boxShadow: isUser ? `0 2px 8px ${accent}44` : "0 2px 8px rgba(99,102,241,.3)" }, children: isUser ? "U" : "\u2726" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 11.5, fontWeight: 600, color: isUser ? "#475569" : "#6366f1" }, children: isUser ? "You" : "SyncAgent" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 10, color: "#cbd5e1" }, children: t }),
      isPinned && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 10, color: "#f59e0b" }, children: "\u{1F4CC}" })
    ] }),
    checklist && checklist.total > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { paddingLeft: 35, width: "calc(100% - 35px)" }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { flex: 1, height: 5, background: "#e2e8f0", borderRadius: 3, overflow: "hidden" }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { height: "100%", background: `linear-gradient(90deg,${accent},${adj(accent, 20)})`, borderRadius: 3, width: `${checklist.done / checklist.total * 100}%`, transition: "width .4s ease-out" } }) }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { style: { fontSize: 11, color: "#64748b", fontWeight: 600, flexShrink: 0 }, children: [
        checklist.done,
        "/",
        checklist.total
      ] })
    ] }) }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: {
      padding: isUser ? "10px 16px" : "14px 18px",
      borderRadius: isUser ? "18px 4px 18px 18px" : "4px 18px 18px 18px",
      background: isUser ? `linear-gradient(135deg,${accent},${adj(accent, -20)})` : "#ffffff",
      color: isUser ? "white" : "#1e293b",
      fontSize: 13.5,
      lineHeight: 1.7,
      wordBreak: "break-word",
      border: isUser ? "none" : "1px solid #e8edf3",
      boxShadow: isUser ? `0 4px 20px ${accent}30` : "0 2px 16px rgba(0,0,0,0.06),0 0 0 1px rgba(0,0,0,.02)",
      maxWidth: "100%",
      backdropFilter: isUser ? "none" : "blur(8px)"
    }, children: [
      streaming && !content ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Dots, { color: accent }) : isUser ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { whiteSpace: "pre-wrap" }, children: content }) : checklist ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { dangerouslySetInnerHTML: { __html: checklist.html } }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sa-md", dangerouslySetInnerHTML: { __html: md(content) } }),
      streaming && content && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sa-cursor" })
    ] }),
    !isUser && !streaming && chartData && chartData.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { paddingLeft: 35, width: "calc(100% - 35px)" }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(BarChart, { data: chartData, accent }) }),
    !isUser && content && !streaming && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { paddingLeft: 35, display: "flex", gap: 3, alignItems: "center", flexWrap: "wrap" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(CopyBtn, { text: content }),
      csv && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ActionBtn, { icon: "\u2B07", label: "CSV", onClick: () => downloadCSV(csv) }),
      onPin && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ActionBtn, { icon: isPinned ? "\u{1F4CC}" : "\u{1F4CD}", label: isPinned ? "Pinned" : "Pin", onClick: () => onPin(idx), active: isPinned, activeColor: "#f59e0b" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ActionBtn, { icon: "\u{1F44D}", label: "", onClick: () => onReact(idx, "up"), active: cur === "up", activeColor: accent }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ActionBtn, { icon: "\u{1F44E}", label: "", onClick: () => onReact(idx, "down"), active: cur === "down", activeColor: "#ef4444" }),
      onRetry && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ActionBtn, { icon: "\u21BA", label: "Retry", onClick: onRetry })
    ] }),
    !isUser && !streaming && followUps.length > 0 && onFollowUp && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { paddingLeft: 35, display: "flex", gap: 5, flexWrap: "wrap", marginTop: 3 }, children: followUps.map((s) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => onFollowUp(s), className: "sa-chip", style: { padding: "5px 12px", borderRadius: 18, fontSize: 11.5, cursor: "pointer", border: `1px solid ${accent}28`, background: `${accent}06`, color: accent, fontWeight: 500, transition: "all .15s" }, children: s }, s)) })
  ] });
}
function Chips({ items, onPick, accent, onPin, pinned }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { display: "flex", flexWrap: "wrap", gap: 6, padding: "0 14px 10px" }, children: items.map((s) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", alignItems: "center" }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { className: "sa-chip", onClick: () => onPick(s), style: { padding: "5px 10px 5px 13px", borderRadius: onPin ? "20px 0 0 20px" : "20px", fontSize: 12, cursor: "pointer", border: `1px solid ${accent}33`, borderRight: onPin ? "none" : "", background: `${accent}0a`, color: accent, fontWeight: 500, transition: "all .15s", whiteSpace: "nowrap" }, children: s }),
    onPin && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => onPin(s), style: { padding: "5px 7px", borderRadius: "0 20px 20px 0", fontSize: 10, cursor: "pointer", border: `1px solid ${accent}33`, borderLeft: "none", background: pinned?.includes(s) ? `${accent}18` : `${accent}0a`, color: accent, transition: "all .15s" }, children: pinned?.includes(s) ? "\u{1F4CC}" : "\u{1F4CD}" })
  ] }, s)) });
}
function HistorySidebar({ accent, onLoad, onClose }) {
  const [convs, setConvs] = (0, import_react4.useState)([]);
  const [search, setSearch] = (0, import_react4.useState)("");
  (0, import_react4.useEffect)(() => {
    const all = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || "";
      if (k.startsWith("sa_hist_")) {
        try {
          const v = JSON.parse(localStorage.getItem(k) || "{}");
          all.push(v);
        } catch {
        }
      }
    }
    all.sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
    setConvs(all);
  }, []);
  const filtered = convs.filter((c) => c.title.toLowerCase().includes(search.toLowerCase()));
  const del = (id) => {
    LS.del(`hist_${id}`);
    setConvs((p) => p.filter((c) => c.id !== id));
  };
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, background: "#fff", zIndex: 50, display: "flex", flexDirection: "column", borderRadius: "inherit" }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { padding: "12px 14px", borderBottom: "1px solid #e8edf3", display: "flex", alignItems: "center", gap: 8 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontWeight: 700, fontSize: 14, flex: 1 }, children: "History" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: onClose, style: { background: "none", border: "none", cursor: "pointer", fontSize: 18, color: "#94a3b8" }, children: "\xD7" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { padding: "8px 14px" }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("input", { value: search, onChange: (e) => setSearch(e.target.value), placeholder: "Search conversations...", style: { width: "100%", padding: "7px 10px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12, outline: "none", boxSizing: "border-box" } }) }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sa-scroll", style: { flex: 1, overflowY: "auto", padding: "0 8px 8px" }, children: [
      filtered.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: { textAlign: "center", color: "#94a3b8", fontSize: 13, padding: "20px 0" }, children: "No conversations yet" }),
      filtered.map((c) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
        "div",
        {
          style: { padding: "10px 12px", borderRadius: 10, cursor: "pointer", marginBottom: 4, display: "flex", alignItems: "center", gap: 8, transition: "all .15s" },
          onMouseEnter: (e) => e.currentTarget.style.background = "#f8fafc",
          onMouseLeave: (e) => e.currentTarget.style.background = "transparent",
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { flex: 1, minWidth: 0 }, onClick: () => {
              onLoad(c.messages);
              onClose();
            }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { fontSize: 13, fontWeight: 600, color: "#1e293b", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: c.title }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { fontSize: 11, color: "#94a3b8" }, children: [
                new Date(c.savedAt).toLocaleDateString(),
                " \xB7 ",
                c.messages.length,
                " messages"
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => del(c.id), style: { background: "none", border: "none", cursor: "pointer", color: "#94a3b8", fontSize: 14, padding: "2px 4px", flexShrink: 0 }, children: "\xD7" })
          ]
        },
        c.id
      ))
    ] })
  ] });
}
function PinnedPanel({ messages, pins, accent, onUnpin, onClose }) {
  const pinned = pins.map((i) => ({ idx: i, msg: messages[i] })).filter((p) => p.msg);
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, background: "#fff", zIndex: 50, display: "flex", flexDirection: "column", borderRadius: "inherit" }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { padding: "12px 14px", borderBottom: "1px solid #e8edf3", display: "flex", alignItems: "center", gap: 8 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { style: { fontWeight: 700, fontSize: 14, flex: 1 }, children: [
        "\u{1F4CC} Pinned (",
        pins.length,
        ")"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: onClose, style: { background: "none", border: "none", cursor: "pointer", fontSize: 18, color: "#94a3b8" }, children: "\xD7" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sa-scroll", style: { flex: 1, overflowY: "auto", padding: "12px" }, children: [
      pinned.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: { textAlign: "center", color: "#94a3b8", fontSize: 13, padding: "20px 0" }, children: "No pinned messages" }),
      pinned.map(({ idx, msg }) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { padding: "10px 12px", borderRadius: 10, border: "1px solid #e8edf3", marginBottom: 8, background: "#f8fafc" }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", justifyContent: "space-between", marginBottom: 6 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 11, color: "#6366f1", fontWeight: 600 }, children: "SyncAgent" }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => onUnpin(idx), style: { background: "none", border: "none", cursor: "pointer", color: "#94a3b8", fontSize: 11 }, children: "Unpin" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sa-md", style: { fontSize: 12.5 }, dangerouslySetInnerHTML: { __html: md(msg.content || "") } })
      ] }, idx))
    ] })
  ] });
}
function ChatInner({
  mode = "floating",
  position = "bottom-right",
  defaultOpen = false,
  title = "SyncAgent",
  subtitle = "AI Database Assistant",
  placeholder = "Ask anything about your data...",
  welcomeMessage = "Hi! I can query, analyze, and manage your database using natural language.",
  accentColor = "#10b981",
  className,
  style: customStyle,
  suggestions = ["Show all records", "Count total entries", "Show recent activity"],
  persistKey,
  context,
  onReaction,
  onData
}) {
  const { messages, isLoading, error, status, lastData, contextAlert, sendMessage, stop, reset, compactHistory } = useSyncAgent({ context, onData });
  const [open, setOpen] = (0, import_react4.useState)(defaultOpen);
  const [input, setInput] = (0, import_react4.useState)("");
  const [ts, setTs] = (0, import_react4.useState)([]);
  const [reactions, setReactions] = (0, import_react4.useState)({});
  const [panelH, setPanelH] = (0, import_react4.useState)(600);
  const [maximized, setMaximized] = (0, import_react4.useState)(false);
  const [lastUserMsg, setLastUserMsg] = (0, import_react4.useState)("");
  const [pinnedQueries, setPinnedQueries] = (0, import_react4.useState)(() => persistKey ? LS.load(`pins_${persistKey}`) || [] : []);
  const [pinnedMsgs, setPinnedMsgs] = (0, import_react4.useState)([]);
  const [historyIdx, setHistoryIdx] = (0, import_react4.useState)(-1);
  const [chartDataMap, setChartDataMap] = (0, import_react4.useState)({});
  const [showSlash, setShowSlash] = (0, import_react4.useState)(false);
  const [slashQuery, setSlashQuery] = (0, import_react4.useState)("");
  const [showHistory, setShowHistory] = (0, import_react4.useState)(false);
  const [showPinned, setShowPinned] = (0, import_react4.useState)(false);
  const [contextWarning, setContextWarning] = (0, import_react4.useState)(false);
  const endRef = (0, import_react4.useRef)(null);
  const inputRef = (0, import_react4.useRef)(null);
  const PKEY = persistKey || "default";
  (0, import_react4.useEffect)(() => {
    if (messages.length > ts.length) {
      setTs((prev) => {
        const n = [...prev];
        while (n.length < messages.length) n.push(/* @__PURE__ */ new Date());
        return n;
      });
    }
  }, [messages.length]);
  (0, import_react4.useEffect)(() => {
    if (!persistKey || messages.length === 0) return;
    LS.save(`chat_${PKEY}`, { messages, ts: ts.map((t) => t?.toISOString() ?? null) });
  }, [messages, ts, persistKey]);
  (0, import_react4.useEffect)(() => {
    if (!isLoading && messages.length >= 2) {
      const id = persistKey || "default";
      const title2 = messages[0]?.content?.slice(0, 50) || "Conversation";
      LS.save(`hist_${id}`, { id, title: title2, messages, savedAt: (/* @__PURE__ */ new Date()).toISOString() });
    }
  }, [isLoading, messages, persistKey]);
  (0, import_react4.useEffect)(() => {
    if (!lastData) return;
    const chart = detectChartData(lastData);
    if (chart) {
      const lastAiIdx = [...messages].reverse().findIndex((m) => m.role === "assistant");
      if (lastAiIdx >= 0) {
        const idx = messages.length - 1 - lastAiIdx;
        setChartDataMap((prev) => ({ ...prev, [idx]: chart }));
      }
    }
  }, [lastData]);
  (0, import_react4.useEffect)(() => {
    if (contextAlert === "warning" || contextAlert === "force_compact") setContextWarning(true);
    else setContextWarning(false);
  }, [contextAlert]);
  (0, import_react4.useEffect)(() => {
    const h = (e) => {
      const s = e.detail;
      if (s) {
        setInput(s);
        inputRef.current?.focus();
      }
    };
    window.addEventListener("sa-followup", h);
    return () => window.removeEventListener("sa-followup", h);
  }, []);
  (0, import_react4.useEffect)(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);
  (0, import_react4.useEffect)(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 120);
  }, [open]);
  const send = (0, import_react4.useCallback)((text) => {
    const t = (text || input).trim();
    if (!t || isLoading) return;
    setLastUserMsg(t);
    setHistoryIdx(-1);
    setInput("");
    setShowSlash(false);
    setSlashQuery("");
    sendMessage(t);
  }, [input, isLoading, sendMessage]);
  const selectSlash = (0, import_react4.useCallback)((cmd) => {
    setInput(cmd.prompt);
    setShowSlash(false);
    setSlashQuery("");
    setTimeout(() => {
      inputRef.current?.focus();
      const l = cmd.prompt.length;
      inputRef.current?.setSelectionRange(l, l);
    }, 10);
  }, []);
  const userMessages = messages.filter((m) => m.role === "user").map((m) => m.content);
  const onKey = (e) => {
    if (showSlash) {
      if (e.key === "Escape") {
        e.preventDefault();
        setShowSlash(false);
        return;
      }
      if (["ArrowUp", "ArrowDown", "Tab"].includes(e.key)) {
        e.preventDefault();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
      return;
    }
    if (e.key === "ArrowUp" && !input.trim()) {
      e.preventDefault();
      const next = Math.min(historyIdx + 1, userMessages.length - 1);
      setHistoryIdx(next);
      setInput(userMessages[userMessages.length - 1 - next] || "");
    }
    if (e.key === "ArrowDown" && historyIdx >= 0) {
      e.preventDefault();
      const next = historyIdx - 1;
      setHistoryIdx(next);
      setInput(next < 0 ? "" : userMessages[userMessages.length - 1 - next] || "");
    }
  };
  const handleReact = (0, import_react4.useCallback)((idx, r) => {
    setReactions((prev) => ({ ...prev, [idx]: prev[idx] === r ? void 0 : r }));
    onReaction?.(idx, r, messages[idx]?.content || "");
  }, [messages, onReaction]);
  const togglePin = (q) => {
    setPinnedQueries((prev) => {
      const n = prev.includes(q) ? prev.filter((p) => p !== q) : [...prev, q];
      if (persistKey) LS.save(`pins_${PKEY}`, n);
      return n;
    });
  };
  const pinMsg = (i) => setPinnedMsgs((prev) => prev.includes(i) ? prev.filter((p) => p !== i) : [...prev, i]);
  const newConversation = (0, import_react4.useCallback)(() => {
    if (persistKey) LS.del(`chat_${PKEY}`);
    setTs([]);
    setReactions({});
    setLastUserMsg("");
    setHistoryIdx(-1);
    setChartDataMap({});
    setPinnedMsgs([]);
    reset();
  }, [reset, persistKey]);
  const onResizeStart = (0, import_react4.useCallback)((e) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = panelH;
    const onMove = (ev) => {
      const delta = startY - ev.clientY;
      const newH = Math.min(Math.max(startH + delta, 320), window.innerHeight - 100);
      setPanelH(newH);
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, [panelH]);
  const noMsgs = messages.length === 0;
  const allChips = [.../* @__PURE__ */ new Set([...pinnedQueries, ...noMsgs ? suggestions : []])];
  const effectiveH = maximized ? typeof window !== "undefined" ? window.innerHeight - 20 : 800 : panelH;
  const panel = /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: `sa-panel ${className || ""}`, style: { height: mode === "inline" ? "100%" : effectiveH, maxHeight: mode === "inline" ? "none" : maximized ? "none" : "calc(100vh - 110px)", background: "#f8fafc", borderRadius: mode === "inline" ? 14 : 20, boxShadow: mode === "inline" ? "0 2px 20px rgba(0,0,0,.08)" : "0 24px 64px rgba(0,0,0,.18),0 4px 24px rgba(0,0,0,.08)", display: "flex", flexDirection: "column", overflow: "hidden", fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif", border: "1px solid rgba(0,0,0,.07)", position: "relative", ...customStyle }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("style", { children: CSS(accentColor) }),
    showHistory && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(HistorySidebar, { accent: accentColor, onLoad: (msgs) => {
      reset();
      setTimeout(() => msgs.forEach((m) => sendMessage(m.content)), 100);
    }, onClose: () => setShowHistory(false) }),
    showPinned && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(PinnedPanel, { messages, pins: pinnedMsgs, accent: accentColor, onUnpin: pinMsg, onClose: () => setShowPinned(false) }),
    mode === "floating" && !maximized && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { onMouseDown: onResizeStart, style: { height: 8, flexShrink: 0, cursor: "ns-resize", background: "transparent", display: "flex", alignItems: "center", justifyContent: "center" }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { width: 32, height: 3, borderRadius: 2, background: "rgba(0,0,0,.1)" } }) }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { padding: "12px 16px", background: `linear-gradient(135deg,${accentColor},${adj(accentColor, -30)})`, display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0, boxShadow: `0 4px 16px ${accentColor}33` }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", alignItems: "center", gap: 10 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { width: 36, height: 36, borderRadius: "50%", background: "rgba(255,255,255,.18)", backdropFilter: "blur(8px)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17 }, children: "\u2726" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { color: "white", fontWeight: 700, fontSize: 14.5, lineHeight: 1.2, letterSpacing: "-.015em" }, children: title }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { color: "rgba(255,255,255,.72)", fontSize: 11, marginTop: 1 }, children: isLoading ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { style: { animation: "sa-pulse 1.2s infinite" }, children: [
            "\u25CF ",
            status?.label || "Thinking..."
          ] }) : subtitle })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", gap: 3 }, children: [
        messages.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => setShowHistory(true), title: "History", style: { background: "rgba(255,255,255,.15)", border: "none", color: "white", cursor: "pointer", borderRadius: 7, padding: "4px 8px", fontSize: 11, fontWeight: 500 }, children: "\u{1F550}" }),
        pinnedMsgs.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => setShowPinned(true), title: "Pinned", style: { background: "rgba(255,255,255,.15)", border: "none", color: "white", cursor: "pointer", borderRadius: 7, padding: "4px 8px", fontSize: 11 }, children: "\u{1F4CC}" }),
        messages.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => exportConversation(messages, title), title: "Export", style: { background: "rgba(255,255,255,.15)", border: "none", color: "white", cursor: "pointer", borderRadius: 7, padding: "4px 8px", fontSize: 11 }, children: "\u2B07" }),
        mode === "floating" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => setMaximized((m) => !m), title: maximized ? "Restore" : "Maximize", style: { background: "rgba(255,255,255,.15)", border: "none", color: "white", cursor: "pointer", borderRadius: 7, padding: "4px 8px", fontSize: 11 }, children: maximized ? "\u22A1" : "\u229E" }),
        messages.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: newConversation, style: { background: "rgba(255,255,255,.15)", border: "none", color: "white", cursor: "pointer", borderRadius: 7, padding: "4px 8px", fontSize: 11, fontWeight: 500 }, children: "+ New" }),
        mode === "floating" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => setOpen(false), style: { background: "rgba(255,255,255,.15)", border: "none", color: "white", cursor: "pointer", borderRadius: 7, padding: "4px 8px", fontSize: 18, lineHeight: 1 }, children: "\xD7" })
      ] })
    ] }),
    contextWarning && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { padding: "8px 14px", background: "linear-gradient(135deg,#fffbeb,#fef3c7)", borderBottom: "1px solid #fde68a", display: "flex", alignItems: "center", gap: 10, flexShrink: 0, boxShadow: "0 1px 4px rgba(245,158,11,.08)" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { width: 24, height: 24, borderRadius: 6, background: "#fde68a", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 12, fontWeight: 700, color: "#92400e" }, children: "!" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 12, color: "#92400e", flex: 1, fontWeight: 500 }, children: "Conversation is getting long" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => {
        compactHistory();
        setContextWarning(false);
      }, style: { padding: "5px 12px", borderRadius: 8, border: "1px solid #fde68a", background: "white", color: "#92400e", cursor: "pointer", fontSize: 11, fontWeight: 600, flexShrink: 0, boxShadow: "0 1px 3px rgba(0,0,0,.06)", transition: "all .15s" }, children: "Compact History" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sa-scroll", style: { flex: 1, overflowY: "auto", padding: "16px 14px 8px", display: "flex", flexDirection: "column", gap: 16, background: "#f8fafc" }, children: [
      noMsgs && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px 16px", textAlign: "center", gap: 16 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { width: 60, height: 60, borderRadius: 16, marginBottom: 4, background: `linear-gradient(135deg,${accentColor}15,${accentColor}30)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, boxShadow: `0 4px 16px ${accentColor}20` }, children: "\u2726" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: { fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 4px", letterSpacing: "-.01em" }, children: title }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: { fontSize: 12.5, color: "#64748b", lineHeight: 1.6, maxWidth: 280, margin: "0 auto" }, children: welcomeMessage })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, width: "100%", maxWidth: 320, marginTop: 4 }, children: [
          { icon: "\u{1F50D}", label: "Query Data", desc: "Search & filter records" },
          { icon: "\u{1F4CA}", label: "Analytics", desc: "Counts, sums & trends" },
          { icon: "\u270F\uFE0F", label: "Modify", desc: "Create, update & delete" },
          { icon: "\u{1F6E0}\uFE0F", label: "Manage", desc: "Indexes, health & more" }
        ].map((c) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { padding: "10px 12px", borderRadius: 10, border: "1px solid #e8edf3", background: "white", textAlign: "left", cursor: "default", transition: "all .15s", boxShadow: "0 1px 3px rgba(0,0,0,.04)" }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 16 }, children: c.icon }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { fontSize: 12, fontWeight: 600, color: "#1e293b", marginTop: 4 }, children: c.label }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { fontSize: 10.5, color: "#94a3b8", marginTop: 1 }, children: c.desc })
        ] }, c.label)) })
      ] }),
      messages.map((msg, i) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        Bubble,
        {
          idx: i,
          role: msg.role,
          content: msg.content,
          streaming: isLoading && i === messages.length - 1 && msg.role === "assistant",
          accent: accentColor,
          time: ts[i] ?? /* @__PURE__ */ new Date(),
          reactions,
          onReact: handleReact,
          chartData: chartDataMap[i],
          hasTable: msg.content?.includes("|"),
          isPinned: pinnedMsgs.includes(i),
          onPin: pinMsg,
          onRetry: !isLoading && i === messages.length - 1 && msg.role === "assistant" && !!error ? () => send(lastUserMsg) : void 0,
          onFollowUp: (s) => {
            setInput(s);
            inputRef.current?.focus();
          }
        },
        i
      )),
      error && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sa-msg", style: { padding: "12px 16px", borderRadius: 12, fontSize: 13, background: "linear-gradient(135deg,#fef2f2,#fff1f2)", color: "#b91c1c", border: "1px solid #fecaca", alignSelf: "flex-start", display: "flex", alignItems: "flex-start", gap: 10, maxWidth: "92%", boxShadow: "0 2px 8px rgba(239,68,68,.1)" }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { width: 28, height: 28, borderRadius: 8, background: "#fee2e2", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "14", height: "14", viewBox: "0 0 24 24", fill: "#dc2626", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" }) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { flex: 1, minWidth: 0 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { fontWeight: 600, fontSize: 12, marginBottom: 2 }, children: "Something went wrong" }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { fontSize: 12, color: "#dc2626", opacity: 0.85, lineHeight: 1.5 }, children: error.message })
        ] }),
        lastUserMsg && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => send(lastUserMsg), style: { padding: "5px 12px", borderRadius: 8, border: "1px solid #fecaca", background: "white", color: "#dc2626", cursor: "pointer", fontSize: 11, fontWeight: 600, flexShrink: 0, transition: "all .15s", boxShadow: "0 1px 3px rgba(0,0,0,.06)" }, children: "Retry" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { ref: endRef })
    ] }),
    allChips.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Chips, { items: allChips, onPick: (s) => {
      setInput(s);
      inputRef.current?.focus();
    }, accent: accentColor, onPin: togglePin, pinned: pinnedQueries }),
    isLoading && status && status.step !== "done" && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sa-status-bar", style: { padding: "8px 14px", borderTop: "1px solid #f0f4f8", background: "linear-gradient(90deg,#fafbfc,#f1f5f9,#fafbfc)", backgroundSize: "200% 100%", animation: "sa-shimmer 2s linear infinite", display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }, children: [
      status.step === "recovered" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "14", height: "14", viewBox: "0 0 24 24", fill: "#10b981", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" }) }) : status.step === "failed" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "14", height: "14", viewBox: "0 0 24 24", fill: "#ef4444", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" }) }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sa-status-spinner" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { style: { fontSize: 12, color: status.step === "recovered" ? "#059669" : status.step === "failed" ? "#dc2626" : "#475569", fontWeight: 500, flex: 1 }, children: [
        status.step === "connecting" && "Connecting to database...",
        status.step === "schema" && "Discovering schema...",
        status.step === "thinking" && "Thinking...",
        status.step === "compacting" && "Compacting history...",
        (status.step === "querying" || status.step === "writing") && status.label,
        status.step === "retry" && status.label,
        status.step === "self_heal" && status.label,
        status.step === "recovered" && status.label,
        status.step === "failed" && status.label,
        !["connecting", "schema", "thinking", "compacting", "querying", "writing", "retry", "self_heal", "recovered", "failed"].includes(status.step) && status.label
      ] }),
      status.step === "retry" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 10, color: "#f59e0b", fontWeight: 600, background: "#fef3c7", padding: "2px 8px", borderRadius: 6 }, children: "retrying" }),
      status.step === "self_heal" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 10, color: "#8b5cf6", fontWeight: 600, background: "#ede9fe", padding: "2px 8px", borderRadius: 6 }, children: "healing" }),
      status.step === "recovered" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 10, color: "#059669", fontWeight: 600, background: "#d1fae5", padding: "2px 8px", borderRadius: 6 }, children: "recovered" }),
      status.step === "failed" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 10, color: "#dc2626", fontWeight: 600, background: "#fee2e2", padding: "2px 8px", borderRadius: 6 }, children: "failed" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { padding: "10px 12px 12px", borderTop: "1px solid #e8edf3", background: "#ffffff", flexShrink: 0 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { position: "relative" }, children: [
        showSlash && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(SlashMenu, { query: slashQuery, onSelect: selectSlash, accent: accentColor }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", gap: 8, alignItems: "flex-end", background: "#f8fafc", borderRadius: 14, border: "2px solid #e2e8f0", padding: "8px 8px 8px 14px", transition: "border-color .2s,box-shadow .2s,background .2s" }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "textarea",
            {
              ref: inputRef,
              value: input,
              onChange: (e) => {
                const val = e.target.value;
                setInput(val);
                e.target.style.height = "auto";
                e.target.style.height = Math.min(e.target.scrollHeight, 130) + "px";
                if (val.startsWith("/")) {
                  setShowSlash(true);
                  setSlashQuery(val.slice(1));
                } else {
                  setShowSlash(false);
                  setSlashQuery("");
                }
              },
              onKeyDown: onKey,
              onFocus: (e) => {
                const p = e.target.parentElement;
                if (p) {
                  p.style.borderColor = accentColor;
                  p.style.boxShadow = `0 0 0 3px ${accentColor}15`;
                  p.style.background = "#fff";
                }
              },
              onBlur: (e) => {
                const p = e.target.parentElement;
                if (p) {
                  p.style.borderColor = "#e2e8f0";
                  p.style.boxShadow = "none";
                  p.style.background = "#f8fafc";
                }
              },
              placeholder,
              disabled: isLoading,
              rows: 1,
              style: { flex: 1, background: "none", border: "none", resize: "none", fontSize: 13.5, lineHeight: 1.55, color: "#1e293b", fontFamily: "inherit", padding: 0, maxHeight: 130, outline: "none" }
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", gap: 5, alignItems: "flex-end", flexShrink: 0 }, children: [
            isLoading && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("button", { onClick: stop, style: { background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", borderRadius: 9, padding: "6px 11px", cursor: "pointer", fontSize: 11.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "10", height: "10", viewBox: "0 0 24 24", fill: "currentColor", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "4", y: "4", width: "16", height: "16" }) }),
              "Stop"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { className: "sa-send", onClick: () => send(), disabled: isLoading || !input.trim(), style: { width: 38, height: 38, borderRadius: 11, border: "none", background: input.trim() && !isLoading ? `linear-gradient(135deg,${accentColor},${adj(accentColor, -20)})` : "#e2e8f0", color: input.trim() && !isLoading ? "white" : "#94a3b8", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", transition: "all .2s cubic-bezier(.16,1,.3,1)", flexShrink: 0, boxShadow: input.trim() && !isLoading ? `0 4px 14px ${accentColor}40` : "none" }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "currentColor", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" }) }) })
          ] })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { textAlign: "center", marginTop: 7, fontSize: 10, color: "#c4cdd8", letterSpacing: ".01em" }, children: [
        "Powered by ",
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { color: accentColor, fontWeight: 600 }, children: "SyncAgent" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { margin: "0 5px", opacity: 0.5 }, children: "\xB7" }),
        "Enter to send \xB7 \u2191\u2193 history \xB7 / for commands"
      ] })
    ] })
  ] });
  if (mode === "inline") return panel;
  const left = position === "bottom-left";
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sa-panel-float", style: { position: "fixed", bottom: 84, zIndex: 99998, ...left ? { left: 16 } : { right: 16 }, width: maximized ? "calc(100vw - 32px)" : 430, maxWidth: "calc(100vw - 32px)", transition: "opacity .28s cubic-bezier(.16,1,.3,1),transform .28s cubic-bezier(.16,1,.3,1)", opacity: open ? 1 : 0, transform: open ? "translateY(0) scale(1)" : "translateY(20px) scale(.95)", pointerEvents: open ? "auto" : "none" }, children: panel }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("button", { className: "sa-fab", onClick: () => setOpen((o) => !o), style: { position: "fixed", bottom: 16, zIndex: 99999, ...left ? { left: 16 } : { right: 16 }, width: 60, height: 60, borderRadius: 16, border: "none", background: `linear-gradient(135deg,${accentColor},${adj(accentColor, -30)})`, cursor: "pointer", boxShadow: `0 8px 28px ${accentColor}50,0 2px 8px rgba(0,0,0,.15)`, display: "flex", alignItems: "center", justifyContent: "center", transition: "transform .2s cubic-bezier(.16,1,.3,1),box-shadow .2s" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { transition: "transform .3s cubic-bezier(.16,1,.3,1),opacity .2s", transform: open ? "rotate(90deg) scale(.9)" : "rotate(0) scale(1)", opacity: open ? 0.85 : 1, display: "flex" }, children: open ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "22", height: "22", viewBox: "0 0 24 24", fill: "white", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" }) }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "24", height: "24", viewBox: "0 0 24 24", fill: "white", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z" }) }) }),
      !open && messages.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { position: "absolute", top: 1, right: 1, width: 14, height: 14, borderRadius: "50%", background: "linear-gradient(135deg,#ef4444,#dc2626)", border: "2.5px solid white", animation: "sa-pulse 2s infinite", boxShadow: "0 2px 6px rgba(239,68,68,.4)" } })
    ] })
  ] });
}
function SyncAgentChat({ config, ...props }) {
  if (config) return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(SyncAgentProvider, { config, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ChatInner, { ...props }) });
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ChatInner, { ...props });
}

// src/customer-chat.tsx
var import_react8 = __toESM(require("react"));

// src/guest-identification-form.tsx
var import_react5 = require("react");
var import_js3 = require("@syncagent/js");
var import_jsx_runtime3 = require("react/jsx-runtime");
function GuestIdentificationForm({
  onSubmit,
  className,
  config
}) {
  const [name, setName] = (0, import_react5.useState)("");
  const [email, setEmail] = (0, import_react5.useState)("");
  const [phone, setPhone] = (0, import_react5.useState)("");
  const [errors, setErrors] = (0, import_react5.useState)({});
  const [focused, setFocused] = (0, import_react5.useState)(null);
  const title = config?.title ?? "Welcome \u{1F44B}";
  const subtitle = config?.subtitle ?? "Tell us a bit about yourself to get started";
  const submitButtonText = config?.submitButtonText ?? "Start Conversation";
  const namePlaceholder = config?.namePlaceholder ?? "Your name";
  const emailPlaceholder = config?.emailPlaceholder ?? "your@email.com";
  const phonePlaceholder = config?.phonePlaceholder ?? "Phone number (optional)";
  const handleSubmit = (0, import_react5.useCallback)(
    (e) => {
      e.preventDefault();
      const validation = (0, import_js3.validateGuestForm)({ name, email, phone: phone || void 0 });
      if (!validation.valid) {
        setErrors(validation.errors);
        return;
      }
      setErrors({});
      const guestId = (0, import_js3.generateGuestIdentifier)(email);
      const identity = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        guestId
      };
      onSubmit(identity);
    },
    [name, email, phone, onSubmit]
  );
  const containerStyle = {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    padding: "28px 24px",
    gap: "20px"
  };
  const titleStyle = {
    fontSize: "20px",
    fontWeight: 700,
    color: "#0f172a",
    margin: 0,
    letterSpacing: "-0.02em",
    lineHeight: 1.3
  };
  const subtitleStyle = {
    fontSize: "13.5px",
    color: "#64748b",
    margin: 0,
    lineHeight: 1.5,
    marginTop: "-4px"
  };
  const fieldGroupStyle = {
    display: "flex",
    flexDirection: "column",
    gap: "14px"
  };
  const getInputStyle = (field, hasError) => ({
    width: "100%",
    padding: "11px 14px",
    fontSize: "13.5px",
    lineHeight: 1.5,
    color: "#1e293b",
    background: focused === field ? "#fff" : "#f8fafc",
    border: `2px solid ${hasError ? "#ef4444" : focused === field ? "#6366f1" : "#e2e8f0"}`,
    borderRadius: "10px",
    outline: "none",
    transition: "all 0.2s ease",
    boxShadow: focused === field ? "0 0 0 3px rgba(99, 102, 241, 0.08)" : "none",
    boxSizing: "border-box"
  });
  const labelStyle = {
    fontSize: "12px",
    fontWeight: 600,
    color: "#475569",
    marginBottom: "4px",
    display: "block",
    letterSpacing: "0.01em"
  };
  const errorStyle = {
    fontSize: "11.5px",
    color: "#ef4444",
    marginTop: "3px",
    display: "flex",
    alignItems: "center",
    gap: "4px"
  };
  const buttonStyle = {
    width: "100%",
    padding: "12px 20px",
    fontSize: "14px",
    fontWeight: 600,
    color: "#fff",
    border: "none",
    borderRadius: "10px",
    cursor: "pointer",
    background: "linear-gradient(135deg, #6366f1, #4f46e5)",
    boxShadow: "0 4px 14px rgba(99, 102, 241, 0.35), 0 1px 3px rgba(0,0,0,0.08)",
    transition: "all 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
    outline: "none",
    marginTop: "4px"
  };
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
    "form",
    {
      onSubmit: handleSubmit,
      className,
      noValidate: true,
      "aria-label": "Guest identification form",
      style: containerStyle,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("h2", { style: titleStyle, children: title }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { style: subtitleStyle, children: subtitle })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { style: fieldGroupStyle, children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("label", { htmlFor: "guest-name", style: labelStyle, children: "Name" }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              "input",
              {
                id: "guest-name",
                type: "text",
                required: true,
                value: name,
                onChange: (e) => setName(e.target.value),
                onFocus: () => setFocused("name"),
                onBlur: () => setFocused(null),
                placeholder: namePlaceholder,
                "aria-invalid": !!errors.name,
                "aria-describedby": errors.name ? "guest-name-error" : void 0,
                style: getInputStyle("name", !!errors.name)
              }
            ),
            errors.name && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { id: "guest-name-error", role: "alert", style: errorStyle, children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("svg", { width: "12", height: "12", viewBox: "0 0 24 24", fill: "#ef4444", children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("circle", { cx: "12", cy: "12", r: "10" }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { d: "M12 8v4m0 4h.01", stroke: "#fff", strokeWidth: "2", strokeLinecap: "round" })
              ] }),
              errors.name
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("label", { htmlFor: "guest-email", style: labelStyle, children: "Email" }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              "input",
              {
                id: "guest-email",
                type: "email",
                required: true,
                value: email,
                onChange: (e) => setEmail(e.target.value),
                onFocus: () => setFocused("email"),
                onBlur: () => setFocused(null),
                placeholder: emailPlaceholder,
                "aria-invalid": !!errors.email,
                "aria-describedby": errors.email ? "guest-email-error" : void 0,
                style: getInputStyle("email", !!errors.email)
              }
            ),
            errors.email && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { id: "guest-email-error", role: "alert", style: errorStyle, children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("svg", { width: "12", height: "12", viewBox: "0 0 24 24", fill: "#ef4444", children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("circle", { cx: "12", cy: "12", r: "10" }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { d: "M12 8v4m0 4h.01", stroke: "#fff", strokeWidth: "2", strokeLinecap: "round" })
              ] }),
              errors.email
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { htmlFor: "guest-phone", style: labelStyle, children: [
              "Phone ",
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { style: { fontWeight: 400, color: "#94a3b8" }, children: "(optional)" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              "input",
              {
                id: "guest-phone",
                type: "tel",
                value: phone,
                onChange: (e) => setPhone(e.target.value),
                onFocus: () => setFocused("phone"),
                onBlur: () => setFocused(null),
                placeholder: phonePlaceholder,
                style: getInputStyle("phone", false)
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "button",
          {
            type: "submit",
            style: buttonStyle,
            onMouseEnter: (e) => {
              e.currentTarget.style.transform = "translateY(-1px)";
              e.currentTarget.style.boxShadow = "0 6px 20px rgba(99, 102, 241, 0.4), 0 2px 6px rgba(0,0,0,0.1)";
            },
            onMouseLeave: (e) => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "0 4px 14px rgba(99, 102, 241, 0.35), 0 1px 3px rgba(0,0,0,0.08)";
            },
            onMouseDown: (e) => {
              e.currentTarget.style.transform = "translateY(0) scale(0.98)";
            },
            onMouseUp: (e) => {
              e.currentTarget.style.transform = "translateY(-1px) scale(1)";
            },
            children: submitButtonText
          }
        )
      ]
    }
  );
}

// src/customer-chat-theme.ts
var import_js4 = require("@syncagent/js");

// src/customer-chat-components.tsx
var import_react6 = require("react");
var import_jsx_runtime4 = require("react/jsx-runtime");
var CUSTOMER_CHAT_CSS = (accent) => `
  @keyframes syncagent-dot-bounce {
    0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
    40% { transform: scale(1); opacity: 1; }
  }
  @keyframes sa-cc-fadein {
    from { opacity: 0; transform: translateY(6px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes sa-cc-slidein {
    from { opacity: 0; transform: translateX(-8px); }
    to { opacity: 1; transform: translateX(0); }
  }
  @keyframes sa-cc-pulse {
    0%, 100% { opacity: 0.6; }
    50% { opacity: 1; }
  }
  @keyframes sa-cc-shimmer {
    0% { background-position: -200% 0; }
    100% { background-position: 200% 0; }
  }
  @keyframes sa-cc-cursor {
    0%, 100% { opacity: 1; }
    50% { opacity: 0; }
  }
  @keyframes sa-cc-typing-appear {
    from { opacity: 0; transform: scale(0.8) translateY(4px); }
    to { opacity: 1; transform: scale(1) translateY(0); }
  }
  .sa-cc-msg { animation: sa-cc-fadein 0.25s cubic-bezier(0.16, 1, 0.3, 1); }
  .sa-cc-scroll::-webkit-scrollbar { width: 5px; }
  .sa-cc-scroll::-webkit-scrollbar-track { background: transparent; }
  .sa-cc-scroll::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.08); border-radius: 10px; }
  .sa-cc-scroll::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.15); }
  .sa-cc-cursor { display: inline-block; width: 2px; height: 1em; background: ${accent}; margin-left: 2px; vertical-align: text-bottom; animation: sa-cc-cursor 0.7s infinite; border-radius: 1px; }
  .sa-cc-input-wrap { transition: border-color 0.2s, box-shadow 0.2s, background 0.2s; }
  .sa-cc-input-wrap:focus-within { border-color: ${accent} !important; box-shadow: 0 0 0 3px ${accent}15 !important; background: #fff !important; }
  .sa-cc-send:hover:not(:disabled) { filter: brightness(1.08); transform: scale(1.05); }
  .sa-cc-send:active:not(:disabled) { transform: scale(0.95); }
  .sa-cc-send { transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1); }

  /* Markdown in assistant messages */
  .sa-cc-md p { margin: 4px 0; line-height: 1.65; }
  .sa-cc-md strong { font-weight: 700; color: inherit; }
  .sa-cc-md em { font-style: italic; }
  .sa-cc-md code { background: rgba(0,0,0,0.06); padding: 1px 5px; border-radius: 4px; font-size: 12px; font-family: 'SF Mono', 'Fira Code', monospace; }
  .sa-cc-md ul, .sa-cc-md ol { margin: 6px 0; padding-left: 20px; }
  .sa-cc-md li { margin: 3px 0; line-height: 1.6; }
  .sa-cc-md a { color: ${accent}; text-decoration: underline; text-underline-offset: 2px; }
  .sa-cc-md blockquote { border-left: 3px solid ${accent}44; padding: 6px 12px; margin: 8px 0; color: inherit; opacity: 0.85; font-style: italic; background: ${accent}08; border-radius: 0 6px 6px 0; }
  .sa-cc-md pre { background: #1a1d27; color: #e2e8f0; padding: 10px 14px; border-radius: 8px; overflow-x: auto; font-size: 12px; line-height: 1.6; font-family: 'SF Mono', 'Fira Code', monospace; margin: 8px 0; }
  .sa-cc-md pre code { background: none; padding: 0; color: inherit; font-size: inherit; }
  .sa-cc-md h1, .sa-cc-md h2, .sa-cc-md h3 { font-weight: 700; margin: 10px 0 4px; }
  .sa-cc-md h1 { font-size: 16px; }
  .sa-cc-md h2 { font-size: 14.5px; }
  .sa-cc-md h3 { font-size: 13.5px; }
`;
function renderMarkdown(text) {
  let s = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    return `<pre><code>${code.trimEnd()}</code></pre>`;
  }).replace(/`([^`\n]+)`/g, "<code>$1</code>").replace(/^### (.+)$/gm, "<h3>$1</h3>").replace(/^## (.+)$/gm, "<h2>$1</h2>").replace(/^# (.+)$/gm, "<h1>$1</h1>").replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>").replace(/^> (.+)$/gm, "<blockquote>$1</blockquote>").replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/(^\d+\. .+$\n?)+/gm, (match) => {
    const items = match.trim().split("\n").map((l) => l.replace(/^\d+\.\s+/, ""));
    return `<ol>${items.map((i) => `<li>${i}</li>`).join("")}</ol>`;
  }).replace(/^[-*+] (.+)$/gm, "<li>$1</li>").replace(/(<li>[\s\S]*?<\/li>\n?)+/g, (m) => {
    if (m.includes("<ol>")) return m;
    return `<ul>${m}</ul>`;
  }).replace(/\n\n+/g, "</p><p>").replace(/\n/g, "<br/>");
  return `<p>${s}</p>`;
}
function ChatHeader({ title, subtitle, theme, onClose }) {
  const headerStyle = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "14px 18px",
    background: `linear-gradient(135deg, ${theme.accent}, ${adjustColor(theme.accent, -25)})`,
    borderRadius: "12px 12px 0 0",
    flexShrink: 0,
    boxShadow: `0 4px 16px ${theme.accent}33`
  };
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: headerStyle, "aria-label": "Chat header", children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: 1 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: {
        width: 34,
        height: 34,
        borderRadius: "50%",
        background: "rgba(255,255,255,0.18)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 15,
        flexShrink: 0
      }, children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("svg", { width: "18", height: "18", viewBox: "0 0 24 24", fill: "white", opacity: "0.9", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("path", { d: "M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z" }) }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { minWidth: 0, flex: 1 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("h2", { style: {
          fontSize: "14.5px",
          fontWeight: 700,
          color: theme.userBubbleText,
          margin: 0,
          lineHeight: 1.3,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          letterSpacing: "-0.01em"
        }, children: title }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { style: {
          fontSize: "11.5px",
          fontWeight: 400,
          color: theme.userBubbleText,
          opacity: 0.8,
          margin: 0,
          lineHeight: 1.4,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap"
        }, children: subtitle })
      ] })
    ] }),
    onClose && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
      "button",
      {
        type: "button",
        onClick: onClose,
        "aria-label": "Close chat",
        style: {
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: "30px",
          height: "30px",
          borderRadius: "8px",
          border: "none",
          background: "rgba(255, 255, 255, 0.15)",
          color: theme.userBubbleText,
          cursor: "pointer",
          fontSize: "16px",
          lineHeight: 1,
          flexShrink: 0,
          marginLeft: "12px",
          transition: "background 0.15s ease",
          outline: "none"
        },
        onMouseEnter: (e) => {
          e.currentTarget.style.background = "rgba(255, 255, 255, 0.3)";
        },
        onMouseLeave: (e) => {
          e.currentTarget.style.background = "rgba(255, 255, 255, 0.15)";
        },
        children: "\u2715"
      }
    )
  ] });
}
function EscalationBanner({ accentColor, darkMode, theme }) {
  const textColor = theme?.text ?? (darkMode ? "#e4e4e7" : "#1f2937");
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
    "div",
    {
      role: "status",
      "aria-live": "polite",
      "aria-label": "Escalation status",
      className: "sa-cc-msg",
      style: {
        display: "flex",
        alignItems: "center",
        gap: "10px",
        padding: "10px 16px",
        margin: "0 12px 8px",
        backgroundColor: darkMode ? `${accentColor}1a` : `${accentColor}0a`,
        borderRadius: "10px",
        border: `1px solid ${darkMode ? `${accentColor}33` : `${accentColor}22`}`,
        fontSize: "13px",
        lineHeight: "1.4"
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: {
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: "28px",
          height: "28px",
          borderRadius: "50%",
          background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -15)})`,
          flexShrink: 0,
          boxShadow: `0 2px 8px ${accentColor}33`
        }, "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("svg", { width: "14", height: "14", fill: "none", viewBox: "0 0 24 24", stroke: theme?.userBubbleText ?? "#fff", strokeWidth: 2, children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("path", { strokeLinecap: "round", strokeLinejoin: "round", d: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" }) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { style: { fontWeight: 500, color: textColor, fontSize: "12.5px" }, children: [
          "You're now connected with a",
          " ",
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: { color: accentColor, fontWeight: 600 }, children: "human agent" }),
          ". They'll assist you shortly."
        ] })
      ]
    }
  );
}
function ToggleButton({ isOpen, onClick, accentColor, position, theme }) {
  const isRight = position === "bottom-right";
  const buttonStyle = {
    position: "fixed",
    bottom: "20px",
    ...isRight ? { right: "20px" } : { left: "20px" },
    width: "58px",
    height: "58px",
    borderRadius: "16px",
    background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -25)})`,
    color: theme?.userBubbleText ?? "#ffffff",
    border: "none",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: `0 6px 24px ${accentColor}50, 0 2px 8px rgba(0,0,0,0.12)`,
    transition: "transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s",
    zIndex: 9999,
    outline: "none"
  };
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
    "button",
    {
      type: "button",
      style: buttonStyle,
      onClick,
      "aria-label": isOpen ? "Close chat" : "Open chat",
      "aria-expanded": isOpen,
      onMouseEnter: (e) => {
        e.currentTarget.style.transform = "scale(1.06)";
      },
      onMouseLeave: (e) => {
        e.currentTarget.style.transform = "scale(1)";
      },
      onMouseDown: (e) => {
        e.currentTarget.style.transform = "scale(0.95)";
      },
      onMouseUp: (e) => {
        e.currentTarget.style.transform = "scale(1.06)";
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: {
        transition: "transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s",
        transform: isOpen ? "rotate(90deg) scale(0.9)" : "rotate(0) scale(1)",
        opacity: isOpen ? 0.85 : 1,
        display: "flex"
      }, children: isOpen ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("svg", { width: "22", height: "22", viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("path", { d: "M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" }) }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("svg", { width: "22", height: "22", viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("path", { d: "M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z" }) }) })
    }
  );
}
function SatisfactionRating({ onSubmit, accentColor, darkMode, theme }) {
  const [hoveredStar, setHoveredStar] = (0, import_react6.useState)(null);
  const [selectedStar, setSelectedStar] = (0, import_react6.useState)(null);
  const [submitted, setSubmitted] = (0, import_react6.useState)(false);
  const [submitting, setSubmitting] = (0, import_react6.useState)(false);
  const [error, setError] = (0, import_react6.useState)(null);
  const starRefs = (0, import_react6.useRef)([]);
  const handleSelect = (0, import_react6.useCallback)(async (rating) => {
    if (rating < 1 || rating > 5 || !Number.isInteger(rating)) return;
    if (submitted || submitting) return;
    setSelectedStar(rating);
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(rating);
      setSubmitted(true);
    } catch {
      setError("Failed to submit. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }, [onSubmit, submitted, submitting]);
  const handleKeyDown = (0, import_react6.useCallback)((e, starIndex) => {
    if (submitted) return;
    let nextIndex = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      nextIndex = Math.min(starIndex + 1, 4);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      nextIndex = Math.max(starIndex - 1, 0);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleSelect(starIndex + 1);
      return;
    }
    if (nextIndex !== null) starRefs.current[nextIndex]?.focus();
  }, [submitted, handleSelect]);
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { role: "group", "aria-label": "Rate your experience", className: "sa-cc-msg", style: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "10px",
    padding: "14px 16px",
    borderRadius: "12px",
    margin: "0 12px 8px",
    background: theme?.surface ?? (darkMode ? "#27272a" : "#f8fafc"),
    border: `1px solid ${theme?.border ?? (darkMode ? "#3f3f46" : "#e5e7eb")}`
  }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { style: { fontSize: "13px", fontWeight: 600, color: theme?.text ?? "#374151", margin: 0 }, children: submitted ? "Thanks for your feedback!" : "How was your experience?" }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
      "div",
      {
        role: "radiogroup",
        "aria-label": "Rating",
        style: { display: "flex", gap: "2px" },
        onMouseLeave: () => {
          if (!submitted && !submitting) setHoveredStar(null);
        },
        children: [0, 1, 2, 3, 4].map((index) => {
          const starNumber = index + 1;
          const isActive = hoveredStar !== null ? starNumber <= hoveredStar : starNumber <= (selectedStar || 0);
          const isDisabled = submitted || submitting;
          return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            "button",
            {
              ref: (el) => {
                starRefs.current[index] = el;
              },
              type: "button",
              role: "radio",
              "aria-checked": selectedStar === starNumber,
              "aria-label": `${starNumber} star${starNumber > 1 ? "s" : ""}`,
              tabIndex: submitted ? -1 : selectedStar ? selectedStar === starNumber ? 0 : -1 : index === 0 ? 0 : -1,
              disabled: submitted,
              style: {
                background: "none",
                border: "none",
                padding: "4px",
                cursor: isDisabled ? "default" : "pointer",
                fontSize: "26px",
                lineHeight: 1,
                color: isActive ? accentColor : theme?.border ?? "#d1d5db",
                transition: "color 0.15s, transform 0.15s",
                transform: isActive && !isDisabled ? "scale(1.15)" : "scale(1)",
                opacity: isDisabled && !submitted ? 0.6 : 1,
                outline: "none",
                borderRadius: "4px"
              },
              onMouseEnter: () => {
                if (!isDisabled) setHoveredStar(starNumber);
              },
              onClick: () => handleSelect(starNumber),
              onKeyDown: (e) => handleKeyDown(e, index),
              children: isActive ? "\u2605" : "\u2606"
            },
            index
          );
        })
      }
    ),
    submitted && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("p", { style: { fontSize: "12px", color: "#10b981", margin: 0, display: "flex", alignItems: "center", gap: "4px" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u2713" }),
      " Rating submitted"
    ] }),
    error && !submitted && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { style: { fontSize: "12px", color: "#ef4444", margin: 0 }, children: error })
  ] });
}
function QuickReplies({ replies, onSelect, accentColor, theme }) {
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { display: "flex", flexWrap: "wrap", gap: "6px", padding: "4px 0" }, className: "sa-cc-msg", children: replies.map((reply) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
    "button",
    {
      type: "button",
      onClick: () => onSelect(reply),
      style: {
        padding: "6px 12px",
        borderRadius: "16px",
        fontSize: "12px",
        cursor: "pointer",
        border: `1px solid ${accentColor}28`,
        background: `${accentColor}06`,
        color: accentColor,
        fontWeight: 500,
        transition: "all 0.15s",
        outline: "none",
        lineHeight: 1.4
      },
      onMouseEnter: (e) => {
        e.currentTarget.style.background = `${accentColor}14`;
        e.currentTarget.style.borderColor = `${accentColor}55`;
        e.currentTarget.style.transform = "translateY(-1px)";
      },
      onMouseLeave: (e) => {
        e.currentTarget.style.background = `${accentColor}06`;
        e.currentTarget.style.borderColor = `${accentColor}28`;
        e.currentTarget.style.transform = "translateY(0)";
      },
      children: reply
    },
    reply
  )) });
}
function ChatPanel({
  messages,
  welcomeMessage,
  isLoading,
  isEscalated,
  accentColor,
  darkMode,
  theme,
  quickReplies,
  onQuickReply
}) {
  const scrollRef = (0, import_react6.useRef)(null);
  (0, import_react6.useEffect)(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);
  const noMessages = messages.length === 0 && !welcomeMessage;
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("style", { children: CUSTOMER_CHAT_CSS(accentColor) }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
      "div",
      {
        ref: scrollRef,
        className: "sa-cc-scroll",
        style: {
          flex: 1,
          overflowY: "auto",
          padding: "16px 14px",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          background: theme.background
        },
        role: "log",
        "aria-live": "polite",
        "aria-label": "Chat messages",
        "aria-relevant": "additions",
        children: [
          noMessages && !isLoading && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: {
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "32px 20px",
            textAlign: "center",
            gap: "12px"
          }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: {
              width: 52,
              height: 52,
              borderRadius: "14px",
              background: `linear-gradient(135deg, ${accentColor}15, ${accentColor}28)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "22px",
              boxShadow: `0 4px 16px ${accentColor}18`
            }, children: "\u{1F4AC}" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { style: { fontSize: "14px", fontWeight: 600, color: theme.text, margin: 0 }, children: "How can we help?" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { style: { fontSize: "12.5px", color: theme.textSecondary, lineHeight: 1.5, maxWidth: 240, margin: 0 }, children: "Send us a message and we'll get back to you as soon as possible." })
          ] }),
          welcomeMessage && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "sa-cc-msg", style: {
            display: "flex",
            gap: "8px",
            alignItems: "flex-start",
            alignSelf: "flex-start",
            maxWidth: "88%"
          }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: {
              width: 26,
              height: 26,
              borderRadius: "50%",
              flexShrink: 0,
              background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -20)})`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "11px",
              color: "white",
              fontWeight: 700,
              boxShadow: `0 2px 8px ${accentColor}33`
            }, children: "\u2726" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: {
              padding: "10px 14px",
              borderRadius: "4px 14px 14px 14px",
              background: theme.assistantBubble,
              color: theme.assistantBubbleText,
              fontSize: "13.5px",
              lineHeight: 1.6,
              border: `1px solid ${theme.border}`,
              boxShadow: "0 1px 4px rgba(0,0,0,0.04)"
            }, children: welcomeMessage })
          ] }),
          messages.map((msg) => {
            if (msg.role === "system") {
              return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "sa-cc-msg", style: {
                padding: "7px 12px",
                borderRadius: "8px",
                background: darkMode ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)",
                border: `1px solid ${theme.border}`,
                color: theme.textSecondary,
                fontSize: "12px",
                lineHeight: 1.5,
                textAlign: "center",
                alignSelf: "center",
                maxWidth: "85%",
                fontStyle: "italic"
              }, role: "status", children: msg.content }, msg.id);
            }
            if (msg.role === "user") {
              return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "sa-cc-msg", style: {
                display: "flex",
                justifyContent: "flex-end"
              }, children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: {
                padding: "10px 14px",
                borderRadius: "14px 4px 14px 14px",
                background: `linear-gradient(135deg, ${theme.userBubble}, ${adjustColor(theme.userBubble, -15)})`,
                color: theme.userBubbleText,
                fontSize: "13.5px",
                lineHeight: 1.6,
                maxWidth: "80%",
                wordBreak: "break-word",
                boxShadow: `0 2px 12px ${accentColor}25`
              }, children: msg.content }) }, msg.id);
            }
            return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "sa-cc-msg", style: {
              display: "flex",
              gap: "8px",
              alignItems: "flex-start",
              alignSelf: "flex-start",
              maxWidth: "88%"
            }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: {
                width: 26,
                height: 26,
                borderRadius: "50%",
                flexShrink: 0,
                background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -20)})`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "11px",
                color: "white",
                fontWeight: 700,
                boxShadow: `0 2px 8px ${accentColor}33`
              }, children: "\u2726" }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: {
                padding: "10px 14px",
                borderRadius: "4px 14px 14px 14px",
                background: theme.assistantBubble,
                color: theme.assistantBubbleText,
                fontSize: "13.5px",
                lineHeight: 1.65,
                wordBreak: "break-word",
                border: `1px solid ${theme.border}`,
                boxShadow: "0 1px 6px rgba(0,0,0,0.04)"
              }, children: [
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "sa-cc-md", dangerouslySetInnerHTML: { __html: renderMarkdown(msg.content) } }),
                msg.streaming && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "sa-cc-cursor" })
              ] })
            ] }, msg.id);
          }),
          isLoading && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "sa-cc-msg", style: {
            display: "flex",
            gap: "8px",
            alignItems: "flex-start",
            alignSelf: "flex-start",
            animation: "sa-cc-typing-appear 0.2s ease-out"
          }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: {
              width: 26,
              height: 26,
              borderRadius: "50%",
              flexShrink: 0,
              background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -20)})`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "11px",
              color: "white",
              fontWeight: 700,
              boxShadow: `0 2px 8px ${accentColor}33`
            }, children: "\u2726" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: {
              padding: "12px 16px",
              borderRadius: "4px 14px 14px 14px",
              background: theme.assistantBubble,
              border: `1px solid ${theme.border}`,
              display: "flex",
              alignItems: "center",
              gap: "5px",
              boxShadow: "0 1px 4px rgba(0,0,0,0.04)"
            }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: { width: 7, height: 7, borderRadius: "50%", background: theme.textSecondary, animation: "syncagent-dot-bounce 1.4s infinite ease-in-out both", animationDelay: "0s" } }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: { width: 7, height: 7, borderRadius: "50%", background: theme.textSecondary, animation: "syncagent-dot-bounce 1.4s infinite ease-in-out both", animationDelay: "0.16s" } }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: { width: 7, height: 7, borderRadius: "50%", background: theme.textSecondary, animation: "syncagent-dot-bounce 1.4s infinite ease-in-out both", animationDelay: "0.32s" } })
            ] })
          ] }),
          quickReplies && quickReplies.length > 0 && onQuickReply && !isLoading && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(QuickReplies, { replies: quickReplies, onSelect: onQuickReply, accentColor, theme })
        ]
      }
    )
  ] });
}
function MessageInput({ placeholder, disabled, accentColor, darkMode, theme, onSend }) {
  const [value, setValue] = (0, import_react6.useState)("");
  const inputRef = (0, import_react6.useRef)(null);
  const canSubmit = value.trim().length > 0 && !disabled;
  const handleSubmit = (0, import_react6.useCallback)((e) => {
    if (e) e.preventDefault();
    const trimmed = value.trim();
    if (trimmed.length === 0 || disabled) return;
    onSend(trimmed);
    setValue("");
    if (inputRef.current) {
      inputRef.current.style.height = "auto";
    }
  }, [value, disabled, onSend]);
  const handleKeyDown = (0, import_react6.useCallback)((e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }, [handleSubmit]);
  const handleChange = (0, import_react6.useCallback)((e) => {
    setValue(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = Math.min(e.target.scrollHeight, 100) + "px";
  }, []);
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
    "form",
    {
      role: "form",
      "aria-label": "Message input",
      onSubmit: handleSubmit,
      style: {
        padding: "10px 12px 12px",
        borderTop: `1px solid ${theme.border}`,
        background: theme.surface,
        borderRadius: "0 0 12px 12px",
        flexShrink: 0
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "sa-cc-input-wrap", style: {
          display: "flex",
          gap: "8px",
          alignItems: "flex-end",
          background: darkMode ? theme.inputBackground : "#f8fafc",
          borderRadius: "12px",
          border: `2px solid ${theme.inputBorder}`,
          padding: "8px 8px 8px 14px"
        }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            "textarea",
            {
              ref: inputRef,
              value,
              onChange: handleChange,
              onKeyDown: handleKeyDown,
              placeholder,
              disabled,
              "aria-label": "Type your message",
              "aria-disabled": disabled,
              rows: 1,
              style: {
                flex: 1,
                background: "none",
                border: "none",
                resize: "none",
                fontSize: "13.5px",
                lineHeight: 1.5,
                color: theme.text,
                fontFamily: "inherit",
                padding: 0,
                maxHeight: 100,
                outline: "none",
                minHeight: "20px"
              }
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            "button",
            {
              type: "submit",
              className: "sa-cc-send",
              disabled: !canSubmit,
              "aria-label": "Send message",
              "aria-disabled": !canSubmit,
              style: {
                width: "34px",
                height: "34px",
                borderRadius: "10px",
                border: "none",
                flexShrink: 0,
                cursor: canSubmit ? "pointer" : "not-allowed",
                background: canSubmit ? `linear-gradient(135deg, ${theme.accent}, ${adjustColor(theme.accent, -18)})` : theme.border,
                color: canSubmit ? theme.userBubbleText : theme.textSecondary,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: canSubmit ? `0 3px 12px ${accentColor}35` : "none",
                opacity: disabled ? 0.5 : 1,
                outline: "none"
              },
              children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("path", { d: "M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" }) })
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: {
          textAlign: "center",
          marginTop: "6px",
          fontSize: "10px",
          color: theme.textSecondary,
          opacity: 0.6,
          letterSpacing: "0.01em"
        }, children: [
          "Powered by ",
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: { color: accentColor, fontWeight: 600 }, children: "SyncAgent" })
        ] })
      ]
    }
  );
}
function adjustColor(hex, amount) {
  const h = hex.replace("#", "");
  if (h.length !== 6) return hex;
  const n = parseInt(h, 16);
  const r = Math.min(255, Math.max(0, (n >> 16 & 255) + amount));
  const g = Math.min(255, Math.max(0, (n >> 8 & 255) + amount));
  const b = Math.min(255, Math.max(0, (n & 255) + amount));
  return `#${(r << 16 | g << 8 | b).toString(16).padStart(6, "0")}`;
}

// src/use-pusher-messages.ts
var import_react7 = require("react");
var POLLING_INTERVAL_MS = 5e3;
function usePusherMessages(options) {
  const {
    enabled,
    pusherKey,
    pusherCluster,
    conversationId,
    existingMessageIds,
    onMessage,
    onConnectionChange
  } = options;
  const [isConnected, setIsConnected] = (0, import_react7.useState)(false);
  const onMessageRef = (0, import_react7.useRef)(onMessage);
  const onConnectionChangeRef = (0, import_react7.useRef)(onConnectionChange);
  const existingIdsRef = (0, import_react7.useRef)(existingMessageIds);
  onMessageRef.current = onMessage;
  onConnectionChangeRef.current = onConnectionChange;
  existingIdsRef.current = existingMessageIds;
  const pusherRef = (0, import_react7.useRef)(null);
  const channelRef = (0, import_react7.useRef)(null);
  const pollingRef = (0, import_react7.useRef)(null);
  const stopPolling = (0, import_react7.useCallback)(() => {
    if (pollingRef.current !== null) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  }, []);
  const disconnect = (0, import_react7.useCallback)(() => {
    stopPolling();
    if (channelRef.current) {
      channelRef.current.unbind_all();
      channelRef.current = null;
    }
    if (pusherRef.current) {
      pusherRef.current.disconnect();
      pusherRef.current = null;
    }
    setIsConnected(false);
    onConnectionChangeRef.current(false);
  }, [stopPolling]);
  (0, import_react7.useEffect)(() => {
    if (!enabled || !pusherKey || !conversationId) {
      return;
    }
    let cancelled = false;
    const channelName = `conversation-${conversationId}`;
    const startPolling = () => {
      if (pollingRef.current !== null) return;
      pollingRef.current = setInterval(() => {
      }, POLLING_INTERVAL_MS);
    };
    const initPusher = async () => {
      try {
        const PusherModule = await import("pusher-js");
        const Pusher = PusherModule.default || PusherModule;
        if (cancelled) return;
        const pusher = new Pusher(pusherKey, {
          cluster: pusherCluster
        });
        pusherRef.current = pusher;
        pusher.connection.bind("connected", () => {
          if (cancelled) return;
          setIsConnected(true);
          onConnectionChangeRef.current(true);
          stopPolling();
        });
        pusher.connection.bind("disconnected", () => {
          if (cancelled) return;
          setIsConnected(false);
          onConnectionChangeRef.current(false);
          startPolling();
        });
        pusher.connection.bind("error", () => {
          if (cancelled) return;
          setIsConnected(false);
          onConnectionChangeRef.current(false);
          startPolling();
        });
        pusher.connection.bind("failed", () => {
          if (cancelled) return;
          setIsConnected(false);
          onConnectionChangeRef.current(false);
          startPolling();
        });
        const channel = pusher.subscribe(channelName);
        channelRef.current = channel;
        channel.bind("new-message", (data) => {
          if (cancelled) return;
          if (data.id && existingIdsRef.current.has(data.id)) {
            return;
          }
          onMessageRef.current(data);
        });
        channel.bind("pusher:subscription_error", () => {
          if (cancelled) return;
          setIsConnected(false);
          onConnectionChangeRef.current(false);
          startPolling();
        });
      } catch {
        if (cancelled) return;
        setIsConnected(false);
        onConnectionChangeRef.current(false);
        startPolling();
      }
    };
    initPusher();
    return () => {
      cancelled = true;
      stopPolling();
      if (channelRef.current) {
        channelRef.current.unbind_all();
        channelRef.current = null;
      }
      if (pusherRef.current) {
        pusherRef.current.disconnect();
        pusherRef.current = null;
      }
      setIsConnected(false);
    };
  }, [enabled, pusherKey, pusherCluster, conversationId, stopPolling]);
  return {
    isConnected,
    disconnect
  };
}

// src/customer-chat.tsx
var import_jsx_runtime5 = require("react/jsx-runtime");
function resolveConfig(props) {
  if (props.config) {
    return { config: props.config, useProvider: false };
  }
  if (props.apiKey !== void 0 || props.connectionString !== void 0) {
    if (!props.apiKey || props.apiKey.trim() === "") {
      throw new Error(
        "SyncAgentCustomerChat: apiKey is required and cannot be empty"
      );
    }
    const config = {
      apiKey: props.apiKey,
      connectionString: props.connectionString || void 0,
      customerMode: true,
      externalUserId: props.externalUserId
    };
    return { config, useProvider: false };
  }
  return { config: null, useProvider: true };
}
function SyncAgentCustomerChat(props) {
  const { config, useProvider } = resolveConfig(props);
  if (config) {
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(SyncAgentProvider, { config, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(CustomerChatInner, { ...props }) });
  }
  if (useProvider) {
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(CustomerChatWithProvider, { ...props });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(CustomerChatInner, { ...props });
}
function CustomerChatWithProvider(props) {
  try {
    useSyncAgentClient();
  } catch {
    throw new Error(
      "SyncAgentCustomerChat: Either provide a `config` prop, wrap in <SyncAgentProvider>, or pass `apiKey` and `connectionString` props"
    );
  }
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(CustomerChatInner, { ...props });
}
function CustomerChatInner(props) {
  const {
    mode = "floating",
    position = "bottom-right",
    defaultOpen = false,
    title = "Customer Support",
    subtitle = "How can we help you?",
    accentColor,
    darkMode = false,
    className,
    style,
    externalUserId,
    guestForm,
    onGuestIdentified,
    onEscalated,
    onResolved
  } = props;
  const theme = (0, import_js4.computeTheme)(accentColor, darkMode);
  const [isOpen, setIsOpen] = (0, import_react8.useState)(
    mode === "inline" ? true : defaultOpen
  );
  const chatContainerRef = (0, import_react8.useRef)(null);
  const wasIdentifiedRef = (0, import_react8.useRef)(null);
  const escalationFiredRef = (0, import_react8.useRef)(false);
  const [ratingSubmitted, setRatingSubmitted] = (0, import_react8.useState)(false);
  const {
    messages,
    conversationId,
    isLoading,
    isEscalated,
    isResolved,
    error,
    welcomeMessage: apiWelcomeMessage,
    sendMessage,
    rateConversation,
    isIdentified,
    identifyGuest
  } = useCustomerChat({
    externalUserId,
    onGuestIdentified
  });
  (0, import_react8.useEffect)(() => {
    if (wasIdentifiedRef.current === null) {
      wasIdentifiedRef.current = isIdentified;
      return;
    }
    if (!wasIdentifiedRef.current && isIdentified) {
      const timer = setTimeout(() => {
        const input = chatContainerRef.current?.querySelector(
          'input[aria-label="Type your message"]'
        );
        input?.focus();
      }, 50);
      wasIdentifiedRef.current = isIdentified;
      return () => clearTimeout(timer);
    }
    wasIdentifiedRef.current = isIdentified;
  }, [isIdentified]);
  (0, import_react8.useEffect)(() => {
    if (isEscalated && !escalationFiredRef.current) {
      escalationFiredRef.current = true;
      onEscalated?.();
    }
    if (!isEscalated && escalationFiredRef.current) {
      escalationFiredRef.current = false;
    }
  }, [isEscalated, onEscalated]);
  (0, import_react8.useEffect)(() => {
    if (isResolved && conversationId) {
      onResolved?.(conversationId);
    }
  }, [isResolved, conversationId, onResolved]);
  const [pusherMessages, setPusherMessages] = (0, import_react8.useState)([]);
  const [pusherConnected, setPusherConnected] = (0, import_react8.useState)(false);
  const existingMessageIds = (0, import_react8.useMemo)(() => {
    const ids = /* @__PURE__ */ new Set();
    messages.forEach((_msg, idx) => ids.add(`msg-${idx}`));
    pusherMessages.forEach((msg) => ids.add(msg.id));
    return ids;
  }, [messages, pusherMessages]);
  const handlePusherMessage = (0, import_react8.useCallback)((message) => {
    const displayMsg = {
      id: message.id,
      role: "assistant",
      content: message.content,
      timestamp: message.timestamp ? new Date(message.timestamp) : /* @__PURE__ */ new Date()
    };
    setPusherMessages((prev) => [...prev, displayMsg]);
  }, []);
  const handlePusherConnectionChange = (0, import_react8.useCallback)((connected) => {
    setPusherConnected(connected);
  }, []);
  const { disconnect: disconnectPusher } = usePusherMessages({
    enabled: isEscalated && !!props.pusherKey,
    pusherKey: props.pusherKey || "",
    pusherCluster: props.pusherCluster || "us2",
    conversationId,
    existingMessageIds,
    onMessage: handlePusherMessage,
    onConnectionChange: handlePusherConnectionChange
  });
  (0, import_react8.useEffect)(() => {
    if (isResolved) {
      disconnectPusher();
      setPusherMessages([]);
    }
  }, [isResolved, disconnectPusher]);
  const effectiveWelcomeMessage = props.welcomeMessage ?? apiWelcomeMessage;
  const quickReplies = import_react8.default.useMemo(() => {
    if (isLoading || isEscalated || isResolved || messages.length === 0) return [];
    const lastMsg = messages[messages.length - 1];
    if (!lastMsg || lastMsg.role !== "assistant") return [];
    const content = lastMsg.content.toLowerCase();
    if (content.includes("help") || content.includes("assist") || content.includes("welcome")) {
      return ["Check my order status", "I have a billing question", "Technical support"];
    }
    if (content.includes("order") || content.includes("shipping") || content.includes("delivery")) {
      return ["Track my package", "Change delivery address", "Cancel order"];
    }
    if (content.includes("anything else") || content.includes("help you with")) {
      return ["That's all, thanks!", "I have another question"];
    }
    if (content.includes("sorry") || content.includes("apologize") || content.includes("issue")) {
      return ["Talk to a human agent", "Try again", "That's okay"];
    }
    return [];
  }, [messages, isLoading, isEscalated, isResolved]);
  const handleGuestSubmit = (0, import_react8.useCallback)(
    (identity) => {
      identifyGuest({
        name: identity.name,
        email: identity.email,
        phone: identity.phone || void 0
      });
    },
    [identifyGuest]
  );
  const handleSendMessage = (0, import_react8.useCallback)(
    (content) => {
      sendMessage(content, props.metadata);
    },
    [sendMessage, props.metadata]
  );
  const handleRateConversation = (0, import_react8.useCallback)(
    async (rating) => {
      if (ratingSubmitted) return;
      await rateConversation(rating);
      setRatingSubmitted(true);
    },
    [rateConversation, ratingSubmitted]
  );
  const handleToggle = () => setIsOpen((prev) => !prev);
  const handleClose = () => setIsOpen(false);
  const renderContent = () => {
    if (!isIdentified) {
      return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
        GuestIdentificationForm,
        {
          onSubmit: handleGuestSubmit,
          config: guestForm
        }
      );
    }
    const displayMessages = messages.map((msg, idx) => ({
      id: `msg-${idx}`,
      role: msg.role,
      content: msg.content,
      timestamp: /* @__PURE__ */ new Date()
    }));
    displayMessages.push(...pusherMessages);
    if (error) {
      displayMessages.push({
        id: "error-inline",
        role: "system",
        content: error.message || "Something went wrong. Please try again.",
        timestamp: /* @__PURE__ */ new Date(),
        systemType: "info"
      });
    }
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
      "div",
      {
        ref: chatContainerRef,
        style: {
          flex: 1,
          display: "flex",
          flexDirection: "column",
          background: theme.background,
          overflow: "hidden"
        },
        "data-testid": "customer-chat-ui",
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
            ChatPanel,
            {
              messages: displayMessages,
              welcomeMessage: effectiveWelcomeMessage,
              isLoading,
              isEscalated,
              accentColor: theme.accent,
              darkMode,
              theme,
              quickReplies,
              onQuickReply: handleSendMessage
            }
          ),
          isResolved && !ratingSubmitted && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { style: { padding: "8px 16px" }, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
            SatisfactionRating,
            {
              onSubmit: handleRateConversation,
              accentColor: theme.accent,
              darkMode,
              theme
            }
          ) }),
          isEscalated && !isResolved && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
            EscalationBanner,
            {
              accentColor: theme.accent,
              darkMode,
              theme
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
            MessageInput,
            {
              placeholder: props.placeholder || "Type your message...",
              disabled: isLoading,
              accentColor: theme.accent,
              darkMode,
              theme,
              onSend: handleSendMessage
            }
          )
        ]
      }
    );
  };
  if (mode === "inline") {
    const inlineContainerStyle = {
      display: "flex",
      flexDirection: "column",
      width: "100%",
      height: "100%",
      borderRadius: "12px",
      border: `1px solid ${theme.border}`,
      overflow: "hidden",
      background: theme.background,
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      ...style
    };
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
      "div",
      {
        className,
        style: inlineContainerStyle,
        role: "region",
        "aria-label": "Customer chat",
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
            ChatHeader,
            {
              title,
              subtitle,
              accentColor: theme.accent,
              darkMode,
              theme
            }
          ),
          renderContent()
        ]
      }
    );
  }
  const isRight = position === "bottom-right";
  const panelStyle = {
    position: "fixed",
    bottom: "88px",
    ...isRight ? { right: "20px" } : { left: "20px" },
    width: "390px",
    maxWidth: "calc(100vw - 40px)",
    height: "560px",
    maxHeight: "calc(100vh - 120px)",
    display: "flex",
    flexDirection: "column",
    borderRadius: "16px",
    boxShadow: "0 20px 60px rgba(0, 0, 0, 0.15), 0 4px 20px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(0,0,0,0.04)",
    border: `1px solid ${theme.border}`,
    overflow: "hidden",
    background: theme.background,
    zIndex: 9998,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    transition: "opacity 0.28s cubic-bezier(0.16, 1, 0.3, 1), transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)",
    ...style
  };
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
      ToggleButton,
      {
        isOpen,
        onClick: handleToggle,
        accentColor: theme.accent,
        position,
        theme
      }
    ),
    isOpen && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
      "div",
      {
        className,
        style: panelStyle,
        role: "region",
        "aria-label": "Customer chat",
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
            ChatHeader,
            {
              title,
              subtitle,
              accentColor: theme.accent,
              darkMode,
              theme,
              onClose: handleClose
            }
          ),
          renderContent()
        ]
      }
    )
  ] });
}

// src/index.ts
var import_js5 = require("@syncagent/js");
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  GuestIdentificationForm,
  SyncAgentChat,
  SyncAgentClient,
  SyncAgentCustomerChat,
  SyncAgentProvider,
  detectPageContext,
  useCustomerChat,
  useDualChat,
  useSyncAgent,
  useSyncAgentClient
});
