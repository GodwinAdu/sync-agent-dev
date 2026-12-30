// Widget served at /api/v1/widget — drop-in vanilla JS chat widget
// Supports: status events, markdown, reactions, localStorage persistence, dark mode, resize

export async function GET(request: Request) {
  const url = new URL(request.url);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || url.origin;

  const js = buildWidget(appUrl);

  return new Response(js, {
    headers: {
      "Content-Type": "application/javascript",
      "Cache-Control": "public, max-age=3600",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

function buildWidget(apiBase: string): string {
  return `(function(){
if(window.__sa_loaded)return;
window.__sa_loaded=true;

var CFG={endpoint:'',apiKey:'',connStr:'',position:'right',accentColor:'#10b981',title:'SyncAgent',subtitle:'AI Database Assistant',persistKey:null,open:false,filter:null,context:null,systemInstruction:null,language:null,confirmWrites:false,customerMode:false,externalUserId:null};
var msgs=[],isOpen=false,isLoading=false,status=null,reactions={};

/* ── Helpers ── */
function adj(hex,amt){var n=parseInt(hex.replace('#',''),16);var r=Math.min(255,Math.max(0,((n>>16)&0xff)+amt));var g=Math.min(255,Math.max(0,((n>>8)&0xff)+amt));var b=Math.min(255,Math.max(0,(n&0xff)+amt));return'#'+((r<<16)|(g<<8)|b).toString(16).padStart(6,'0');}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function ts(){return new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});}
function lsKey(){return CFG.persistKey?'sa_chat_'+CFG.persistKey:null;}
function saveMsgs(){var k=lsKey();if(k)try{localStorage.setItem(k,JSON.stringify(msgs));}catch(e){}}
function loadMsgs(){var k=lsKey();if(!k)return;try{var d=JSON.parse(localStorage.getItem(k)||'[]');if(Array.isArray(d))msgs=d;}catch(e){}}

/* The site's own endpoint (@syncagent/server) knows the key, so only direct calls send it */
function post(path,body,signal){
  var headers={'Content-Type':'application/json'};
  if(CFG.endpoint){delete body.connectionString;}else{headers.Authorization='Bearer '+CFG.apiKey;}
  return fetch((CFG.endpoint||'${apiBase}/api/v1')+'/'+path,{method:'POST',headers:headers,body:JSON.stringify(body),signal:signal});
}

/* A signed-in customer's id, or a random one this visitor keeps */
var guestId=null;
function customerId(){
  if(CFG.externalUserId)return CFG.externalUserId;
  try{guestId=guestId||localStorage.getItem('sa_guest_id');}catch(e){}
  if(!guestId){
    var bytes=crypto.getRandomValues(new Uint8Array(16));
    guestId='guest_'+Array.from(bytes,function(b){return b.toString(16).padStart(2,'0');}).join('');
    try{localStorage.setItem('sa_guest_id',guestId);}catch(e){}
  }
  return guestId;
}

/* A reply is text with events between: lines that start with __sa_ */
function replyText(raw){
  return('\\n'+raw)
    .replace(/\\n__sa_[^\\n]*(?:\\n(?!__sa_))?/g,'')
    .replace(/\\n(?:_(?:_(?:s(?:a_?)?)?)?)?$/,'')
    .replace(/^\\n/,'');
}
function lastStatus(raw){
  var found=null;
  ('\\n'+raw).replace(/\\n__sa_status:([^\\n]*)(?=\\n)/g,function(_,json){try{found=JSON.parse(json);}catch(e){}return'';});
  return found;
}

/* ── Markdown ── */
function md(text){
  var s=esc(text)
    .replace(/\`\`\`[\\w]*\\n?([\\s\\S]*?)\`\`\`/g,'<pre style="background:#0f1117;color:#e2e8f0;padding:12px;border-radius:8px;overflow-x:auto;font-size:12px;margin:8px 0;font-family:monospace">$1</pre>')
    .replace(/\`([^\`\\n]+)\`/g,'<code style="background:rgba(0,0,0,.08);padding:2px 5px;border-radius:3px;font-size:12px;font-family:monospace">$1</code>')
    .replace(/\\*\\*(.+?)\\*\\*/g,'<strong>$1</strong>')
    .replace(/\\*(.+?)\\*/g,'<em>$1</em>')
    .replace(/^### (.+)$/gm,'<div style="font-weight:700;font-size:13px;margin:8px 0 3px">$1</div>')
    .replace(/^## (.+)$/gm,'<div style="font-weight:700;font-size:14px;margin:10px 0 4px">$1</div>')
    .replace(/^# (.+)$/gm,'<div style="font-weight:700;font-size:15px;margin:12px 0 5px">$1</div>')
    .replace(/\\|(.+)\\|\\r?\\n\\|[-| :]+\\|\\r?\\n((?:\\|.+\\|\\r?\\n?)+)/g,function(_,h,b){
      var ths=h.split('|').filter(function(c){return c.trim();}).map(function(c){return'<th style="padding:6px 10px;text-align:left;font-weight:600;border-bottom:2px solid rgba(0,0,0,.1)">'+c.trim()+'</th>';}).join('');
      var trs=b.trim().split('\\n').map(function(row){var tds=row.split('|').filter(function(c){return c.trim();}).map(function(c){return'<td style="padding:5px 10px;border-bottom:1px solid rgba(0,0,0,.06)">'+c.trim()+'</td>';}).join('');return'<tr>'+tds+'</tr>';}).join('');
      return'<div style="overflow-x:auto;margin:8px 0"><table style="width:100%;border-collapse:collapse;font-size:12.5px"><thead><tr>'+ths+'</tr></thead><tbody>'+trs+'</tbody></table></div>';
    })
    .replace(/^[-*] (.+)$/gm,'<li style="margin:2px 0">$1</li>')
    .replace(/(<li[\\s\\S]*?<\\/li>\\n?)+/g,function(m){return'<ul style="margin:6px 0;padding-left:18px">'+m+'</ul>';})
    .replace(/\\n\\n/g,'<br/><br/>')
    .replace(/\\n/g,'<br/>');
  return s;
}

/* ── CSS ── */
var css=\`
  @keyframes sa-b{0%,80%,100%{transform:translateY(0);opacity:.35}40%{transform:translateY(-5px);opacity:1}}
  @keyframes sa-fi{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
  @keyframes sa-p{0%,100%{opacity:.6}50%{opacity:1}}
  #sa-fab{position:fixed;bottom:20px;right:20px;z-index:99999;width:58px;height:58px;border-radius:50%;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:transform .2s,box-shadow .2s}
  #sa-fab:hover{transform:scale(1.08)}
  #sa-panel{position:fixed;bottom:90px;right:20px;z-index:99998;width:420px;max-width:calc(100vw - 32px);height:580px;max-height:calc(100vh - 110px);background:#f8fafc;border-radius:20px;box-shadow:0 24px 64px rgba(0,0,0,.18);display:flex;flex-direction:column;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;border:1px solid rgba(0,0,0,.07);transition:opacity .28s cubic-bezier(.16,1,.3,1),transform .28s cubic-bezier(.16,1,.3,1);opacity:0;transform:translateY(20px) scale(.95);pointer-events:none}
  #sa-panel.sa-open{opacity:1;transform:translateY(0) scale(1);pointer-events:auto}
  #sa-header{padding:12px 16px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0;box-shadow:0 2px 12px rgba(0,0,0,.12)}
  #sa-header-btns button{background:rgba(255,255,255,.15);border:none;color:white;cursor:pointer;border-radius:7px;padding:4px 9px;font-size:11px;font-weight:500;margin-left:4px}
  #sa-msgs{flex:1;overflow-y:auto;padding:14px 14px 8px;display:flex;flex-direction:column;gap:14px;background:#f8fafc}
  #sa-msgs::-webkit-scrollbar{width:4px}
  #sa-msgs::-webkit-scrollbar-thumb{background:rgba(0,0,0,.12);border-radius:4px}
  .sa-msg{animation:sa-fi .22s cubic-bezier(.16,1,.3,1)}
  .sa-bubble-user{padding:10px 14px;border-radius:18px 4px 18px 18px;color:white;font-size:13.5px;line-height:1.65;word-break:break-word;max-width:88%}
  .sa-bubble-ai{padding:12px 16px;border-radius:4px 18px 18px 18px;background:#fff;color:#1e293b;font-size:13.5px;line-height:1.65;word-break:break-word;border:1px solid #e8edf3;box-shadow:0 2px 12px rgba(0,0,0,.07);max-width:88%}
  .sa-avatar{width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;color:white;font-weight:700;flex-shrink:0}
  .sa-actions{display:flex;gap:4px;padding-left:32px;margin-top:2px}
  .sa-act-btn{background:none;border:none;cursor:pointer;padding:3px 7px;border-radius:5px;font-size:11px;color:#94a3b8;opacity:.65;transition:all .15s;display:flex;align-items:center;gap:3px}
  .sa-act-btn:hover{opacity:1;background:rgba(0,0,0,.06)}
  .sa-react-btn{background:none;border:none;cursor:pointer;padding:3px 6px;border-radius:5px;font-size:13px;transition:all .15s;opacity:.7}
  .sa-react-btn:hover{transform:scale(1.2)}
  .sa-status{padding:7px 14px;border-top:1px solid #f0f4f8;background:#fafbfc;display:flex;align-items:center;gap:8px;flex-shrink:0;font-size:11.5px;color:#64748b;font-weight:500}
  .sa-dot{width:5px;height:5px;border-radius:50%;display:inline-block;animation:sa-b 1.2s infinite}
  #sa-input-area{padding:10px 12px 12px;border-top:1px solid #e8edf3;background:#fff;flex-shrink:0}
  #sa-input-wrap{display:flex;gap:8px;align-items:flex-end;background:#f1f5f9;border-radius:14px;border:1.5px solid #e2e8f0;padding:8px 8px 8px 14px;transition:border-color .15s,box-shadow .15s}
  #sa-input{flex:1;background:none;border:none;resize:none;font-size:13.5px;line-height:1.55;color:#1e293b;font-family:inherit;padding:0;max-height:120px;outline:none}
  #sa-send{width:36px;height:36px;border-radius:10px;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all .15s;flex-shrink:0}
  #sa-send:hover:not(:disabled){filter:brightness(1.1);transform:scale(1.05)}
  #sa-send:disabled{opacity:.4;cursor:not-allowed}
  #sa-stop{background:#fef2f2;border:1px solid #fecaca;color:#dc2626;border-radius:9px;padding:6px 11px;cursor:pointer;font-size:11.5px;font-weight:600;display:flex;align-items:center;gap:4px}
  .sa-footer{text-align:center;margin-top:7px;font-size:10px;color:#c4cdd8}
  .sa-welcome{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px 20px;text-align:center}
  .sa-chip{padding:5px 13px;border-radius:20px;font-size:12px;cursor:pointer;font-weight:500;transition:all .15s;background:none;margin:3px}
  .sa-chip:hover{opacity:.85}
  .sa-unread{position:absolute;top:3px;right:3px;width:13px;height:13px;border-radius:50%;background:#ef4444;border:2.5px solid white;animation:sa-p 2s infinite}
  @media(max-width:480px){#sa-panel{width:calc(100vw - 24px);right:12px;left:12px;bottom:76px;height:calc(100vh - 100px);max-height:none;border-radius:14px}}
  @media(prefers-color-scheme:dark){#sa-panel{background:#1e1e2e;border-color:rgba(255,255,255,.08)}.sa-bubble-ai{background:#2a2a3e;color:#e2e8f0;border-color:rgba(255,255,255,.08)}#sa-input-area{background:#1e1e2e}#sa-input-wrap{background:#2a2a3e;border-color:rgba(255,255,255,.1)}#sa-input{color:#e2e8f0}#sa-msgs{background:#1e1e2e}.sa-status{background:#2a2a3e;border-color:rgba(255,255,255,.08)}}
\`;

/* ── DOM setup ── */
var styleEl=document.createElement('style');styleEl.textContent=css;document.head.appendChild(styleEl);

var fab=document.createElement('button');fab.id='sa-fab';
fab.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="white"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/></svg>';
document.body.appendChild(fab);

var panel=document.createElement('div');panel.id='sa-panel';
panel.innerHTML='<div id="sa-header"><div style="display:flex;align-items:center;gap:10px"><div id="sa-avatar" style="width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center;font-size:17px">✦</div><div><div id="sa-title" style="color:white;font-weight:700;font-size:14px;line-height:1.2"></div><div id="sa-subtitle" style="color:rgba(255,255,255,.72);font-size:11px;margin-top:1px"></div></div></div><div id="sa-header-btns"><button id="sa-new-btn" style="display:none">+ New</button><button id="sa-close-btn" style="font-size:18px;line-height:1">×</button></div></div><div id="sa-msgs"></div><div id="sa-status-bar" style="display:none" class="sa-status"></div><div id="sa-input-area"><div id="sa-input-wrap"><textarea id="sa-input" rows="1" placeholder="Ask anything about your data..."></textarea><div style="display:flex;gap:5px;align-items:flex-end;flex-shrink:0"><button id="sa-stop" style="display:none"><svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16"/></svg>Stop</button><button id="sa-send"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg></button></div></div><div class="sa-footer">Powered by <span id="sa-brand" style="font-weight:600">SyncAgent</span> · Enter to send · Shift+Enter new line</div></div>';
document.body.appendChild(panel);

var msgsEl=document.getElementById('sa-msgs');
var inputEl=document.getElementById('sa-input');
var sendBtn=document.getElementById('sa-send');
var stopBtn=document.getElementById('sa-stop');
var statusBar=document.getElementById('sa-status-bar');
var newBtn=document.getElementById('sa-new-btn');
var closeBtn=document.getElementById('sa-close-btn');
var titleEl=document.getElementById('sa-title');
var subtitleEl=document.getElementById('sa-subtitle');
var brandEl=document.getElementById('sa-brand');
var abortCtrl=null;

/* ── A person's messages, after the chat is handed over ── */
var watchTimer=null,lastAgentMsg=null;
function watchForAgent(){
  if(watchTimer||!currentConversationId)return;
  var id=currentConversationId,failures=0;
  function again(){watchTimer=setTimeout(check,Math.min(4000*Math.pow(2,failures),60000));}
  function check(){
    post('conversations/'+encodeURIComponent(id)+'/updates',{externalUserId:customerId(),after:lastAgentMsg||undefined}).then(function(res){
      if(!res.ok)throw new Error('HTTP '+res.status);
      return res.json();
    }).then(function(data){
      if(id!==currentConversationId||!watchTimer)return;
      failures=0;
      data.messages.forEach(function(m){
        lastAgentMsg=m.id;
        var msg={role:'assistant',content:m.content,time:Date.parse(m.timestamp)};
        /* While a reply is on its way, its bubble stays last */
        if(isLoading){
          msgs.splice(msgs.length-1,0,msg);
          msgsEl.insertBefore(renderMsg(msg,msgs.length-2,false),msgsEl.lastChild);
        }else{
          msgs.push(msg);
          msgsEl.appendChild(renderMsg(msg,msgs.length-1,false));
        }
      });
      if(data.messages.length){saveMsgs();msgsEl.scrollTop=msgsEl.scrollHeight;}
      if(data.status==='resolved'||data.status==='closed'){stopWatching();showRatingPrompt();return;}
      again();
    }).catch(function(){if(id===currentConversationId&&watchTimer){failures++;again();}});
  }
  subtitleEl.textContent='Connected to our team';
  watchTimer=setTimeout(check,1000);
}
function stopWatching(){clearTimeout(watchTimer);watchTimer=null;subtitleEl.textContent=CFG.subtitle;}

/* ── Render helpers ── */
function setColors(accent){
  fab.style.background='linear-gradient(135deg,'+accent+','+adj(accent,-28)+')';
  fab.style.boxShadow='0 6px 24px '+accent+'55,0 2px 8px rgba(0,0,0,.18)';
  document.getElementById('sa-header').style.background='linear-gradient(135deg,'+accent+','+adj(accent,-28)+')';
  sendBtn.style.background=accent;
  brandEl.style.color=accent;
}

function renderMsg(msg,idx,streaming){
  var isUser=msg.role==='user';
  var t=msg.time?new Date(msg.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):ts();
  var wrap=document.createElement('div');
  wrap.className='sa-msg';
  wrap.dataset.idx=idx;
  wrap.style.display='flex';wrap.style.flexDirection='column';
  wrap.style.alignItems=isUser?'flex-end':'flex-start';wrap.style.gap='4px';
  wrap.style.maxWidth='90%';wrap.style.alignSelf=isUser?'flex-end':'flex-start';

  var row=document.createElement('div');
  row.style.cssText='display:flex;align-items:center;gap:6px;flex-direction:'+(isUser?'row-reverse':'row');
  var av=document.createElement('div');av.className='sa-avatar';
  av.style.background=isUser?'linear-gradient(135deg,'+CFG.accentColor+','+adj(CFG.accentColor,-25)+')':'linear-gradient(135deg,#6366f1,#8b5cf6)';
  av.textContent=isUser?'U':'✦';
  var name=document.createElement('span');name.style.cssText='font-size:11.5px;font-weight:600;color:'+(isUser?'#475569':'#6366f1');name.textContent=isUser?'You':'SyncAgent';
  var time=document.createElement('span');time.style.cssText='font-size:10px;color:#cbd5e1';time.textContent=t;
  row.appendChild(av);row.appendChild(name);row.appendChild(time);

  var bubble=document.createElement('div');
  bubble.className=isUser?'sa-bubble-user':'sa-bubble-ai';
  if(isUser){bubble.style.background='linear-gradient(135deg,'+CFG.accentColor+','+adj(CFG.accentColor,-20)+')';bubble.style.boxShadow='0 4px 16px '+CFG.accentColor+'33';}
  if(streaming&&!msg.content){bubble.innerHTML='<span style="display:inline-flex;gap:4px;align-items:center"><span class="sa-dot" style="background:'+CFG.accentColor+'"></span><span class="sa-dot" style="background:'+CFG.accentColor+';animation-delay:.18s"></span><span class="sa-dot" style="background:'+CFG.accentColor+';animation-delay:.36s"></span></span>';}
  else if(isUser){bubble.style.whiteSpace='pre-wrap';bubble.textContent=msg.content;}
  else{bubble.innerHTML=md(msg.content||'');}

  wrap.appendChild(row);wrap.appendChild(bubble);

  if(!isUser&&msg.content&&!streaming){
    var acts=document.createElement('div');acts.className='sa-actions';
    var copyBtn=document.createElement('button');copyBtn.className='sa-act-btn';copyBtn.innerHTML='⎘ Copy';
    copyBtn.onclick=function(){navigator.clipboard&&navigator.clipboard.writeText(msg.content).then(function(){copyBtn.textContent='✓ Copied';setTimeout(function(){copyBtn.innerHTML='⎘ Copy';},1600);});};
    acts.appendChild(copyBtn);
    var upBtn=document.createElement('button');upBtn.className='sa-react-btn';upBtn.textContent='👍';
    var dnBtn=document.createElement('button');dnBtn.className='sa-react-btn';dnBtn.textContent='👎';
    upBtn.onclick=function(){reactions[idx]=reactions[idx]==='up'?null:'up';upBtn.style.opacity=reactions[idx]==='up'?'1':'.7';dnBtn.style.opacity=reactions[idx]==='down'?'1':'.3';};
    dnBtn.onclick=function(){reactions[idx]=reactions[idx]==='down'?null:'down';dnBtn.style.opacity=reactions[idx]==='down'?'1':'.7';upBtn.style.opacity=reactions[idx]==='up'?'1':'.3';};
    acts.appendChild(upBtn);acts.appendChild(dnBtn);
    wrap.appendChild(acts);
  }
  return wrap;
}

function renderAll(){
  msgsEl.innerHTML='';
  if(msgs.length===0){
    var w=document.createElement('div');w.className='sa-welcome';
    w.innerHTML='<div style="width:56px;height:56px;border-radius:50%;margin-bottom:14px;background:linear-gradient(135deg,'+CFG.accentColor+'18,'+CFG.accentColor+'35);display:flex;align-items:center;justify-content:center;font-size:24px">✦</div><p style="font-size:14px;color:#64748b;line-height:1.65;max-width:260px;margin:0">Ask me anything about your data. I can query, analyze, and manage your database.</p>';
    msgsEl.appendChild(w);
    return;
  }
  msgs.forEach(function(m,i){msgsEl.appendChild(renderMsg(m,i,false));});
  msgsEl.scrollTop=msgsEl.scrollHeight;
  newBtn.style.display='inline-block';
}

function setStatus(step,label){
  if(!step||step==='done'){statusBar.style.display='none';subtitleEl.textContent=watchTimer?'Connected to our team':CFG.subtitle;return;}
  var icon=step==='connecting'?'🔌':step==='schema'?'📋':step==='thinking'?'🧠':step==='querying'?'🔍':'✏️';
  statusBar.style.display='flex';
  statusBar.innerHTML='<span class="sa-dot" style="background:'+CFG.accentColor+'"></span><span class="sa-dot" style="background:'+CFG.accentColor+';animation-delay:.15s"></span><span class="sa-dot" style="background:'+CFG.accentColor+';animation-delay:.3s"></span><span style="margin-left:4px">'+icon+' '+esc(label)+'</span>';
  subtitleEl.textContent='● '+label;
}

/* ── Send ── */
function send(text){
  if(!text||isLoading)return;
  var userMsg={role:'user',content:text,time:Date.now()};
  msgs.push(userMsg);saveMsgs();
  renderAll();
  isLoading=true;sendBtn.disabled=true;stopBtn.style.display='flex';
  setStatus('connecting','Connecting...');

  var aiMsg={role:'assistant',content:'',time:Date.now()};
  msgs.push(aiMsg);
  var aiEl=renderMsg(aiMsg,msgs.length-1,true);
  msgsEl.appendChild(aiEl);
  msgsEl.scrollTop=msgsEl.scrollHeight;

  abortCtrl=new AbortController();

  var body=CFG.customerMode
    ?{message:text,conversationId:currentConversationId||undefined,externalUserId:customerId(),connectionString:CFG.connStr||undefined,filter:CFG.filter||undefined,metadata:CFG.context||undefined}
    :{messages:msgs.slice(0,-1).map(function(m){return{id:Math.random().toString(36).slice(2),role:m.role,parts:[{type:'text',text:m.content}]};}),connectionString:CFG.connStr||undefined,filter:CFG.filter||undefined,context:CFG.context||undefined,systemInstruction:CFG.systemInstruction||undefined,language:CFG.language||undefined,confirmWrites:CFG.confirmWrites||undefined};
  post(CFG.customerMode?'customer-chat':'chat',body,abortCtrl.signal).then(function(res){
    if(!res.ok)return res.json().then(function(e){throw new Error(e.error||'HTTP '+res.status);});
    if(CFG.customerMode){
      return res.json().then(function(data){
        if(data.conversationId)currentConversationId=data.conversationId;
        var responseText=data.response||data.welcomeMessage||'';
        if(data.welcomeMessage&&data.response){responseText=data.welcomeMessage+'\\n\\n'+data.response;}
        aiMsg.content=responseText;
        /* No reply means that a person is answering */
        if(responseText){aiEl.replaceWith(renderMsg(aiMsg,msgs.length-1,false));}
        else{msgs.pop();aiEl.remove();}
        saveMsgs();
        msgsEl.scrollTop=msgsEl.scrollHeight;
        done();
        if(data.escalated){ratingShown=false;watchForAgent();}
      });
    }
    var reader=res.body.getReader();var decoder=new TextDecoder();var raw='';
    function read(){
      return reader.read().then(function(r){
        if(r.done){
          aiMsg.content=replyText(raw+decoder.decode());saveMsgs();
          var finalEl=renderMsg(aiMsg,msgs.length-1,false);
          aiEl.replaceWith(finalEl);
          msgsEl.scrollTop=msgsEl.scrollHeight;
          done();return;
        }
        raw+=decoder.decode(r.value,{stream:true});
        var st=lastStatus(raw);if(st)setStatus(st.step,st.label);
        var shown=replyText(raw);
        if(shown!==aiMsg.content){aiMsg.content=shown;aiEl.querySelector('.sa-bubble-ai').innerHTML=md(shown);msgsEl.scrollTop=msgsEl.scrollHeight;}
        return read();
      });
    }
    return read();
  }).catch(function(e){
    if(e.name==='AbortError')return;
    aiMsg.content='❌ '+e.message;
    var errEl=renderMsg(aiMsg,msgs.length-1,false);
    aiEl.replaceWith(errEl);
    done();
  });
}

function done(){isLoading=false;sendBtn.disabled=false;stopBtn.style.display='none';setStatus('done','');abortCtrl=null;}

/* ── Events ── */
fab.onclick=function(){isOpen=!isOpen;panel.classList.toggle('sa-open',isOpen);if(isOpen)setTimeout(function(){inputEl.focus();},120);};
closeBtn.onclick=function(){isOpen=false;panel.classList.remove('sa-open');};
newBtn.onclick=function(){msgs=[];reactions={};saveMsgs();renderAll();newBtn.style.display='none';};
stopBtn.onclick=function(){if(abortCtrl)abortCtrl.abort();done();};
sendBtn.onclick=function(){var t=inputEl.value.trim();if(!t)return;inputEl.value='';inputEl.style.height='auto';send(t);};
inputEl.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendBtn.click();}});
inputEl.addEventListener('input',function(){this.style.height='auto';this.style.height=Math.min(this.scrollHeight,120)+'px';});
inputEl.addEventListener('focus',function(){document.getElementById('sa-input-wrap').style.borderColor=CFG.accentColor;document.getElementById('sa-input-wrap').style.boxShadow='0 0 0 3px '+CFG.accentColor+'1a';});
inputEl.addEventListener('blur',function(){document.getElementById('sa-input-wrap').style.borderColor='#e2e8f0';document.getElementById('sa-input-wrap').style.boxShadow='none';});

/* ── Public API ── */
/* ── Satisfaction Rating Prompt ── */
var ratingShown=false;
var currentConversationId=null;

function showRatingPrompt(){
  if(ratingShown||!currentConversationId)return;
  ratingShown=true;
  var ratingEl=document.createElement('div');
  ratingEl.className='sa-msg';
  ratingEl.style.cssText='display:flex;flex-direction:column;align-items:center;gap:8px;padding:16px;background:#fff;border:1px solid #e8edf3;border-radius:12px;margin:8px 0;box-shadow:0 2px 8px rgba(0,0,0,.05)';
  ratingEl.innerHTML='<p style="font-size:13px;color:#475569;font-weight:500;margin:0">How was your experience?</p><p style="font-size:11px;color:#94a3b8;margin:0">Rate your conversation (1-5)</p><div id="sa-rating-stars" style="display:flex;gap:6px;margin:8px 0"></div><p id="sa-rating-thanks" style="display:none;font-size:12px;color:#10b981;font-weight:500;margin:0">Thank you for your feedback!</p>';
  msgsEl.appendChild(ratingEl);
  msgsEl.scrollTop=msgsEl.scrollHeight;

  var starsEl=document.getElementById('sa-rating-stars');
  var thanksEl=document.getElementById('sa-rating-thanks');
  for(var i=1;i<=5;i++){
    (function(rating){
      var star=document.createElement('button');
      star.style.cssText='background:none;border:none;cursor:pointer;font-size:24px;padding:4px;transition:transform .15s;opacity:.6';
      star.textContent='★';
      star.onmouseenter=function(){star.style.transform='scale(1.2)';star.style.opacity='1';};
      star.onmouseleave=function(){star.style.transform='scale(1)';star.style.opacity='.6';};
      star.onclick=function(){
        submitRating(rating);
        starsEl.querySelectorAll('button').forEach(function(s,idx){
          s.style.color=idx<rating?CFG.accentColor:'#cbd5e1';
          s.style.opacity='1';
          s.style.cursor='default';
          s.onclick=null;
        });
        thanksEl.style.display='block';
      };
      starsEl.appendChild(star);
    })(i);
  }
}

function submitRating(rating){
  if(!currentConversationId)return;
  post('conversations/'+encodeURIComponent(currentConversationId)+'/rate',{rating:rating,externalUserId:customerId()}).catch(function(){});
}

window.SyncAgent={
  init:function(config){
    CFG.endpoint=(config.endpoint||'').replace(/\\/$/,'');
    if(CFG.endpoint&&(config.apiKey||config.connectionString))throw new Error("SyncAgent: with an endpoint, keep apiKey and connectionString on your server and don't pass them here");
    if(config.connectionString)console.warn('SyncAgent: this page contains your database connection string, and every visitor can read it. Use the endpoint option with @syncagent/server instead.');
    CFG.apiKey=config.apiKey||'';
    CFG.connStr=config.connectionString||'';
    CFG.accentColor=config.accentColor||'#10b981';
    CFG.title=config.title||'SyncAgent';
    CFG.subtitle=config.subtitle||'AI Database Assistant';
    CFG.persistKey=config.persistKey||null;
    CFG.filter=config.filter||null;
    CFG.context=config.context||null;
    CFG.systemInstruction=config.systemInstruction||null;
    CFG.language=config.language||null;
    CFG.confirmWrites=config.confirmWrites||false;
    CFG.customerMode=config.customerMode||false;
    CFG.externalUserId=config.externalUserId||null;
    titleEl.textContent=CFG.title;
    subtitleEl.textContent=CFG.subtitle;
    setColors(CFG.accentColor);
    if(config.position==='left'){fab.style.right='auto';fab.style.left='20px';panel.style.right='auto';panel.style.left='20px';}
    loadMsgs();renderAll();
    if(config.open){isOpen=true;panel.classList.add('sa-open');}
  },
  open:function(){isOpen=true;panel.classList.add('sa-open');},
  close:function(){isOpen=false;panel.classList.remove('sa-open');},
  toggle:function(){isOpen=!isOpen;panel.classList.toggle('sa-open',isOpen);},
  clearHistory:function(){stopWatching();lastAgentMsg=null;msgs=[];reactions={};ratingShown=false;currentConversationId=null;saveMsgs();renderAll();},
  /** Show the satisfaction rating prompt for a resolved conversation */
  showRating:function(conversationId){currentConversationId=conversationId;showRatingPrompt();},
  /** Set the current conversation ID (used by customer-chat integration) */
  setConversationId:function(id){if(id!==currentConversationId)stopWatching();currentConversationId=id;}
};
})();`;
}
