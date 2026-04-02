"use client";

import Link from "next/link";
import { useState } from "react";
import { Navbar } from "@/app/_components/navbar";
import { Footer } from "@/app/_components/footer";

const LANGS = ["curl", "Node.js", "Python", "Go", "PHP", "Ruby", "Java", "C#", "Swift", "Dart", "Rust"] as const;
type Lang = (typeof LANGS)[number];

function Code({ children }: { children: string }) {
  return (
    <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto whitespace-pre">{children}</pre>
  );
}

function LangTabs({ examples }: { examples: Record<Lang, string> }) {
  const [active, setActive] = useState<Lang>("curl");
  return (
    <div>
      <div className="flex flex-wrap gap-1 bg-gray-800 rounded-t-xl p-2">
        {LANGS.map((l) => (
          <button key={l} onClick={() => setActive(l)} className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${active === l ? "bg-emerald-600 text-white" : "text-gray-400 hover:text-gray-200 hover:bg-gray-700"}`}>{l}</button>
        ))}
      </div>
      <pre className="p-4 bg-gray-900 text-gray-300 rounded-b-xl text-sm overflow-x-auto">{examples[active]}</pre>
    </div>
  );
}

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <Navbar />
      <div className="max-w-4xl mx-auto px-6 py-12 space-y-16">

        {/* Header */}
        <div>
          <p className="text-sm text-emerald-600 font-medium mb-3">Developers</p>
          <h1 className="text-4xl font-bold mb-4">Documentation</h1>
          <p className="text-[var(--muted-foreground)] text-lg">Everything you need to embed an AI database agent into your app.</p>
        </div>

        {/* Quick Start */}
        <section id="quick-start" className="space-y-5">
          <h2 className="text-2xl font-bold">Quick Start</h2>
          <div className="space-y-4">
            <div>
              <h3 className="font-semibold mb-2">1. Create a Project</h3>
              <p className="text-sm text-[var(--muted-foreground)]">
                <Link href="/auth/register" className="text-emerald-600 hover:underline">Sign up</Link>, go to the Dashboard, create a project, choose your database type, and copy your API key.
              </p>
            </div>
            <div>
              <h3 className="font-semibold mb-2">2. Install</h3>
              <Code>{`npm install @syncagent/react   # React apps
npm install @syncagent/js      # Node.js / any JS runtime`}</Code>
            </div>
            <div>
              <h3 className="font-semibold mb-2">3. Add to your app</h3>
              <Code>{`import { SyncAgentChat } from "@syncagent/react";

export default function App() {
  return (
    <SyncAgentChat
      config={{
        apiKey: "sa_your_key",
        connectionString: process.env.DATABASE_URL,
      }}
    />
  );
}`}</Code>
            </div>
            <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl text-sm">
              <p className="font-medium text-emerald-800 dark:text-emerald-200">🔒 Your database URL never leaves your code.</p>
              <p className="text-emerald-700 dark:text-emerald-300 mt-1">The connection string is passed from your app to our API at runtime only. We never store it.</p>
            </div>
          </div>
        </section>

        {/* React SDK */}
        <section id="react-sdk" className="space-y-6">
          <h2 className="text-2xl font-bold">React SDK — @syncagent/react</h2>

          <div className="space-y-3">
            <h3 className="font-semibold">SyncAgentChat — Drop-in widget</h3>
            <p className="text-sm text-[var(--muted-foreground)]">Renders a floating chat button or an inline panel. The fastest way to add an AI assistant.</p>
            <Code>{`import { SyncAgentChat } from "@syncagent/react";

// Floating widget (default)
<SyncAgentChat config={{ apiKey: "sa_your_key", connectionString: process.env.DATABASE_URL }} />

// Inline mode — embed inside a container
<SyncAgentChat config={{ apiKey: "...", connectionString: "..." }} mode="inline" />

// All props
<SyncAgentChat
  config={{ apiKey: "sa_your_key", connectionString: process.env.DATABASE_URL }}
  mode="floating"           // "floating" | "inline"
  position="bottom-right"   // "bottom-right" | "bottom-left"
  defaultOpen={false}
  title="✨ AI Assistant"
  placeholder="Ask about your data..."
  welcomeMessage="Ask me anything about your data."
  accentColor="#10b981"
  className="my-class"
/>`}</Code>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">SyncAgentProvider + useSyncAgent — Custom UI</h3>
            <p className="text-sm text-[var(--muted-foreground)]">Build your own chat UI using the hook.</p>
            <Code>{`import { SyncAgentProvider, useSyncAgent } from "@syncagent/react";

export default function App() {
  return (
    <SyncAgentProvider config={{ apiKey: "sa_your_key", connectionString: process.env.DATABASE_URL }}>
      <MyChat />
    </SyncAgentProvider>
  );
}

function MyChat() {
  const { messages, isLoading, error, sendMessage, stop, reset } = useSyncAgent();

  return (
    <div>
      {messages.map((msg, i) => (
        <div key={i}><strong>{msg.role}:</strong> {msg.content}</div>
      ))}
      {isLoading && <div>Thinking...</div>}
      {error && <div>Error: {error.message}</div>}
      <button onClick={() => sendMessage("Show all users")}>Ask</button>
      <button onClick={stop}>Stop</button>
      <button onClick={reset}>Clear</button>
    </div>
  );
}`}</Code>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">useSyncAgent — Return values</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)]">
                    <th className="text-left py-2 font-semibold">Name</th>
                    <th className="text-left py-2 font-semibold">Type</th>
                    <th className="text-left py-2 font-semibold">Description</th>
                  </tr>
                </thead>
                <tbody className="text-[var(--muted-foreground)]">
                  {[
                    ["messages", "Message[]", "Full conversation history"],
                    ["isLoading", "boolean", "True while the agent is streaming"],
                    ["error", "Error | null", "Last error, or null"],
                    ["sendMessage", "(content: string) => void", "Send a user message"],
                    ["stop", "() => void", "Abort the current stream"],
                    ["reset", "() => void", "Clear all messages"],
                  ].map(([name, type, desc]) => (
                    <tr key={name} className="border-b border-[var(--border)]">
                      <td className="py-2 font-mono text-xs text-[var(--foreground)]">{name}</td>
                      <td className="py-2 font-mono text-xs">{type}</td>
                      <td className="py-2">{desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">useSyncAgent without Provider</h3>
            <Code>{`import { SyncAgentClient } from "@syncagent/js";
import { useSyncAgent } from "@syncagent/react";

const client = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
});

function MyChat() {
  const { messages, sendMessage } = useSyncAgent({ client });
}`}</Code>
          </div>
        </section>

        {/* JS SDK */}
        <section id="javascript-sdk" className="space-y-5">
          <h2 className="text-2xl font-bold">JavaScript SDK — @syncagent/js</h2>
          <Code>{`import { SyncAgentClient } from "@syncagent/js";

const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
});

// Streaming
await agent.chat(
  [{ role: "user", content: "Show all orders over $500" }],
  {
    onToken: (token) => process.stdout.write(token),
    onComplete: (text) => console.log("\\nDone"),
    onError: (err) => console.error(err),
  }
);

// Non-streaming (await full response)
const result = await agent.chat([{ role: "user", content: "Count all users" }]);
console.log(result.text);

// Schema discovery
const schema = await agent.getSchema();

// Multi-turn conversation
const history = [];
history.push({ role: "user", content: "Show top 5 customers" });
const r1 = await agent.chat(history);
history.push({ role: "assistant", content: r1.text });
history.push({ role: "user", content: "Now email all of them" });
const r2 = await agent.chat(history);

// Abort / cancel
const controller = new AbortController();
agent.chat(history, { signal: controller.signal });
controller.abort();`}</Code>
        </section>

        {/* Custom Tools */}
        <section id="custom-tools" className="space-y-6">
          <h2 className="text-2xl font-bold">Custom Tools</h2>
          <div className="p-4 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-xl text-sm">
            <p className="font-medium text-purple-800 dark:text-purple-200">🧩 Give the agent capabilities beyond your database.</p>
            <p className="text-purple-700 dark:text-purple-300 mt-1">Tools run entirely in your app — SyncAgent only sees the schema and the result you return, never your implementation.</p>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">JS SDK example</h3>
            <Code>{`import { SyncAgentClient } from "@syncagent/js";

const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
  tools: {
    sendEmail: {
      description: "Send an email to a user",
      inputSchema: {
        to:      { type: "string", description: "Recipient email address" },
        subject: { type: "string", description: "Email subject line" },
        body:    { type: "string", description: "Email body (plain text)" },
      },
      execute: async ({ to, subject, body }) => {
        await mailer.send({ to, subject, text: body });
        return { sent: true, to };
      },
    },
  },
});

await agent.chat(
  [{ role: "user", content: "Email all users whose subscription expired" }],
  { onToolCall: (name, args, result) => console.log(name, result) }
);`}</Code>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">React SDK example</h3>
            <Code>{`<SyncAgentChat
  config={{
    apiKey: "sa_your_key",
    connectionString: process.env.DATABASE_URL,
    tools: {
      createInvoice: {
        description: "Create a Stripe invoice for a customer",
        inputSchema: {
          customerId: { type: "string", description: "Stripe customer ID" },
          amount:     { type: "number", description: "Amount in cents" },
          memo:       { type: "string", description: "Invoice memo", required: false },
        },
        execute: async ({ customerId, amount, memo }) => {
          const inv = await stripe.invoices.create({ customer: customerId, description: memo });
          return { invoiceId: inv.id };
        },
      },
    },
  }}
/>`}</Code>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">Tool definition reference</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)]">
                    <th className="text-left py-2 font-semibold">Field</th>
                    <th className="text-left py-2 font-semibold">Type</th>
                    <th className="text-left py-2 font-semibold">Description</th>
                  </tr>
                </thead>
                <tbody className="text-[var(--muted-foreground)]">
                  {[
                    ["description", "string", "What the tool does — the AI reads this to decide when to call it"],
                    ["inputSchema", "object", "Map of parameter names to ToolParameter definitions"],
                    ["inputSchema.*.type", `"string" | "number" | "boolean" | "object" | "array"`, "Parameter type"],
                    ["inputSchema.*.description", "string?", "Helps the AI know what value to pass"],
                    ["inputSchema.*.required", "boolean?", "Defaults to true — set false for optional params"],
                    ["inputSchema.*.enum", "string[]?", "Restrict to specific values"],
                    ["execute", "(args) => any | Promise<any>", "Your function — runs in your app, not on our servers"],
                  ].map(([f, t, d]) => (
                    <tr key={f} className="border-b border-[var(--border)]">
                      <td className="py-2 font-mono text-xs text-[var(--foreground)]">{f}</td>
                      <td className="py-2 font-mono text-xs">{t}</td>
                      <td className="py-2">{d}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Vanilla JS Widget */}
        <section className="space-y-4">
          <h2 className="text-2xl font-bold">Script Widget (Vanilla JS)</h2>
          <p className="text-sm text-[var(--muted-foreground)]">No npm required — drop a script tag into any HTML page. Supports markdown, status events, reactions, and persistence.</p>
          <Code>{`<script src="https://syncagent.dev/api/v1/widget"></script>
<script>
  SyncAgent.init({
    apiKey: "sa_your_key",
    connectionString: "your_database_url",
    position: "right",  // "right" or "left"
    open: false,        // start open?
  });

  // Programmatic control
  SyncAgent.open();
  SyncAgent.close();
  SyncAgent.toggle();
</script>`}</Code>
        </section>

        {/* REST API */}
        <section id="rest-api" className="space-y-6">
          <h2 className="text-2xl font-bold">REST API</h2>
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl text-sm">
            <p className="font-medium text-blue-800 dark:text-blue-200">🌐 Works with any language.</p>
            <p className="text-blue-700 dark:text-blue-300 mt-1">SyncAgent is a standard REST API. If your language can make HTTP requests, it can use SyncAgent — no SDK required.</p>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">POST /api/v1/chat</h3>
            <p className="text-sm text-[var(--muted-foreground)]">Send a message to the AI agent. Returns a plain text streaming response.</p>
            <LangTabs examples={{
              curl: `curl -X POST https://syncagent.dev/api/v1/chat \\\n  -H "Authorization: Bearer sa_your_key" \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "connectionString": "mongodb+srv://user:pass@cluster/db",\n    "messages": [{\n      "id": "1",\n      "role": "user",\n      "parts": [{ "type": "text", "text": "Show all active users" }]\n    }]\n  }'`,
              "Node.js": `const res = await fetch("https://syncagent.dev/api/v1/chat", {\n  method: "POST",\n  headers: { "Authorization": "Bearer sa_your_key", "Content-Type": "application/json" },\n  body: JSON.stringify({\n    connectionString: "mongodb+srv://user:pass@cluster/db",\n    messages: [{ id: "1", role: "user", parts: [{ type: "text", text: "Show all active users" }] }],\n  }),\n});\nconst reader = res.body.getReader();\nconst decoder = new TextDecoder();\nwhile (true) {\n  const { done, value } = await reader.read();\n  if (done) break;\n  process.stdout.write(decoder.decode(value));\n}`,
              Python: `import requests\n\nres = requests.post(\n    "https://syncagent.dev/api/v1/chat",\n    headers={"Authorization": "Bearer sa_your_key"},\n    json={\n        "connectionString": "mongodb+srv://user:pass@cluster/db",\n        "messages": [{"id": "1", "role": "user", "parts": [{"type": "text", "text": "Show all active users"}]}]\n    },\n    stream=True\n)\nfor chunk in res.iter_content(decode_unicode=True):\n    print(chunk, end="")`,
              Go: `body, _ := json.Marshal(map[string]any{\n    "connectionString": "mongodb+srv://user:pass@cluster/db",\n    "messages": []map[string]any{{"id": "1", "role": "user", "parts": []map[string]string{{"type": "text", "text": "Show all active users"}}}},\n})\nreq, _ := http.NewRequest("POST", "https://syncagent.dev/api/v1/chat", bytes.NewReader(body))\nreq.Header.Set("Authorization", "Bearer sa_your_key")\nreq.Header.Set("Content-Type", "application/json")\nres, _ := http.DefaultClient.Do(req)\nio.Copy(os.Stdout, res.Body)`,
              PHP: `$ch = curl_init("https://syncagent.dev/api/v1/chat");\ncurl_setopt_array($ch, [\n    CURLOPT_POST => true,\n    CURLOPT_RETURNTRANSFER => true,\n    CURLOPT_HTTPHEADER => ["Authorization: Bearer sa_your_key", "Content-Type: application/json"],\n    CURLOPT_POSTFIELDS => json_encode(["connectionString" => "mongodb+srv://...", "messages" => [["id" => "1", "role" => "user", "parts" => [["type" => "text", "text" => "Show all active users"]]]]]),\n]);\necho curl_exec($ch);`,
              Ruby: `require "net/http"\nuri = URI("https://syncagent.dev/api/v1/chat")\nreq = Net::HTTP::Post.new(uri, {"Authorization" => "Bearer sa_your_key", "Content-Type" => "application/json"})\nreq.body = {connectionString: "mongodb+srv://...", messages: [{id: "1", role: "user", parts: [{type: "text", text: "Show all active users"}]}]}.to_json\nNet::HTTP.start(uri.hostname, uri.port, use_ssl: true) { |h| h.request(req) { |r| r.read_body { |c| print c } } }`,
              Java: `HttpClient client = HttpClient.newHttpClient();\nHttpRequest req = HttpRequest.newBuilder()\n    .uri(URI.create("https://syncagent.dev/api/v1/chat"))\n    .header("Authorization", "Bearer sa_your_key")\n    .header("Content-Type", "application/json")\n    .POST(HttpRequest.BodyPublishers.ofString("{\\"connectionString\\":\\"mongodb+srv://...\\",\\"messages\\":[{\\"id\\":\\"1\\",\\"role\\":\\"user\\",\\"parts\\":[{\\"type\\":\\"text\\",\\"text\\":\\"Show all active users\\"}]}]}"))\n    .build();\nSystem.out.println(client.send(req, HttpResponse.BodyHandlers.ofString()).body());`,
              "C#": `using var client = new HttpClient();\nclient.DefaultRequestHeaders.Add("Authorization", "Bearer sa_your_key");\nvar res = await client.PostAsync("https://syncagent.dev/api/v1/chat",\n    new StringContent("{\\"connectionString\\":\\"mongodb+srv://...\\",\\"messages\\":[{\\"id\\":\\"1\\",\\"role\\":\\"user\\",\\"parts\\":[{\\"type\\":\\"text\\",\\"text\\":\\"Show all active users\\"}]}]}",\n    System.Text.Encoding.UTF8, "application/json"));\nConsole.WriteLine(await res.Content.ReadAsStringAsync());`,
              Swift: `var req = URLRequest(url: URL(string: "https://syncagent.dev/api/v1/chat")!)\nreq.httpMethod = "POST"\nreq.setValue("Bearer sa_your_key", forHTTPHeaderField: "Authorization")\nreq.setValue("application/json", forHTTPHeaderField: "Content-Type")\nreq.httpBody = try? JSONSerialization.data(withJSONObject: ["connectionString": "mongodb+srv://...", "messages": [["id": "1", "role": "user", "parts": [["type": "text", "text": "Show all active users"]]]]])\nlet (data, _) = try await URLSession.shared.data(for: req)\nprint(String(data: data, encoding: .utf8)!)`,
              Dart: `final res = await http.post(\n  Uri.parse('https://syncagent.dev/api/v1/chat'),\n  headers: {'Authorization': 'Bearer sa_your_key', 'Content-Type': 'application/json'},\n  body: jsonEncode({'connectionString': 'mongodb+srv://...', 'messages': [{'id': '1', 'role': 'user', 'parts': [{'type': 'text', 'text': 'Show all active users'}]}]}),\n);\nprint(res.body);`,
              Rust: `let res = reqwest::Client::new()\n    .post("https://syncagent.dev/api/v1/chat")\n    .header("Authorization", "Bearer sa_your_key")\n    .json(&serde_json::json!({"connectionString": "mongodb+srv://...", "messages": [{"id": "1", "role": "user", "parts": [{"type": "text", "text": "Show all active users"}]}]}))\n    .send().await?;\nprintln!("{}", res.text().await?);`,
            }} />
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">POST /api/v1/schema</h3>
            <p className="text-sm text-[var(--muted-foreground)]">Discover your database schema.</p>
            <Code>{`curl -X POST https://syncagent.dev/api/v1/schema \\
  -H "Authorization: Bearer sa_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{ "connectionString": "mongodb+srv://user:pass@cluster/db" }'`}</Code>
          </div>
        </section>

        {/* Permissions */}
        <section className="space-y-4">
          <h2 className="text-2xl font-bold">Permissions & Safety</h2>
          <p className="text-sm text-[var(--muted-foreground)]">Configure which operations the agent can perform per project in the Dashboard:</p>
          <ul className="list-disc pl-6 space-y-1 text-sm text-[var(--muted-foreground)]">
            <li><strong className="text-[var(--foreground)]">read</strong> — query, count, aggregate</li>
            <li><strong className="text-[var(--foreground)]">create</strong> — insert new records</li>
            <li><strong className="text-[var(--foreground)]">update</strong> — modify existing records</li>
            <li><strong className="text-[var(--foreground)]">delete</strong> — remove records (always confirms first)</li>
          </ul>
          <p className="text-sm text-[var(--muted-foreground)]">Built-in safety: empty filter deletes are blocked, results capped at 50, agent confirms before writes, connection string never stored.</p>
        </section>

        {/* New features */}
        <section className="space-y-5">
          <h2 className="text-2xl font-bold">New Features</h2>

          <div className="space-y-3">
            <h3 className="font-semibold">Conversation persistence</h3>
            <p className="text-sm text-[var(--muted-foreground)]">Pass <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">persistKey</code> to save chat history to localStorage across page refreshes.</p>
            <Code>{`<SyncAgentChat
  config={{ apiKey: "...", connectionString: "..." }}
  persistKey="project-123"   // unique per project or user
/>`}</Code>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">Context injection</h3>
            <p className="text-sm text-[var(--muted-foreground)]">Inject per-message context so the agent knows what the user is looking at.</p>
            <Code>{`<SyncAgentChat
  config={{ apiKey: "...", connectionString: "..." }}
  context={{ userId: currentUser.id, page: "orders", selectedId: "ord_123" }}
/>`}</Code>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">onData — react to query results</h3>
            <p className="text-sm text-[var(--muted-foreground)]">Called whenever a DB tool returns structured data. Use it to update your own UI components.</p>
            <Code>{`<SyncAgentChat
  config={{ apiKey: "...", connectionString: "..." }}
  onData={(data) => {
    // data.collection, data.data[], data.count
    if (data.collection === "orders") setOrders(data.data);
  }}
/>`}</Code>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">Message reactions</h3>
            <p className="text-sm text-[var(--muted-foreground)]">👍/👎 buttons on AI responses. Use <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">onReaction</code> to track feedback.</p>
            <Code>{`<SyncAgentChat
  config={{ apiKey: "...", connectionString: "..." }}
  onReaction={(messageIndex, reaction, content) => {
    // reaction: "up" | "down"
    analytics.track("chat_reaction", { reaction, content });
  }}
/>`}</Code>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">baseUrl — development mode</h3>
            <p className="text-sm text-[var(--muted-foreground)]">Override the API URL to point at your local server during development.</p>
            <Code>{`// Development
const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
  baseUrl: "http://localhost:3100",
});

// Production (default — can omit)
baseUrl: "https://syncagent.dev"`}</Code>
          </div>
        </section>

        {/* Multi-tenancy */}
        <section className="space-y-5">
          <h2 className="text-2xl font-bold">Multi-tenant SaaS</h2>
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl text-sm">
            <p className="font-medium text-blue-800 dark:text-blue-200">🏢 Building a SaaS app? Use the <code className="font-mono">filter</code> prop.</p>
            <p className="text-blue-700 dark:text-blue-300 mt-1">
              When multiple organizations share the same database, pass <code className="font-mono text-xs bg-blue-100 dark:bg-blue-800 px-1.5 py-0.5 rounded">filter</code> to scope every agent operation to the current user&apos;s organization. Enforced server-side — the agent cannot query outside this scope.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">React SDK</h3>
            <Code>{`<SyncAgentChat
  config={{
    apiKey: "sa_your_key",
    connectionString: process.env.DATABASE_URL,
    filter: { organizationId: currentUser.orgId },
  }}
/>

// Every operation is now scoped:
// "Show all orders" → db.orders.find({ organizationId: "org_123" })
// "Count users"     → db.users.countDocuments({ organizationId: "org_123" })
// "Add a product"   → db.products.insertOne({ ...doc, organizationId: "org_123" })`}</Code>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">JS SDK</h3>
            <Code>{`const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
  filter: { organizationId: currentUser.orgId },
});`}</Code>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">Common patterns</h3>
            <Code>{`filter: { organizationId: org.id }         // by organization
filter: { tenant: "acme-corp" }            // by tenant slug
filter: { userId: currentUser.id }         // personal data only
filter: { orgId: org.id, deleted: false }  // multiple conditions
filter: { tenant_id: tenant.id }           // SQL databases`}</Code>
          </div>

          <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-sm">
            <p className="font-medium text-amber-800 dark:text-amber-200">⚠️ Without <code className="font-mono">filter</code></p>
            <p className="text-amber-700 dark:text-amber-300 mt-1">The agent queries everything in the database. This is fine for single-tenant apps, internal tools, or admin dashboards where full access is intended.</p>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">Per-user operation restrictions</h3>
            <p className="text-sm text-[var(--muted-foreground)]">
              Use <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">operations</code> to give different users different levels of access. The client can only restrict further — never grant more than the project dashboard allows.
            </p>
            <Code>{`// Read-only for regular users
<SyncAgentChat
  config={{
    apiKey: "sa_your_key",
    connectionString: process.env.DATABASE_URL,
    filter: { organizationId: currentUser.orgId },
    operations: ["read"],
  }}
/>

// Full access for admins
<SyncAgentChat
  config={{
    apiKey: "sa_your_key",
    connectionString: process.env.DATABASE_URL,
    filter: { organizationId: currentUser.orgId },
    operations: currentUser.role === "admin"
      ? ["read", "create", "update", "delete"]
      : ["read"],
  }}
/>`}</Code>
          </div>
        </section>

        {/* Trial period */}
        <section className="space-y-4">
          <h2 className="text-2xl font-bold">Trial Period</h2>
          <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl text-sm">
            <p className="font-medium text-emerald-800 dark:text-emerald-200">🎁 Every new project gets a 14-day trial with 500 free requests.</p>
            <p className="text-emerald-700 dark:text-emerald-300 mt-1">No credit card required. After the trial, the project moves to the Free plan (100 requests/month).</p>
          </div>
        </section>

        {/* Plans */}
        <section className="space-y-4">
          <h2 className="text-2xl font-bold">Plans & Limits</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  <th className="text-left py-2 font-semibold">Plan</th>
                  <th className="text-left py-2 font-semibold">Requests/Month</th>
                  <th className="text-left py-2 font-semibold">Collections</th>
                  <th className="text-left py-2 font-semibold">Price</th>
                </tr>
              </thead>
              <tbody className="text-[var(--muted-foreground)]">
                {[
                  ["Free", "100", "5", "GH₵0"],
                  ["Starter", "5,000", "20", "GH₵150/mo"],
                  ["Pro", "50,000", "Unlimited", "GH₵500/mo"],
                  ["Enterprise", "Unlimited", "Unlimited", "Custom"],
                ].map(([plan, req, col, price]) => (
                  <tr key={plan} className="border-b border-[var(--border)]">
                    <td className="py-2">{plan}</td>
                    <td className="py-2">{req}</td>
                    <td className="py-2">{col}</td>
                    <td className="py-2">{price}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm">
            <Link href="/pricing" className="text-emerald-600 hover:underline">View full pricing →</Link>
          </p>
        </section>

      </div>
      <Footer />
    </div>
  );
}
