const WIDGET_JS = `
(function() {
  if (window.__syncagent_loaded) return;
  window.__syncagent_loaded = true;

  var API_BASE = '__API_BASE__';
  var API_KEY = '';
  var CONN_STR = '';
  var messages = [];
  var isOpen = false;
  var isLoading = false;

  var style = document.createElement('style');
  style.textContent = \`
    #sa-fab {
      position: fixed; bottom: 24px; right: 24px; z-index: 99999;
      width: 56px; height: 56px; border-radius: 50%;
      background: linear-gradient(135deg, #10b981, #059669);
      border: none; cursor: pointer; box-shadow: 0 4px 20px rgba(16,185,129,0.4);
      display: flex; align-items: center; justify-content: center;
      transition: transform 0.2s, box-shadow 0.2s;
    }
    #sa-fab:hover { transform: scale(1.1); box-shadow: 0 6px 28px rgba(16,185,129,0.5); }
    #sa-fab svg { width: 28px; height: 28px; fill: white; }
    #sa-panel {
      position: fixed; bottom: 96px; right: 24px; z-index: 99998;
      width: 400px; max-width: calc(100vw - 48px); height: 560px; max-height: calc(100vh - 120px);
      background: #fff; border-radius: 16px; box-shadow: 0 8px 40px rgba(0,0,0,0.15);
      display: flex; flex-direction: column; overflow: hidden;
      font-family: system-ui, -apple-system, sans-serif;
      opacity: 0; transform: translateY(16px) scale(0.95); pointer-events: none;
      transition: opacity 0.25s, transform 0.25s;
    }
    #sa-panel.sa-open { opacity: 1; transform: translateY(0) scale(1); pointer-events: auto; }
    @media (prefers-color-scheme: dark) {
      #sa-panel { background: #171717; color: #fafafa; }
      #sa-input { background: #262626; color: #fafafa; border-color: #333; }
      .sa-msg-ai { background: #262626 !important; }
    }
    #sa-header {
      padding: 16px; background: linear-gradient(135deg, #10b981, #059669);
      color: white; font-weight: 600; font-size: 15px;
      display: flex; align-items: center; justify-content: space-between;
    }
    #sa-header button { background: none; border: none; color: white; cursor: pointer; padding: 4px; }
    #sa-messages {
      flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 12px;
    }
    .sa-msg { max-width: 85%; padding: 10px 14px; border-radius: 12px; font-size: 14px; line-height: 1.5; word-wrap: break-word; }
    .sa-msg-user { align-self: flex-end; background: #10b981; color: white; border-bottom-right-radius: 4px; }
    .sa-msg-ai { align-self: flex-start; background: #f3f4f6; color: #1f2937; border-bottom-left-radius: 4px; }
    #sa-form { padding: 12px 16px; border-top: 1px solid #e5e7eb; display: flex; gap: 8px; }
    @media (prefers-color-scheme: dark) { #sa-form { border-color: #333; } }
    #sa-input {
      flex: 1; padding: 10px 14px; border: 1px solid #d1d5db; border-radius: 10px;
      font-size: 14px; outline: none; background: #fff;
    }
    #sa-input:focus { border-color: #10b981; box-shadow: 0 0 0 2px rgba(16,185,129,0.2); }
    #sa-send {
      padding: 10px 16px; background: #10b981; color: white; border: none;
      border-radius: 10px; cursor: pointer; font-weight: 600; font-size: 14px;
    }
    #sa-send:hover { background: #059669; }
    #sa-send:disabled { opacity: 0.5; cursor: not-allowed; }
    .sa-typing { display: flex; gap: 4px; padding: 4px 0; }
    .sa-typing span {
      width: 6px; height: 6px; background: #9ca3af; border-radius: 50%;
      animation: sa-bounce 1.2s infinite;
    }
    .sa-typing span:nth-child(2) { animation-delay: 0.2s; }
    .sa-typing span:nth-child(3) { animation-delay: 0.4s; }
    @keyframes sa-bounce { 0%, 80%, 100% { transform: translateY(0); } 40% { transform: translateY(-6px); } }
    .sa-welcome { text-align: center; color: #9ca3af; padding: 40px 20px; font-size: 14px; }
  \`;
  document.head.appendChild(style);

  var fab = document.createElement('button');
  fab.id = 'sa-fab';
  fab.innerHTML = '<svg viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/></svg>';
  fab.onclick = function() { isOpen = !isOpen; panel.classList.toggle('sa-open', isOpen); if (isOpen) inputEl.focus(); };
  document.body.appendChild(fab);

  var panel = document.createElement('div');
  panel.id = 'sa-panel';
  panel.innerHTML = \`
    <div id="sa-header">
      <span>✨ AI Assistant</span>
      <button onclick="document.getElementById('sa-panel').classList.remove('sa-open')">&times;</button>
    </div>
    <div id="sa-messages">
      <div class="sa-welcome">
        <p>Ask me anything about your data.</p>
        <p style="font-size:12px;margin-top:4px;color:#b0b0b0">I can query, create, update, and analyze your database.</p>
      </div>
    </div>
    <form id="sa-form">
      <input id="sa-input" type="text" placeholder="Ask about your data..." autocomplete="off" />
      <button id="sa-send" type="submit">Send</button>
    </form>
  \`;
  document.body.appendChild(panel);

  var messagesEl = document.getElementById('sa-messages');
  var inputEl = document.getElementById('sa-input');
  var formEl = document.getElementById('sa-form');

  function addMessage(role, text) {
    var welcome = messagesEl.querySelector('.sa-welcome');
    if (welcome) welcome.remove();
    var div = document.createElement('div');
    div.className = 'sa-msg sa-msg-' + (role === 'user' ? 'user' : 'ai');
    div.textContent = text;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return div;
  }

  function showTyping() {
    var div = document.createElement('div');
    div.className = 'sa-msg sa-msg-ai';
    div.id = 'sa-typing';
    div.innerHTML = '<div class="sa-typing"><span></span><span></span><span></span></div>';
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function removeTyping() {
    var el = document.getElementById('sa-typing');
    if (el) el.remove();
  }

  formEl.onsubmit = async function(e) {
    e.preventDefault();
    var text = inputEl.value.trim();
    if (!text || isLoading) return;

    inputEl.value = '';
    addMessage('user', text);
    messages.push({ role: 'user', content: text });

    isLoading = true;
    showTyping();

    try {
      var res = await fetch(API_BASE + '/api/v1/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + API_KEY },
        body: JSON.stringify({
          messages: messages.map(function(m) { return { id: Math.random().toString(36), role: m.role, parts: [{ type: 'text', text: m.content }] }; }),
          connectionString: CONN_STR
        }),
      });

      removeTyping();

      if (!res.ok) {
        var err = await res.json();
        addMessage('assistant', '❌ ' + (err.error || 'Something went wrong'));
        return;
      }

      var reader = res.body.getReader();
      var decoder = new TextDecoder();
      var aiText = '';
      var aiDiv = addMessage('assistant', '');

      while (true) {
        var result = await reader.read();
        if (result.done) break;
        var chunk = decoder.decode(result.value, { stream: true });
        var lines = chunk.split('\\n');
        for (var i = 0; i < lines.length; i++) {
          var line = lines[i].trim();
          if (line.startsWith('0:')) {
            try {
              var textContent = JSON.parse(line.substring(2));
              if (typeof textContent === 'string') {
                aiText += textContent;
                aiDiv.textContent = aiText;
                messagesEl.scrollTop = messagesEl.scrollHeight;
              }
            } catch(e) {}
          }
        }
      }

      if (aiText) messages.push({ role: 'assistant', content: aiText });
    } catch (err) {
      removeTyping();
      addMessage('assistant', '❌ Network error. Please try again.');
    } finally {
      isLoading = false;
      inputEl.focus();
    }
  };

  window.SyncAgent = {
    init: function(config) {
      API_KEY = config.apiKey || '';
      CONN_STR = config.connectionString || '';
      if (config.position === 'left') {
        fab.style.right = 'auto';
        fab.style.left = '24px';
        panel.style.right = 'auto';
        panel.style.left = '24px';
      }
      if (config.open) {
        isOpen = true;
        panel.classList.add('sa-open');
      }
    },
    open: function() { isOpen = true; panel.classList.add('sa-open'); },
    close: function() { isOpen = false; panel.classList.remove('sa-open'); },
    toggle: function() { isOpen = !isOpen; panel.classList.toggle('sa-open', isOpen); },
  };
})();
`;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || url.origin;
  const js = WIDGET_JS.replace(/__API_BASE__/g, appUrl);

  return new Response(js, {
    headers: {
      "Content-Type": "application/javascript",
      "Cache-Control": "public, max-age=3600",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
