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
  const [status, setStatus] = (0, import_react2.useState)(null);
  const [lastData, setLastData] = (0, import_react2.useState)(null);
  const [contextAlert, setContextAlert] = (0, import_react2.useState)(null);
  const abortRef = (0, import_react2.useRef)(null);
  const sendMessage = (0, import_react2.useCallback)(
    async (content) => {
      if (!content.trim() || isLoading) return;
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
    [client, messages, isLoading, options.context]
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
  return { messages, isLoading, error, status, lastData, contextAlert, sendMessage, stop, reset, compactHistory };
}

// src/chat.tsx
var import_react3 = require("react");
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
  const [sel, setSel] = (0, import_react3.useState)(0);
  (0, import_react3.useEffect)(() => {
    setSel(0);
  }, [query]);
  (0, import_react3.useEffect)(() => {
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
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { margin: "10px 0", padding: "12px", background: "#f8fafc", borderRadius: 10, border: "1px solid #e2e8f0" }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { display: "flex", alignItems: "flex-end", gap: 6, height: 80 }, children: data.slice(0, 12).map((d, i) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, minWidth: 0 }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { width: "100%", background: `${accent}cc`, borderRadius: "3px 3px 0 0", height: `${d.value / max * 68}px`, minHeight: 2 }, title: `${d.label}: ${d.value}` }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 9, color: "#94a3b8", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", width: "100%", textAlign: "center" }, children: d.label })
  ] }, i)) }) });
}
var CSS = (accent) => `
  @keyframes sa-bounce{0%,80%,100%{transform:translateY(0);opacity:.35}40%{transform:translateY(-5px);opacity:1}}
  @keyframes sa-fadein{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
  @keyframes sa-cursor{0%,100%{opacity:1}50%{opacity:0}}
  @keyframes sa-pulse{0%,100%{opacity:.6}50%{opacity:1}}
  .sa-msg{animation:sa-fadein .22s cubic-bezier(.16,1,.3,1)}
  .sa-fab:hover{transform:scale(1.08)}.sa-fab:active{transform:scale(.96)}
  .sa-chip:hover{background:${accent}22!important;border-color:${accent}88!important}
  .sa-send:hover:not(:disabled){filter:brightness(1.1);transform:scale(1.05)}
  .sa-send:disabled{opacity:.4;cursor:not-allowed}
  .sa-act:hover{opacity:1!important;background:rgba(0,0,0,.06)!important}
  .sa-react:hover{transform:scale(1.2)}
  .sa-scroll::-webkit-scrollbar{width:4px}
  .sa-scroll::-webkit-scrollbar-thumb{background:rgba(0,0,0,.12);border-radius:4px}
  .sa-cursor{display:inline-block;width:2px;height:1em;background:currentColor;margin-left:1px;vertical-align:text-bottom;animation:sa-cursor .7s infinite}
  .sa-md table{width:100%;border-collapse:collapse;font-size:12.5px;margin:10px 0}
  .sa-md th{padding:7px 10px;text-align:left;font-weight:600;background:rgba(0,0,0,.04);border-bottom:2px solid rgba(0,0,0,.1);white-space:nowrap}
  .sa-md td{padding:6px 10px;border-bottom:1px solid rgba(0,0,0,.06);vertical-align:top}
  .sa-md tr:last-child td{border-bottom:none}.sa-md tr:hover td{background:rgba(0,0,0,.02)}
  .sa-md pre{background:#0f1117;color:#e2e8f0;padding:14px 16px;border-radius:10px;overflow-x:auto;font-size:12px;line-height:1.7;margin:10px 0;font-family:'Fira Code',monospace;border:1px solid rgba(255,255,255,.06)}
  .sa-md code{background:rgba(0,0,0,.07);padding:2px 6px;border-radius:4px;font-size:12px;font-family:monospace;color:#1e293b}
  .sa-md pre code{background:none;padding:0;color:inherit}
  .sa-md ul,.sa-md ol{margin:6px 0;padding-left:20px}.sa-md li{margin:3px 0;line-height:1.6}
  .sa-md h1{font-size:16px;font-weight:700;margin:14px 0 6px;color:#0f172a}
  .sa-md h2{font-size:14px;font-weight:700;margin:12px 0 5px;color:#0f172a}
  .sa-md h3{font-size:13px;font-weight:600;margin:10px 0 4px;color:#1e293b}
  .sa-md p{margin:4px 0;line-height:1.65}.sa-md strong{font-weight:600;color:#0f172a}
  .sa-md em{font-style:italic;color:#475569}
  .sa-md blockquote{border-left:3px solid rgba(0,0,0,.15);padding:4px 12px;margin:8px 0;color:#64748b;font-style:italic}
  .sa-md hr{border:none;border-top:1px solid rgba(0,0,0,.1);margin:12px 0}
  .sa-md a{color:${accent};text-decoration:underline}
  @media(max-width:480px){
    .sa-panel-float{width:calc(100vw - 24px)!important;right:12px!important;left:12px!important;bottom:76px!important}
    .sa-panel{border-radius:14px!important;height:calc(100vh - 100px)!important;max-height:none!important}
  }
`;
function md(text) {
  let s = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/```(\w*)\n?([\s\S]*?)```/g, (_, l, c) => `<pre><code class="lang-${l}">${c.trimEnd()}</code></pre>`).replace(/`([^`\n]+)`/g, "<code>$1</code>").replace(/^### (.+)$/gm, "<h3>$1</h3>").replace(/^## (.+)$/gm, "<h2>$1</h2>").replace(/^# (.+)$/gm, "<h1>$1</h1>").replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>").replace(/^> (.+)$/gm, "<blockquote>$1</blockquote>").replace(/^---$/gm, "<hr/>").replace(/\|(.+)\|\r?\n\|[-| :]+\|\r?\n((?:\|.+\|\r?\n?)+)/g, (_, h, b) => {
    const ths = h.split("|").filter((c) => c.trim()).map((c) => `<th>${c.trim()}</th>`).join("");
    const trs = b.trim().split("\n").map((r) => {
      const tds = r.split("|").filter((c) => c.trim()).map((c) => `<td>${c.trim()}</td>`).join("");
      return `<tr>${tds}</tr>`;
    }).join("");
    return `<div style="overflow-x:auto"><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
  }).replace(/^[-*+] (.+)$/gm, "<li>$1</li>").replace(/(<li>[\s\S]*?<\/li>\n?)+/g, (m) => `<ul>${m}</ul>`).replace(/^\d+\. (.+)$/gm, "<li>$1</li>").replace(/\n\n+/g, "</p><p>").replace(/\n/g, "<br/>");
  return `<p>${s}</p>`;
}
function Dots({ color }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { display: "inline-flex", gap: 4, alignItems: "center", padding: "4px 2px" }, children: [0, 1, 2].map((i) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { width: 7, height: 7, borderRadius: "50%", background: color, display: "inline-block", animation: "sa-bounce 1.3s infinite", animationDelay: `${i * 0.18}s` } }, i)) });
}
function CopyBtn({ text }) {
  const [ok, setOk] = (0, import_react3.useState)(false);
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { className: "sa-act", onClick: () => {
    navigator.clipboard?.writeText(text).then(() => {
      setOk(true);
      setTimeout(() => setOk(false), 1600);
    });
  }, style: { background: "none", border: "none", cursor: "pointer", padding: "3px 7px", borderRadius: 5, fontSize: 11, color: "#94a3b8", opacity: 0.65, transition: "all .15s", display: "flex", alignItems: "center", gap: 3 }, children: ok ? "\u2713 Copied" : "\u2398 Copy" });
}
function Bubble({ role, content, streaming, accent, time, idx, reactions, onReact, onRetry, chartData, hasTable, isPinned, onPin, onFollowUp }) {
  const isUser = role === "user";
  const t = time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const cur = reactions[idx];
  const csv = hasTable ? mdTableToCSV(content) : null;
  const checklist = !isUser ? renderChecklist(content) : null;
  const followUps = !isUser && !streaming && content ? getSuggestions(content) : [];
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sa-msg", style: { display: "flex", flexDirection: "column", alignItems: isUser ? "flex-end" : "flex-start", gap: 4, maxWidth: "90%", alignSelf: isUser ? "flex-end" : "flex-start" }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", alignItems: "center", gap: 6, flexDirection: isUser ? "row-reverse" : "row" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { width: 26, height: 26, borderRadius: "50%", flexShrink: 0, background: isUser ? `linear-gradient(135deg,${accent},${adj(accent, -25)})` : "linear-gradient(135deg,#6366f1,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "white", fontWeight: 700 }, children: isUser ? "U" : "\u2726" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 11.5, fontWeight: 600, color: isUser ? "#475569" : "#6366f1" }, children: isUser ? "You" : "SyncAgent" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 10, color: "#cbd5e1" }, children: t }),
      isPinned && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 10, color: "#f59e0b" }, children: "\u{1F4CC}" })
    ] }),
    checklist && checklist.total > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { paddingLeft: 32, width: "calc(100% - 32px)" }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { flex: 1, height: 4, background: "#e2e8f0", borderRadius: 2, overflow: "hidden" }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { height: "100%", background: accent, borderRadius: 2, width: `${checklist.done / checklist.total * 100}%`, transition: "width .3s" } }) }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { style: { fontSize: 11, color: "#64748b", fontWeight: 600, flexShrink: 0 }, children: [
        checklist.done,
        "/",
        checklist.total
      ] })
    ] }) }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { padding: isUser ? "10px 14px" : "12px 16px", borderRadius: isUser ? "18px 4px 18px 18px" : "4px 18px 18px 18px", background: isUser ? `linear-gradient(135deg,${accent},${adj(accent, -20)})` : "#ffffff", color: isUser ? "white" : "#1e293b", fontSize: 13.5, lineHeight: 1.65, wordBreak: "break-word", border: isUser ? "none" : "1px solid #e8edf3", boxShadow: isUser ? `0 4px 16px ${accent}33` : "0 2px 12px rgba(0,0,0,0.07)", maxWidth: "100%" }, children: [
      streaming && !content ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Dots, { color: accent }) : isUser ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { whiteSpace: "pre-wrap" }, children: content }) : checklist ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { dangerouslySetInnerHTML: { __html: checklist.html } }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sa-md", dangerouslySetInnerHTML: { __html: md(content) } }),
      streaming && content && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sa-cursor", style: { color: accent } })
    ] }),
    !isUser && !streaming && chartData && chartData.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { paddingLeft: 32, width: "calc(100% - 32px)" }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(BarChart, { data: chartData, accent }) }),
    !isUser && content && !streaming && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { paddingLeft: 32, display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(CopyBtn, { text: content }),
      csv && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { className: "sa-act", onClick: () => downloadCSV(csv), style: { background: "none", border: "none", cursor: "pointer", padding: "3px 7px", borderRadius: 5, fontSize: 11, color: "#94a3b8", opacity: 0.65, transition: "all .15s", display: "flex", alignItems: "center", gap: 3 }, children: "\u2B07 CSV" }),
      onPin && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { className: "sa-act", onClick: () => onPin(idx), title: isPinned ? "Unpin" : "Pin", style: { background: "none", border: "none", cursor: "pointer", padding: "3px 7px", borderRadius: 5, fontSize: 11, color: isPinned ? "#f59e0b" : "#94a3b8", opacity: 0.65, transition: "all .15s" }, children: isPinned ? "\u{1F4CC}" : "\u{1F4CD}" }),
      ["up", "down"].map((r) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { className: "sa-react", onClick: () => onReact(idx, r), style: { background: cur === r ? r === "up" ? `${accent}18` : "#fef2f2" : "none", border: cur === r ? `1px solid ${r === "up" ? accent + "44" : "#fecaca"}` : "none", cursor: "pointer", padding: "3px 6px", borderRadius: 5, fontSize: 13, transition: "all .15s", opacity: cur && cur !== r ? 0.3 : 0.7 }, children: r === "up" ? "\u{1F44D}" : "\u{1F44E}" }, r)),
      onRetry && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { className: "sa-act", onClick: onRetry, style: { background: "none", border: "none", cursor: "pointer", padding: "3px 7px", borderRadius: 5, fontSize: 11, color: "#94a3b8", opacity: 0.65, transition: "all .15s", display: "flex", alignItems: "center", gap: 3 }, children: "\u21BA Retry" })
    ] }),
    !isUser && !streaming && followUps.length > 0 && onFollowUp && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { paddingLeft: 32, display: "flex", gap: 5, flexWrap: "wrap", marginTop: 2 }, children: followUps.map((s) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => onFollowUp(s), style: { padding: "4px 10px", borderRadius: 16, fontSize: 11, cursor: "pointer", border: `1px solid ${accent}33`, background: `${accent}08`, color: accent, fontWeight: 500, transition: "all .15s" }, children: s }, s)) })
  ] });
}
function Chips({ items, onPick, accent, onPin, pinned }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { display: "flex", flexWrap: "wrap", gap: 6, padding: "0 14px 10px" }, children: items.map((s) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", alignItems: "center" }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { className: "sa-chip", onClick: () => onPick(s), style: { padding: "5px 10px 5px 13px", borderRadius: onPin ? "20px 0 0 20px" : "20px", fontSize: 12, cursor: "pointer", border: `1px solid ${accent}33`, borderRight: onPin ? "none" : "", background: `${accent}0a`, color: accent, fontWeight: 500, transition: "all .15s", whiteSpace: "nowrap" }, children: s }),
    onPin && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => onPin(s), style: { padding: "5px 7px", borderRadius: "0 20px 20px 0", fontSize: 10, cursor: "pointer", border: `1px solid ${accent}33`, borderLeft: "none", background: pinned?.includes(s) ? `${accent}18` : `${accent}0a`, color: accent, transition: "all .15s" }, children: pinned?.includes(s) ? "\u{1F4CC}" : "\u{1F4CD}" })
  ] }, s)) });
}
function HistorySidebar({ accent, onLoad, onClose }) {
  const [convs, setConvs] = (0, import_react3.useState)([]);
  const [search, setSearch] = (0, import_react3.useState)("");
  (0, import_react3.useEffect)(() => {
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
  const [open, setOpen] = (0, import_react3.useState)(defaultOpen);
  const [input, setInput] = (0, import_react3.useState)("");
  const [ts, setTs] = (0, import_react3.useState)([]);
  const [reactions, setReactions] = (0, import_react3.useState)({});
  const [panelH, setPanelH] = (0, import_react3.useState)(600);
  const [maximized, setMaximized] = (0, import_react3.useState)(false);
  const [lastUserMsg, setLastUserMsg] = (0, import_react3.useState)("");
  const [pinnedQueries, setPinnedQueries] = (0, import_react3.useState)(() => persistKey ? LS.load(`pins_${persistKey}`) || [] : []);
  const [pinnedMsgs, setPinnedMsgs] = (0, import_react3.useState)([]);
  const [historyIdx, setHistoryIdx] = (0, import_react3.useState)(-1);
  const [chartDataMap, setChartDataMap] = (0, import_react3.useState)({});
  const [showSlash, setShowSlash] = (0, import_react3.useState)(false);
  const [slashQuery, setSlashQuery] = (0, import_react3.useState)("");
  const [showHistory, setShowHistory] = (0, import_react3.useState)(false);
  const [showPinned, setShowPinned] = (0, import_react3.useState)(false);
  const [contextWarning, setContextWarning] = (0, import_react3.useState)(false);
  const endRef = (0, import_react3.useRef)(null);
  const inputRef = (0, import_react3.useRef)(null);
  const PKEY = persistKey || "default";
  (0, import_react3.useEffect)(() => {
    if (messages.length > ts.length) {
      setTs((prev) => {
        const n = [...prev];
        while (n.length < messages.length) n.push(/* @__PURE__ */ new Date());
        return n;
      });
    }
  }, [messages.length]);
  (0, import_react3.useEffect)(() => {
    if (!persistKey || messages.length === 0) return;
    LS.save(`chat_${PKEY}`, { messages, ts: ts.map((t) => t?.toISOString() ?? null) });
  }, [messages, ts, persistKey]);
  (0, import_react3.useEffect)(() => {
    if (!isLoading && messages.length >= 2) {
      const id = persistKey || "default";
      const title2 = messages[0]?.content?.slice(0, 50) || "Conversation";
      LS.save(`hist_${id}`, { id, title: title2, messages, savedAt: (/* @__PURE__ */ new Date()).toISOString() });
    }
  }, [isLoading, messages, persistKey]);
  (0, import_react3.useEffect)(() => {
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
  (0, import_react3.useEffect)(() => {
    if (contextAlert === "warning" || contextAlert === "force_compact") setContextWarning(true);
    else setContextWarning(false);
  }, [contextAlert]);
  (0, import_react3.useEffect)(() => {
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
  (0, import_react3.useEffect)(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);
  (0, import_react3.useEffect)(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 120);
  }, [open]);
  const send = (0, import_react3.useCallback)((text) => {
    const t = (text || input).trim();
    if (!t || isLoading) return;
    setLastUserMsg(t);
    setHistoryIdx(-1);
    setInput("");
    setShowSlash(false);
    setSlashQuery("");
    sendMessage(t);
  }, [input, isLoading, sendMessage]);
  const selectSlash = (0, import_react3.useCallback)((cmd) => {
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
  const handleReact = (0, import_react3.useCallback)((idx, r) => {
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
  const newConversation = (0, import_react3.useCallback)(() => {
    if (persistKey) LS.del(`chat_${PKEY}`);
    setTs([]);
    setReactions({});
    setLastUserMsg("");
    setHistoryIdx(-1);
    setChartDataMap({});
    setPinnedMsgs([]);
    reset();
  }, [reset, persistKey]);
  const onResizeStart = (0, import_react3.useCallback)((e) => {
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
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { padding: "11px 16px", background: `linear-gradient(135deg,${accentColor},${adj(accentColor, -28)})`, display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0, boxShadow: "0 2px 12px rgba(0,0,0,.12)" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", alignItems: "center", gap: 10 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { width: 36, height: 36, borderRadius: "50%", background: "rgba(255,255,255,.18)", backdropFilter: "blur(8px)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17 }, children: "\u2726" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { color: "white", fontWeight: 700, fontSize: 14, lineHeight: 1.2, letterSpacing: "-0.01em" }, children: title }),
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
    contextWarning && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { padding: "7px 14px", background: "#fffbeb", borderBottom: "1px solid #fde68a", display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { fontSize: 12, color: "#92400e", flex: 1 }, children: "\u26A0\uFE0F Conversation is getting long \u2014 responses may slow down." }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => {
        compactHistory();
        setContextWarning(false);
      }, style: { padding: "3px 10px", borderRadius: 6, border: "1px solid #fde68a", background: "white", color: "#92400e", cursor: "pointer", fontSize: 11, fontWeight: 600, flexShrink: 0 }, children: "Compact History" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sa-scroll", style: { flex: 1, overflowY: "auto", padding: "16px 14px 8px", display: "flex", flexDirection: "column", gap: 16, background: "#f8fafc" }, children: [
      noMsgs && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "32px 20px", textAlign: "center" }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { width: 56, height: 56, borderRadius: "50%", marginBottom: 14, background: `linear-gradient(135deg,${accentColor}18,${accentColor}35)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }, children: "\u2726" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: { fontSize: 14, color: "#64748b", lineHeight: 1.65, maxWidth: 260, margin: 0 }, children: welcomeMessage })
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
      error && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { padding: "10px 14px", borderRadius: 10, fontSize: 13, background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca", alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 8 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "14", height: "14", viewBox: "0 0 24 24", fill: "currentColor", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: error.message }),
        lastUserMsg && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { onClick: () => send(lastUserMsg), style: { marginLeft: 4, padding: "3px 10px", borderRadius: 6, border: "1px solid #fecaca", background: "white", color: "#dc2626", cursor: "pointer", fontSize: 11, fontWeight: 600 }, children: "\u21BA Retry" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { ref: endRef })
    ] }),
    allChips.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Chips, { items: allChips, onPick: (s) => {
      setInput(s);
      inputRef.current?.focus();
    }, accent: accentColor, onPin: togglePin, pinned: pinnedQueries }),
    isLoading && status && status.step !== "done" && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { padding: "7px 14px", borderTop: "1px solid #f0f4f8", background: "#fafbfc", display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { display: "flex", gap: 3 }, children: [0, 1, 2].map((i) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { width: 5, height: 5, borderRadius: "50%", background: accentColor, animation: "sa-bounce 1.2s infinite", animationDelay: `${i * 0.15}s` } }, i)) }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { style: { fontSize: 11.5, color: "#64748b", fontWeight: 500 }, children: [
        status.step === "connecting" && "\u{1F50C} ",
        status.step === "schema" && "\u{1F4CB} ",
        status.step === "thinking" && "\u{1F9E0} ",
        status.step === "querying" && "\u{1F50D} ",
        status.step === "writing" && "\u270F\uFE0F ",
        status.label
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { padding: "10px 12px 12px", borderTop: "1px solid #e8edf3", background: "#ffffff", flexShrink: 0 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { position: "relative" }, children: [
        showSlash && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(SlashMenu, { query: slashQuery, onSelect: selectSlash, accent: accentColor }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", gap: 8, alignItems: "flex-end", background: "#f1f5f9", borderRadius: 14, border: "1.5px solid #e2e8f0", padding: "8px 8px 8px 14px", transition: "border-color .15s,box-shadow .15s" }, children: [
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
                  p.style.boxShadow = `0 0 0 3px ${accentColor}1a`;
                }
              },
              onBlur: (e) => {
                const p = e.target.parentElement;
                if (p) {
                  p.style.borderColor = "#e2e8f0";
                  p.style.boxShadow = "none";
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
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { className: "sa-send", onClick: () => send(), disabled: isLoading || !input.trim(), style: { width: 36, height: 36, borderRadius: 10, border: "none", background: input.trim() && !isLoading ? `linear-gradient(135deg,${accentColor},${adj(accentColor, -20)})` : "#e2e8f0", color: input.trim() && !isLoading ? "white" : "#94a3b8", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", transition: "all .15s", flexShrink: 0, boxShadow: input.trim() && !isLoading ? `0 3px 12px ${accentColor}44` : "none" }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "15", height: "15", viewBox: "0 0 24 24", fill: "currentColor", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" }) }) })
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
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("button", { className: "sa-fab", onClick: () => setOpen((o) => !o), style: { position: "fixed", bottom: 16, zIndex: 99999, ...left ? { left: 16 } : { right: 16 }, width: 58, height: 58, borderRadius: "50%", border: "none", background: `linear-gradient(135deg,${accentColor},${adj(accentColor, -28)})`, cursor: "pointer", boxShadow: `0 6px 24px ${accentColor}55,0 2px 8px rgba(0,0,0,.18)`, display: "flex", alignItems: "center", justifyContent: "center", transition: "transform .2s,box-shadow .2s" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { transition: "transform .3s cubic-bezier(.16,1,.3,1),opacity .2s", transform: open ? "rotate(90deg) scale(.9)" : "rotate(0) scale(1)", opacity: open ? 0.85 : 1, display: "flex" }, children: open ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "22", height: "22", viewBox: "0 0 24 24", fill: "white", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" }) }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "24", height: "24", viewBox: "0 0 24 24", fill: "white", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z" }) }) }),
      !open && messages.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { position: "absolute", top: 3, right: 3, width: 13, height: 13, borderRadius: "50%", background: "#ef4444", border: "2.5px solid white", animation: "sa-pulse 2s infinite" } })
    ] })
  ] });
}
function SyncAgentChat({ config, ...props }) {
  if (config) return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(SyncAgentProvider, { config, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ChatInner, { ...props }) });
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
