"use client";
import { useState, useRef, useEffect, useCallback, type CSSProperties, type KeyboardEvent } from "react";
import { type SyncAgentConfig, type ToolData } from "@syncagent/js";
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
  persistKey?: string;
  context?: Record<string, any>;
  onReaction?: (messageIndex: number, reaction: "up" | "down", content: string) => void;
  onData?: (data: ToolData) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const LS = {
  load: (k: string) => { try { const r = localStorage.getItem(`sa_${k}`); return r ? JSON.parse(r) : null; } catch { return null; } },
  save: (k: string, v: any) => { try { localStorage.setItem(`sa_${k}`, JSON.stringify(v)); } catch {} },
  del:  (k: string) => { try { localStorage.removeItem(`sa_${k}`); } catch {} },
};
function adj(hex: string, amt: number): string {
  const n = parseInt(hex.replace("#",""),16);
  const r = Math.min(255,Math.max(0,((n>>16)&0xff)+amt));
  const g = Math.min(255,Math.max(0,((n>>8)&0xff)+amt));
  const b = Math.min(255,Math.max(0,(n&0xff)+amt));
  return `#${((r<<16)|(g<<8)|b).toString(16).padStart(6,"0")}`;
}
function mdTableToCSV(text: string): string | null {
  const m = text.match(/\|(.+)\|\r?\n\|[-| :]+\|\r?\n((?:\|.+\|\r?\n?)+)/);
  if (!m) return null;
  const headers = m[1].split("|").map(c=>c.trim()).filter(Boolean);
  const rows = m[2].trim().split("\n").map(row=>row.split("|").map(c=>c.trim()).filter(Boolean));
  const esc = (v: string) => `"${v.replace(/"/g,'""')}"`;
  return [headers.map(esc).join(","), ...rows.map(r=>r.map(esc).join(","))].join("\n");
}
function downloadCSV(csv: string) {
  const blob = new Blob([csv],{type:"text/csv"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href=url; a.download="syncagent-export.csv"; a.click(); URL.revokeObjectURL(url);
}
function exportConversation(messages: any[], title: string) {
  const md = messages.map(m=>`**${m.role==="user"?"You":"SyncAgent"}:**\n${m.content}`).join("\n\n---\n\n");
  const blob = new Blob([`# ${title}\n\n${md}`],{type:"text/markdown"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href=url; a.download="conversation.md"; a.click(); URL.revokeObjectURL(url);
}
const CONTEXT_WARN = 60_000;
function estimateSize(messages: any[]): number { return messages.reduce((s,m)=>s+(m.content?.length||0),0); }
function compactMessages(messages: any[]): any[] {
  if (messages.length<=6) return messages;
  const recent = messages.slice(-6);
  const summary = messages.slice(0,-6).map(m=>`${m.role}: ${m.content.slice(0,200)}`).join("\n");
  return [{ role:"assistant", content:`📋 **Previous conversation summary:**\n${summary}` }, ...recent];
}
function detectChartData(data: ToolData): {label:string;value:number}[]|null {
  if (!data?.data?.length) return null;
  const rows=data.data; const keys=Object.keys(rows[0]);
  const lk=keys.find(k=>typeof rows[0][k]==="string"||k==="_id");
  const vk=keys.find(k=>typeof rows[0][k]==="number"&&k!==lk);
  if (!lk||!vk) return null;
  return rows.map(r=>({label:String(r[lk]??""),value:Number(r[vk]??0)}));
}
function getSuggestions(content: string): string[] {
  const c = content.toLowerCase();
  if (c.includes("record")||c.includes("result")||c.includes("found")) return ["Show more details","Export as CSV","Filter by this month"];
  if (c.includes("count")||c.includes("total")||c.includes("how many")) return ["Show the actual records","Break down by category","Compare to last month"];
  if (c.includes("created")||c.includes("inserted")||c.includes("added")) return ["Show the new record","Create another one","List all records"];
  if (c.includes("updated")||c.includes("modified")) return ["Show the updated record","Show recent changes"];
  if (c.includes("error")||c.includes("failed")||c.includes("not found")) return ["Try a different approach","Show available collections"];
  if (c.includes("schema")||c.includes("collection")||c.includes("field")) return ["Query this collection","Count all records"];
  return [];
}
function renderChecklist(text: string): {html:string;total:number;done:number}|null {
  const lines = text.split("\n");
  if (!lines.some(l=>/^\s*[-*]?\s*\[(x| )\]/i.test(l))) return null;
  let total=0,done=0;
  const html = lines.map(line=>{
    const dm=line.match(/^(\s*[-*]?\s*)\[x\]\s*(.+)$/i);
    const tm=line.match(/^(\s*[-*]?\s*)\[ \]\s*(.+)$/);
    if(dm){total++;done++;return `<div style="display:flex;align-items:center;gap:8px;padding:3px 0"><span style="width:16px;height:16px;border-radius:50%;background:#10b981;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:9px;color:white">✓</span><span style="font-size:13px;color:#64748b;text-decoration:line-through">${dm[2]}</span></div>`;}
    if(tm){total++;return `<div style="display:flex;align-items:center;gap:8px;padding:3px 0"><span style="width:16px;height:16px;border-radius:50%;border:2px solid #cbd5e1;display:inline-block;flex-shrink:0"></span><span style="font-size:13px;color:#1e293b">${tm[2]}</span></div>`;}
    return `<span style="font-size:13px">${line}</span><br/>`;
  }).join("");
  return {html,total,done};
}

// ─── Slash commands ───────────────────────────────────────────────────────────
interface SlashCmd { cmd:string; label:string; desc:string; prompt:string; icon:string; category:string }
const SLASH_COMMANDS: SlashCmd[] = [
  {cmd:"/query",     label:"Query records",   desc:"Search and filter records",            prompt:"Show me all records where ",                      icon:"🔍",category:"Read"},
  {cmd:"/count",     label:"Count records",   desc:"Count matching records",               prompt:"How many records are in ",                        icon:"🔢",category:"Read"},
  {cmd:"/recent",    label:"Recent records",  desc:"Show the most recent entries",         prompt:"Show me the most recent 10 records from ",        icon:"🕐",category:"Read"},
  {cmd:"/top",       label:"Top records",     desc:"Show top N by a field",                prompt:"Show me the top 10 records by ",                  icon:"🏆",category:"Read"},
  {cmd:"/search",    label:"Search",          desc:"Search by name or keyword",            prompt:"Search for ",                                     icon:"🔎",category:"Read"},
  {cmd:"/aggregate", label:"Aggregate",       desc:"Sum, average, group by",               prompt:"Calculate the total ",                            icon:"📊",category:"Read"},
  {cmd:"/summary",   label:"Summary",         desc:"Get a summary of a collection",        prompt:"Give me a summary of the ",                       icon:"📋",category:"Analytics"},
  {cmd:"/trend",     label:"Trend",           desc:"Show trend over time",                 prompt:"Show me the trend of ",                           icon:"📈",category:"Analytics"},
  {cmd:"/compare",   label:"Compare",         desc:"Compare two time periods",             prompt:"Compare this month vs last month for ",           icon:"⚖️",category:"Analytics"},
  {cmd:"/breakdown", label:"Breakdown",       desc:"Break down by a field",                prompt:"Break down ",                                     icon:"🗂️",category:"Analytics"},
  {cmd:"/create",    label:"Create record",   desc:"Insert a new record",                  prompt:"Create a new record in ",                         icon:"➕",category:"Write"},
  {cmd:"/update",    label:"Update record",   desc:"Update an existing record",            prompt:"Update the record where ",                        icon:"✏️",category:"Write"},
  {cmd:"/delete",    label:"Delete record",   desc:"Delete a record (confirms first)",     prompt:"Delete the record where ",                        icon:"🗑️",category:"Write"},
  {cmd:"/schema",    label:"Show schema",     desc:"Show database collections and fields", prompt:"Show me the database schema",                     icon:"🗄️",category:"Schema"},
  {cmd:"/fields",    label:"Show fields",     desc:"List fields in a collection",          prompt:"What fields does the ",                           icon:"📝",category:"Schema"},
  {cmd:"/today",     label:"Today's data",    desc:"Records created today",                prompt:"Show me all records created today",               icon:"📅",category:"Quick"},
  {cmd:"/thismonth", label:"This month",      desc:"Records from this month",              prompt:"Show me all records from this month",             icon:"🗓️",category:"Quick"},
  {cmd:"/export",    label:"Export data",     desc:"Export results as CSV",                prompt:"Show me all records from ",                       icon:"⬇️",category:"Quick"},
  {cmd:"/help",      label:"Help",            desc:"What can the agent do?",               prompt:"What can you help me with? Show all capabilities.",icon:"❓",category:"Quick"},
];
const SLASH_CATS = ["Quick","Read","Analytics","Write","Schema"];

function SlashMenu({query,onSelect,accent}:{query:string;onSelect:(c:SlashCmd)=>void;accent:string}) {
  const filtered = SLASH_COMMANDS.filter(c=>c.cmd.includes(query.toLowerCase())||c.label.toLowerCase().includes(query.toLowerCase()));
  const [sel,setSel] = useState(0);
  useEffect(()=>{setSel(0);},[query]);
  useEffect(()=>{
    const h=(e:globalThis.KeyboardEvent)=>{
      if(e.key==="ArrowDown"){e.preventDefault();setSel(s=>Math.min(s+1,filtered.length-1));}
      if(e.key==="ArrowUp"){e.preventDefault();setSel(s=>Math.max(s-1,0));}
      if(e.key==="Tab"||e.key==="Enter"){e.preventDefault();if(filtered[sel])onSelect(filtered[sel]);}
    };
    window.addEventListener("keydown",h);
    return()=>window.removeEventListener("keydown",h);
  },[filtered,sel,onSelect]);
  if(!filtered.length) return null;
  const grouped=SLASH_CATS.map(cat=>({cat,items:filtered.filter(c=>c.category===cat)})).filter(g=>g.items.length>0);
  return (
    <div style={{position:"absolute",bottom:"100%",left:0,right:0,marginBottom:6,background:"#fff",borderRadius:12,border:"1px solid #e2e8f0",boxShadow:"0 8px 32px rgba(0,0,0,.12)",overflow:"hidden",maxHeight:280,overflowY:"auto",zIndex:100}}>
      {grouped.map(({cat,items})=>(
        <div key={cat}>
          <div style={{padding:"6px 12px 3px",fontSize:10,fontWeight:700,color:"#94a3b8",textTransform:"uppercase",letterSpacing:".06em",background:"#f8fafc"}}>{cat}</div>
          {items.map(c=>{const gi=filtered.indexOf(c);const isSel=gi===sel;return(
            <div key={c.cmd} onMouseEnter={()=>setSel(gi)} onClick={()=>onSelect(c)}
              style={{padding:"8px 12px",cursor:"pointer",display:"flex",alignItems:"center",gap:10,background:isSel?`${accent}0f`:"transparent",borderLeft:isSel?`2px solid ${accent}`:"2px solid transparent",transition:"all .1s"}}>
              <span style={{fontSize:15,width:20,textAlign:"center",flexShrink:0}}>{c.icon}</span>
              <div style={{flex:1,minWidth:0}}>
                <div style={{display:"flex",alignItems:"center",gap:6}}>
                  <span style={{fontSize:12.5,fontWeight:600,color:"#1e293b"}}>{c.label}</span>
                  <code style={{fontSize:10,color:isSel?accent:"#94a3b8",background:isSel?`${accent}18`:"#f1f5f9",padding:"1px 5px",borderRadius:4}}>{c.cmd}</code>
                </div>
                <div style={{fontSize:11,color:"#94a3b8",marginTop:1}}>{c.desc}</div>
              </div>
            </div>
          );})}
        </div>
      ))}
      <div style={{padding:"6px 12px",fontSize:10,color:"#cbd5e1",borderTop:"1px solid #f1f5f9",background:"#f8fafc"}}>↑↓ navigate · Tab/Enter select · Esc close</div>
    </div>
  );
}

// ─── Bar chart ────────────────────────────────────────────────────────────────
function BarChart({data,accent}:{data:{label:string;value:number}[];accent:string}) {
  const max=Math.max(...data.map(d=>d.value),1);
  return (
    <div style={{margin:"10px 0",padding:"12px",background:"#f8fafc",borderRadius:10,border:"1px solid #e2e8f0"}}>
      <div style={{display:"flex",alignItems:"flex-end",gap:6,height:80}}>
        {data.slice(0,12).map((d,i)=>(
          <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:3,minWidth:0}}>
            <div style={{width:"100%",background:`${accent}cc`,borderRadius:"3px 3px 0 0",height:`${(d.value/max)*68}px`,minHeight:2}} title={`${d.label}: ${d.value}`}/>
            <span style={{fontSize:9,color:"#94a3b8",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",width:"100%",textAlign:"center"}}>{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── CSS ──────────────────────────────────────────────────────────────────────
const CSS = (accent: string) => `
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

// ─── Markdown ─────────────────────────────────────────────────────────────────
function md(text: string): string {
  let s=text
    .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
    .replace(/```(\w*)\n?([\s\S]*?)```/g,(_,l,c)=>`<pre><code class="lang-${l}">${c.trimEnd()}</code></pre>`)
    .replace(/`([^`\n]+)`/g,"<code>$1</code>")
    .replace(/^### (.+)$/gm,"<h3>$1</h3>").replace(/^## (.+)$/gm,"<h2>$1</h2>").replace(/^# (.+)$/gm,"<h1>$1</h1>")
    .replace(/\*\*\*(.+?)\*\*\*/g,"<strong><em>$1</em></strong>")
    .replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/\*(.+?)\*/g,"<em>$1</em>")
    .replace(/^> (.+)$/gm,"<blockquote>$1</blockquote>").replace(/^---$/gm,"<hr/>")
    .replace(/\|(.+)\|\r?\n\|[-| :]+\|\r?\n((?:\|.+\|\r?\n?)+)/g,(_,h,b)=>{
      const ths=h.split("|").filter((c:string)=>c.trim()).map((c:string)=>`<th>${c.trim()}</th>`).join("");
      const trs=b.trim().split("\n").map((r:string)=>{const tds=r.split("|").filter((c:string)=>c.trim()).map((c:string)=>`<td>${c.trim()}</td>`).join("");return`<tr>${tds}</tr>`;}).join("");
      return`<div style="overflow-x:auto"><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
    })
    .replace(/^[-*+] (.+)$/gm,"<li>$1</li>")
    .replace(/(<li>[\s\S]*?<\/li>\n?)+/g,m=>`<ul>${m}</ul>`)
    .replace(/^\d+\. (.+)$/gm,"<li>$1</li>")
    .replace(/\n\n+/g,"</p><p>").replace(/\n/g,"<br/>");
  return`<p>${s}</p>`;
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function Dots({color}:{color:string}) {
  return <span style={{display:"inline-flex",gap:4,alignItems:"center",padding:"4px 2px"}}>{[0,1,2].map(i=><span key={i} style={{width:7,height:7,borderRadius:"50%",background:color,display:"inline-block",animation:"sa-bounce 1.3s infinite",animationDelay:`${i*0.18}s`}}/>)}</span>;
}
function CopyBtn({text}:{text:string}) {
  const [ok,setOk]=useState(false);
  return <button className="sa-act" onClick={()=>{navigator.clipboard?.writeText(text).then(()=>{setOk(true);setTimeout(()=>setOk(false),1600);});}} style={{background:"none",border:"none",cursor:"pointer",padding:"3px 7px",borderRadius:5,fontSize:11,color:"#94a3b8",opacity:.65,transition:"all .15s",display:"flex",alignItems:"center",gap:3}}>{ok?"✓ Copied":"⎘ Copy"}</button>;
}

function Bubble({role,content,streaming,accent,time,idx,reactions,onReact,onRetry,chartData,hasTable,isPinned,onPin,onFollowUp}:{
  role:"user"|"assistant";content:string;streaming?:boolean;accent:string;time:Date;
  idx:number;reactions:Record<number,"up"|"down">;onReact:(i:number,r:"up"|"down")=>void;
  onRetry?:()=>void;chartData?:{label:string;value:number}[]|null;hasTable?:boolean;
  isPinned?:boolean;onPin?:(i:number)=>void;onFollowUp?:(s:string)=>void;
}) {
  const isUser=role==="user";
  const t=time.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
  const cur=reactions[idx];
  const csv=hasTable?mdTableToCSV(content):null;
  const checklist=!isUser?renderChecklist(content):null;
  const followUps=!isUser&&!streaming&&content?getSuggestions(content):[];

  return (
    <div className="sa-msg" style={{display:"flex",flexDirection:"column",alignItems:isUser?"flex-end":"flex-start",gap:4,maxWidth:"90%",alignSelf:isUser?"flex-end":"flex-start"}}>
      <div style={{display:"flex",alignItems:"center",gap:6,flexDirection:isUser?"row-reverse":"row"}}>
        <div style={{width:26,height:26,borderRadius:"50%",flexShrink:0,background:isUser?`linear-gradient(135deg,${accent},${adj(accent,-25)})`:"linear-gradient(135deg,#6366f1,#8b5cf6)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,color:"white",fontWeight:700}}>{isUser?"U":"✦"}</div>
        <span style={{fontSize:11.5,fontWeight:600,color:isUser?"#475569":"#6366f1"}}>{isUser?"You":"SyncAgent"}</span>
        <span style={{fontSize:10,color:"#cbd5e1"}}>{t}</span>
        {isPinned&&<span style={{fontSize:10,color:"#f59e0b"}}>📌</span>}
      </div>

      {/* Checklist progress */}
      {checklist&&checklist.total>0&&(
        <div style={{paddingLeft:32,width:"calc(100% - 32px)"}}>
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
            <div style={{flex:1,height:4,background:"#e2e8f0",borderRadius:2,overflow:"hidden"}}>
              <div style={{height:"100%",background:accent,borderRadius:2,width:`${(checklist.done/checklist.total)*100}%`,transition:"width .3s"}}/>
            </div>
            <span style={{fontSize:11,color:"#64748b",fontWeight:600,flexShrink:0}}>{checklist.done}/{checklist.total}</span>
          </div>
        </div>
      )}

      <div style={{padding:isUser?"10px 14px":"12px 16px",borderRadius:isUser?"18px 4px 18px 18px":"4px 18px 18px 18px",background:isUser?`linear-gradient(135deg,${accent},${adj(accent,-20)})`:"#ffffff",color:isUser?"white":"#1e293b",fontSize:13.5,lineHeight:1.65,wordBreak:"break-word" as const,border:isUser?"none":"1px solid #e8edf3",boxShadow:isUser?`0 4px 16px ${accent}33`:"0 2px 12px rgba(0,0,0,0.07)",maxWidth:"100%"}}>
        {streaming&&!content?<Dots color={accent}/>:
         isUser?<span style={{whiteSpace:"pre-wrap"}}>{content}</span>:
         checklist?<div dangerouslySetInnerHTML={{__html:checklist.html}}/>:
         <div className="sa-md" dangerouslySetInnerHTML={{__html:md(content)}}/>}
        {streaming&&content&&<span className="sa-cursor" style={{color:accent}}/>}
      </div>

      {!isUser&&!streaming&&chartData&&chartData.length>1&&(
        <div style={{paddingLeft:32,width:"calc(100% - 32px)"}}><BarChart data={chartData} accent={accent}/></div>
      )}

      {!isUser&&content&&!streaming&&(
        <div style={{paddingLeft:32,display:"flex",gap:2,alignItems:"center",flexWrap:"wrap"}}>
          <CopyBtn text={content}/>
          {csv&&<button className="sa-act" onClick={()=>downloadCSV(csv)} style={{background:"none",border:"none",cursor:"pointer",padding:"3px 7px",borderRadius:5,fontSize:11,color:"#94a3b8",opacity:.65,transition:"all .15s",display:"flex",alignItems:"center",gap:3}}>⬇ CSV</button>}
          {onPin&&<button className="sa-act" onClick={()=>onPin(idx)} title={isPinned?"Unpin":"Pin"} style={{background:"none",border:"none",cursor:"pointer",padding:"3px 7px",borderRadius:5,fontSize:11,color:isPinned?"#f59e0b":"#94a3b8",opacity:.65,transition:"all .15s"}}>{isPinned?"📌":"📍"}</button>}
          {(["up","down"] as const).map((r:"up"|"down")=>(
            <button key={r} className="sa-react" onClick={()=>onReact(idx,r)} style={{background:cur===r?(r==="up"?`${accent}18`:"#fef2f2"):"none",border:cur===r?`1px solid ${r==="up"?accent+"44":"#fecaca"}`:"none",cursor:"pointer",padding:"3px 6px",borderRadius:5,fontSize:13,transition:"all .15s",opacity:cur&&cur!==r?.3:.7}}>{r==="up"?"👍":"👎"}</button>
          ))}
          {onRetry&&<button className="sa-act" onClick={onRetry} style={{background:"none",border:"none",cursor:"pointer",padding:"3px 7px",borderRadius:5,fontSize:11,color:"#94a3b8",opacity:.65,transition:"all .15s",display:"flex",alignItems:"center",gap:3}}>↺ Retry</button>}
        </div>
      )}

      {/* Suggested follow-ups */}
      {!isUser&&!streaming&&followUps.length>0&&onFollowUp&&(
        <div style={{paddingLeft:32,display:"flex",gap:5,flexWrap:"wrap",marginTop:2}}>
          {followUps.map(s=>(
            <button key={s} onClick={()=>onFollowUp(s)} style={{padding:"4px 10px",borderRadius:16,fontSize:11,cursor:"pointer",border:`1px solid ${accent}33`,background:`${accent}08`,color:accent,fontWeight:500,transition:"all .15s"}}>{s}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function Chips({items,onPick,accent,onPin,pinned}:{items:string[];onPick:(s:string)=>void;accent:string;onPin?:(s:string)=>void;pinned?:string[]}) {
  return (
    <div style={{display:"flex",flexWrap:"wrap",gap:6,padding:"0 14px 10px"}}>
      {items.map(s=>(
        <div key={s} style={{display:"flex",alignItems:"center"}}>
          <button className="sa-chip" onClick={()=>onPick(s)} style={{padding:"5px 10px 5px 13px",borderRadius:onPin?"20px 0 0 20px":"20px",fontSize:12,cursor:"pointer",border:`1px solid ${accent}33`,borderRight:onPin?"none":"",background:`${accent}0a`,color:accent,fontWeight:500,transition:"all .15s",whiteSpace:"nowrap" as const}}>{s}</button>
          {onPin&&<button onClick={()=>onPin(s)} style={{padding:"5px 7px",borderRadius:"0 20px 20px 0",fontSize:10,cursor:"pointer",border:`1px solid ${accent}33`,borderLeft:"none",background:pinned?.includes(s)?`${accent}18`:`${accent}0a`,color:accent,transition:"all .15s"}}>{pinned?.includes(s)?"📌":"📍"}</button>}
        </div>
      ))}
    </div>
  );
}

// ─── History sidebar ──────────────────────────────────────────────────────────
interface ConvEntry{id:string;title:string;messages:any[];savedAt:string}
function HistorySidebar({accent,onLoad,onClose}:{accent:string;onLoad:(msgs:any[])=>void;onClose:()=>void}) {
  const [convs,setConvs]=useState<ConvEntry[]>([]);
  const [search,setSearch]=useState("");
  useEffect(()=>{
    const all:ConvEntry[]=[];
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i)||"";
      if(k.startsWith("sa_hist_")){try{const v=JSON.parse(localStorage.getItem(k)||"{}");all.push(v);}catch{}}
    }
    all.sort((a,b)=>new Date(b.savedAt).getTime()-new Date(a.savedAt).getTime());
    setConvs(all);
  },[]);
  const filtered=convs.filter(c=>c.title.toLowerCase().includes(search.toLowerCase()));
  const del=(id:string)=>{LS.del(`hist_${id}`);setConvs(p=>p.filter(c=>c.id!==id));};
  return (
    <div style={{position:"absolute",top:0,left:0,right:0,bottom:0,background:"#fff",zIndex:50,display:"flex",flexDirection:"column",borderRadius:"inherit"}}>
      <div style={{padding:"12px 14px",borderBottom:"1px solid #e8edf3",display:"flex",alignItems:"center",gap:8}}>
        <span style={{fontWeight:700,fontSize:14,flex:1}}>History</span>
        <button onClick={onClose} style={{background:"none",border:"none",cursor:"pointer",fontSize:18,color:"#94a3b8"}}>×</button>
      </div>
      <div style={{padding:"8px 14px"}}>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search conversations..." style={{width:"100%",padding:"7px 10px",border:"1px solid #e2e8f0",borderRadius:8,fontSize:12,outline:"none",boxSizing:"border-box" as const}}/>
      </div>
      <div className="sa-scroll" style={{flex:1,overflowY:"auto",padding:"0 8px 8px"}}>
        {filtered.length===0&&<p style={{textAlign:"center",color:"#94a3b8",fontSize:13,padding:"20px 0"}}>No conversations yet</p>}
        {filtered.map(c=>(
          <div key={c.id} style={{padding:"10px 12px",borderRadius:10,cursor:"pointer",marginBottom:4,display:"flex",alignItems:"center",gap:8,transition:"all .15s"}}
            onMouseEnter={e=>(e.currentTarget.style.background="#f8fafc")} onMouseLeave={e=>(e.currentTarget.style.background="transparent")}>
            <div style={{flex:1,minWidth:0}} onClick={()=>{onLoad(c.messages);onClose();}}>
              <div style={{fontSize:13,fontWeight:600,color:"#1e293b",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.title}</div>
              <div style={{fontSize:11,color:"#94a3b8"}}>{new Date(c.savedAt).toLocaleDateString()} · {c.messages.length} messages</div>
            </div>
            <button onClick={()=>del(c.id)} style={{background:"none",border:"none",cursor:"pointer",color:"#94a3b8",fontSize:14,padding:"2px 4px",flexShrink:0}}>×</button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Pinned panel ─────────────────────────────────────────────────────────────
function PinnedPanel({messages,pins,accent,onUnpin,onClose}:{messages:any[];pins:number[];accent:string;onUnpin:(i:number)=>void;onClose:()=>void}) {
  const pinned=pins.map(i=>({idx:i,msg:messages[i]})).filter(p=>p.msg);
  return (
    <div style={{position:"absolute",top:0,left:0,right:0,bottom:0,background:"#fff",zIndex:50,display:"flex",flexDirection:"column",borderRadius:"inherit"}}>
      <div style={{padding:"12px 14px",borderBottom:"1px solid #e8edf3",display:"flex",alignItems:"center",gap:8}}>
        <span style={{fontWeight:700,fontSize:14,flex:1}}>📌 Pinned ({pins.length})</span>
        <button onClick={onClose} style={{background:"none",border:"none",cursor:"pointer",fontSize:18,color:"#94a3b8"}}>×</button>
      </div>
      <div className="sa-scroll" style={{flex:1,overflowY:"auto",padding:"12px"}}>
        {pinned.length===0&&<p style={{textAlign:"center",color:"#94a3b8",fontSize:13,padding:"20px 0"}}>No pinned messages</p>}
        {pinned.map(({idx,msg})=>(
          <div key={idx} style={{padding:"10px 12px",borderRadius:10,border:"1px solid #e8edf3",marginBottom:8,background:"#f8fafc"}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
              <span style={{fontSize:11,color:"#6366f1",fontWeight:600}}>SyncAgent</span>
              <button onClick={()=>onUnpin(idx)} style={{background:"none",border:"none",cursor:"pointer",color:"#94a3b8",fontSize:11}}>Unpin</button>
            </div>
            <div className="sa-md" style={{fontSize:12.5}} dangerouslySetInnerHTML={{__html:md(msg.content||"")}}/>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
function ChatInner({
  mode="floating",position="bottom-right",defaultOpen=false,
  title="SyncAgent",subtitle="AI Database Assistant",
  placeholder="Ask anything about your data...",
  welcomeMessage="Hi! I can query, analyze, and manage your database using natural language.",
  accentColor="#10b981",className,style:customStyle,
  suggestions=["Show all records","Count total entries","Show recent activity"],
  persistKey,context,onReaction,onData,
}:Omit<SyncAgentChatProps,"config">) {
  const {messages,isLoading,error,status,lastData,contextAlert,sendMessage,stop,reset,compactHistory}=useSyncAgent({context,onData});
  const [open,setOpen]=useState(defaultOpen);
  const [input,setInput]=useState("");
  const [ts,setTs]=useState<(Date|null)[]>([]);
  const [reactions,setReactions]=useState<Record<number,"up"|"down">>({});
  const [panelH,setPanelH]=useState(600);
  const [maximized,setMaximized]=useState(false);
  const [lastUserMsg,setLastUserMsg]=useState("");
  const [pinnedQueries,setPinnedQueries]=useState<string[]>(()=>persistKey?(LS.load(`pins_${persistKey}`)||[]):[]);
  const [pinnedMsgs,setPinnedMsgs]=useState<number[]>([]);
  const [historyIdx,setHistoryIdx]=useState(-1);
  const [chartDataMap,setChartDataMap]=useState<Record<number,{label:string;value:number}[]|null>>({});
  const [showSlash,setShowSlash]=useState(false);
  const [slashQuery,setSlashQuery]=useState("");
  const [showHistory,setShowHistory]=useState(false);
  const [showPinned,setShowPinned]=useState(false);
  const [contextWarning,setContextWarning]=useState(false);
  const endRef=useRef<HTMLDivElement>(null);

  const inputRef=useRef<HTMLTextAreaElement>(null);
  const PKEY=persistKey||"default";

  // Timestamps
  useEffect(()=>{
    if(messages.length>ts.length){
      setTs(prev=>{const n=[...prev];while(n.length<messages.length)n.push(new Date());return n;});
    }
  },[messages.length]);

  // Persist
  useEffect(()=>{if(!persistKey||messages.length===0)return;LS.save(`chat_${PKEY}`,{messages,ts:ts.map(t=>t?.toISOString()??null)});},[messages,ts,persistKey]);

  // Auto-save to history
  useEffect(()=>{
    if(!isLoading&&messages.length>=2){
      const id=persistKey||"default";
      const title=messages[0]?.content?.slice(0,50)||"Conversation";
      LS.save(`hist_${id}`,{id,title,messages,savedAt:new Date().toISOString()});
    }
  },[isLoading,messages,persistKey]);

  // Chart data from lastData
  useEffect(()=>{
    if(!lastData)return;
    const chart=detectChartData(lastData);
    if(chart){
      const lastAiIdx=[...messages].reverse().findIndex(m=>m.role==="assistant");
      if(lastAiIdx>=0){const idx=messages.length-1-lastAiIdx;setChartDataMap(prev=>({...prev,[idx]:chart}));}
    }
  },[lastData]);

  // Context size warning — driven by server action events
  useEffect(()=>{
    if (contextAlert === "warning" || contextAlert === "force_compact") setContextWarning(true);
    else setContextWarning(false);
  },[contextAlert]);

  // Follow-up listener
  useEffect(()=>{
    const h=(e:Event)=>{ const s=(e as CustomEvent).detail; if(s){setInput(s);inputRef.current?.focus();} };
    window.addEventListener("sa-followup",h);
    return()=>window.removeEventListener("sa-followup",h);
  },[]);

  useEffect(()=>{endRef.current?.scrollIntoView({behavior:"smooth"});},[messages,isLoading]);
  useEffect(()=>{if(open)setTimeout(()=>inputRef.current?.focus(),120);},[open]);

  const send=useCallback((text?:string)=>{
    const t=(text||input).trim();if(!t||isLoading)return;
    setLastUserMsg(t);setHistoryIdx(-1);setInput("");setShowSlash(false);setSlashQuery("");
    sendMessage(t);
  },[input,isLoading,sendMessage]);

  const selectSlash=useCallback((cmd:SlashCmd)=>{
    setInput(cmd.prompt);setShowSlash(false);setSlashQuery("");
    setTimeout(()=>{inputRef.current?.focus();const l=cmd.prompt.length;inputRef.current?.setSelectionRange(l,l);},10);
  },[]);

  const userMessages=messages.filter(m=>m.role==="user").map(m=>m.content);
  const onKey=(e:KeyboardEvent<HTMLTextAreaElement>)=>{
    if(showSlash){
      if(e.key==="Escape"){e.preventDefault();setShowSlash(false);return;}
      if(["ArrowUp","ArrowDown","Tab"].includes(e.key)){e.preventDefault();return;}
      if(e.key==="Enter"){e.preventDefault();return;}
    }
    if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();return;}
    if(e.key==="ArrowUp"&&!input.trim()){
      e.preventDefault();const next=Math.min(historyIdx+1,userMessages.length-1);
      setHistoryIdx(next);setInput(userMessages[userMessages.length-1-next]||"");
    }
    if(e.key==="ArrowDown"&&historyIdx>=0){
      e.preventDefault();const next=historyIdx-1;
      setHistoryIdx(next);setInput(next<0?"":userMessages[userMessages.length-1-next]||"");
    }
  };

  const handleReact=useCallback((idx:number,r:"up"|"down")=>{
    setReactions(prev=>({...prev,[idx]:prev[idx]===r?undefined as any:r}));
    onReaction?.(idx,r,messages[idx]?.content||"");
  },[messages,onReaction]);

  const togglePin=(q:string)=>{
    setPinnedQueries(prev=>{const n=prev.includes(q)?prev.filter(p=>p!==q):[...prev,q];if(persistKey)LS.save(`pins_${PKEY}`,n);return n;});
  };
  const pinMsg=(i:number)=>setPinnedMsgs(prev=>prev.includes(i)?prev.filter(p=>p!==i):[...prev,i]);

  const newConversation=useCallback(()=>{
    if(persistKey)LS.del(`chat_${PKEY}`);
    setTs([]);setReactions({});setLastUserMsg("");setHistoryIdx(-1);setChartDataMap({});setPinnedMsgs([]);
    reset();
  },[reset,persistKey]);

  const onResizeStart=useCallback((e:React.MouseEvent<HTMLDivElement>)=>{
    e.preventDefault();
    const startY=e.clientY;
    const startH=panelH;
    const onMove=(ev:globalThis.MouseEvent)=>{
      // Panel grows upward — dragging up (smaller Y) increases height
      const delta=startY-ev.clientY;
      const newH=Math.min(Math.max(startH+delta,320),window.innerHeight-100);
      setPanelH(newH);
    };
    const onUp=()=>{
      window.removeEventListener("mousemove",onMove);
      window.removeEventListener("mouseup",onUp);
    };
    window.addEventListener("mousemove",onMove);
    window.addEventListener("mouseup",onUp);
  },[panelH]);

  const noMsgs=messages.length===0;
  const allChips=[...new Set([...pinnedQueries,...(noMsgs?suggestions:[])])];
  const effectiveH=maximized?(typeof window!=="undefined"?window.innerHeight-20:800):panelH;

  const panel=(
    <div className={`sa-panel ${className||""}`} style={{height:mode==="inline"?"100%":effectiveH,maxHeight:mode==="inline"?"none":maximized?"none":"calc(100vh - 110px)",background:"#f8fafc",borderRadius:mode==="inline"?14:20,boxShadow:mode==="inline"?"0 2px 20px rgba(0,0,0,.08)":"0 24px 64px rgba(0,0,0,.18),0 4px 24px rgba(0,0,0,.08)",display:"flex",flexDirection:"column",overflow:"hidden",fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",border:"1px solid rgba(0,0,0,.07)",position:"relative",...customStyle}}>
      <style>{CSS(accentColor)}</style>

      {/* Overlays */}
      {showHistory&&<HistorySidebar accent={accentColor} onLoad={msgs=>{reset();setTimeout(()=>msgs.forEach(m=>sendMessage(m.content)),100);}} onClose={()=>setShowHistory(false)}/>}
      {showPinned&&<PinnedPanel messages={messages} pins={pinnedMsgs} accent={accentColor} onUnpin={pinMsg} onClose={()=>setShowPinned(false)}/>}

      {/* Resize handle */}
      {mode==="floating"&&!maximized&&(
        <div onMouseDown={onResizeStart} style={{height:8,flexShrink:0,cursor:"ns-resize",background:"transparent",display:"flex",alignItems:"center",justifyContent:"center"}}>
          <div style={{width:32,height:3,borderRadius:2,background:"rgba(0,0,0,.1)"}}/>
        </div>
      )}

      {/* Header */}
      <div style={{padding:"11px 16px",background:`linear-gradient(135deg,${accentColor},${adj(accentColor,-28)})`,display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0,boxShadow:"0 2px 12px rgba(0,0,0,.12)"}}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <div style={{width:36,height:36,borderRadius:"50%",background:"rgba(255,255,255,.18)",backdropFilter:"blur(8px)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:17}}>✦</div>
          <div>
            <div style={{color:"white",fontWeight:700,fontSize:14,lineHeight:1.2,letterSpacing:"-0.01em"}}>{title}</div>
            <div style={{color:"rgba(255,255,255,.72)",fontSize:11,marginTop:1}}>
              {isLoading?<span style={{animation:"sa-pulse 1.2s infinite"}}>● {status?.label||"Thinking..."}</span>:subtitle}
            </div>
          </div>
        </div>
        <div style={{display:"flex",gap:3}}>
          {messages.length>0&&<button onClick={()=>setShowHistory(true)} title="History" style={{background:"rgba(255,255,255,.15)",border:"none",color:"white",cursor:"pointer",borderRadius:7,padding:"4px 8px",fontSize:11,fontWeight:500}}>🕐</button>}
          {pinnedMsgs.length>0&&<button onClick={()=>setShowPinned(true)} title="Pinned" style={{background:"rgba(255,255,255,.15)",border:"none",color:"white",cursor:"pointer",borderRadius:7,padding:"4px 8px",fontSize:11}}>📌</button>}
          {messages.length>0&&<button onClick={()=>exportConversation(messages,title)} title="Export" style={{background:"rgba(255,255,255,.15)",border:"none",color:"white",cursor:"pointer",borderRadius:7,padding:"4px 8px",fontSize:11}}>⬇</button>}
          {mode==="floating"&&<button onClick={()=>setMaximized(m=>!m)} title={maximized?"Restore":"Maximize"} style={{background:"rgba(255,255,255,.15)",border:"none",color:"white",cursor:"pointer",borderRadius:7,padding:"4px 8px",fontSize:11}}>{maximized?"⊡":"⊞"}</button>}
          {messages.length>0&&<button onClick={newConversation} style={{background:"rgba(255,255,255,.15)",border:"none",color:"white",cursor:"pointer",borderRadius:7,padding:"4px 8px",fontSize:11,fontWeight:500}}>+ New</button>}
          {mode==="floating"&&<button onClick={()=>setOpen(false)} style={{background:"rgba(255,255,255,.15)",border:"none",color:"white",cursor:"pointer",borderRadius:7,padding:"4px 8px",fontSize:18,lineHeight:1}}>×</button>}
        </div>
      </div>

      {/* Context warning */}
      {contextWarning&&(
        <div style={{padding:"7px 14px",background:"#fffbeb",borderBottom:"1px solid #fde68a",display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
          <span style={{fontSize:12,color:"#92400e",flex:1}}>⚠️ Conversation is getting long — responses may slow down.</span>
          <button onClick={()=>{compactHistory();setContextWarning(false);}} style={{padding:"3px 10px",borderRadius:6,border:"1px solid #fde68a",background:"white",color:"#92400e",cursor:"pointer",fontSize:11,fontWeight:600,flexShrink:0}}>Compact History</button>
        </div>
      )}

      {/* Messages */}
      <div className="sa-scroll" style={{flex:1,overflowY:"auto",padding:"16px 14px 8px",display:"flex",flexDirection:"column",gap:16,background:"#f8fafc"}}>
        {noMsgs&&(
          <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"32px 20px",textAlign:"center"}}>
            <div style={{width:56,height:56,borderRadius:"50%",marginBottom:14,background:`linear-gradient(135deg,${accentColor}18,${accentColor}35)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:24}}>✦</div>
            <p style={{fontSize:14,color:"#64748b",lineHeight:1.65,maxWidth:260,margin:0}}>{welcomeMessage}</p>
          </div>
        )}
        {messages.map((msg,i)=>(
          <Bubble key={i} idx={i} role={msg.role} content={msg.content}
            streaming={isLoading&&i===messages.length-1&&msg.role==="assistant"}
            accent={accentColor} time={ts[i]??new Date()}
            reactions={reactions} onReact={handleReact}
            chartData={chartDataMap[i]} hasTable={msg.content?.includes("|")}
            isPinned={pinnedMsgs.includes(i)} onPin={pinMsg}
            onRetry={!isLoading&&i===messages.length-1&&msg.role==="assistant"&&!!error?()=>send(lastUserMsg):undefined}
            onFollowUp={(s)=>{setInput(s);inputRef.current?.focus();}}
          />
        ))}
        {error&&(
          <div style={{padding:"10px 14px",borderRadius:10,fontSize:13,background:"#fef2f2",color:"#dc2626",border:"1px solid #fecaca",alignSelf:"flex-start",display:"flex",alignItems:"center",gap:8}}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>
            <span>{error.message}</span>
            {lastUserMsg&&<button onClick={()=>send(lastUserMsg)} style={{marginLeft:4,padding:"3px 10px",borderRadius:6,border:"1px solid #fecaca",background:"white",color:"#dc2626",cursor:"pointer",fontSize:11,fontWeight:600}}>↺ Retry</button>}
          </div>
        )}
        <div ref={endRef}/>
      </div>

      {/* Chips */}
      {allChips.length>0&&<Chips items={allChips} onPick={s=>{setInput(s);inputRef.current?.focus();}} accent={accentColor} onPin={togglePin} pinned={pinnedQueries}/>}

      {/* Status bar */}
      {isLoading&&status&&status.step!=="done"&&(
        <div style={{padding:"7px 14px",borderTop:"1px solid #f0f4f8",background:"#fafbfc",display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
          <div style={{display:"flex",gap:3}}>{[0,1,2].map(i=><div key={i} style={{width:5,height:5,borderRadius:"50%",background:accentColor,animation:"sa-bounce 1.2s infinite",animationDelay:`${i*0.15}s`}}/>)}</div>
          <span style={{fontSize:11.5,color:"#64748b",fontWeight:500}}>
            {status.step==="connecting"&&"🔌 "}{status.step==="schema"&&"📋 "}{status.step==="thinking"&&"🧠 "}{status.step==="querying"&&"🔍 "}{status.step==="writing"&&"✏️ "}
            {status.label}
          </span>
        </div>
      )}

      {/* Input */}
      <div style={{padding:"10px 12px 12px",borderTop:"1px solid #e8edf3",background:"#ffffff",flexShrink:0}}>
        <div style={{position:"relative"}}>
          {showSlash&&<SlashMenu query={slashQuery} onSelect={selectSlash} accent={accentColor}/>}
          <div style={{display:"flex",gap:8,alignItems:"flex-end",background:"#f1f5f9",borderRadius:14,border:"1.5px solid #e2e8f0",padding:"8px 8px 8px 14px",transition:"border-color .15s,box-shadow .15s"}}>
            <textarea ref={inputRef} value={input}
              onChange={e=>{
                const val=e.target.value;setInput(val);
                e.target.style.height="auto";e.target.style.height=Math.min(e.target.scrollHeight,130)+"px";
                if(val.startsWith("/")){setShowSlash(true);setSlashQuery(val.slice(1));}
                else{setShowSlash(false);setSlashQuery("");}
              }}
              onKeyDown={onKey}
              onFocus={e=>{const p=e.target.parentElement;if(p){p.style.borderColor=accentColor;p.style.boxShadow=`0 0 0 3px ${accentColor}1a`;} }}
              onBlur={e=>{const p=e.target.parentElement;if(p){p.style.borderColor="#e2e8f0";p.style.boxShadow="none";} }}
              placeholder={placeholder} disabled={isLoading} rows={1}
              style={{flex:1,background:"none",border:"none",resize:"none",fontSize:13.5,lineHeight:1.55,color:"#1e293b",fontFamily:"inherit",padding:0,maxHeight:130,outline:"none"}}
            />
            <div style={{display:"flex",gap:5,alignItems:"flex-end",flexShrink:0}}>
              {isLoading&&<button onClick={stop} style={{background:"#fef2f2",border:"1px solid #fecaca",color:"#dc2626",borderRadius:9,padding:"6px 11px",cursor:"pointer",fontSize:11.5,fontWeight:600,display:"flex",alignItems:"center",gap:4}}><svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16"/></svg>Stop</button>}
              <button className="sa-send" onClick={()=>send()} disabled={isLoading||!input.trim()} style={{width:36,height:36,borderRadius:10,border:"none",background:input.trim()&&!isLoading?`linear-gradient(135deg,${accentColor},${adj(accentColor,-20)})`:"#e2e8f0",color:input.trim()&&!isLoading?"white":"#94a3b8",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",transition:"all .15s",flexShrink:0,boxShadow:input.trim()&&!isLoading?`0 3px 12px ${accentColor}44`:"none"}}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
              </button>
            </div>
          </div>
        </div>
        <div style={{textAlign:"center",marginTop:7,fontSize:10,color:"#c4cdd8",letterSpacing:".01em"}}>
          Powered by <span style={{color:accentColor,fontWeight:600}}>SyncAgent</span>
          <span style={{margin:"0 5px",opacity:.5}}>·</span>
          Enter to send · ↑↓ history · / for commands
        </div>
      </div>
    </div>
  );

  if(mode==="inline") return panel;
  const left=position==="bottom-left";
  return (
    <>
      <div className="sa-panel-float" style={{position:"fixed",bottom:84,zIndex:99998,...(left?{left:16}:{right:16}),width:maximized?"calc(100vw - 32px)":430,maxWidth:"calc(100vw - 32px)",transition:"opacity .28s cubic-bezier(.16,1,.3,1),transform .28s cubic-bezier(.16,1,.3,1)",opacity:open?1:0,transform:open?"translateY(0) scale(1)":"translateY(20px) scale(.95)",pointerEvents:open?"auto":"none"}}>
        {panel}
      </div>
      <button className="sa-fab" onClick={()=>setOpen(o=>!o)} style={{position:"fixed",bottom:16,zIndex:99999,...(left?{left:16}:{right:16}),width:58,height:58,borderRadius:"50%",border:"none",background:`linear-gradient(135deg,${accentColor},${adj(accentColor,-28)})`,cursor:"pointer",boxShadow:`0 6px 24px ${accentColor}55,0 2px 8px rgba(0,0,0,.18)`,display:"flex",alignItems:"center",justifyContent:"center",transition:"transform .2s,box-shadow .2s"}}>
        <div style={{transition:"transform .3s cubic-bezier(.16,1,.3,1),opacity .2s",transform:open?"rotate(90deg) scale(.9)":"rotate(0) scale(1)",opacity:open?.85:1,display:"flex"}}>
          {open?<svg width="22" height="22" viewBox="0 0 24 24" fill="white"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
               :<svg width="24" height="24" viewBox="0 0 24 24" fill="white"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/></svg>}
        </div>
        {!open&&messages.length>0&&<div style={{position:"absolute",top:3,right:3,width:13,height:13,borderRadius:"50%",background:"#ef4444",border:"2.5px solid white",animation:"sa-pulse 2s infinite"}}/>}
      </button>
    </>
  );
}


export function SyncAgentChat({config,...props}:SyncAgentChatProps) {
  if(config) return <SyncAgentProvider config={config}><ChatInner {...props}/></SyncAgentProvider>;
  return <ChatInner {...props}/>;
}
