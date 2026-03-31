"use client";
import {
  useState, useRef, useEffect, useCallback,
  type CSSProperties, type KeyboardEvent,
} from "react";
import { type SyncAgentConfig } from "@syncagent/js";
import { SyncAgentProvider } from "./provider";
import { useSyncAgent } from "./use-sync-agent";

export interface SyncAgentChatProps {
  config?: SyncAgentConfig;
  mode?: "floating" | "inline";
  position?: "bottom-right" | "bottom-left";
  defaultOpen?: boolean;
  title?: string;
  subtitle?: string;
  placeholder?: string;
  welcomeMessage?: string;
  accentColor?: string;
  className?: string;
  style?: CSSProperties;
  suggestions?: string[];
}

// ─── CSS injected once ────────────────────────────────────────────────────────
const GLOBAL_CSS = (accent: string) => `
  @keyframes sa-bounce { 0%,80%,100%{transform:translateY(0);opacity:.35} 40%{transform:translateY(-5px);opacity:1} }
  @keyframes sa-fadein { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
  @keyframes sa-cursor { 0%,100%{opacity:1} 50%{opacity:0} }
  @keyframes sa-pulse  { 0%,100%{opacity:.6} 50%{opacity:1} }
  .sa-msg  { animation: sa-fadein .22s cubic-bezier(.16,1,.3,1) }
  .sa-fab  { transition: transform .2s, box-shadow .2s }
  .sa-fab:hover { transform: scale(1.08) }
  .sa-fab:active { transform: scale(.96) }
  .sa-chip:hover { background: ${accent}22 !important; border-color: ${accent}88 !important }
  .sa-send:hover:not(:disabled) { filter: brightness(1.1); transform: scale(1.05) }
  .sa-send:active:not(:disabled) { transform: scale(.96) }
  .sa-send:disabled { opacity: .4; cursor: not-allowed }
  .sa-copy:hover { opacity: 1 !important; background: rgba(0,0,0,.06) !important }
  .sa-scroll::-webkit-scrollbar { width: 4px }
  .sa-scroll::-webkit-scrollbar-track { background: transparent }
  .sa-scroll::-webkit-scrollbar-thumb { background: rgba(0,0,0,.12); border-radius: 4px }
  .sa-cursor { display:inline-block; width:2px; height:1em; background:currentColor; margin-left:1px; vertical-align:text-bottom; animation: sa-cursor .7s infinite }
  .sa-md table { width:100%; border-collapse:collapse; font-size:12.5px; margin:10px 0 }
  .sa-md th { padding:7px 10px; text-align:left; font-weight:600; background:rgba(0,0,0,.04); border-bottom:2px solid rgba(0,0,0,.1); white-space:nowrap }
  .sa-md td { padding:6px 10px; border-bottom:1px solid rgba(0,0,0,.06); vertical-align:top }
  .sa-md tr:last-child td { border-bottom:none }
  .sa-md tr:hover td { background:rgba(0,0,0,.02) }
  .sa-md pre { background:#0f1117; color:#e2e8f0; padding:14px 16px; border-radius:10px; overflow-x:auto; font-size:12px; line-height:1.7; margin:10px 0; font-family:'Fira Code','Cascadia Code','JetBrains Mono',monospace; border:1px solid rgba(255,255,255,.06) }
  .sa-md code { background:rgba(0,0,0,.07); padding:2px 6px; border-radius:4px; font-size:12px; font-family:monospace; color:#1e293b }
  .sa-md pre code { background:none; padding:0; color:inherit; font-size:inherit }
  .sa-md ul,.sa-md ol { margin:6px 0; padding-left:20px }
  .sa-md li { margin:3px 0; line-height:1.6 }
  .sa-md h1 { font-size:16px; font-weight:700; margin:14px 0 6px; color:#0f172a }
  .sa-md h2 { font-size:14px; font-weight:700; margin:12px 0 5px; color:#0f172a }
  .sa-md h3 { font-size:13px; font-weight:600; margin:10px 0 4px; color:#1e293b }
  .sa-md p  { margin:4px 0; line-height:1.65 }
  .sa-md strong { font-weight:600; color:#0f172a }
  .sa-md em { font-style:italic; color:#475569 }
  .sa-md blockquote { border-left:3px solid rgba(0,0,0,.15); padding:4px 12px; margin:8px 0; color:#64748b; font-style:italic }
  .sa-md hr { border:none; border-top:1px solid rgba(0,0,0,.1); margin:12px 0 }
  .sa-md a { color:${accent}; text-decoration:underline }
  @media (max-width:480px) {
    .sa-panel-float { width:calc(100vw - 24px) !important; right:12px !important; left:12px !important; bottom:76px !important }
    .sa-panel { border-radius:14px !important; height:calc(100vh - 100px) !important; max-height:none !important }
  }
`;

// ─── Markdown renderer ────────────────────────────────────────────────────────
function md(text: string): string {
  let s = text
    // escape HTML first
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    // fenced code blocks
    .replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) =>
      `<pre><code class="lang-${lang}">${code.trimEnd()}</code></pre>`)
    // inline code
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    // headers
    .replace(/^### (.+)$/gm, "<h3>$1</h3>")
    .replace(/^## (.+)$/gm,  "<h2>$1</h2>")
    .replace(/^# (.+)$/gm,   "<h1>$1</h1>")
    // bold + italic
    .replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    // blockquote
    .replace(/^> (.+)$/gm, "<blockquote>$1</blockquote>")
    // hr
    .replace(/^---$/gm, "<hr/>")
    // tables
    .replace(/\|(.+)\|\r?\n\|[-| :]+\|\r?\n((?:\|.+\|\r?\n?)+)/g, (_, hdr, body) => {
      const ths = hdr.split("|").filter((c: string) => c.trim())
        .map((c: string) => `<th>${c.trim()}</th>`).join("");
      const trs = body.trim().split("\n").map((row: string) => {
        const tds = row.split("|").filter((c: string) => c.trim())
          .map((c: string) => `<td>${c.trim()}</td>`).join("");
        return `<tr>${tds}</tr>`;
      }).join("");
      return `<div style="overflow-x:auto"><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
    })
    // unordered lists
    .replace(/^[-*+] (.+)$/gm, "<li>$1</li>")
    .replace(/(<li>[\s\S]*?<\/li>\n?)+/g, m => `<ul>${m}</ul>`)
    // ordered lists
    .replace(/^\d+\. (.+)$/gm, "<li>$1</li>")
    // paragraphs / line breaks
    .replace(/\n\n+/g, "</p><p>")
    .replace(/\n/g, "<br/>");
  return `<p>${s}</p>`;
}

// ─── Typing indicator ─────────────────────────────────────────────────────────
function Dots({ color }: { color: string }) {
  return (
    <span style={{ display:"inline-flex", gap:4, alignItems:"center", padding:"4px 2px" }}>
      {[0,1,2].map(i => (
        <span key={i} style={{
          width:7, height:7, borderRadius:"50%", background:color,
          display:"inline-block",
          animation:"sa-bounce 1.3s infinite",
          animationDelay:`${i*0.18}s`,
        }}/>
      ))}
    </span>
  );
}

// ─── Copy button ──────────────────────────────────────────────────────────────
function Copy({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button className="sa-copy" onClick={() => {
      navigator.clipboard?.writeText(text).then(() => { setOk(true); setTimeout(()=>setOk(false),1600); });
    }} title="Copy response" style={{
      background:"none", border:"none", cursor:"pointer",
      padding:"3px 7px", borderRadius:5, fontSize:11,
      color:"#94a3b8", opacity:.65, transition:"all .15s",
      display:"flex", alignItems:"center", gap:3,
    }}>
      {ok
        ? <><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg> Copied</>
        : <><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg> Copy</>
      }
    </button>
  );
}

// ─── Message bubble ───────────────────────────────────────────────────────────
function Bubble({ role, content, streaming, accent, time }: {
  role: "user"|"assistant"; content: string;
  streaming?: boolean; accent: string; time: Date;
}) {
  const isUser = role === "user";
  const t = time.toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" });

  return (
    <div className="sa-msg" style={{
      display:"flex", flexDirection:"column",
      alignItems: isUser ? "flex-end" : "flex-start",
      gap:4, maxWidth:"90%",
      alignSelf: isUser ? "flex-end" : "flex-start",
    }}>
      {/* Row: avatar + name + time */}
      <div style={{
        display:"flex", alignItems:"center", gap:6,
        flexDirection: isUser ? "row-reverse" : "row",
      }}>
        <div style={{
          width:26, height:26, borderRadius:"50%", flexShrink:0,
          background: isUser
            ? `linear-gradient(135deg,${accent},${adj(accent,-25)})`
            : "linear-gradient(135deg,#6366f1,#8b5cf6)",
          display:"flex", alignItems:"center", justifyContent:"center",
          fontSize:11, color:"white", fontWeight:700,
          boxShadow: isUser ? `0 2px 8px ${accent}44` : "0 2px 8px #6366f144",
        }}>
          {isUser ? "U" : "✦"}
        </div>
        <span style={{ fontSize:11.5, fontWeight:600, color: isUser ? "#475569" : "#6366f1" }}>
          {isUser ? "You" : "SyncAgent"}
        </span>
        <span style={{ fontSize:10, color:"#cbd5e1" }}>{t}</span>
      </div>

      {/* Bubble */}
      <div style={{
        padding: isUser ? "10px 14px" : "12px 16px",
        borderRadius: isUser ? "18px 4px 18px 18px" : "4px 18px 18px 18px",
        background: isUser
          ? `linear-gradient(135deg,${accent},${adj(accent,-20)})`
          : "#ffffff",
        color: isUser ? "white" : "#1e293b",
        fontSize:13.5, lineHeight:1.65,
        wordBreak:"break-word" as const,
        border: isUser ? "none" : "1px solid #e8edf3",
        boxShadow: isUser
          ? `0 4px 16px ${accent}33`
          : "0 2px 12px rgba(0,0,0,0.07)",
        maxWidth:"100%",
      }}>
        {streaming && !content
          ? <Dots color={accent}/>
          : isUser
            ? <span style={{ whiteSpace:"pre-wrap" }}>{content}</span>
            : <div className="sa-md" dangerouslySetInnerHTML={{ __html: md(content) }}/>
        }
        {streaming && content && (
          <span className="sa-cursor" style={{ color: accent }}/>
        )}
      </div>

      {/* Actions row for AI */}
      {!isUser && content && !streaming && (
        <div style={{ paddingLeft:32, display:"flex", gap:2 }}>
          <Copy text={content}/>
        </div>
      )}
    </div>
  );
}

// ─── Suggestion chips ─────────────────────────────────────────────────────────
function Chips({ items, onPick, accent }: {
  items: string[]; onPick:(s:string)=>void; accent:string;
}) {
  return (
    <div style={{ display:"flex", flexWrap:"wrap", gap:6, padding:"0 14px 10px" }}>
      {items.map(s => (
        <button key={s} className="sa-chip" onClick={()=>onPick(s)} style={{
          padding:"5px 13px", borderRadius:20, fontSize:12, cursor:"pointer",
          border:`1px solid ${accent}33`, background:`${accent}0a`,
          color:accent, fontWeight:500, transition:"all .15s",
          whiteSpace:"nowrap" as const,
        }}>{s}</button>
      ))}
    </div>
  );
}

// ─── Main inner component ─────────────────────────────────────────────────────
function ChatInner({
  mode = "floating",
  position = "bottom-right",
  defaultOpen = false,
  title = "SyncAgent",
  subtitle = "AI Database Assistant",
  placeholder = "Ask anything about your data...",
  welcomeMessage = "Hi! I can query, analyze, and manage your database using natural language.",
  accentColor = "#10b981",
  className, style: customStyle,
  suggestions = ["Show all records", "Count total entries", "Show recent activity"],
}: Omit<SyncAgentChatProps,"config">) {
  const { messages, isLoading, error, status, sendMessage, stop, reset } = useSyncAgent();
  const [open, setOpen] = useState(defaultOpen);
  const [input, setInput] = useState("");
  const [ts] = useState<Map<number,Date>>(()=>new Map());
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const prevLen = useRef(0);

  // stamp new messages
  if (messages.length > prevLen.current) {
    for (let i = prevLen.current; i < messages.length; i++)
      if (!ts.has(i)) ts.set(i, new Date());
    prevLen.current = messages.length;
  }

  useEffect(() => { endRef.current?.scrollIntoView({ behavior:"smooth" }); }, [messages, isLoading]);
  useEffect(() => { if (open) setTimeout(()=>inputRef.current?.focus(), 120); }, [open]);

  const send = useCallback(() => {
    const t = input.trim(); if (!t || isLoading) return;
    setInput(""); sendMessage(t);
  }, [input, isLoading, sendMessage]);

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  };

  const noMsgs = messages.length === 0;

  // ── Panel ──────────────────────────────────────────────────────────────────
  const panel = (
    <div className={`sa-panel ${className||""}`} style={{
      height: mode==="inline" ? "100%" : 600,
      maxHeight: mode==="inline" ? "none" : "calc(100vh - 110px)",
      background:"#f8fafc",
      borderRadius: mode==="inline" ? 14 : 20,
      boxShadow: mode==="inline"
        ? "0 2px 20px rgba(0,0,0,.08)"
        : "0 24px 64px rgba(0,0,0,.18), 0 4px 24px rgba(0,0,0,.08)",
      display:"flex", flexDirection:"column", overflow:"hidden",
      fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
      border:"1px solid rgba(0,0,0,.07)",
      ...customStyle,
    }}>
      <style>{GLOBAL_CSS(accentColor)}</style>

      {/* ── Header ── */}
      <div style={{
        padding:"13px 16px",
        background:`linear-gradient(135deg,${accentColor},${adj(accentColor,-28)})`,
        display:"flex", alignItems:"center", justifyContent:"space-between",
        flexShrink:0,
        boxShadow:"0 2px 12px rgba(0,0,0,.12)",
      }}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <div style={{
            width:36, height:36, borderRadius:"50%",
            background:"rgba(255,255,255,.18)",
            backdropFilter:"blur(8px)",
            display:"flex", alignItems:"center", justifyContent:"center",
            fontSize:17, boxShadow:"0 2px 8px rgba(0,0,0,.15)",
          }}>✦</div>
          <div>
            <div style={{ color:"white", fontWeight:700, fontSize:14, lineHeight:1.2, letterSpacing:"-0.01em" }}>{title}</div>
            <div style={{ color:"rgba(255,255,255,.72)", fontSize:11, marginTop:1 }}>
              {isLoading
                ? <span style={{ animation:"sa-pulse 1.2s infinite" }}>● {status?.label || "Thinking..."}</span>
                : subtitle}
            </div>
          </div>
        </div>
        <div style={{ display:"flex", gap:4 }}>
          {messages.length > 0 && (
            <button onClick={reset} style={{
              background:"rgba(255,255,255,.15)", border:"none", color:"white",
              cursor:"pointer", borderRadius:7, padding:"4px 9px", fontSize:11,
              fontWeight:500, backdropFilter:"blur(4px)",
            }}>Clear</button>
          )}
          {mode==="floating" && (
            <button onClick={()=>setOpen(false)} style={{
              background:"rgba(255,255,255,.15)", border:"none", color:"white",
              cursor:"pointer", borderRadius:7, padding:"4px 9px", fontSize:18,
              lineHeight:1, backdropFilter:"blur(4px)",
            }}>×</button>
          )}
        </div>
      </div>

      {/* ── Messages ── */}
      <div className="sa-scroll" style={{
        flex:1, overflowY:"auto",
        padding:"16px 14px 8px",
        display:"flex", flexDirection:"column", gap:16,
        background:"#f8fafc",
      }}>
        {noMsgs && (
          <div style={{
            flex:1, display:"flex", flexDirection:"column",
            alignItems:"center", justifyContent:"center",
            padding:"32px 20px", textAlign:"center",
          }}>
            <div style={{
              width:56, height:56, borderRadius:"50%", marginBottom:14,
              background:`linear-gradient(135deg,${accentColor}18,${accentColor}35)`,
              display:"flex", alignItems:"center", justifyContent:"center",
              fontSize:24, boxShadow:`0 4px 20px ${accentColor}22`,
            }}>✦</div>
            <p style={{ fontSize:14, color:"#64748b", lineHeight:1.65, maxWidth:260, margin:0 }}>
              {welcomeMessage}
            </p>
          </div>
        )}

        {messages.map((msg, i) => (
          <Bubble
            key={i}
            role={msg.role}
            content={msg.content}
            streaming={isLoading && i===messages.length-1 && msg.role==="assistant"}
            accent={accentColor}
            time={ts.get(i) ?? new Date()}
          />
        ))}

        {error && (
          <div style={{
            padding:"10px 14px", borderRadius:10, fontSize:13,
            background:"#fef2f2", color:"#dc2626",
            border:"1px solid #fecaca", alignSelf:"flex-start",
            display:"flex", alignItems:"center", gap:6,
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>
            {error.message}
          </div>
        )}
        <div ref={endRef}/>
      </div>

      {/* ── Suggestions ── */}
      {noMsgs && suggestions.length > 0 && (
        <Chips items={suggestions} onPick={s=>{setInput(s);inputRef.current?.focus();}} accent={accentColor}/>
      )}

      {/* ── Status bar ── */}
      {isLoading && status && status.step !== "done" && (
        <div style={{
          padding:"7px 14px",
          borderTop:"1px solid #f0f4f8",
          background:"#fafbfc",
          display:"flex", alignItems:"center", gap:8,
          flexShrink:0,
        }}>
          <div style={{ display:"flex", gap:3 }}>
            {[0,1,2].map(i=>(
              <div key={i} style={{
                width:5, height:5, borderRadius:"50%",
                background: accentColor,
                animation:"sa-bounce 1.2s infinite",
                animationDelay:`${i*0.15}s`,
              }}/>
            ))}
          </div>
          <span style={{ fontSize:11.5, color:"#64748b", fontWeight:500 }}>
            {status.step === "connecting" && "🔌 "}
            {status.step === "schema"     && "📋 "}
            {status.step === "thinking"   && "🧠 "}
            {status.step === "querying"   && "🔍 "}
            {status.step === "writing"    && "✏️ "}
            {status.label}
          </span>
        </div>
      )}

      {/* ── Input ── */}
      <div style={{
        padding:"10px 12px 12px",
        borderTop:"1px solid #e8edf3",
        background:"#ffffff",
        flexShrink:0,
      }}>
        <div style={{
          display:"flex", gap:8, alignItems:"flex-end",
          background:"#f1f5f9", borderRadius:14,
          border:"1.5px solid #e2e8f0",
          padding:"8px 8px 8px 14px",
          transition:"border-color .15s, box-shadow .15s",
        }}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={e=>{
              setInput(e.target.value);
              e.target.style.height="auto";
              e.target.style.height=Math.min(e.target.scrollHeight,130)+"px";
            }}
            onKeyDown={onKey}
            onFocus={e=>{
              const p=e.target.parentElement;
              if(p){p.style.borderColor=accentColor;p.style.boxShadow=`0 0 0 3px ${accentColor}1a`;}
            }}
            onBlur={e=>{
              const p=e.target.parentElement;
              if(p){p.style.borderColor="#e2e8f0";p.style.boxShadow="none";}
            }}
            placeholder={placeholder}
            disabled={isLoading}
            rows={1}
            style={{
              flex:1, background:"none", border:"none", resize:"none",
              fontSize:13.5, lineHeight:1.55, color:"#1e293b",
              fontFamily:"inherit", padding:0, maxHeight:130,
              outline:"none",
            }}
          />
          <div style={{ display:"flex", gap:5, alignItems:"flex-end", flexShrink:0 }}>
            {isLoading && (
              <button onClick={stop} style={{
                background:"#fef2f2", border:"1px solid #fecaca", color:"#dc2626",
                borderRadius:9, padding:"6px 11px", cursor:"pointer",
                fontSize:11.5, fontWeight:600, display:"flex", alignItems:"center", gap:4,
              }}>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16"/></svg>
                Stop
              </button>
            )}
            <button className="sa-send" onClick={send} disabled={isLoading||!input.trim()} style={{
              width:36, height:36, borderRadius:10, border:"none",
              background: input.trim()&&!isLoading ? `linear-gradient(135deg,${accentColor},${adj(accentColor,-20)})` : "#e2e8f0",
              color: input.trim()&&!isLoading ? "white" : "#94a3b8",
              cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center",
              transition:"all .15s", flexShrink:0,
              boxShadow: input.trim()&&!isLoading ? `0 3px 12px ${accentColor}44` : "none",
            }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
              </svg>
            </button>
          </div>
        </div>
        <div style={{ textAlign:"center", marginTop:7, fontSize:10, color:"#c4cdd8", letterSpacing:".01em" }}>
          Powered by <span style={{ color:accentColor, fontWeight:600 }}>SyncAgent</span>
          <span style={{ margin:"0 5px", opacity:.5 }}>·</span>
          Enter to send · Shift+Enter for new line
        </div>
      </div>
    </div>
  );

  if (mode==="inline") return panel;

  const left = position==="bottom-left";
  return (
    <>
      {/* Floating panel */}
      <div className="sa-panel-float" style={{
        position:"fixed", bottom:84, zIndex:99998,
        ...(left ? {left:16} : {right:16}),
        width:430, maxWidth:"calc(100vw - 32px)",
        transition:"opacity .28s cubic-bezier(.16,1,.3,1), transform .28s cubic-bezier(.16,1,.3,1)",
        opacity: open ? 1 : 0,
        transform: open ? "translateY(0) scale(1)" : "translateY(20px) scale(.95)",
        pointerEvents: open ? "auto" : "none",
      }}>
        {panel}
      </div>

      {/* FAB */}
      <button className="sa-fab" onClick={()=>setOpen(o=>!o)} style={{
        position:"fixed", bottom:16, zIndex:99999,
        ...(left ? {left:16} : {right:16}),
        width:58, height:58, borderRadius:"50%", border:"none",
        background:`linear-gradient(135deg,${accentColor},${adj(accentColor,-28)})`,
        cursor:"pointer",
        boxShadow:`0 6px 24px ${accentColor}55, 0 2px 8px rgba(0,0,0,.18)`,
        display:"flex", alignItems:"center", justifyContent:"center",
      }}>
        <div style={{
          transition:"transform .3s cubic-bezier(.16,1,.3,1), opacity .2s",
          transform: open ? "rotate(90deg) scale(.9)" : "rotate(0) scale(1)",
          opacity: open ? .85 : 1,
          display:"flex",
        }}>
          {open
            ? <svg width="22" height="22" viewBox="0 0 24 24" fill="white"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
            : <svg width="24" height="24" viewBox="0 0 24 24" fill="white"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/></svg>
          }
        </div>
        {!open && messages.length > 0 && (
          <div style={{
            position:"absolute", top:3, right:3,
            width:13, height:13, borderRadius:"50%",
            background:"#ef4444", border:"2.5px solid white",
            animation:"sa-pulse 2s infinite",
          }}/>
        )}
      </button>
    </>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function adj(hex: string, amt: number): string {
  const n = parseInt(hex.replace("#",""),16);
  const r = Math.min(255,Math.max(0,((n>>16)&0xff)+amt));
  const g = Math.min(255,Math.max(0,((n>>8)&0xff)+amt));
  const b = Math.min(255,Math.max(0,(n&0xff)+amt));
  return `#${((r<<16)|(g<<8)|b).toString(16).padStart(6,"0")}`;
}

// ─── Export ───────────────────────────────────────────────────────────────────
export function SyncAgentChat({ config, ...props }: SyncAgentChatProps) {
  if (config) return <SyncAgentProvider config={config}><ChatInner {...props}/></SyncAgentProvider>;
  return <ChatInner {...props}/>;
}
