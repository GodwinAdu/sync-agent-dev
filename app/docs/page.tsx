       "use client";

import Link from "next/link";
import { Navbar } from "@/app/_components/navbar";
import { Footer } from "@/app/_components/footer";
import { CodeBlock } from "@/app/_components/code-block";

// ─── Helpers ──────────────────────────────────────────────────────────────────
function Code({ children, lang = "typescript" }: { children: string; lang?: string }) {
  return <CodeBlock language={lang}>{children}</CodeBlock>;
}

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="space-y-5 scroll-mt-20">
      <h2 className="text-2xl font-bold border-b border-[var(--border)] pb-3">{title}</h2>
      {children}
    </section>
  );
}

function Sub({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-base text-[var(--foreground)]">{title}</h3>
      {children}
    </div>
  );
}

function Note({ type = "info", children }: { type?: "info" | "warning" | "tip" | "security"; children: React.ReactNode }) {
  const styles = {
    info:     { bg: "bg-blue-50 dark:bg-blue-900/20",     border: "border-blue-200 dark:border-blue-800",     icon: "ℹ️",  text: "text-blue-800 dark:text-blue-200" },
    warning:  { bg: "bg-amber-50 dark:bg-amber-900/20",   border: "border-amber-200 dark:border-amber-800",   icon: "⚠️",  text: "text-amber-800 dark:text-amber-200" },
    tip:      { bg: "bg-emerald-50 dark:bg-emerald-900/20", border: "border-emerald-200 dark:border-emerald-800", icon: "💡", text: "text-emerald-800 dark:text-emerald-200" },
    security: { bg: "bg-purple-50 dark:bg-purple-900/20", border: "border-purple-200 dark:border-purple-800", icon: "🔒", text: "text-purple-800 dark:text-purple-200" },
  };
  const s = styles[type];
  return (
    <div className={`p-4 ${s.bg} border ${s.border} rounded-xl text-sm`}>
      <p className={`${s.text} leading-relaxed`}><span className="mr-2">{s.icon}</span>{children}</p>
    </div>
  );
}

function PropTable({ rows }: { rows: [string, string, string, string][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[var(--border)]">
            <th className="text-left py-2 font-semibold pr-4">Prop</th>
            <th className="text-left py-2 font-semibold pr-4">Type</th>
            <th className="text-left py-2 font-semibold pr-4">Default</th>
            <th className="text-left py-2 font-semibold">Description</th>
          </tr>
        </thead>
        <tbody className="text-[var(--muted-foreground)]">
          {rows.map(([prop, type, def, desc]) => (
            <tr key={prop} className="border-b border-[var(--border)]">
              <td className="py-2 pr-4 font-mono text-xs text-[var(--foreground)]">{prop}</td>
              <td className="py-2 pr-4 font-mono text-xs">{type}</td>
              <td className="py-2 pr-4 font-mono text-xs text-[var(--muted-foreground)]">{def}</td>
              <td className="py-2">{desc}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Nav items ────────────────────────────────────────────────────────────────
const NAV = [
  { id: "overview",       label: "Overview" },
  { id: "choose-mode",    label: "Choose Your Mode" },
  { id: "quickstart",     label: "Quick Start" },
  { id: "databases",      label: "Databases" },
  { id: "react-sdk",      label: "React SDK" },
  { id: "js-sdk",         label: "JS SDK" },
  { id: "nextjs-sdk",     label: "Next.js SDK" },
  { id: "vue-sdk",        label: "Vue SDK" },
  { id: "angular-sdk",    label: "Angular SDK" },
  { id: "customer-agent-mode", label: "Customer Agent Mode" },
  { id: "customer-chat-widget", label: "Customer Chat Widget" },
  { id: "guest-identification", label: "Guest Identification" },
  { id: "conversation-flows", label: "Conversation Flows" },
  { id: "unified-dual-mode", label: "Unified Dual Mode" },
  { id: "custom-tools",   label: "Custom Tools" },
  { id: "tools-only",      label: "Tools-Only Mode" },
  { id: "multitenancy",   label: "Multi-tenancy" },
  { id: "operations",     label: "Operations" },
  { id: "context",        label: "Context & Auto Page" },
  { id: "customization",   label: "Customization" },
  { id: "persistence",    label: "Persistence" },
  { id: "vanilla-widget", label: "Vanilla Widget" },
  { id: "rest-api",       label: "REST API" },
  { id: "webhooks",       label: "Webhooks" },
  { id: "security",       label: "Security" },
  { id: "plans",          label: "Plans & Limits" },
  { id: "dashboard-setup", label: "Dashboard Setup" },
  { id: "error-handling", label: "Error Handling" },
  { id: "migration",      label: "Migration Guide" },
  { id: "changelog",      label: "Changelog" },
];

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function DocsPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <Navbar />
      <div className="max-w-7xl mx-auto px-6 py-12 flex gap-10">

        {/* Sidebar nav */}
        <aside className="hidden lg:block w-52 shrink-0">
          <nav className="sticky top-24 space-y-1">
            <p className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider mb-3">Documentation</p>
            {NAV.map(n => (
              <a key={n.id} href={`#${n.id}`} className="block px-3 py-1.5 text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] rounded-lg transition">
                {n.label}
              </a>
            ))}
          </nav>
        </aside>

        {/* Content */}
        <main className="flex-1 min-w-0 space-y-16">

          {/* Header */}
          <div>
            <p className="text-sm text-emerald-600 font-medium mb-2">Developers</p>
            <h1 className="text-4xl font-bold mb-4">Documentation</h1>
            <p className="text-[var(--muted-foreground)] text-lg max-w-2xl">
              Everything you need to embed an AI database agent into your app — from first install to production multi-tenant SaaS.
            </p>
          </div>

          {/* Overview */}
          <Section id="overview" title="Overview">
            <p className="text-[var(--muted-foreground)] leading-relaxed">
              SyncAgent lets you embed an AI assistant into any app that can query, analyze, and manage your database using natural language.
              Your users type questions like <em>"Show me all orders over $500 from last month"</em> and the agent translates them into real database queries — no SQL or code required.
            </p>
            <div className="grid md:grid-cols-3 gap-4">
              {[
                { icon: "🔌", title: "Connect any database", desc: "MongoDB, PostgreSQL, MySQL, SQLite, SQL Server, Supabase — one SDK for all." },
                { icon: "🧠", title: "AI-powered queries", desc: "Natural language → real queries. The agent understands your schema automatically." },
                { icon: "🔒", title: "Your data stays yours", desc: "Connection strings are never stored. Passed at runtime, used once, discarded." },
              ].map(f => (
                <div key={f.title} className="p-4 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                  <div className="text-2xl mb-2">{f.icon}</div>
                  <div className="font-semibold text-sm mb-1">{f.title}</div>
                  <div className="text-xs text-[var(--muted-foreground)]">{f.desc}</div>
                </div>
              ))}
            </div>
          </Section>

          {/* Choose Your Mode */}
          <Section id="choose-mode" title="Choose Your Mode">
            <p className="text-sm text-[var(--muted-foreground)] mb-4">Not sure which mode fits your use case? Use this decision tree to pick the right one.</p>
            <div className="grid md:grid-cols-3 gap-4">
              {[
                {
                  icon: "🗄️",
                  title: "Database Agent Mode",
                  desc: "For internal tools, admin dashboards, analytics. Your users query the database directly using natural language.",
                  best: "Admin panels, internal dashboards, data exploration tools.",
                },
                {
                  icon: "💬",
                  title: "Customer Agent Mode",
                  desc: "For customer-facing support widgets. Messages go through a support pipeline (persona, knowledge base, flows, escalation).",
                  best: "Help desks, support chat, customer portals.",
                },
                {
                  icon: "⚡",
                  title: "Dual Mode",
                  desc: "Both modes in one app. Admin staff get database access, customers get the support pipeline.",
                  best: "SaaS platforms where admins and customers coexist.",
                },
              ].map(m => (
                <div key={m.title} className="p-4 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                  <div className="text-2xl mb-2">{m.icon}</div>
                  <div className="font-semibold text-sm mb-1">{m.title}</div>
                  <div className="text-xs text-[var(--muted-foreground)] mb-2">{m.desc}</div>
                  <div className="text-xs"><strong className="text-[var(--foreground)]">Best for:</strong> <span className="text-[var(--muted-foreground)]">{m.best}</span></div>
                </div>
              ))}
            </div>
            <Sub title="Decision Flowchart">
              <div className="p-4 border border-[var(--border)] rounded-xl bg-[var(--card)] text-sm space-y-2">
                <p className="text-[var(--muted-foreground)]">
                  <span className="font-medium text-[var(--foreground)]">Q: Do your users need to query a database?</span><br />
                  → <strong>Yes</strong> → <span className="text-emerald-600 font-medium">Database Agent Mode</span>
                </p>
                <p className="text-[var(--muted-foreground)]">
                  <span className="font-medium text-[var(--foreground)]">Q: Do you need AI-powered customer support?</span><br />
                  → <strong>Yes</strong> → <span className="text-emerald-600 font-medium">Customer Agent Mode</span>
                </p>
                <p className="text-[var(--muted-foreground)]">
                  <span className="font-medium text-[var(--foreground)]">Q: Do you need both?</span><br />
                  → <strong>Yes</strong> → <span className="text-emerald-600 font-medium">Dual Mode</span>
                </p>
              </div>
            </Sub>
            <Note type="tip">You can always switch modes later by updating your SDK configuration. No data migration required.</Note>
          </Section>

          {/* Quick Start */}
          <Section id="quickstart" title="Quick Start">
            <Sub title="Step 1 — Create a project">
              <p className="text-sm text-[var(--muted-foreground)]">
                <Link href="/auth/register" className="text-emerald-600 hover:underline">Sign up</Link> → Dashboard → New Project → choose your database type → copy your API key.
              </p>
              <Note type="tip">Your API key starts with <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">sa_</code>. Keep it secret — treat it like a password.</Note>
            </Sub>
            <Sub title="Step 2 — Install">
              <Code lang="bash">{`# React apps
npm install @syncagent/react @syncagent/js

# Next.js apps (server-safe helpers)
npm install @syncagent/nextjs @syncagent/js @syncagent/react

# Vue 3 apps
npm install @syncagent/vue @syncagent/js

# Angular apps
npm install @syncagent/angular @syncagent/js

# Node.js / any JS runtime
npm install @syncagent/js`}</Code>
            </Sub>
            <Sub title="Step 3 — Add the widget (React)">
              <Code lang="tsx">{`import { SyncAgentChat } from "@syncagent/react";

export default function App() {
  return (
    <SyncAgentChat
      config={{
        apiKey: process.env.NEXT_PUBLIC_SYNCAGENT_KEY,
        connectionString: process.env.DATABASE_URL,
      }}
    />
  );
}`}</Code>
              <Note type="security">Never expose your database connection string in client-side code. In Next.js, use a server action or API route to pass it securely. See the Security section below.</Note>
            </Sub>
            <Sub title="Step 4 — That's it">
              <p className="text-sm text-[var(--muted-foreground)]">
                A floating chat button appears in the bottom-right corner. Your users can now query your database in plain English.
                The agent auto-discovers your schema on the first request and caches it for 5 minutes. If the schema changes mid-conversation, the agent automatically detects stale schema errors and refreshes it.
              </p>
            </Sub>
          </Section>

          {/* Databases */}
          <Section id="databases" title="Supported Databases">
            <p className="text-sm text-[var(--muted-foreground)]">Pass your connection string in the <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">connectionString</code> config. The agent auto-detects the format.</p>
            <div className="space-y-3">
              {[
                { name: "MongoDB", color: "text-green-600", conn: "mongodb+srv://user:pass@cluster.mongodb.net/mydb", note: "Include the database name at the end of the URL." },
                { name: "PostgreSQL", color: "text-blue-600", conn: "postgresql://user:pass@host:5432/mydb", note: "Works with Neon, Railway, Render, Supabase direct connection, etc." },
                { name: "MySQL", color: "text-orange-600", conn: "mysql://user:pass@host:3306/mydb", note: "Works with PlanetScale, Railway, AWS RDS, etc." },
                { name: "SQLite", color: "text-gray-600", conn: "/absolute/path/to/database.sqlite", note: "Use an absolute path. Relative paths are resolved from the server working directory." },
                { name: "SQL Server", color: "text-red-600", conn: "Server=host,1433;Database=mydb;User Id=user;Password=pass;Encrypt=true;", note: "Works with Azure SQL, AWS RDS SQL Server, on-premise." },
                { name: "Supabase", color: "text-teal-600", conn: "https://xxx.supabase.co|your-anon-key", note: "Use the project URL and anon/service key separated by |. Uses the REST API, not direct PostgreSQL." },
              ].map(db => (
                <div key={db.name} className="p-4 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                  <div className={`font-bold text-sm mb-2 ${db.color}`}>{db.name}</div>
                  <Code lang="text">{db.conn}</Code>
                  <p className="text-xs text-[var(--muted-foreground)] mt-2">{db.note}</p>
                </div>
              ))}
            </div>
          </Section>

          {/* React SDK */}
          <Section id="react-sdk" title="React SDK — @syncagent/react">
            <Sub title="Drop-in floating widget">
              <p className="text-sm text-[var(--muted-foreground)]">The simplest integration. Renders a floating chat button that opens a full-featured chat panel.</p>
              <Code lang="tsx">{`import { SyncAgentChat } from "@syncagent/react";

<SyncAgentChat
  config={{
    apiKey: "sa_your_key",
    connectionString: process.env.DATABASE_URL,
  }}
  // Appearance
  mode="floating"           // "floating" | "inline"
  position="bottom-right"   // "bottom-right" | "bottom-left"
  accentColor="#10b981"     // any hex color
  title="AI Assistant"
  subtitle="Ask about your data"
  welcomeMessage="Hi! Ask me anything about your data."
  placeholder="Ask anything..."
  // Behavior
  defaultOpen={false}
  persistKey="my-app"       // saves chat history to localStorage
  suggestions={[            // quick-start chips
    "Show all records",
    "Count total entries",
    "Show recent activity",
  ]}
/>`}</Code>
            </Sub>
            <Sub title="Inline mode — embed in your layout">
              <Code lang="tsx">{`// Embed inside a fixed-height container
<div style={{ height: 600 }}>
  <SyncAgentChat
    config={{ apiKey: "...", connectionString: "..." }}
    mode="inline"
  />
</div>`}</Code>
            </Sub>
            <Sub title="Custom UI with useSyncAgent hook">
              <p className="text-sm text-[var(--muted-foreground)]">Build your own chat UI. Wrap your component in <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">SyncAgentProvider</code> and use the hook.</p>
              <Code lang="tsx">{`import { SyncAgentProvider, useSyncAgent } from "@syncagent/react";

// 1. Wrap your app (or just the chat component)
export default function App() {
  return (
    <SyncAgentProvider
      config={{
        apiKey: "sa_your_key",
        connectionString: process.env.DATABASE_URL,
      }}
    >
      <MyChat />
    </SyncAgentProvider>
  );
}

// 2. Use the hook inside
function MyChat() {
  const {
    messages,    // Message[] — full conversation history
    isLoading,   // boolean — true while streaming
    error,       // Error | null
    status,      // { step, label } | null — live status
    lastData,    // ToolData | null — last DB query result
    sendMessage, // (content: string) => void
    stop,        // () => void — abort current stream
    reset,       // () => void — clear all messages
  } = useSyncAgent();

  return (
    <div>
      {status && <div>⏳ {status.label}</div>}
      {messages.map((msg, i) => (
        <div key={i} className={msg.role === "user" ? "user" : "ai"}>
          {msg.content}
        </div>
      ))}
      <button onClick={() => sendMessage("Show all users")}>Ask</button>
      <button onClick={stop}>Stop</button>
      <button onClick={reset}>Clear</button>
    </div>
  );
}`}</Code>
            </Sub>
            <Sub title="All SyncAgentChat props">
              <PropTable rows={[
                ["config", "SyncAgentConfig", "required*", "API key, connection string, tools, filter, operations, toolsOnly"],
                ["mode", '"floating" | "inline"', '"floating"', "Floating FAB or embedded panel"],
                ["position", '"bottom-right" | "bottom-left"', '"bottom-right"', "FAB position (floating only)"],
                ["defaultOpen", "boolean", "false", "Start with panel open"],
                ["title", "string", '"SyncAgent"', "Header title"],
                ["subtitle", "string", '"AI Database Assistant"', "Header subtitle"],
                ["accentColor", "string", '"#10b981"', "Brand color for header, FAB, send button"],
                ["suggestions", "string[]", "3 defaults", "Quick-start chips shown on empty state"],
                ["persistKey", "string", "—", "localStorage key for conversation persistence"],
                ["context", "Record<string,any>", "—", "Extra context injected into every message"],
                ["filter", "Record<string,any>", "—", "Mandatory query filter for multi-tenancy"],
                ["onReaction", "(idx, reaction, content) => void", "—", "Called when user reacts 👍/👎"],
                ["onData", "(data: ToolData) => void", "—", "Called when a DB tool returns data"],
              ]} />
            </Sub>

            <Sub title="Customer Chat — Pre-built Widget">
              <p className="text-sm text-[var(--muted-foreground)]">Drop in a complete customer support chat widget with zero custom UI. Handles guest identification, AI messaging, escalation to human agents, real-time Pusher messages, satisfaction rating, and WCAG AA theming.</p>
              <Code lang="tsx">{`import { SyncAgentCustomerChat } from "@syncagent/react";

// Minimal setup — floating widget in bottom-right corner
export default function App() {
  return (
    <SyncAgentCustomerChat
      apiKey="sa_your_api_key"
      connectionString={process.env.NEXT_PUBLIC_DATABASE_URL!}
    />
  );
}`}</Code>
              <p className="text-sm text-[var(--muted-foreground)] mt-3">Full-featured example with theming, events, and guest form customization:</p>
              <Code lang="tsx">{`import { SyncAgentCustomerChat } from "@syncagent/react";
import type { GuestIdentity } from "@syncagent/react";

export function SupportWidget() {
  return (
    <SyncAgentCustomerChat
      apiKey="sa_your_api_key"
      connectionString={process.env.NEXT_PUBLIC_DATABASE_URL!}
      // Display
      mode="floating"
      position="bottom-right"
      defaultOpen={false}
      title="Support"
      subtitle="We're here to help"
      placeholder="Type your message..."
      welcomeMessage="Hi! How can we help you today?"
      // Theming
      accentColor="#6366f1"
      darkMode={false}
      // Guest form (shown when no externalUserId)
      guestForm={{
        title: "Welcome!",
        subtitle: "Tell us about yourself to get started",
        submitButtonText: "Start Chat",
        namePlaceholder: "Your name",
        emailPlaceholder: "you@company.com",
        phonePlaceholder: "+1 (555) 000-0000",
      }}
      // Real-time human agent messages
      pusherKey={process.env.NEXT_PUBLIC_PUSHER_KEY}
      pusherCluster="us2"
      // Events
      onEscalated={() => console.log("Escalated to human agent")}
      onResolved={(id) => console.log("Resolved:", id)}
      onGuestIdentified={(identity: GuestIdentity) => {
        console.log("Guest:", identity.name, identity.guestId);
      }}
      // Skip guest form for authenticated users
      externalUserId={currentUser?.id}
      // Extra metadata sent with every message
      metadata={{ page: window.location.pathname }}
    />
  );
}`}</Code>
              <p className="text-sm text-[var(--muted-foreground)] mt-3">Inline mode — embed inside your layout instead of a floating button:</p>
              <Code lang="tsx">{`<div style={{ height: 600, width: 400 }}>
  <SyncAgentCustomerChat
    apiKey="sa_your_api_key"
    connectionString={process.env.NEXT_PUBLIC_DATABASE_URL!}
    mode="inline"
    darkMode
    accentColor="#8b5cf6"
  />
</div>`}</Code>
              <Note type="tip">For custom UI, use the <code className="text-xs">useCustomerChat</code> hook instead — see the <a href="#customer-agent-mode" className="underline">Customer Agent Mode</a> section for the hook API.</Note>
            </Sub>
          </Section>

          {/* JS SDK */}
          <Section id="js-sdk" title="JS SDK — @syncagent/js">
            <p className="text-sm text-[var(--muted-foreground)]">Use in Node.js, Express, Fastify, or any server-side JS runtime. Also works in the browser.</p>
            <Sub title="Basic usage">
              <Code lang="typescript">{`import { SyncAgentClient } from "@syncagent/js";

const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_U
});

// Non-streaming — await full response
const result = await agent.chat([
  { role: "user", content: "How many users signed up this month?" }
]);
console.log(result.text);

// Streaming — token by token
await agent.chat(
  [{ role: "user", content: "Show me the top 10 customers by revenue" }],
  {
    onToken: (token) => process.stdout.write(token),
    onComplete: (text) => console.log("\\nDone"),
    onError: (err) => console.error(err),
  }
);

// Schema discovery
const schema = await agent.getSchema();
console.log(schema); // CollectionSchema[]`}</Code>
            </Sub>
            <Sub title="Multi-turn conversations">
              <Code lang="typescript">{`const history = [];

// Turn 1
history.push({ role: "user", content: "Show top 5 customers" });
const r1 = await agent.chat(history);
history.push({ role: "assistant", content: r1.text });

// Turn 2 — agent remembers context
history.push({ role: "user", content: "Now show their total orders" });
const r2 = await agent.chat(history);`}</Code>
            </Sub>
            <Sub title="Live status events">
              <Code lang="typescript">{`await agent.chat(messages, {
  onStatus: (step, label) => {
    // step: "connecting" | "schema" | "thinking" | "querying" | "done"
    console.log(\`[\${step}] \${label}\`);
    // [connecting] Connecting to database...
    // [querying] Querying users...
    // [thinking] Thinking...
  },
  onToken: (token) => process.stdout.write(token),
});`}</Code>
            </Sub>
            <Sub title="onData — react to query results">
              <Code lang="typescript">{`await agent.chat(messages, {
  onData: (data) => {
    // Called whenever a DB tool returns data
    console.log(data.collection); // "orders"
    console.log(data.data);       // array of result rows
    console.log(data.count);      // number of results

    // Update your own UI
    if (data.collection === "orders") {
      setOrders(data.data);
    }
  },
});`}</Code>
            </Sub>
            <Sub title="Abort / cancel">
              <Code lang="typescript">{`const controller = new AbortController();

// Start streaming
agent.chat(messages, {
  signal: controller.signal,
  onToken: (t) => process.stdout.write(t),
});

// Cancel after 5 seconds
setTimeout(() => controller.abort(), 5000);`}</Code>
            </Sub>
            <Sub title="Express.js integration">
              <Code lang="typescript">{`import express from "express";
import { SyncAgentClient } from "@syncagent/js";

const app = express();
app.use(express.json());

const agent = new SyncAgentClient({
  apiKey: process.env.SYNCAGENT_KEY,
  connectionString: process.env.DATABASE_URL,
});

// Streaming endpoint
app.post("/chat", async (req, res) => {
  res.setHeader("Content-Type", "text/plain");
  res.setHeader("Transfer-Encoding", "chunked");

  await agent.chat(req.body.messages, {
    onToken: (token) => res.write(token),
    onComplete: () => res.end(),
    onError: (err) => { res.status(500).end(err.message); },
  });
});

app.listen(3000);`}</Code>
            </Sub>

            <Sub title="Customer Chat — customerChat() API">
              <p className="text-sm text-[var(--muted-foreground)]">The JS SDK provides the core <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">customerChat()</code> method for sending messages through the customer support pipeline. Use this when building custom server-side integrations or non-framework UIs.</p>
              <Code lang="typescript">{`import { SyncAgentClient } from "@syncagent/js";

// 1. Initialize client in customer mode
const client = new SyncAgentClient({
  apiKey: "sa_your_api_key",
  externalUserId: "customer_123", // from your auth session
});

// 2. Send a message through the support pipeline
const result = await client.customerChat("How do I reset my password?");
console.log(result.response);       // AI-generated answer
console.log(result.conversationId); // "conv_abc123"
console.log(result.escalated);      // false — handled by AI
console.log(result.resolved);       // false — conversation ongoing

// 3. Continue the conversation
const followUp = await client.customerChat("That didn't work", {
  conversationId: result.conversationId,
  onEscalated: () => {
    console.log("Escalated to human agent");
  },
  onResolved: (conversationId) => {
    console.log("Resolved:", conversationId);
  },
});

// 4. Rate after resolution
if (followUp.resolved) {
  await client.rateConversation(followUp.conversationId, 5);
}`}</Code>
              <p className="text-sm text-[var(--muted-foreground)] mt-3">Guest mode — for anonymous visitors without an authenticated user ID:</p>
              <Code lang="typescript">{`import {
  SyncAgentClient,
  validateGuestForm,
  generateGuestIdentifier,
} from "@syncagent/js";

const client = new SyncAgentClient({
  apiKey: "sa_your_api_key",
  customerMode: true, // no externalUserId — guest mode
});

// Validate guest form data
const validation = validateGuestForm({
  name: "Jane Doe",
  email: "jane@example.com",
});

if (validation.valid) {
  // Set guest identity — persists to localStorage
  client.setGuestIdentity({
    name: "Jane Doe",
    email: "jane@example.com",
    phone: null,
    guestId: generateGuestIdentifier("jane@example.com"),
  });

  // Now customerChat() works
  const result = await client.customerChat("I need help with my order");
  console.log(result.response);
}`}</Code>
              <p className="text-sm text-[var(--muted-foreground)] mt-3">Theme engine — generate WCAG-compliant color palettes for custom UIs:</p>
              <Code lang="typescript">{`import { computeTheme, type ThemeColors } from "@syncagent/js";

// Generate a full color palette from an accent color
const theme: ThemeColors = computeTheme("#6366f1", false); // light mode
const darkTheme: ThemeColors = computeTheme("#6366f1", true); // dark mode

// Apply to your custom UI
console.log(theme.background);       // "#ffffff"
console.log(theme.text);             // "#111827" (4.5:1 contrast guaranteed)
console.log(theme.accent);           // "#6366f1" (3:1 contrast guaranteed)
console.log(theme.userBubble);       // accent-derived bubble color
console.log(theme.userBubbleText);   // white or black (4.5:1 guaranteed)`}</Code>
              <Note type="tip">The theme engine is used internally by the pre-built <code className="text-xs">{'<SyncAgentCustomerChat>'}</code> widget. Use it directly when building custom chat UIs that need accessible color tokens.</Note>
            </Sub>
          </Section>

          {/* Next.js SDK */}
          <Section id="nextjs-sdk" title="Next.js SDK — @syncagent/nextjs">
            <p className="text-sm text-[var(--muted-foreground)]">
              The Next.js SDK provides server-side helpers that let you safely pass your database connection string from Server Components — it never reaches the browser bundle. All config options from <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">@syncagent/js</code> are supported.
            </p>
            <Note type="tip">Install: <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">npm install @syncagent/nextjs @syncagent/js @syncagent/react</code></Note>
            <Sub title="Server Component — the recommended pattern">
              <Code lang="tsx">{`// app/dashboard/page.tsx — Server Component (no "use client")
import { createServerConfig } from "@syncagent/nextjs/server";
import { SyncAgentChat } from "@syncagent/nextjs";
import { getServerSession } from "next-auth";

export default async function DashboardPage() {
  const session = await getServerSession();

  const config = createServerConfig({
    apiKey: process.env.SYNCAGENT_KEY!,
    connectionString: process.env.DATABASE_URL!,
    filter: { organizationId: session.user.orgId },
    operations: session.user.isAdmin
      ? ["read", "create", "update", "delete"]
      : ["read"],
    // All new options work here too:
    systemInstruction: "You are a helpful assistant for our platform.",
    language: "English",
    confirmWrites: true,
    maxResults: 25,
    sensitiveFields: ["ssn", "salary"],
  });

  return (
    <SyncAgentChat
      config={config}
      persistKey={session.user.id}
      accentColor="#6366f1"
      context={{ userId: session.user.id, page: "dashboard" }}
    />
  );
}`}</Code>
            </Sub>
            <Sub title="From environment variables">
              <Code lang="tsx">{`import { createServerConfigFromEnv } from "@syncagent/nextjs/server";

// Reads SYNCAGENT_KEY and DATABASE_URL automatically
const config = createServerConfigFromEnv({
  filter: { orgId: session.user.orgId },
  language: "French",
});`}</Code>
              <Code lang="bash">{`# .env.local
SYNCAGENT_KEY=sa_your_api_key
DATABASE_URL=mongodb+srv://user:pass@cluster/db`}</Code>
            </Sub>
            <Sub title="Tools-only mode in Next.js">
              <p className="text-sm text-[var(--muted-foreground)]">Create the config on the server, but define tool execute functions on the client (functions can&apos;t be serialized across the server/client boundary).</p>
              <Code lang="tsx">{`// app/dashboard/page.tsx — Server Component
import { createServerConfig } from "@syncagent/nextjs/server";
import { ChatWithTools } from "./chat-with-tools";

export default async function Page() {
  const config = createServerConfig({
    apiKey: process.env.SYNCAGENT_KEY!,
    toolsOnly: true,
    systemInstruction: "You are a product search assistant.",
  });
  return <ChatWithTools serverConfig={config} />;
}`}</Code>
              <Code lang="tsx">{`// app/dashboard/chat-with-tools.tsx — "use client"
import { SyncAgentChat } from "@syncagent/nextjs";

export function ChatWithTools({ serverConfig }) {
  return (
    <SyncAgentChat
      config={{
        ...serverConfig,
        tools: {
          searchProducts: {
            description: "Search products",
            inputSchema: { query: { type: "string" } },
            execute: async ({ query }) => {
              const res = await fetch(\`/api/products?q=\${query}\`);
              return res.json();
            },
          },
        },
      }}
    />
  );
}`}</Code>
            </Sub>
            <Sub title="Middleware hooks (client-side only)">
              <p className="text-sm text-[var(--muted-foreground)]">Functions like <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">onBeforeToolCall</code> can&apos;t be serialized from Server Components. Define them in a Client Component and spread the server config:</p>
              <Code lang="tsx">{`// app/components/chat.tsx — "use client"
import { SyncAgentChat } from "@syncagent/nextjs";

export function Chat({ serverConfig }) {
  return (
    <SyncAgentChat
      config={{
        ...serverConfig,
        onBeforeToolCall: (name, args) => {
          console.log(\`[Audit] \${name}\`, args);
          return true;
        },
      }}
    />
  );
}`}</Code>
            </Sub>
            <Sub title="API Reference">
              <PropTable rows={[
                ["createServerConfig(options)", "SyncAgentConfig", "server only", "Create config — accepts all SyncAgentConfig options"],
                ["createServerConfigFromEnv(overrides?)", "SyncAgentConfig", "server only", "Create config from SYNCAGENT_KEY + DATABASE_URL env vars"],
              ]} />
              <p className="text-sm text-[var(--muted-foreground)] mt-3">All components and hooks from <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">@syncagent/react</code> are re-exported from <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">@syncagent/nextjs</code>.</p>
            </Sub>

            <Sub title="Customer Chat — Server-safe Widget">
              <p className="text-sm text-[var(--muted-foreground)]">The recommended pattern for customer chat in Next.js: create the config in a Server Component (keeping secrets out of the browser) and pass it to a Client Component that renders the pre-built widget.</p>
              <Code lang="tsx">{`// app/support/page.tsx — Server Component
import { createCustomerServerConfig } from "@syncagent/nextjs/server";
import { getServerSession } from "next-auth";
import { CustomerChat } from "./customer-chat";

export default async function SupportPage() {
  const session = await getServerSession();

  // Create config on the server — secrets never reach the browser
  const config = createCustomerServerConfig({
    apiKey: process.env.SYNCAGENT_KEY!,
    connectionString: process.env.SYNCAGENT_CONNECTION_STRING!,
    externalUserId: session.user.id,
    filter: { organizationId: session.user.orgId },
  });

  return <CustomerChat config={config} />;
}`}</Code>
              <Code lang="tsx">{`// app/support/customer-chat.tsx — Client Component
"use client";

import { SyncAgentCustomerChat } from "@syncagent/nextjs";
import type { SyncAgentConfig, GuestIdentity } from "@syncagent/nextjs";

interface Props {
  config: SyncAgentConfig;
}

export function CustomerChat({ config }: Props) {
  return (
    <SyncAgentCustomerChat
      config={config}
      // Display
      mode="floating"
      position="bottom-right"
      title="Support"
      subtitle="We're here to help"
      placeholder="Ask us anything..."
      welcomeMessage="Hi! How can we help you today?"
      // Theming
      accentColor="#6366f1"
      darkMode={false}
      // Real-time (optional)
      pusherKey={process.env.NEXT_PUBLIC_PUSHER_KEY}
      pusherCluster="us2"
      // Events
      onEscalated={() => console.log("Escalated")}
      onResolved={(id) => console.log("Resolved:", id)}
      onGuestIdentified={(identity: GuestIdentity) => {
        console.log("Guest:", identity.guestId);
      }}
    />
  );
}`}</Code>
              <p className="text-sm text-[var(--muted-foreground)] mt-3">Using <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">createServerConfigFromEnv()</code> for simpler setups:</p>
              <Code lang="tsx">{`// app/support/page.tsx — Server Component
import { createServerConfigFromEnv } from "@syncagent/nextjs/server";
import { CustomerChat } from "./customer-chat";

export default async function SupportPage() {
  // Reads SYNCAGENT_KEY and DATABASE_URL from env automatically
  const config = createServerConfigFromEnv({
    customerMode: true,
    externalUserId: "user_123",
  });

  return <CustomerChat config={config} />;
}`}</Code>
              <Code lang="bash">{`# .env.local
SYNCAGENT_KEY=sa_your_api_key
SYNCAGENT_CONNECTION_STRING=mongodb+srv://user:pass@cluster/db
NEXT_PUBLIC_PUSHER_KEY=your_pusher_key  # optional — for real-time agent messages`}</Code>
              <Note type="security">Never use the <code className="text-xs">NEXT_PUBLIC_</code> prefix for <code className="text-xs">SYNCAGENT_KEY</code> or <code className="text-xs">SYNCAGENT_CONNECTION_STRING</code> — they contain secrets that must stay on the server. Only <code className="text-xs">NEXT_PUBLIC_PUSHER_KEY</code> is safe for the client.</Note>
            </Sub>
          </Section>

          {/* Vue SDK */}
          <Section id="vue-sdk" title="Vue SDK — @syncagent/vue">
            <p className="text-sm text-[var(--muted-foreground)]">Vue 3 composables for SyncAgent chat. Works with Nuxt, Vite, and any Vue 3 app.</p>
            <Note type="tip">Install: <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">npm install @syncagent/vue @syncagent/js</code></Note>
            <Sub title="Basic usage">
              <Code lang="vue">{`<script setup lang="ts">
import { ref } from "vue";
import { SyncAgentClient } from "@syncagent/js";
import { useSyncAgent } from "@syncagent/vue";

const client = new SyncAgentClient({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
  connectionString: import.meta.env.VITE_DATABASE_URL,
});

const { messages, isLoading, error, status, sendMessage, stop, reset } = useSyncAgent({ client });
const input = ref("");

function send() {
  if (!input.value.trim()) return;
  sendMessage(input.value);
  input.value = "";
}
</script>

<template>
  <div>
    <div v-if="status">⏳ {{ status.label }}</div>
    <div v-for="(msg, i) in messages" :key="i" :class="msg.role">
      {{ msg.content }}
    </div>
    <div v-if="error">⚠️ {{ error.message }}</div>
    <input v-model="input" @keydown.enter="send" :disabled="isLoading" />
    <button @click="send" :disabled="isLoading">Send</button>
    <button v-if="isLoading" @click="stop">Stop</button>
    <button @click="reset">Clear</button>
  </div>
</template>`}</Code>
            </Sub>
            <Sub title="Multi-tenant SaaS">
              <Code lang="vue">{`<script setup lang="ts">
import { computed } from "vue";
import { SyncAgentClient } from "@syncagent/js";
import { useSyncAgent } from "@syncagent/vue";
import { useAuth } from "@/composables/auth";

const { user } = useAuth();

const client = computed(() => new SyncAgentClient({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
  connectionString: import.meta.env.VITE_DATABASE_URL,
  filter: { organizationId: user.value.orgId },
  operations: user.value.isAdmin ? ["read","create","update","delete"] : ["read"],
}));

const { messages, sendMessage } = useSyncAgent({
  client: client.value,
  context: { userId: user.value.id },
});
</script>`}</Code>
            </Sub>
            <Sub title="useSyncAgent return values">
              <PropTable rows={[
                ["messages", "Ref<Message[]>", "—", "Conversation history"],
                ["isLoading", "Ref<boolean>", "—", "True while streaming"],
                ["error", "Ref<Error|null>", "—", "Last error"],
                ["status", "Ref<{step,label}|null>", "—", "Live status while agent works"],
                ["lastData", "Ref<ToolData|null>", "—", "Last DB query result"],
                ["sendMessage", "(content: string) => Promise<void>", "—", "Send a message"],
                ["stop", "() => void", "—", "Abort current stream"],
                ["reset", "() => void", "—", "Clear all messages"],
              ]} />
            </Sub>

            <Sub title="Customer Chat — Pre-built Widget">
              <p className="text-sm text-[var(--muted-foreground)]">Drop in a complete customer support chat widget as a Vue component. Handles guest identification, AI messaging, escalation, real-time Pusher messages, satisfaction rating, and WCAG AA theming.</p>
              <Code lang="vue">{`<script setup lang="ts">
import { SyncAgentCustomerChat } from "@syncagent/vue";
import type { GuestIdentity } from "@syncagent/vue";

function onEscalated() {
  console.log("Conversation escalated to a human agent");
}

function onResolved(conversationId: string) {
  console.log("Conversation resolved:", conversationId);
}

function onGuestIdentified(identity: GuestIdentity) {
  console.log("Guest identified:", identity.name, identity.guestId);
}
</script>

<template>
  <SyncAgentCustomerChat
    api-key="sa_your_api_key"
    connection-string="your_connection_string"
    mode="floating"
    position="bottom-right"
    :default-open="false"
    title="Support"
    subtitle="We're here to help"
    placeholder="Type your message..."
    welcome-message="Hi! How can we help you today?"
    accent-color="#6366f1"
    :dark-mode="false"
    pusher-key="your_pusher_key"
    pusher-cluster="us2"
    @escalated="onEscalated"
    @resolved="onResolved"
    @guest-identified="onGuestIdentified"
  />
</template>`}</Code>
              <p className="text-sm text-[var(--muted-foreground)] mt-3">Inline mode — embed inside your layout:</p>
              <Code lang="vue">{`<template>
  <div style="height: 600px; width: 400px;">
    <SyncAgentCustomerChat
      api-key="sa_your_api_key"
      connection-string="your_connection_string"
      mode="inline"
      :dark-mode="true"
      accent-color="#8b5cf6"
    />
  </div>
</template>`}</Code>
              <p className="text-sm text-[var(--muted-foreground)] mt-3">Skip the guest form for authenticated users:</p>
              <Code lang="vue">{`<template>
  <SyncAgentCustomerChat
    api-key="sa_your_api_key"
    connection-string="your_connection_string"
    :external-user-id="currentUser.id"
  />
</template>`}</Code>
              <p className="text-sm text-[var(--muted-foreground)] mt-3">Custom guest form text:</p>
              <Code lang="vue">{`<script setup lang="ts">
import { SyncAgentCustomerChat } from "@syncagent/vue";

const guestFormConfig = {
  title: "Welcome!",
  subtitle: "Tell us about yourself to get started",
  submitButtonText: "Start Chat",
  namePlaceholder: "Your name",
  emailPlaceholder: "you@company.com",
  phonePlaceholder: "+1 (555) 000-0000",
};
</script>

<template>
  <SyncAgentCustomerChat
    api-key="sa_your_api_key"
    connection-string="your_connection_string"
    :guest-form="guestFormConfig"
  />
</template>`}</Code>
              <Note type="tip">For custom UI, use the <code className="text-xs">useCustomerChat</code> composable instead — see the <a href="#customer-agent-mode" className="underline">Customer Agent Mode</a> section for the composable API.</Note>
            </Sub>
          </Section>

          {/* Angular SDK */}
          <Section id="angular-sdk" title="Angular SDK — @syncagent/angular">
            <p className="text-sm text-[var(--muted-foreground)]">Injectable Angular service with both Angular Signals and RxJS observables.</p>
            <Note type="tip">Install: <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">npm install @syncagent/angular @syncagent/js</code></Note>
            <Sub title="Basic usage">
              <Code lang="typescript">{`// app.component.ts
import { Component, OnInit } from "@angular/core";
import { SyncAgentService } from "@syncagent/angular";
import { environment } from "./environments/environment";

@Component({
  selector: "app-root",
  providers: [SyncAgentService],
  template: \`
    <div *ngIf="agent.status() as s">⏳ {{ s.label }}</div>
    <div *ngFor="let msg of agent.messages()" [class]="msg.role">
      {{ msg.content }}
    </div>
    <div *ngIf="agent.error() as err">
      ⚠️ {{ err.message }}
    </div>
    <input [(ngModel)]="input" (keydown.enter)="send()" [disabled]="agent.isLoading()" />
    <button (click)="send()" [disabled]="agent.isLoading()">Send</button>
    <button *ngIf="agent.isLoading()" (click)="agent.stop()">Stop</button>
    <button (click)="agent.reset()">Clear</button>
  \`,
})
export class AppComponent implements OnInit {
  input = "";
  constructor(public agent: SyncAgentService) {}

  ngOnInit() {
    this.agent.configure({
      apiKey: environment.syncagentKey,
      connectionString: environment.databaseUrl,
    });
  }

  send() {
    if (!this.input.trim()) return;
    this.agent.sendMessage(this.input);
    this.input = "";
  }
}`}</Code>
            </Sub>
            <Sub title="Multi-tenant SaaS">
              <Code lang="typescript">{`ngOnInit() {
  const user = this.authService.currentUser;
  this.agent.configure({
    apiKey: environment.syncagentKey,
    connectionString: environment.databaseUrl,
    filter: { organizationId: user.orgId },
    operations: user.isAdmin
      ? ["read", "create", "update", "delete"]
      : ["read"],
    context: { userId: user.id, userRole: user.role },
  });
}`}</Code>
            </Sub>
            <Sub title="Using RxJS observables">
              <Code lang="typescript">{`// Subscribe to messages stream
this.agent.messages$
  .pipe(takeUntil(this.destroy$))
  .subscribe(messages => console.log(messages.length));

// Subscribe to each new assistant message
this.agent.message$
  .pipe(takeUntil(this.destroy$))
  .subscribe(msg => console.log(msg.content));

// Subscribe to status
this.agent.status$
  .pipe(takeUntil(this.destroy$), filter(Boolean))
  .subscribe(({ step, label }) => console.log(\`[\${step}] \${label}\`));`}</Code>
            </Sub>
            <Sub title="SyncAgentService API">
              <PropTable rows={[
                ["configure(config)", "void", "—", "Initialize with API key, connection string, and options"],
                ["sendMessage(content)", "Promise<void>", "—", "Send a message and start streaming"],
                ["stop()", "void", "—", "Abort current stream"],
                ["reset()", "void", "—", "Clear all messages"],
                ["messages()", "Message[]", "Signal", "Conversation history (Angular Signal)"],
                ["isLoading()", "boolean", "Signal", "True while streaming"],
                ["error()", "Error|null", "Signal", "Last error"],
                ["status()", "{step,label}|null", "Signal", "Live status"],
                ["messages$", "Observable<Message[]>", "RxJS", "Conversation history stream"],
                ["message$", "Observable<Message>", "RxJS", "Emits each new assistant message"],
                ["status$", "Observable<{step,label}|null>", "RxJS", "Status stream"],
              ]} />
            </Sub>

            <Sub title="Customer Chat — Pre-built Widget">
              <p className="text-sm text-[var(--muted-foreground)]">Drop in a complete customer support chat widget as an Angular standalone component. Handles guest identification, AI messaging, escalation, real-time Pusher messages, satisfaction rating, and WCAG AA theming.</p>
              <Code lang="typescript">{`import { Component } from "@angular/core";
import { SyncAgentCustomerChatComponent } from "@syncagent/angular";
import type { GuestIdentity } from "@syncagent/angular";

@Component({
  selector: "app-support",
  standalone: true,
  imports: [SyncAgentCustomerChatComponent],
  template: \`
    <syncagent-customer-chat
      [apiKey]="apiKey"
      [connectionString]="connectionString"
      mode="floating"
      position="bottom-right"
      [defaultOpen]="false"
      title="Support"
      subtitle="We're here to help"
      placeholder="Type your message..."
      welcomeMessage="Hi! How can we help you today?"
      accentColor="#6366f1"
      [darkMode]="false"
      [pusherKey]="pusherKey"
      pusherCluster="us2"
      [externalUserId]="currentUser?.id"
      [metadata]="{ page: currentRoute }"
      [guestForm]="guestFormConfig"
      (escalated)="onEscalated()"
      (resolved)="onResolved($event)"
      (guestIdentified)="onGuestIdentified($event)"
    />
  \`,
})
export class SupportComponent {
  apiKey = "sa_your_api_key";
  connectionString = "your_connection_string";
  pusherKey = "your_pusher_key"; // optional
  currentUser = { id: "user_123" }; // from your auth service
  currentRoute = "/support";

  guestFormConfig = {
    title: "Welcome!",
    subtitle: "Tell us about yourself to get started",
    submitButtonText: "Start Chat",
    namePlaceholder: "Your name",
    emailPlaceholder: "you@company.com",
    phonePlaceholder: "+1 (555) 000-0000",
  };

  onEscalated() {
    console.log("Conversation escalated to a human agent");
  }

  onResolved(conversationId: string) {
    console.log("Conversation resolved:", conversationId);
  }

  onGuestIdentified(identity: GuestIdentity) {
    console.log("Guest identified:", identity.name, identity.guestId);
  }
}`}</Code>
              <p className="text-sm text-[var(--muted-foreground)] mt-3">Inline mode — embed inside your layout:</p>
              <Code lang="typescript">{`@Component({
  imports: [SyncAgentCustomerChatComponent],
  template: \`
    <div style="height: 600px; width: 400px;">
      <syncagent-customer-chat
        [apiKey]="apiKey"
        [connectionString]="connectionString"
        mode="inline"
        [darkMode]="true"
        accentColor="#8b5cf6"
      />
    </div>
  \`,
})
export class InlineChatComponent {
  apiKey = "sa_your_api_key";
  connectionString = "your_connection_string";
}`}</Code>
              <p className="text-sm text-[var(--muted-foreground)] mt-3">The component is standalone — just import it directly in your component&apos;s <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">imports</code> array. No module registration needed.</p>
              <Note type="tip">For custom UI, use the <code className="text-xs">CustomerChatService</code> directly — see the <a href="#customer-agent-mode" className="underline">Customer Agent Mode</a> section for the service API with signals and observables.</Note>
            </Sub>
          </Section>

          {/* Customer Agent Mode */}
          <Section id="customer-agent-mode" title="Customer Agent Mode">
            <Sub title="Overview">
              <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                Customer Agent Mode transforms SyncAgent into a full customer support AI pipeline. Instead of querying your database directly, messages are routed through a configurable support system that includes:
              </p>
              <ul className="list-disc list-inside text-sm text-[var(--muted-foreground)] space-y-1 mt-2">
                <li><strong>Persona</strong> — A customizable AI personality that matches your brand voice and tone</li>
                <li><strong>Flows</strong> — Guided conversation flows for common support scenarios (returns, billing, onboarding)</li>
                <li><strong>Knowledge Base</strong> — AI searches your docs, FAQs, and help articles to answer questions accurately</li>
                <li><strong>Escalation</strong> — Automatic handoff to human agents when the AI cannot resolve an issue</li>
                <li><strong>AI Fallback Pipeline</strong> — When no flow matches, the AI uses the knowledge base and persona to generate helpful responses</li>
              </ul>
              <p className="text-sm text-[var(--muted-foreground)] mt-3">
                Conversations are scoped per customer using <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">externalUserId</code>, enabling persistent history, ratings, and escalation tracking across sessions.
              </p>
            </Sub>

            <Sub title="Configuration">
              <p className="text-sm text-[var(--muted-foreground)]">Enable customer agent mode by providing an <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">externalUserId</code> in your client config.</p>
              <PropTable rows={[
                ["customerMode", "boolean", "false", "Enable customer agent mode. Routes messages through the support pipeline instead of the database agent. Automatically enabled when externalUserId is present."],
                ["externalUserId", "string", "—", "Unique identifier for the customer. Scopes conversations, history, and ratings to this user. When provided, customerMode is automatically enabled and both chat() and customerChat() become available."],
              ]} />
              <Code lang="typescript">{`import { SyncAgentClient } from "@syncagent/js";

const client = new SyncAgentClient({
  apiKey: "sa_your_key",
  externalUserId: "customer_123", // from your auth session
});

// Send a customer support message
const result = await client.customerChat("How do I reset my password?");

console.log(result.response);       // AI-generated answer
console.log(result.escalated);      // false — handled by AI
console.log(result.conversationId); // "conv_abc123"
`}</Code>
              <Note type="info"><code className="text-xs">customerMode</code> is automatically enabled when <code className="text-xs">externalUserId</code> is present in the configuration. You no longer need to set <code className="text-xs">customerMode: true</code> explicitly.</Note>
              <Note type="security">The <code className="text-xs">externalUserId</code> should come from an authenticated session. It scopes all conversations to a specific customer — never let end users set this value directly.</Note>
            </Sub>

            <Sub title="React — useCustomerChat Hook">
              <p className="text-sm text-[var(--muted-foreground)]">The React SDK provides a <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">useCustomerChat</code> hook that wraps the JS SDK with React state management. Use it inside a <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">SyncAgentProvider</code> or pass a client directly.</p>
              <Code lang="tsx">{`import { SyncAgentProvider, useCustomerChat } from "@syncagent/react";
import { SyncAgentClient } from "@syncagent/js";

const client = new SyncAgentClient({
  apiKey: "sa_your_key",
  externalUserId: "customer_123",
});

function SupportChat() {
  const {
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
  } = useCustomerChat({
    onEscalated: () => console.log("Escalated to human agent"),
    onResolved: (id) => console.log("Resolved:", id),
  });

  return (
    <div>
      {welcomeMessage && <p>{welcomeMessage}</p>}
      {messages.map((msg, i) => (
        <div key={i} className={msg.role}>{msg.content}</div>
      ))}
      {isEscalated && <p>A human agent will be with you shortly.</p>}
      {isResolved && (
        <button onClick={() => rateConversation(5)}>Rate ⭐</button>
      )}
      <button onClick={() => sendMessage("Help me!")} disabled={isLoading}>
        Send
      </button>
    </div>
  );
}

export default function App() {
  return (
    <SyncAgentProvider config={{ apiKey: "sa_your_key", externalUserId: "customer_123" }}>
      <SupportChat />
    </SyncAgentProvider>
  );
}`}</Code>
              <Note type="tip">The hook resolves the client from <code className="text-xs">SyncAgentProvider</code> context automatically. You can also pass a client directly via <code className="text-xs">useCustomerChat({'{ client }'})</code>.</Note>
            </Sub>

            <Sub title="Vue — useCustomerChat Composable">
              <p className="text-sm text-[var(--muted-foreground)]">The Vue SDK provides a <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">useCustomerChat</code> composable that returns Vue <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">Ref</code> values for reactive state.</p>
              <Code lang="vue">{`<script setup lang="ts">
import { ref } from "vue";
import { SyncAgentClient } from "@syncagent/js";
import { useCustomerChat } from "@syncagent/vue";

const client = new SyncAgentClient({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
  externalUserId: "customer_123",
});

const {
  messages,        // Ref<Message[]>
  conversationId,  // Ref<string | null>
  isLoading,       // Ref<boolean>
  isEscalated,     // Ref<boolean>
  isResolved,      // Ref<boolean>
  error,           // Ref<Error | null>
  welcomeMessage,  // Ref<string | null>
  sendMessage,
  rateConversation,
  reset,
} = useCustomerChat({
  client,
  onEscalated: () => console.log("Escalated to human agent"),
  onResolved: (id) => console.log("Resolved:", id),
});

const input = ref("");

function send() {
  if (!input.value.trim()) return;
  sendMessage(input.value);
  input.value = "";
}
</script>

<template>
  <div>
    <p v-if="welcomeMessage">{{ welcomeMessage }}</p>
    <div v-for="(msg, i) in messages" :key="i" :class="msg.role">
      {{ msg.content }}
    </div>
    <p v-if="isEscalated">A human agent will be with you shortly.</p>
    <div v-if="isResolved">
      <button @click="rateConversation(5)">Rate ⭐</button>
    </div>
    <input v-model="input" @keydown.enter="send" :disabled="isLoading" />
    <button @click="send" :disabled="isLoading">Send</button>
    <button @click="reset">Clear</button>
  </div>
</template>`}</Code>
            </Sub>

            <Sub title="Angular — CustomerChatService">
              <p className="text-sm text-[var(--muted-foreground)]">The Angular SDK provides an injectable <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">CustomerChatService</code> with both Angular signals and RxJS observables.</p>
              <Code lang="typescript">{`import { Component, OnInit } from "@angular/core";
import { CustomerChatService } from "@syncagent/angular";
import { environment } from "./environments/environment";

@Component({
  selector: "app-support-chat",
  providers: [CustomerChatService],
  template: \`
    <p *ngIf="chat.welcomeMessage()">{{ chat.welcomeMessage() }}</p>
    <div *ngFor="let msg of chat.messages()" [class]="msg.role">
      {{ msg.content }}
    </div>
    <p *ngIf="chat.isEscalated()">A human agent will be with you shortly.</p>
    <div *ngIf="chat.isResolved()">
      <button (click)="rate(5)">Rate ⭐</button>
    </div>
    <input [(ngModel)]="input" (keydown.enter)="send()" [disabled]="chat.isLoading()" />
    <button (click)="send()" [disabled]="chat.isLoading()">Send</button>
  \`,
})
export class SupportChatComponent implements OnInit {
  input = "";
  constructor(public chat: CustomerChatService) {}

  ngOnInit() {
    this.chat.configure({
      apiKey: environment.syncagentKey,
      connectionString: environment.databaseUrl,
      externalUserId: "customer_123", // from your auth service
      onEscalated: () => console.log("Escalated"),
      onResolved: (id) => console.log("Resolved:", id),
    });
  }

  send() {
    if (!this.input.trim()) return;
    this.chat.sendMessage(this.input);
    this.input = "";
  }

  rate(value: number) {
    this.chat.rateConversation(value);
  }
}`}</Code>
              <Note type="tip">Use Angular signals (<code className="text-xs">chat.messages()</code>, <code className="text-xs">chat.isEscalated()</code>) in templates, or subscribe to RxJS observables (<code className="text-xs">chat.messages$</code>, <code className="text-xs">chat.escalated$</code>) for imperative logic.</Note>
            </Sub>

            <Sub title="Next.js — createCustomerServerConfig">
              <p className="text-sm text-[var(--muted-foreground)]">The Next.js SDK provides a <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">createCustomerServerConfig</code> server helper that sets up customer mode securely from a Server Component. The <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">externalUserId</code> is required — omitting it throws an error.</p>
              <Code lang="tsx">{`// app/support/page.tsx — Server Component
import { createCustomerServerConfig } from "@syncagent/nextjs/server";
import { getServerSession } from "next-auth";
import { CustomerWidget } from "./customer-widget";

export default async function SupportPage() {
  const session = await getServerSession();

  const config = createCustomerServerConfig({
    apiKey: process.env.SYNCAGENT_KEY!,
    connectionString: process.env.DATABASE_URL!,
    externalUserId: session.user.id, // required — throws if omitted
    filter: { organizationId: session.user.orgId },
  });

  return <CustomerWidget config={config} />;
}`}</Code>
              <Code lang="tsx">{`// app/support/customer-widget.tsx — "use client"
"use client";
import { useCustomerChat } from "@syncagent/nextjs"; // re-exported from @syncagent/react
import { SyncAgentClient } from "@syncagent/js";

export function CustomerWidget({ config }: { config: any }) {
  const client = new SyncAgentClient(config);
  const { messages, sendMessage, isEscalated, rateConversation } = useCustomerChat({ client });

  return (
    <div>
      {messages.map((msg, i) => (
        <div key={i} className={msg.role}>{msg.content}</div>
      ))}
      {isEscalated && <p>Connecting you to a human agent...</p>}
      <button onClick={() => sendMessage("I need help")}>Send</button>
    </div>
  );
}`}</Code>
              <Note type="info">The <code className="text-xs">useCustomerChat</code> hook is re-exported from <code className="text-xs">@syncagent/nextjs</code> for convenience — no need to install <code className="text-xs">@syncagent/react</code> separately.</Note>
            </Sub>

            <Sub title="Response Shape">
              <p className="text-sm text-[var(--muted-foreground)]">Every call to <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">customerChat()</code> returns a <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">CustomerChatResult</code> object with the following fields:</p>
              <PropTable rows={[
                ["escalated", "boolean", "false", "Whether the conversation was escalated to a human agent during this message"],
                ["autoReply", "boolean", "false", "Whether the response was generated by an automated flow (not the AI fallback)"],
                ["flowActive", "boolean", "false", "Whether a guided conversation flow is currently active"],
                ["resolved", "boolean", "false", "Whether the conversation has been marked as resolved"],
                ["welcomeMessage", "string | undefined", "—", "Welcome message returned on the first interaction only"],
                ["sources", "any[] | undefined", "—", "Knowledge base sources used to generate the response"],
                ["flowSession", "{ flowId: string; currentNodeId: string } | undefined", "—", "Active flow session state when a flow is in progress"],
              ]} />
              <Note type="tip">The result also includes <code className="text-xs">conversationId</code> and <code className="text-xs">response</code> — use <code className="text-xs">conversationId</code> to continue the conversation and <code className="text-xs">response</code> for the AI-generated text.</Note>
            </Sub>

            <Sub title="Rating">
              <p className="text-sm text-[var(--muted-foreground)]">After a conversation is resolved, you can submit a satisfaction rating (integer 1–5) using <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">rateConversation()</code>. Ratings are tied to the conversation and visible in your dashboard analytics.</p>
              <Code lang="typescript">{`// Rate a resolved conversation (1 = poor, 5 = excellent)
await client.rateConversation(result.conversationId, 5);

// Validation rules:
// - conversationId is required (throws if empty)
// - rating must be an integer between 1 and 5 (throws otherwise)
`}</Code>
              <Note type="info">Ratings are typically collected after the conversation ends. Show a rating prompt when <code className="text-xs">result.resolved</code> is <code className="text-xs">true</code> or when the <code className="text-xs">onResolved</code> callback fires.</Note>
            </Sub>

            <Sub title="Callbacks">
              <p className="text-sm text-[var(--muted-foreground)]">Register callbacks to react to escalation and resolution events in real time. These fire automatically after each <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">customerChat()</code> call when the corresponding condition is met.</p>
              <PropTable rows={[
                ["onEscalated", "() => void", "—", "Called when the conversation is escalated to a human agent. Use this to update your UI (e.g., show a 'connecting to agent' banner)."],
                ["onResolved", "(conversationId: string) => void", "—", "Called when the conversation is resolved. Receives the conversation ID — use it to prompt for a rating."],
              ]} />
              <Code lang="typescript">{`const result = await client.customerChat("I need to cancel my subscription", {
  conversationId: "conv_abc123",
  onEscalated: () => {
    // Show a banner: "Connecting you to a human agent..."
    showBanner("A support agent will be with you shortly.");
  },
  onResolved: (conversationId) => {
    // Prompt the user to rate the conversation
    showRatingDialog(conversationId);
  },
});`}</Code>
              <Note type="tip">In React, use the <code className="text-xs">onEscalated</code> and <code className="text-xs">onResolved</code> options in <code className="text-xs">useCustomerChat</code> for the same behavior with automatic state management.</Note>
            </Sub>

            <Sub title="Integration Guide">
              <p className="text-sm text-[var(--muted-foreground)]">A step-by-step guide to embedding a customer support chat widget in your application — from project setup to production.</p>

              <h4 className="font-semibold text-sm mt-4">1. Project Setup &amp; Installation</h4>
              <p className="text-sm text-[var(--muted-foreground)]">Start with a React project (Vite, Next.js, or Create React App) and install the SyncAgent packages:</p>
              <Code lang="bash">{`npm install @syncagent/react @syncagent/js`}</Code>

              <h4 className="font-semibold text-sm mt-4">2. Configure the Client in Customer Mode</h4>
              <p className="text-sm text-[var(--muted-foreground)]">Create a <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">SyncAgentClient</code> with an authenticated <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">externalUserId</code>:</p>
              <Code lang="typescript">{`import { SyncAgentClient } from "@syncagent/js";

const client = new SyncAgentClient({
  apiKey: "sa_your_key",
  externalUserId: currentUser.id, // from your auth session
});`}</Code>

              <h4 className="font-semibold text-sm mt-4">3. Build the Chat UI</h4>
              <p className="text-sm text-[var(--muted-foreground)]">Use the <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">useCustomerChat</code> hook to manage conversation state. Here is a complete minimal customer support chat component:</p>
              <Code lang="tsx">{`import { useState } from "react";
import { SyncAgentClient } from "@syncagent/js";
import { SyncAgentProvider, useCustomerChat } from "@syncagent/react";

// Configure the client
const client = new SyncAgentClient({
  apiKey: process.env.NEXT_PUBLIC_SYNCAGENT_KEY!,
  externalUserId: "user_123", // replace with authenticated user ID
});

function CustomerSupportChat() {
  const {
    messages,
    isLoading,
    isEscalated,
    isResolved,
    welcomeMessage,
    sendMessage,
    rateConversation,
    reset,
  } = useCustomerChat({
    onEscalated: () => {
      // Notify the user that a human agent is taking over
    },
    onResolved: (conversationId) => {
      // Prompt the user to rate the conversation
    },
  });

  const [input, setInput] = useState("");

  const handleSend = () => {
    if (!input.trim()) return;
    sendMessage(input);
    setInput("");
  };

  return (
    <div className="chat-container">
      {/* Escalation banner */}
      {isEscalated && (
        <div className="escalation-banner">
          🙋 A human agent is reviewing your conversation.
        </div>
      )}

      {/* Welcome message */}
      {welcomeMessage && (
        <div className="welcome">{welcomeMessage}</div>
      )}

      {/* Messages */}
      {messages.map((msg, i) => (
        <div key={i} className={msg.role === "user" ? "user-msg" : "agent-msg"}>
          {msg.content}
        </div>
      ))}

      {isLoading && <div className="typing-indicator">Agent is typing...</div>}

      {/* Rating prompt after resolution */}
      {isResolved && (
        <div className="rating-prompt">
          <p>How was your experience?</p>
          {[1, 2, 3, 4, 5].map((star) => (
            <button key={star} onClick={() => rateConversation(star)}>
              {"⭐".repeat(star)}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="input-row">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          placeholder="Type your message..."
          disabled={isLoading}
        />
        <button onClick={handleSend} disabled={isLoading}>Send</button>
      </div>

      <button onClick={reset}>New Conversation</button>
    </div>
  );
}

// Wrap with provider
export default function App() {
  return (
    <SyncAgentProvider config={{ apiKey: process.env.NEXT_PUBLIC_SYNCAGENT_KEY!, externalUserId: "user_123" }}>
      <CustomerSupportChat />
    </SyncAgentProvider>
  );
}`}</Code>

              <h4 className="font-semibold text-sm mt-4">4. Handle Escalation</h4>
              <p className="text-sm text-[var(--muted-foreground)]">When the AI cannot resolve an issue, it escalates to a human agent. The <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">isEscalated</code> flag becomes <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">true</code> and the <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">onEscalated</code> callback fires. Recommended UI patterns:</p>
              <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
                <li>Show a prominent banner or toast: &quot;A human agent will be with you shortly&quot;</li>
                <li>Disable the input or show a waiting state while the handoff occurs</li>
                <li>Display estimated wait time if available from your support system</li>
                <li>Keep the conversation history visible so the user sees context is preserved</li>
              </ul>

              <h4 className="font-semibold text-sm mt-4">5. Add Conversation Rating</h4>
              <p className="text-sm text-[var(--muted-foreground)]">After a conversation is resolved (<code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">isResolved === true</code>), prompt the user to rate their experience. Ratings are integers from 1 to 5:</p>
              <Code lang="typescript">{`// Rate after resolution
await rateConversation(5); // 1-5 scale`}</Code>

              <h4 className="font-semibold text-sm mt-4">Conversation Lifecycle</h4>
              <p className="text-sm text-[var(--muted-foreground)]">Every customer conversation follows this lifecycle:</p>
              <ol className="text-sm text-[var(--muted-foreground)] list-decimal pl-5 space-y-1">
                <li><strong>New conversation</strong> — User sends their first message. A <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">conversationId</code> is created and a <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">welcomeMessage</code> may be returned.</li>
                <li><strong>Messages</strong> — The AI responds using the configured persona, knowledge base, and flows. Each reply may include <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">sources</code> from the knowledge base.</li>
                <li><strong>Resolution or Escalation</strong> — The conversation ends in one of two ways: the AI resolves the issue (<code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">resolved: true</code>) or escalates to a human agent (<code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">escalated: true</code>).</li>
                <li><strong>Rating</strong> — After resolution, the user rates the conversation (1-5). Call <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">rateConversation(rating)</code> to submit.</li>
              </ol>

              <Note type="security">The <code className="text-xs">externalUserId</code> scopes all conversations to a specific customer. Each user only sees their own conversation history. Always derive this value from an authenticated session (e.g., JWT claims, server session) — never from client-side input that can be spoofed. In Next.js, use <code className="text-xs">createCustomerServerConfig</code> to set it securely from a Server Component.</Note>
            </Sub>

            <Sub title="Dual Mode (Database + Customer Agent)">
              <Note type="warning">
                <strong>Deprecated:</strong> The <code className="text-xs">createDual()</code> pattern shown below is deprecated and will be removed in a future major version. Use the <a href="#unified-dual-mode" className="underline">Unified Dual Mode</a> section instead — pass <code className="text-xs">externalUserId</code> directly to the constructor to enable both modes on a single instance.
              </Note>
              <p className="text-sm text-[var(--muted-foreground)]">Use <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">SyncAgentClient.createDual()</code> when your app needs both a database agent (for admins/internal users) and a customer agent (for end-users) from a single configuration.</p>
              <Code lang="typescript">{`import { SyncAgentClient } from "@syncagent/js";

const { db, support } = SyncAgentClient.createDual({
  apiKey: "sa_your_key",
  connectionString: "postgresql://user:pass@host:5432/mydb",
  externalUserId: currentUser.id, // from your auth session
});

// Admin: direct database queries
const result = await db.chat([
  { role: "user", content: "Show all overdue invoices" }
]);

// Customer: support pipeline (persona, flows, KB, escalation)
const reply = await support.customerChat("I need help with my order");
await support.rateConversation(reply.conversationId, 5);`}</Code>
              <PropTable rows={[
                ["db", "SyncAgentClient", "—", "Database agent instance (customerMode: false). Use db.chat() for direct DB queries."],
                ["support", "SyncAgentClient", "—", "Customer agent instance (customerMode: true). Use support.customerChat() for the support pipeline."],
              ]} />
              <Note type="tip">Both clients share the same API key and connection string. The <code className="text-xs">externalUserId</code> is required and applied only to the customer agent. The database agent ignores it.</Note>

              <h4 className="font-semibold text-sm mt-6">React — Full Dual Mode Setup</h4>
              <p className="text-sm text-[var(--muted-foreground)]">Create both clients once and use them in separate components — an admin panel with database access and a customer support widget.</p>
              <Code lang="tsx">{`import { useState } from "react";
import { SyncAgentClient } from "@syncagent/js";
import { SyncAgentProvider, useSyncAgent, useCustomerChat } from "@syncagent/react";

// Create both clients from a single config
const { db, support } = SyncAgentClient.createDual({
  apiKey: process.env.NEXT_PUBLIC_SYNCAGENT_KEY!,
  connectionString: process.env.NEXT_PUBLIC_DATABASE_URL!,
  externalUserId: "user_123", // from your auth session
  filter: { organizationId: "org_456" }, // multi-tenant scoping
});

// --- Admin Panel (Database Agent) ---
function AdminPanel() {
  const { messages, sendMessage, isLoading } = useSyncAgent({ client: db });
  const [input, setInput] = useState("");

  return (
    <div className="admin-panel">
      <h2>Admin Dashboard</h2>
      {messages.map((msg, i) => (
        <div key={i} className={msg.role}>{msg.content}</div>
      ))}
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && input.trim()) {
            sendMessage(input);
            setInput("");
          }
        }}
        placeholder="Query your database..."
        disabled={isLoading}
      />
    </div>
  );
}

// --- Customer Support Widget (Customer Agent) ---
function CustomerWidget() {
  const {
    messages,
    sendMessage,
    isLoading,
    isEscalated,
    isResolved,
    welcomeMessage,
    rateConversation,
  } = useCustomerChat({
    client: support,
    onEscalated: () => console.log("Escalated to human agent"),
    onResolved: (id) => console.log("Resolved:", id),
  });
  const [input, setInput] = useState("");

  return (
    <div className="customer-widget">
      <h2>Need Help?</h2>
      {welcomeMessage && <p className="welcome">{welcomeMessage}</p>}
      {messages.map((msg, i) => (
        <div key={i} className={msg.role}>{msg.content}</div>
      ))}
      {isEscalated && <p>🙋 A human agent will be with you shortly.</p>}
      {isResolved && (
        <div>
          <p>✅ Resolved! How was your experience?</p>
          {[1, 2, 3, 4, 5].map((r) => (
            <button key={r} onClick={() => rateConversation(r)}>{"⭐".repeat(r)}</button>
          ))}
        </div>
      )}
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && input.trim()) {
            sendMessage(input);
            setInput("");
          }
        }}
        placeholder="Ask a question..."
        disabled={isLoading}
      />
    </div>
  );
}

// --- App Layout ---
export default function App() {
  return (
    <div className="app-layout">
      <AdminPanel />
      <CustomerWidget />
    </div>
  );
}`}</Code>

              <h4 className="font-semibold text-sm mt-6">Next.js — Full Dual Mode Setup</h4>
              <p className="text-sm text-[var(--muted-foreground)]">In Next.js, create both clients in a Server Component (keeping secrets server-side) and pass configs to Client Components.</p>
              <Code lang="tsx">{`// app/dashboard/page.tsx — Server Component
import { SyncAgentClient } from "@syncagent/js";
import { getServerSession } from "next-auth";
import { AdminPanel } from "./admin-panel";
import { CustomerWidget } from "./customer-widget";

export default async function DashboardPage() {
  const session = await getServerSession();

  const { db, support } = SyncAgentClient.createDual({
    apiKey: process.env.SYNCAGENT_KEY!,
    connectionString: process.env.DATABASE_URL!,
    externalUserId: session.user.id,
    filter: { organizationId: session.user.orgId },
  });

  return (
    <div className="grid grid-cols-2 gap-4">
      {/* Admin: database queries for internal staff */}
      <AdminPanel />
      {/* Customer: support widget for end-users */}
      <CustomerWidget userId={session.user.id} />
    </div>
  );
}`}</Code>
              <Code lang="tsx">{`// app/dashboard/admin-panel.tsx — "use client"
"use client";
import { SyncAgentChat } from "@syncagent/nextjs";

export function AdminPanel() {
  return (
    <SyncAgentChat
      config={{
        apiKey: process.env.NEXT_PUBLIC_SYNCAGENT_KEY!,
        connectionString: process.env.NEXT_PUBLIC_DATABASE_URL!,
        systemInstruction: "You are an admin assistant. Help staff query orders, users, and invoices.",
      }}
    />
  );
}`}</Code>
              <Code lang="tsx">{`// app/dashboard/customer-widget.tsx — "use client"
"use client";
import { useState } from "react";
import { SyncAgentClient } from "@syncagent/js";
import { useCustomerChat } from "@syncagent/nextjs";

export function CustomerWidget({ userId }: { userId: string }) {
  const client = new SyncAgentClient({
    apiKey: process.env.NEXT_PUBLIC_SYNCAGENT_KEY!,
    connectionString: process.env.NEXT_PUBLIC_DATABASE_URL!,
    externalUserId: userId,
  });

  const {
    messages, sendMessage, isLoading,
    isEscalated, isResolved, rateConversation,
  } = useCustomerChat({ client });
  const [input, setInput] = useState("");

  return (
    <div>
      {messages.map((msg, i) => (
        <div key={i}>{msg.role}: {msg.content}</div>
      ))}
      {isEscalated && <p>Connecting to a human agent...</p>}
      {isResolved && <button onClick={() => rateConversation(5)}>Rate ⭐⭐⭐⭐⭐</button>}
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { sendMessage(input); setInput(""); } }}
        disabled={isLoading}
        placeholder="How can we help?"
      />
    </div>
  );
}`}</Code>

              <h4 className="font-semibold text-sm mt-6">Vue — Full Dual Mode Setup</h4>
              <p className="text-sm text-[var(--muted-foreground)]">Use both composables in a single component or split them across views.</p>
              <Code lang="vue">{`<script setup lang="ts">
import { ref } from "vue";
import { SyncAgentClient } from "@syncagent/js";
import { useSyncAgent, useCustomerChat } from "@syncagent/vue";

const { db, support } = SyncAgentClient.createDual({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
  connectionString: import.meta.env.VITE_DATABASE_URL,
  externalUserId: "customer_123",
  filter: { organizationId: "org_456" },
});

// Database agent (admin)
const {
  messages: adminMessages,
  sendMessage: adminSend,
  isLoading: adminLoading,
} = useSyncAgent({ client: db });

// Customer agent (support)
const {
  messages: supportMessages,
  sendMessage: supportSend,
  isLoading: supportLoading,
  isEscalated,
  isResolved,
  welcomeMessage,
  rateConversation,
} = useCustomerChat({
  client: support,
  onEscalated: () => console.log("Escalated"),
  onResolved: (id) => console.log("Resolved:", id),
});

const adminInput = ref("");
const supportInput = ref("");

function sendAdmin() {
  if (!adminInput.value.trim()) return;
  adminSend(adminInput.value);
  adminInput.value = "";
}

function sendSupport() {
  if (!supportInput.value.trim()) return;
  supportSend(supportInput.value);
  supportInput.value = "";
}
</script>

<template>
  <div class="dual-layout">
    <!-- Admin Panel -->
    <div class="admin-panel">
      <h2>Admin Dashboard</h2>
      <div v-for="(msg, i) in adminMessages" :key="'a'+i" :class="msg.role">
        {{ msg.content }}
      </div>
      <input v-model="adminInput" @keydown.enter="sendAdmin" :disabled="adminLoading" placeholder="Query database..." />
      <button @click="sendAdmin" :disabled="adminLoading">Send</button>
    </div>

    <!-- Customer Support -->
    <div class="customer-widget">
      <h2>Customer Support</h2>
      <p v-if="welcomeMessage">{{ welcomeMessage }}</p>
      <div v-for="(msg, i) in supportMessages" :key="'s'+i" :class="msg.role">
        {{ msg.content }}
      </div>
      <p v-if="isEscalated">🙋 A human agent will be with you shortly.</p>
      <div v-if="isResolved">
        <p>✅ Resolved!</p>
        <button v-for="r in 5" :key="r" @click="rateConversation(r)">{{ '⭐'.repeat(r) }}</button>
      </div>
      <input v-model="supportInput" @keydown.enter="sendSupport" :disabled="supportLoading" placeholder="Ask a question..." />
      <button @click="sendSupport" :disabled="supportLoading">Send</button>
    </div>
  </div>
</template>`}</Code>

              <h4 className="font-semibold text-sm mt-6">Angular — Full Dual Mode Setup</h4>
              <p className="text-sm text-[var(--muted-foreground)]">Provide both <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">SyncAgentService</code> and <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">CustomerChatService</code> at the component level and configure each independently.</p>
              <Code lang="typescript">{`import { Component, OnInit } from "@angular/core";
import { SyncAgentService, CustomerChatService } from "@syncagent/angular";
import { environment } from "./environments/environment";

@Component({
  selector: "app-dual-dashboard",
  providers: [SyncAgentService, CustomerChatService],
  template: \`
    <div class="dual-layout">
      <!-- Admin Panel (Database Agent) -->
      <div class="admin-panel">
        <h2>Admin Dashboard</h2>
        <div *ngFor="let msg of admin.messages()" [class]="msg.role">
          {{ msg.content }}
        </div>
        <input
          [(ngModel)]="adminInput"
          (keydown.enter)="sendAdmin()"
          [disabled]="admin.isLoading()"
          placeholder="Query database..."
        />
        <button (click)="sendAdmin()" [disabled]="admin.isLoading()">Send</button>
      </div>

      <!-- Customer Support Widget -->
      <div class="customer-widget">
        <h2>Customer Support</h2>
        <p *ngIf="support.welcomeMessage()">{{ support.welcomeMessage() }}</p>
        <div *ngFor="let msg of support.messages()" [class]="msg.role">
          {{ msg.content }}
        </div>
        <p *ngIf="support.isEscalated()">🙋 A human agent will be with you shortly.</p>
        <div *ngIf="support.isResolved()">
          <p>✅ Resolved! Rate your experience:</p>
          <button *ngFor="let r of [1,2,3,4,5]" (click)="rate(r)">{{ r }}⭐</button>
        </div>
        <input
          [(ngModel)]="supportInput"
          (keydown.enter)="sendSupport()"
          [disabled]="support.isLoading()"
          placeholder="Ask a question..."
        />
        <button (click)="sendSupport()" [disabled]="support.isLoading()">Send</button>
      </div>
    </div>
  \`,
})
export class DualDashboardComponent implements OnInit {
  adminInput = "";
  supportInput = "";

  constructor(
    public admin: SyncAgentService,
    public support: CustomerChatService,
  ) {}

  ngOnInit() {
    // Configure database agent (admin)
    this.admin.configure({
      apiKey: environment.syncagentKey,
      connectionString: environment.databaseUrl,
      filter: { organizationId: "org_456" },
      systemInstruction: "You are an admin assistant for internal staff.",
    });

    // Configure customer agent (support)
    this.support.configure({
      apiKey: environment.syncagentKey,
      connectionString: environment.databaseUrl,
      externalUserId: "customer_123", // from your auth service
      onEscalated: () => console.log("Escalated to human agent"),
      onResolved: (id) => console.log("Conversation resolved:", id),
    });
  }

  sendAdmin() {
    if (!this.adminInput.trim()) return;
    this.admin.sendMessage(this.adminInput);
    this.adminInput = "";
  }

  sendSupport() {
    if (!this.supportInput.trim()) return;
    this.support.sendMessage(this.supportInput);
    this.supportInput = "";
  }

  rate(value: number) {
    this.support.rateConversation(value);
  }
}`}</Code>
              <Note type="info">Each service is provided at the component level, so they maintain independent state. You can also split them into separate components with their own providers for better separation of concerns.</Note>
            </Sub>
          </Section>

          {/* Customer Chat Widget — Pre-built Drop-in Component */}
          <Section id="customer-chat-widget" title="Customer Chat Widget">
            <Sub title="Overview">
              <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                The <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">{'<SyncAgentCustomerChat>'}</code> component is a pre-built, drop-in customer support widget available for React, Next.js, Vue, and Angular. It handles the full conversation lifecycle — guest identification, AI messaging, escalation to human agents via Pusher, satisfaction rating, and WCAG AA-compliant theming — all with zero custom UI required.
              </p>
              <div className="grid md:grid-cols-2 gap-4 mt-4">
                {[
                  { icon: "🎨", title: "Themeable", desc: "Pass an accent color and dark mode flag — the theme engine generates a full WCAG-compliant palette automatically." },
                  { icon: "♿", title: "Accessible", desc: "ARIA roles, keyboard navigation, focus management, and 4.5:1 text contrast built in." },
                  { icon: "🔌", title: "Real-time", desc: "Pusher integration for live human agent messages during escalation, with polling fallback." },
                  { icon: "🌐", title: "Cross-framework", desc: "Same API surface across React, Next.js, Vue 3, and Angular 17+." },
                ].map(f => (
                  <div key={f.title} className="p-4 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                    <div className="text-xl mb-1">{f.icon}</div>
                    <div className="font-semibold text-sm mb-1">{f.title}</div>
                    <div className="text-xs text-[var(--muted-foreground)]">{f.desc}</div>
                  </div>
                ))}
              </div>
            </Sub>

            <Sub title="React">
              <Code lang="tsx">{`import { SyncAgentCustomerChat } from "@syncagent/react";

export default function App() {
  return (
    <SyncAgentCustomerChat
      apiKey="sa_your_api_key"
      connectionString={process.env.NEXT_PUBLIC_DATABASE_URL!}
      accentColor="#6366f1"
      onEscalated={() => console.log("Escalated")}
      onResolved={(id) => console.log("Resolved:", id)}
    />
  );
}`}</Code>
            </Sub>

            <Sub title="Next.js (Server Config)">
              <p className="text-sm text-[var(--muted-foreground)]">Keep secrets on the server — create the config in a Server Component and pass it to the client widget.</p>
              <Code lang="tsx">{`// app/support/page.tsx — Server Component
import { createCustomerServerConfig } from "@syncagent/nextjs/server";
import { CustomerChat } from "./customer-chat";

export default async function SupportPage() {
  const config = createCustomerServerConfig({
    apiKey: process.env.SYNCAGENT_KEY!,
    connectionString: process.env.DATABASE_URL!,
    externalUserId: session.user.id,
  });
  return <CustomerChat config={config} />;
}

// app/support/customer-chat.tsx — "use client"
"use client";
import { SyncAgentCustomerChat } from "@syncagent/nextjs";

export function CustomerChat({ config }) {
  return (
    <SyncAgentCustomerChat
      config={config}
      title="Support"
      accentColor="#6366f1"
      darkMode={false}
    />
  );
}`}</Code>
            </Sub>

            <Sub title="Vue 3">
              <Code lang="vue">{`<script setup lang="ts">
import { SyncAgentCustomerChat } from "@syncagent/vue";
</script>

<template>
  <SyncAgentCustomerChat
    api-key="sa_your_api_key"
    connection-string="your_connection_string"
    accent-color="#6366f1"
    @escalated="() => console.log('Escalated')"
    @resolved="(id) => console.log('Resolved:', id)"
  />
</template>`}</Code>
            </Sub>

            <Sub title="Angular">
              <Code lang="typescript">{`import { SyncAgentCustomerChatComponent } from "@syncagent/angular";

@Component({
  imports: [SyncAgentCustomerChatComponent],
  template: \`
    <syncagent-customer-chat
      [apiKey]="'sa_your_api_key'"
      [connectionString]="'your_connection_string'"
      accentColor="#6366f1"
      (escalated)="onEscalated()"
      (resolved)="onResolved($event)"
    />
  \`,
})
export class SupportComponent {
  onEscalated() { console.log("Escalated"); }
  onResolved(id: string) { console.log("Resolved:", id); }
}`}</Code>
            </Sub>

            <Sub title="Props / Inputs">
              <p className="text-sm text-[var(--muted-foreground)]">All frameworks share the same configuration surface. React uses props, Vue uses kebab-case props, Angular uses inputs.</p>
              <PropTable rows={[
                ["config", "SyncAgentConfig", "—", "Server config object. When provided, apiKey/connectionString are ignored."],
                ["apiKey", "string", "—", "API key for authentication (ignored if config provided)"],
                ["connectionString", "string", "—", "Optional — database connection string. When provided, the agent can also query your DB. Without it, uses only persona, KB, flows, and escalation."],
                ["externalUserId", "string", "—", "Authenticated user ID — skips guest form when provided"],
                ["mode", '"floating" | "inline"', '"floating"', "Floating toggle button or embedded inline panel"],
                ["position", '"bottom-right" | "bottom-left"', '"bottom-right"', "Position of the floating widget (floating mode only)"],
                ["defaultOpen", "boolean", "false", "Whether the floating panel starts open (floating mode only)"],
                ["title", "string", '"Customer Support"', "Header title text"],
                ["subtitle", "string", '"How can we help you?"', "Header subtitle text"],
                ["placeholder", "string", '"Type your message..."', "Input placeholder text"],
                ["welcomeMessage", "string", "—", "Initial welcome message displayed before any interaction"],
                ["accentColor", "string", '"#6366f1"', "Primary accent color (hex, rgb, or hsl)"],
                ["darkMode", "boolean", "false", "Enable dark mode color scheme"],
                ["className", "string", "—", "Additional CSS class on the root container"],
                ["guestForm", "GuestFormConfig", "—", "Custom guest form configuration (title, subtitle, placeholders, button text)"],
                ["pusherKey", "string", "—", "Pusher app key for real-time human agent messages"],
                ["pusherCluster", "string", '"us2"', "Pusher cluster"],
                ["metadata", "Record<string, any>", "—", "Custom metadata attached to conversations"],
              ]} />
            </Sub>

            <Sub title="With or Without a Database">
              <p className="text-sm text-[var(--muted-foreground)]">
                The <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">connectionString</code> prop is optional. This gives you two deployment modes:
              </p>
              <div className="grid md:grid-cols-2 gap-4 mt-3">
                <div className="p-4 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                  <div className="font-semibold text-sm mb-1">Without Database</div>
                  <p className="text-xs text-[var(--muted-foreground)] mb-2">Just pass <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded">apiKey</code> — the agent uses persona, knowledge base, flows, and escalation only.</p>
                  <Code lang="tsx">{`<SyncAgentCustomerChat
  apiKey="sa_your_key"
  accentColor="#6366f1"
/>`}</Code>
                </div>
                <div className="p-4 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                  <div className="font-semibold text-sm mb-1">With Database</div>
                  <p className="text-xs text-[var(--muted-foreground)] mb-2">Add <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded">connectionString</code> — the agent can also query your DB to answer questions like &quot;What&apos;s my order status?&quot;</p>
                  <Code lang="tsx">{`<SyncAgentCustomerChat
  apiKey="sa_your_key"
  connectionString={process.env.DATABASE_URL}
  accentColor="#6366f1"
/>`}</Code>
                </div>
              </div>
              <Note type="tip">Most customer support use cases work great without a database — the agent answers from your knowledge base and follows conversation flows. Add a connection string only if your customers need to look up account-specific data.</Note>
            </Sub>

            <Sub title="Events / Outputs">
              <PropTable rows={[
                ["onEscalated / (escalated)", "() => void", "—", "Fired when the conversation is escalated to a human agent"],
                ["onResolved / (resolved)", "(conversationId: string) => void", "—", "Fired when the conversation is resolved"],
                ["onGuestIdentified / (guestIdentified)", "(identity: GuestIdentity) => void", "—", "Fired after guest form submission"],
              ]} />
            </Sub>

            <Sub title="Theming">
              <p className="text-sm text-[var(--muted-foreground)]">
                The widget uses a built-in theme engine (<code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">computeTheme()</code> from <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">@syncagent/js</code>) that generates a complete color palette from your <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">accentColor</code> and <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">darkMode</code> settings. All generated colors meet WCAG AA contrast requirements:
              </p>
              <ul className="list-disc list-inside text-sm text-[var(--muted-foreground)] space-y-1 mt-2">
                <li><strong>4.5:1</strong> — text against backgrounds</li>
                <li><strong>4.5:1</strong> — user/assistant bubble text against bubble backgrounds</li>
                <li><strong>3:1</strong> — accent color and focus indicators against backgrounds</li>
              </ul>
              <p className="text-sm text-[var(--muted-foreground)] mt-2">All styles are applied inline — no external CSS required and no styles leak to or from your application.</p>
              <Code lang="tsx">{`// Light mode with custom brand color
<SyncAgentCustomerChat accentColor="#059669" />

// Dark mode
<SyncAgentCustomerChat darkMode />

// Dark mode with custom accent
<SyncAgentCustomerChat darkMode accentColor="#f59e0b" />`}</Code>
            </Sub>

            <Sub title="Accessibility">
              <p className="text-sm text-[var(--muted-foreground)]">The widget is built to meet WCAG 2.1 AA standards across all frameworks:</p>
              <ul className="list-disc list-inside text-sm text-[var(--muted-foreground)] space-y-1 mt-2">
                <li><strong>ARIA roles</strong> — Container uses <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">role=&quot;region&quot;</code>, message list uses <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">role=&quot;log&quot;</code> with <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">aria-live=&quot;polite&quot;</code></li>
                <li><strong>Keyboard navigation</strong> — Tab through elements, Enter/Space for buttons, arrow keys for rating stars</li>
                <li><strong>Focus management</strong> — Focus moves to message input within 100ms after guest form submission</li>
                <li><strong>Focus indicators</strong> — 2px outline with minimum 3:1 contrast ratio</li>
                <li><strong>Reduced motion</strong> — Animations disabled when <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">prefers-reduced-motion</code> is set</li>
              </ul>
              <Note type="info">Full WCAG validation requires manual testing with assistive technologies and expert accessibility review.</Note>
            </Sub>

            <Sub title="Inline Mode">
              <p className="text-sm text-[var(--muted-foreground)]">Embed the chat inside your layout instead of a floating button. The panel fills its parent container and is always visible.</p>
              <Code lang="tsx">{`<div style={{ height: 600, width: 400 }}>
  <SyncAgentCustomerChat
    apiKey="sa_your_api_key"
    connectionString={process.env.DATABASE_URL!}
    mode="inline"
  />
</div>`}</Code>
            </Sub>

            <Sub title="Custom Guest Form">
              <Code lang="tsx">{`<SyncAgentCustomerChat
  apiKey="sa_your_api_key"
  connectionString={process.env.DATABASE_URL!}
  guestForm={{
    title: "Welcome!",
    subtitle: "Tell us about yourself to get started",
    submitButtonText: "Start Chat",
    namePlaceholder: "Your name",
    emailPlaceholder: "you@company.com",
    phonePlaceholder: "+1 (555) 000-0000",
  }}
  onGuestIdentified={(identity) => {
    console.log("Guest:", identity.guestId);
  }}
/>`}</Code>
              <Note type="tip">When <code className="text-xs">externalUserId</code> is provided, the guest form is skipped entirely and the user is considered pre-authenticated.</Note>
            </Sub>
          </Section>

          {/* Guest Identification */}
          <Section id="guest-identification" title="Guest Identification">
            <Sub title="Overview">
              <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                Guest Identification enables customer support for anonymous visitors who don&apos;t have an account in your system. When no <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">externalUserId</code> is configured, the SDK activates the guest identification flow — collecting a name, email, and optional phone number before allowing chat messages.
              </p>
              <p className="text-sm text-[var(--muted-foreground)] mt-2">
                Once identified, the guest&apos;s identity is persisted to <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">localStorage</code> (key: <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">syncagent_guest_identity</code>), so returning visitors are recognized automatically without re-entering their details. A deterministic <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">guest_</code>-prefixed identifier is generated from the email address, ensuring the same email always maps to the same guest ID.
              </p>
              <Note type="info">Guest identification is only relevant in Customer Agent Mode. If you provide an <code className="text-xs">externalUserId</code>, the guest flow is bypassed entirely and the user is considered pre-authenticated.</Note>
            </Sub>

            <Sub title="JS Core — @syncagent/js">
              <p className="text-sm text-[var(--muted-foreground)]">The JS core provides all guest identification primitives: validation, identifier generation, and storage management.</p>
              <Code lang="typescript">{`import {
  SyncAgentClient,
  validateGuestForm,
  validateName,
  validateEmail,
  generateGuestIdentifier,
  GuestIdentificationRequiredError,
  type GuestIdentity,
  type GuestFormConfig,
} from "@syncagent/js";

const client = new SyncAgentClient({
  apiKey: "sa_your_key",
  // No externalUserId — guest flow is active
  guestForm: {
    title: "Welcome",
    subtitle: "Please introduce yourself to get started",
    submitButtonText: "Start Chat",
    onSubmit: (identity) => console.log("Guest identified:", identity),
  },
});

// Check for a returning visitor
const stored = client.getGuestIdentity();
if (stored) {
  console.log("Welcome back,", stored.name);
}

// Validate and identify a new guest
const data = { name: "Jane Doe", email: "jane@example.com", phone: "+1234567890" };
const validation = validateGuestForm(data);

if (validation.valid) {
  const guestId = generateGuestIdentifier(data.email); // "guest_a1b2c3d4"
  const identity: GuestIdentity = {
    name: data.name,
    email: data.email,
    phone: data.phone || null,
    guestId,
  };
  client.setGuestIdentity(identity); // Persists to localStorage
  console.log("Guest ID:", identity.guestId);
} else {
  console.log("Validation errors:", validation.errors);
  // { name?: "Name is required", email?: "Please enter a valid email address" }
}`}</Code>
            </Sub>

            <Sub title="React — useCustomerChat + GuestIdentificationForm">
              <p className="text-sm text-[var(--muted-foreground)]">The React SDK provides a <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">useCustomerChat</code> hook with built-in guest state and a pre-built <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">GuestIdentificationForm</code> component.</p>
              <Code lang="tsx">{`import { SyncAgentClient } from "@syncagent/js";
import { useCustomerChat, GuestIdentificationForm } from "@syncagent/react";

const client = new SyncAgentClient({ apiKey: "sa_your_key" });

function SupportChat() {
  const {
    messages,
    isIdentified,
    guestIdentity,
    identifyGuest,
    sendMessage,
    isLoading,
  } = useCustomerChat({
    client,
    onGuestIdentified: (identity) => {
      console.log("Guest identified:", identity.guestId);
    },
  });

  if (!isIdentified) {
    return (
      <GuestIdentificationForm
        onSubmit={identifyGuest}
        config={{
          title: "Welcome!",
          subtitle: "Tell us a bit about yourself",
          submitButtonText: "Start Chat",
        }}
      />
    );
  }

  return (
    <div>
      <p>Hello, {guestIdentity?.name}!</p>
      {messages.map((msg, i) => (
        <div key={i} className={msg.role}>{msg.content}</div>
      ))}
      <button onClick={() => sendMessage("Help me!")} disabled={isLoading}>
        Send
      </button>
    </div>
  );
}`}</Code>
            </Sub>

            <Sub title="Vue — useCustomerChat + GuestIdentificationForm">
              <p className="text-sm text-[var(--muted-foreground)]">The Vue SDK provides a <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">useCustomerChat</code> composable with reactive guest state and a <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">GuestIdentificationForm</code> SFC.</p>
              <Code lang="vue">{`<script setup lang="ts">
import { ref } from "vue";
import { SyncAgentClient } from "@syncagent/js";
import { useCustomerChat, GuestIdentificationForm } from "@syncagent/vue";
import type { GuestIdentity } from "@syncagent/js";

const client = new SyncAgentClient({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
});

const {
  messages,
  isIdentified,    // Ref<boolean>
  guestIdentity,   // Ref<GuestIdentity | null>
  identifyGuest,
  sendMessage,
  isLoading,
} = useCustomerChat({
  client,
  onGuestIdentified: (identity: GuestIdentity) => {
    console.log("Guest identified:", identity.guestId);
  },
});

const input = ref("");
function send() {
  if (!input.value.trim()) return;
  sendMessage(input.value);
  input.value = "";
}
</script>

<template>
  <div>
    <!-- Show form when guest is not yet identified -->
    <GuestIdentificationForm
      v-if="!isIdentified"
      :config="{ title: 'Welcome!', subtitle: 'Tell us about yourself' }"
      @submit="identifyGuest"
    />

    <!-- Show chat when identified -->
    <div v-else>
      <p>Hello, {{ guestIdentity?.name }}!</p>
      <div v-for="(msg, i) in messages" :key="i" :class="msg.role">
        {{ msg.content }}
      </div>
      <input v-model="input" @keydown.enter="send" :disabled="isLoading" />
      <button @click="send" :disabled="isLoading">Send</button>
    </div>
  </div>
</template>`}</Code>
            </Sub>

            <Sub title="Angular — CustomerChatService">
              <p className="text-sm text-[var(--muted-foreground)]">The Angular SDK exposes guest identification via signals and observables on the <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">CustomerChatService</code>.</p>
              <Code lang="typescript">{`import { Component, OnInit } from "@angular/core";
import { CustomerChatService } from "@syncagent/angular";
import { environment } from "./environments/environment";

@Component({
  selector: "app-support",
  providers: [CustomerChatService],
  template: \`
    <!-- Guest form when not identified -->
    <form *ngIf="!chat.isIdentified()" (ngSubmit)="identify()">
      <h2>Welcome</h2>
      <p>Please introduce yourself to get started</p>
      <input [(ngModel)]="name" name="name" placeholder="Your name" required />
      <input [(ngModel)]="email" name="email" placeholder="Email address" required />
      <input [(ngModel)]="phone" name="phone" placeholder="Phone (optional)" />
      <button type="submit">Start Chat</button>
    </form>

    <!-- Chat when identified -->
    <div *ngIf="chat.isIdentified()">
      <p>Hello, {{ chat.guestIdentity()?.name }}!</p>
      <div *ngFor="let msg of chat.messages()" [class]="msg.role">
        {{ msg.content }}
      </div>
      <input [(ngModel)]="input" (keydown.enter)="send()" />
      <button (click)="send()" [disabled]="chat.isLoading()">Send</button>
    </div>
  \`,
})
export class SupportComponent implements OnInit {
  name = "";
  email = "";
  phone = "";
  input = "";

  constructor(public chat: CustomerChatService) {}

  ngOnInit() {
    this.chat.configure({
      apiKey: environment.syncagentKey,
      // No externalUserId — guest flow active
      onGuestIdentified: (identity) => {
        console.log("Guest identified:", identity.guestId);
      },
    });

    // React to identification via observable
    this.chat.guestIdentified$.subscribe((identity) => {
      console.log("Guest ready:", identity.email);
    });
  }

  identify() {
    this.chat.identifyGuest({
      name: this.name,
      email: this.email,
      phone: this.phone || undefined,
    });
  }

  send() {
    if (!this.input.trim()) return;
    this.chat.sendMessage(this.input);
    this.input = "";
  }
}`}</Code>
            </Sub>

            <Sub title="Next.js — @syncagent/nextjs">
              <p className="text-sm text-[var(--muted-foreground)]">The Next.js package re-exports the React <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">GuestIdentificationForm</code> and all guest utilities. Use the <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">&quot;use client&quot;</code> directive since the form is a client component.</p>
              <Code lang="tsx">{`// app/support/guest-chat.tsx
"use client";
import { SyncAgentClient } from "@syncagent/js";
import {
  useCustomerChat,
  GuestIdentificationForm,
  validateGuestForm,
  generateGuestIdentifier,
} from "@syncagent/nextjs";
import type { GuestIdentity } from "@syncagent/nextjs";

export function GuestChat({ apiKey }: { apiKey: string }) {
  const client = new SyncAgentClient({ apiKey });
  const { isIdentified, identifyGuest, messages, sendMessage } = useCustomerChat({ client });

  if (!isIdentified) {
    return <GuestIdentificationForm onSubmit={identifyGuest} />;
  }

  return (
    <div>
      {messages.map((msg, i) => (
        <div key={i}>{msg.content}</div>
      ))}
      <button onClick={() => sendMessage("Hello!")}>Send</button>
    </div>
  );
}`}</Code>
              <Note type="warning">The <code className="text-xs">GuestIdentificationForm</code> component uses browser APIs (localStorage, DOM). Always mark the file with <code className="text-xs">&quot;use client&quot;</code> in Next.js App Router.</Note>
            </Sub>

            <Sub title="API Reference">
              <p className="text-sm text-[var(--muted-foreground)] mb-3">Guest-related properties and methods available in each framework package:</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)]">
                      <th className="text-left py-2 font-semibold pr-4">Property / Method</th>
                      <th className="text-left py-2 font-semibold pr-4">JS Core</th>
                      <th className="text-left py-2 font-semibold pr-4">React</th>
                      <th className="text-left py-2 font-semibold pr-4">Vue</th>
                      <th className="text-left py-2 font-semibold pr-4">Angular</th>
                      <th className="text-left py-2 font-semibold">Next.js</th>
                    </tr>
                  </thead>
                  <tbody className="text-[var(--muted-foreground)]">
                    <tr className="border-b border-[var(--border)]">
                      <td className="py-2 pr-4 font-mono text-xs text-[var(--foreground)]">isIdentified</td>
                      <td className="py-2 pr-4 text-xs">—</td>
                      <td className="py-2 pr-4 text-xs">boolean state</td>
                      <td className="py-2 pr-4 text-xs">Ref&lt;boolean&gt;</td>
                      <td className="py-2 pr-4 text-xs">Signal&lt;boolean&gt;</td>
                      <td className="py-2 text-xs">boolean state</td>
                    </tr>
                    <tr className="border-b border-[var(--border)]">
                      <td className="py-2 pr-4 font-mono text-xs text-[var(--foreground)]">guestIdentity</td>
                      <td className="py-2 pr-4 text-xs">getGuestIdentity()</td>
                      <td className="py-2 pr-4 text-xs">GuestIdentity | null</td>
                      <td className="py-2 pr-4 text-xs">Ref&lt;GuestIdentity | null&gt;</td>
                      <td className="py-2 pr-4 text-xs">Signal&lt;GuestIdentity | null&gt;</td>
                      <td className="py-2 text-xs">GuestIdentity | null</td>
                    </tr>
                    <tr className="border-b border-[var(--border)]">
                      <td className="py-2 pr-4 font-mono text-xs text-[var(--foreground)]">identifyGuest(data)</td>
                      <td className="py-2 pr-4 text-xs">setGuestIdentity()</td>
                      <td className="py-2 pr-4 text-xs">hook method</td>
                      <td className="py-2 pr-4 text-xs">composable method</td>
                      <td className="py-2 pr-4 text-xs">service method</td>
                      <td className="py-2 text-xs">hook method</td>
                    </tr>
                    <tr className="border-b border-[var(--border)]">
                      <td className="py-2 pr-4 font-mono text-xs text-[var(--foreground)]">isIdentified$</td>
                      <td className="py-2 pr-4 text-xs">—</td>
                      <td className="py-2 pr-4 text-xs">—</td>
                      <td className="py-2 pr-4 text-xs">—</td>
                      <td className="py-2 pr-4 text-xs">BehaviorSubject&lt;boolean&gt;</td>
                      <td className="py-2 text-xs">—</td>
                    </tr>
                    <tr className="border-b border-[var(--border)]">
                      <td className="py-2 pr-4 font-mono text-xs text-[var(--foreground)]">guestIdentified$</td>
                      <td className="py-2 pr-4 text-xs">—</td>
                      <td className="py-2 pr-4 text-xs">—</td>
                      <td className="py-2 pr-4 text-xs">—</td>
                      <td className="py-2 pr-4 text-xs">Subject&lt;GuestIdentity&gt;</td>
                      <td className="py-2 text-xs">—</td>
                    </tr>
                    <tr className="border-b border-[var(--border)]">
                      <td className="py-2 pr-4 font-mono text-xs text-[var(--foreground)]">GuestIdentificationForm</td>
                      <td className="py-2 pr-4 text-xs">—</td>
                      <td className="py-2 pr-4 text-xs">React component</td>
                      <td className="py-2 pr-4 text-xs">Vue SFC</td>
                      <td className="py-2 pr-4 text-xs">—</td>
                      <td className="py-2 text-xs">Re-export from React</td>
                    </tr>
                    <tr className="border-b border-[var(--border)]">
                      <td className="py-2 pr-4 font-mono text-xs text-[var(--foreground)]">validateGuestForm(data)</td>
                      <td className="py-2 pr-4 text-xs">✓</td>
                      <td className="py-2 pr-4 text-xs">re-export</td>
                      <td className="py-2 pr-4 text-xs">re-export</td>
                      <td className="py-2 pr-4 text-xs">re-export</td>
                      <td className="py-2 text-xs">re-export</td>
                    </tr>
                    <tr className="border-b border-[var(--border)]">
                      <td className="py-2 pr-4 font-mono text-xs text-[var(--foreground)]">generateGuestIdentifier(email)</td>
                      <td className="py-2 pr-4 text-xs">✓</td>
                      <td className="py-2 pr-4 text-xs">re-export</td>
                      <td className="py-2 pr-4 text-xs">re-export</td>
                      <td className="py-2 pr-4 text-xs">re-export</td>
                      <td className="py-2 text-xs">re-export</td>
                    </tr>
                    <tr className="border-b border-[var(--border)]">
                      <td className="py-2 pr-4 font-mono text-xs text-[var(--foreground)]">onGuestIdentified</td>
                      <td className="py-2 pr-4 text-xs">CustomerChatOptions</td>
                      <td className="py-2 pr-4 text-xs">hook option</td>
                      <td className="py-2 pr-4 text-xs">composable option</td>
                      <td className="py-2 pr-4 text-xs">config callback</td>
                      <td className="py-2 text-xs">hook option</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </Sub>

            <Sub title="localStorage Persistence & Returning Visitors">
              <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                When a guest completes identification, their identity is stored in <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">localStorage</code> under the key <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">syncagent_guest_identity</code>. On subsequent visits, the SDK reads this stored identity and automatically sets <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">isIdentified</code> to <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">true</code> — the guest skips the form and goes straight to chat.
              </p>
              <p className="text-sm text-[var(--muted-foreground)] mt-2">
                The guest identifier is deterministic: the same email always produces the same <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">guest_</code>-prefixed ID (using FNV-1a hashing of the normalized email). This means conversation history is tied to the guest across sessions.
              </p>
              <Note type="tip">If localStorage is unavailable (private browsing, SSR), the SDK falls back to in-memory storage. The guest will need to re-identify on each page load, but the flow still works correctly.</Note>
            </Sub>
          </Section>

          {/* Conversation Flows */}
          <Section id="conversation-flows" title="Conversation Flows">
            <Sub title="Overview">
              <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                Conversation Flows are scripted, branching conversation paths that guide customers through common support scenarios (order status checks, returns, billing inquiries, etc.). When a customer message matches one of a flow&apos;s <strong>trigger phrases</strong>, the agent enters the flow instead of using the AI fallback pipeline.
              </p>
              <p className="text-sm text-[var(--muted-foreground)] leading-relaxed mt-2">
                If multiple flows match a message, the one with the highest <strong>priority</strong> value is selected. Flows are composed of interconnected nodes that form a directed graph — each node either presents options, sends a message, or terminates the conversation.
              </p>
            </Sub>

            <Sub title="Node Types">
              <p className="text-sm text-[var(--muted-foreground)] mb-3">Every flow is built from three node types:</p>
              <div className="space-y-3">
                <div className="p-4 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                  <div className="font-bold text-sm mb-1 text-blue-600">decision</div>
                  <p className="text-xs text-[var(--muted-foreground)]">Presents the customer with labeled options. Each option routes to a different node. The customer&apos;s next message selects one of the options.</p>
                </div>
                <div className="p-4 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                  <div className="font-bold text-sm mb-1 text-emerald-600">response</div>
                  <p className="text-xs text-[var(--muted-foreground)]">Sends a message to the customer and automatically continues to the next node via a single branch. No customer input is required to advance.</p>
                </div>
                <div className="p-4 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                  <div className="font-bold text-sm mb-1 text-red-600">terminal</div>
                  <p className="text-xs text-[var(--muted-foreground)]">Ends the flow. The <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">terminalAction</code> is either <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">resolve</code> (marks the conversation as done) or <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">escalate</code> (hands off to a human agent).</p>
                </div>
              </div>
            </Sub>

            <Sub title="Data Model — IFlowNode Interface">
              <Code lang="typescript">{`interface IFlowNode {
  id: string;                          // Unique node identifier
  type: "decision" | "response" | "terminal";
  content: string;                     // Message text displayed to the customer
  options?: {                          // Only for "decision" nodes
    label: string;                     // Option button text
    nextNodeId: string;                // Node to navigate to when selected
  }[];
  terminalAction?: "resolve" | "escalate"; // Only for "terminal" nodes
  isEntry?: boolean;                   // Marks the starting node of the flow
}

interface ConversationFlow {
  id: string;
  projectId: string;
  name: string;
  triggerPhrases: string[];            // Phrases that activate this flow
  priority: number;                    // Higher = selected first on conflict
  isActive: boolean;
  nodes: IFlowNode[];
  createdAt: string;
  updatedAt: string;
}`}</Code>
            </Sub>

            <Sub title="REST API Endpoints">
              <p className="text-sm text-[var(--muted-foreground)] mb-3">Manage flows programmatically via the REST API. All endpoints require your project API key in the <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">x-api-key</code> header.</p>

              <div className="space-y-4">
                <div>
                  <p className="font-mono text-sm font-semibold mb-2">GET /api/v1/flows</p>
                  <p className="text-xs text-[var(--muted-foreground)] mb-2">List all flows for the project. Supports pagination via <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">limit</code> and <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">offset</code> query parameters.</p>
                  <Code lang="bash">{`curl -X GET "https://your-app.com/api/v1/flows?limit=10&offset=0" \\
  -H "x-api-key: sa_your_key"`}</Code>
                  <Code lang="json">{`{
  "flows": [
    {
      "id": "flow_abc123",
      "name": "Order Status Check",
      "triggerPhrases": ["order status", "where is my order", "track order"],
      "priority": 10,
      "isActive": true,
      "nodes": [...],
      "createdAt": "2024-01-15T10:00:00Z",
      "updatedAt": "2024-01-15T10:00:00Z"
    }
  ],
  "total": 1,
  "limit": 10,
  "offset": 0
}`}</Code>
                </div>

                <div>
                  <p className="font-mono text-sm font-semibold mb-2">POST /api/v1/flows</p>
                  <p className="text-xs text-[var(--muted-foreground)] mb-2">Create a new conversation flow.</p>
                  <Code lang="bash">{`curl -X POST "https://your-app.com/api/v1/flows" \\
  -H "x-api-key: sa_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "Order Status Check",
    "triggerPhrases": ["order status", "where is my order", "track order"],
    "priority": 10,
    "nodes": [
      {
        "id": "node_1",
        "type": "decision",
        "content": "I can help you check your order status. What would you like to do?",
        "options": [
          { "label": "Track my order", "nextNodeId": "node_2" },
          { "label": "Report a problem", "nextNodeId": "node_3" }
        ],
        "isEntry": true
      },
      {
        "id": "node_2",
        "type": "response",
        "content": "Please provide your order number and I will look it up for you.",
        "options": [{ "label": "", "nextNodeId": "node_4" }]
      },
      {
        "id": "node_3",
        "type": "terminal",
        "content": "I will connect you with a support specialist who can help resolve your issue.",
        "terminalAction": "escalate"
      },
      {
        "id": "node_4",
        "type": "terminal",
        "content": "Thank you! Your order issue has been noted and we will follow up via email.",
        "terminalAction": "resolve"
      }
    ]
  }'`}</Code>
                  <Code lang="json">{`{
  "id": "flow_abc123",
  "name": "Order Status Check",
  "triggerPhrases": ["order status", "where is my order", "track order"],
  "priority": 10,
  "isActive": true,
  "nodes": [...],
  "createdAt": "2024-01-15T10:00:00Z",
  "updatedAt": "2024-01-15T10:00:00Z"
}`}</Code>
                </div>

                <div>
                  <p className="font-mono text-sm font-semibold mb-2">PUT /api/v1/flows/:flowId</p>
                  <p className="text-xs text-[var(--muted-foreground)] mb-2">Update an existing flow. Send only the fields you want to change.</p>
                  <Code lang="bash">{`curl -X PUT "https://your-app.com/api/v1/flows/flow_abc123" \\
  -H "x-api-key: sa_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "priority": 20,
    "triggerPhrases": ["order status", "where is my order", "track order", "check order"]
  }'`}</Code>
                  <Code lang="json">{`{
  "id": "flow_abc123",
  "name": "Order Status Check",
  "triggerPhrases": ["order status", "where is my order", "track order", "check order"],
  "priority": 20,
  "isActive": true,
  "nodes": [...],
  "createdAt": "2024-01-15T10:00:00Z",
  "updatedAt": "2024-01-20T14:30:00Z"
}`}</Code>
                </div>

                <div>
                  <p className="font-mono text-sm font-semibold mb-2">DELETE /api/v1/flows/:flowId</p>
                  <p className="text-xs text-[var(--muted-foreground)] mb-2">Delete a flow permanently.</p>
                  <Code lang="bash">{`curl -X DELETE "https://your-app.com/api/v1/flows/flow_abc123" \\
  -H "x-api-key: sa_your_key"`}</Code>
                  <Code lang="json">{`{
  "success": true,
  "message": "Flow deleted successfully"
}`}</Code>
                </div>
              </div>
            </Sub>

            <Sub title="Validation Rules">
              <p className="text-sm text-[var(--muted-foreground)] mb-3">When creating or updating a flow, the API enforces these validation rules:</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)]">
                      <th className="text-left py-2 font-semibold pr-4">Rule</th>
                      <th className="text-left py-2 font-semibold">Description</th>
                    </tr>
                  </thead>
                  <tbody className="text-[var(--muted-foreground)]">
                    {[
                      ["At least one trigger phrase", "The flow must have at least one non-empty string in triggerPhrases"],
                      ["At least one decision node", "The flow must contain at least one node with type \"decision\""],
                      ["At least one terminal node", "The flow must contain at least one node with type \"terminal\""],
                      ["No dead-end non-terminal nodes", "Every decision and response node must have at least one outgoing branch (options with a valid nextNodeId)"],
                      ["No circular references", "The node graph must be acyclic — following nextNodeId links must eventually reach a terminal node"],
                    ].map(([rule, desc]) => (
                      <tr key={rule} className="border-b border-[var(--border)]">
                        <td className="py-2 pr-4 font-mono text-xs text-[var(--foreground)]">{rule}</td>
                        <td className="py-2 text-xs">{desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Note type="warning">If validation fails, the API returns a 400 response with a descriptive error message indicating which rule was violated.</Note>
            </Sub>

            <Sub title="Runtime Behavior">
              <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                When a customer sends a message via <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">customerChat()</code>, the agent checks if the message matches any active flow&apos;s trigger phrases. If a match is found, the agent enters the flow and begins at the entry node.
              </p>
              <p className="text-sm text-[var(--muted-foreground)] leading-relaxed mt-2">
                While a flow is active, the <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">customerChat</code> response includes two additional fields:
              </p>
              <PropTable rows={[
                ["flowActive", "boolean", "false", "true when the customer is currently inside a conversation flow"],
                ["flowSession", "{ flowId: string; currentNodeId: string }", "undefined", "Identifies which flow and which node the customer is currently on"],
              ]} />
              <p className="text-sm text-[var(--muted-foreground)] leading-relaxed mt-3">
                For <strong>decision</strong> nodes, the agent presents the options as the response. The customer&apos;s next message is matched against the option labels to determine which branch to follow. For <strong>response</strong> nodes, the message is sent and the flow automatically advances to the next node. The flow continues until a <strong>terminal</strong> node is reached, at which point the flow session ends and the specified action (resolve or escalate) is executed.
              </p>
              <Code lang="typescript">{`const result = await client.customerChat("Where is my order?");

if (result.flowActive) {
  console.log("Flow in progress:", result.flowSession?.flowId);
  console.log("Current node:", result.flowSession?.currentNodeId);
  // The response contains the current node's content/options
  console.log(result.response);
}

// When the customer selects an option:
const next = await client.customerChat("Track my order", {
  conversationId: result.conversationId,
});
// The flow advances to the next node based on the selected option`}</Code>
            </Sub>

            <Sub title="Complete Example — Order Status Check Flow">
              <p className="text-sm text-[var(--muted-foreground)] mb-3">Here&apos;s a complete example creating a multi-node flow with decision, response, and terminal nodes:</p>
              <Code lang="typescript">{`// Create an "Order Status Check" flow via the REST API
const flow = await fetch("https://your-app.com/api/v1/flows", {
  method: "POST",
  headers: {
    "x-api-key": "sa_your_key",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    name: "Order Status Check",
    triggerPhrases: ["order status", "where is my order", "track my order"],
    priority: 10,
    nodes: [
      {
        id: "entry",
        type: "decision",
        content: "I'd be happy to help with your order! What would you like to do?",
        options: [
          { label: "Track my order", nextNodeId: "track_info" },
          { label: "Report a missing item", nextNodeId: "missing_item" },
          { label: "Cancel my order", nextNodeId: "cancel_confirm" }
        ],
        isEntry: true
      },
      {
        id: "track_info",
        type: "response",
        content: "I've found your most recent order #12345. It shipped on Jan 15 and is currently in transit. Expected delivery: Jan 18.",
        options: [{ label: "", nextNodeId: "track_done" }]
      },
      {
        id: "track_done",
        type: "terminal",
        content: "Is there anything else I can help you with? If not, I hope your package arrives soon!",
        terminalAction: "resolve"
      },
      {
        id: "missing_item",
        type: "decision",
        content: "I'm sorry to hear about a missing item. Was the package marked as delivered?",
        options: [
          { label: "Yes, marked delivered but not received", nextNodeId: "escalate_missing" },
          { label: "No, it's still in transit", nextNodeId: "track_info" }
        ]
      },
      {
        id: "escalate_missing",
        type: "terminal",
        content: "I understand how frustrating that is. Let me connect you with our shipping team who can investigate this further.",
        terminalAction: "escalate"
      },
      {
        id: "cancel_confirm",
        type: "decision",
        content: "Are you sure you want to cancel your order? This cannot be undone if the item has already shipped.",
        options: [
          { label: "Yes, cancel it", nextNodeId: "cancel_done" },
          { label: "No, keep my order", nextNodeId: "cancel_abort" }
        ]
      },
      {
        id: "cancel_done",
        type: "terminal",
        content: "Your order has been cancelled. A refund will be processed within 3-5 business days.",
        terminalAction: "resolve"
      },
      {
        id: "cancel_abort",
        type: "terminal",
        content: "No problem! Your order remains active. Is there anything else I can help with?",
        terminalAction: "resolve"
      }
    ]
  }),
});

console.log("Flow created:", await flow.json());`}</Code>
              <Note type="tip">Use the dashboard UI to visually build and test flows before deploying them via the API. The API is ideal for programmatic management, CI/CD pipelines, or bulk operations.</Note>
            </Sub>
          </Section>

          {/* Unified Dual Mode */}
          <Section id="unified-dual-mode" title="Unified Dual Mode">
            <Sub title="Overview">
              <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                The unified dual mode pattern lets you use both database queries (<code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">chat()</code>) and customer support (<code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">customerChat()</code>) from a single client instance. Simply pass <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">externalUserId</code> to the constructor — both modes are enabled automatically without needing <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">createDual()</code>.
              </p>
              <Note type="tip">This is the recommended approach for apps that serve both admin/internal users (database queries) and end-users (customer support) from a single configuration.</Note>
            </Sub>

            <Sub title="JavaScript">
              <p className="text-sm text-[var(--muted-foreground)]">Pass <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">externalUserId</code> to the <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">SyncAgentClient</code> constructor to enable both <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">chat()</code> and <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">customerChat()</code> on the same instance.</p>
              <Code lang="typescript">{`import { SyncAgentClient } from "@syncagent/js";

const client = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: "postgresql://user:pass@host:5432/mydb",
  externalUserId: "customer_123", // enables both modes
});

// Database queries (admin)
const result = await client.chat([
  { role: "user", content: "Show all overdue invoices" }
]);

// Customer support (end-user)
const reply = await client.customerChat("How do I reset my password?");
console.log(reply.response);
console.log(reply.conversationId);`}</Code>
              <Note type="info">When <code className="text-xs">externalUserId</code> is provided, <code className="text-xs">customerMode</code> is automatically enabled. No need to set <code className="text-xs">customerMode: true</code> explicitly.</Note>
            </Sub>

            <Sub title="React — useDualChat">
              <p className="text-sm text-[var(--muted-foreground)]">The <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">useDualChat()</code> hook provides access to both <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">db</code> and <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">support</code> namespaces from a single hook call within a <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">SyncAgentProvider</code>.</p>
              <Code lang="tsx">{`import { SyncAgentProvider, useDualChat } from "@syncagent/react";

function DualChatUI() {
  const { db, support } = useDualChat({
    context: { page: "dashboard" },
    onEscalated: () => console.log("Escalated to human agent"),
    onResolved: (id) => console.log("Resolved:", id),
  });

  return (
    <div>
      {/* Database agent */}
      <div>
        {db.messages.map((msg, i) => (
          <div key={i}>{msg.content}</div>
        ))}
        <button onClick={() => db.sendMessage("Show all users")}>
          Query DB
        </button>
      </div>

      {/* Customer support */}
      <div>
        {support.messages.map((msg, i) => (
          <div key={i}>{msg.content}</div>
        ))}
        <button onClick={() => support.sendMessage("I need help")}>
          Ask Support
        </button>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <SyncAgentProvider config={{
      apiKey: "sa_your_key",
      connectionString: "postgresql://user:pass@host:5432/mydb",
      externalUserId: "customer_123",
    }}>
      <DualChatUI />
    </SyncAgentProvider>
  );
}`}</Code>
            </Sub>

            <Sub title="Vue — useDualChat">
              <p className="text-sm text-[var(--muted-foreground)]">The <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">useDualChat()</code> composable returns reactive refs for both database and support namespaces.</p>
              <Code lang="vue">{`<script setup lang="ts">
import { SyncAgentClient } from "@syncagent/js";
import { useDualChat } from "@syncagent/vue";

const client = new SyncAgentClient({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
  connectionString: import.meta.env.VITE_DATABASE_URL,
  externalUserId: "customer_123",
});

const { db, support } = useDualChat({
  client,
  onEscalated: () => console.log("Escalated"),
  onResolved: (id) => console.log("Resolved:", id),
});
</script>

<template>
  <div>
    <!-- Database queries -->
    <div v-for="(msg, i) in db.messages" :key="'db'+i">{{ msg.content }}</div>
    <button @click="db.sendMessage('Show all orders')">Query DB</button>

    <!-- Customer support -->
    <div v-for="(msg, i) in support.messages" :key="'s'+i">{{ msg.content }}</div>
    <button @click="support.sendMessage('I need help')">Ask Support</button>
  </div>
</template>`}</Code>
            </Sub>

            <Sub title="Angular — DualChatService">
              <p className="text-sm text-[var(--muted-foreground)]">The <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">DualChatService</code> provides Angular Signals and RxJS Observables for both database and support chat state from a single injectable service.</p>
              <Code lang="typescript">{`import { Component, OnInit } from "@angular/core";
import { DualChatService } from "@syncagent/angular";
import { environment } from "./environments/environment";

@Component({
  selector: "app-dual-chat",
  providers: [DualChatService],
  template: \`
    <!-- Database agent -->
    <div *ngFor="let msg of dual.dbMessages()">{{ msg.content }}</div>
    <button (click)="dual.sendDbMessage('Show all users')">Query DB</button>

    <!-- Customer support -->
    <div *ngFor="let msg of dual.supportMessages()">{{ msg.content }}</div>
    <button (click)="dual.sendSupportMessage('I need help')">Ask Support</button>
  \`,
})
export class DualChatComponent implements OnInit {
  constructor(public dual: DualChatService) {}

  ngOnInit() {
    this.dual.configure({
      apiKey: environment.syncagentKey,
      connectionString: environment.databaseUrl,
      externalUserId: "customer_123",
      onEscalated: () => console.log("Escalated"),
      onResolved: (id) => console.log("Resolved:", id),
    });
  }
}`}</Code>
            </Sub>

            <Sub title="Next.js — createDualServerConfig">
              <p className="text-sm text-[var(--muted-foreground)]">The <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">createDualServerConfig()</code> helper creates unified dual-mode configs from Server Components, keeping secrets server-side.</p>
              <Code lang="tsx">{`// app/dashboard/page.tsx — Server Component
import { createDualServerConfig } from "@syncagent/nextjs/server";
import { getServerSession } from "next-auth";
import { AdminPanel } from "./admin-panel";
import { SupportWidget } from "./support-widget";

export default async function DashboardPage() {
  const session = await getServerSession();

  const { db, support } = createDualServerConfig({
    apiKey: process.env.SYNCAGENT_KEY!,
    connectionString: process.env.DATABASE_URL!,
    externalUserId: session.user.id,
  });

  return (
    <div>
      <AdminPanel config={db} />
      <SupportWidget config={support} />
    </div>
  );
}`}</Code>
              <Code lang="tsx">{`// app/dashboard/support-widget.tsx — "use client"
"use client";
import { useDualChat } from "@syncagent/nextjs";

export function SupportWidget({ config }: { config: any }) {
  const { db, support } = useDualChat();

  return (
    <div>
      {support.messages.map((msg, i) => (
        <div key={i}>{msg.content}</div>
      ))}
      <button onClick={() => support.sendMessage("Help me")}>Send</button>
    </div>
  );
}`}</Code>
              <Note type="info"><code className="text-xs">useDualChat</code>, <code className="text-xs">DualChatReturn</code>, and <code className="text-xs">UseDualChatOptions</code> are re-exported from <code className="text-xs">@syncagent/nextjs</code> for client-side use.</Note>
            </Sub>
          </Section>

          {/* Custom Tools */}
          <Section id="custom-tools" title="Custom Tools">
            <p className="text-sm text-[var(--muted-foreground)]">
              Give the agent capabilities beyond your database. Tools run entirely in your app — SyncAgent only sees the schema and the result you return, never your implementation or secrets.
            </p>
            <Note type="security">Your <code className="text-xs">execute</code> function runs in your app, not on SyncAgent servers. API keys, secrets, and business logic never leave your environment.</Note>
            <Sub title="How it works">
              <ol className="text-sm text-[var(--muted-foreground)] list-decimal pl-5 space-y-1">
                <li>You define tools with a name, description, parameters, and an execute function</li>
                <li>The SDK sends only the tool schema to SyncAgent (execute stays in your code)</li>
                <li>The AI decides when to call a tool based on the user&apos;s message</li>
                <li>The SDK runs your function locally and sends the result back to the AI</li>
                <li>The AI uses the result to continue the conversation</li>
              </ol>
            </Sub>
            <Sub title="Basic example — send email">
              <Code lang="tsx">{`<SyncAgentChat
  config={{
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
          // Your email logic — runs in YOUR app
          await resend.emails.send({ from: "noreply@yourapp.com", to, subject, text: body });
          return { sent: true, to };
        },
      },
    },
  }}
/>

// Now users can say: "Email all users whose subscription expired"
// The agent will query expired users, then call sendEmail for each one`}</Code>
            </Sub>
            <Sub title="Multiple tools — real-world example">
              <Code lang="typescript">{`const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
  tools: {
    sendSlackAlert: {
      description: "Post an alert to a Slack channel",
      inputSchema: {
        channel: { type: "string", description: "Channel name e.g. #alerts" },
        message: { type: "string", description: "Alert message" },
        severity: { type: "string", description: "low | medium | high", enum: ["low","medium","high"] },
      },
      execute: async ({ channel, message, severity }) => {
        await slack.chat.postMessage({ channel, text: \`[\${severity.toUpperCase()}] \${message}\` });
        return { posted: true };
      },
    },
    createStripeInvoice: {
      description: "Create a Stripe invoice for a customer",
      inputSchema: {
        customerId: { type: "string", description: "Stripe customer ID" },
        amount:     { type: "number", description: "Amount in cents" },
        description:{ type: "string", description: "Invoice description" },
      },
      execute: async ({ customerId, amount, description }) => {
        const invoice = await stripe.invoices.create({
          customer: customerId,
          description,
          collection_method: "send_invoice",
          days_until_due: 30,
        });
        await stripe.invoiceItems.create({ customer: customerId, amount, invoice: invoice.id });
        await stripe.invoices.finalizeInvoice(invoice.id);
        return { invoiceId: invoice.id, status: invoice.status };
      },
    },
    generatePdfReport: {
      description: "Generate a PDF report and return the download URL",
      inputSchema: {
        title:   { type: "string", description: "Report title" },
        content: { type: "string", description: "Report content as markdown" },
      },
      execute: async ({ title, content }) => {
        const url = await pdfService.generate({ title, markdown: content });
        return { url, generatedAt: new Date().toISOString() };
      },
    },
  },
});

// "Find all overdue invoices, create Stripe invoices for them, and post a summary to #billing"
// The agent will: query DB → create invoices → post Slack message → report back`}</Code>
            </Sub>
            <Sub title="Tool definition reference">
              <PropTable rows={[
                ["description", "string", "required", "What the tool does — the AI reads this to decide when to call it"],
                ["inputSchema", "Record<string, ToolParameter>", "required", "Parameters the tool accepts"],
                ["inputSchema.*.type", '"string"|"number"|"boolean"|"object"|"array"', "required", "Parameter type"],
                ["inputSchema.*.description", "string", "—", "Helps the AI know what value to pass"],
                ["inputSchema.*.required", "boolean", "true", "Set false for optional parameters"],
                ["inputSchema.*.enum", "string[]", "—", "Restrict to specific values"],
                ["execute", "(args) => any | Promise<any>", "required", "Your function — runs in your app, not on SyncAgent servers"],
              ]} />
            </Sub>
          </Section>

          {/* Tools-Only Mode */}
          <Section id="tools-only" title="Tools-Only Mode">
            <p className="text-sm text-[var(--muted-foreground)]">
              When you want the agent to <strong>only</strong> use your custom tools — with no database access at all — set <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">toolsOnly: true</code>. This is useful when you want to build an AI assistant powered by your own APIs, webhooks, or business logic.
            </p>
            <Note type="tip">In tools-only mode, <code className="text-xs">connectionString</code> is not required. No database connection is made, no schema is discovered, and no built-in DB tools are available.</Note>
            <Sub title="React example">
              <Code lang="tsx">{`import { SyncAgentChat } from "@syncagent/react";

<SyncAgentChat
  config={{
    apiKey: "sa_your_key",
    toolsOnly: true,
    tools: {
      searchProducts: {
        description: "Search products by name or category",
        inputSchema: {
          query: { type: "string", description: "Search query" },
        },
        execute: async ({ query }) => {
          const res = await fetch(\`/api/products?q=\${query}\`);
          return res.json();
        },
      },
      createOrder: {
        description: "Place an order for a product",
        inputSchema: {
          productId: { type: "string", description: "Product ID" },
          quantity:  { type: "number", description: "Quantity" },
        },
        execute: async ({ productId, quantity }) => {
          const res = await fetch("/api/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ productId, quantity }),
          });
          return res.json();
        },
      },
    },
  }}
/>`}</Code>
            </Sub>
            <Sub title="JS SDK example">
              <Code lang="typescript">{`import { SyncAgentClient } from "@syncagent/js";

const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  toolsOnly: true,
  tools: {
    getWeather: {
      description: "Get current weather for a city",
      inputSchema: {
        city: { type: "string", description: "City name" },
      },
      execute: async ({ city }) => {
        const res = await fetch(\`https://api.weather.com/v1/\${city}\`);
        return res.json();
      },
    },
  },
});

const result = await agent.chat([
  { role: "user", content: "What's the weather in Accra?" }
]);
console.log(result.text);`}</Code>
            </Sub>
            <Sub title="REST API">
              <Code lang="bash">{`curl -X POST https://syncagent.dev/api/v1/chat \\
  -H "Authorization: Bearer sa_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "toolsOnly": true,
    "clientTools": {
      "searchProducts": {
        "description": "Search products by name",
        "inputSchema": {
          "query": { "type": "string", "description": "Search query" }
        }
      }
    },
    "messages": [{
      "id": "1",
      "role": "user",
      "parts": [{ "type": "text", "text": "Find running shoes" }]
    }]
  }'`}</Code>
            </Sub>
            <Sub title="When to use tools-only mode">
              <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
                <li>You want an AI assistant that calls your own REST APIs instead of querying a database directly</li>
                <li>Your data comes from third-party services (Stripe, Shopify, Salesforce, etc.)</li>
                <li>You need the agent to trigger actions (send emails, create tickets, deploy code) without any DB access</li>
                <li>You want full control over every tool the agent can use</li>
              </ul>
            </Sub>
            <Sub title="How it works">
              <ol className="text-sm text-[var(--muted-foreground)] list-decimal pl-5 space-y-1">
                <li>You pass <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">toolsOnly: true</code> and your custom <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">tools</code></li>
                <li>SyncAgent skips database connection and schema discovery entirely</li>
                <li>The AI agent receives a system prompt listing only your custom tools</li>
                <li>When the user asks a question, the agent decides which of your tools to call</li>
                <li>Your <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">execute</code> function runs in your app, and the result is sent back to the AI</li>
              </ol>
            </Sub>
          </Section>

          {/* Multi-tenancy */}
          <Section id="multitenancy" title="Multi-tenancy">
            <p className="text-sm text-[var(--muted-foreground)]">
              Building a SaaS app where multiple organizations share the same database? Use the <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">filter</code> prop to scope every agent operation to the current user&apos;s organization. Enforced server-side — the agent cannot query outside this scope.
            </p>
            <Note type="security">The filter is applied server-side to every query, count, aggregation, insert, update, and delete. The agent is told about the scope in its system prompt and cannot override it.</Note>
            <Sub title="Basic multi-tenant setup">
              <Code lang="tsx">{`// In your app, after the user logs in:
import { SyncAgentChat } from "@syncagent/react";

export default function Dashboard({ currentUser }) {
  return (
    <SyncAgentChat
      config={{
        apiKey: process.env.NEXT_PUBLIC_SYNCAGENT_KEY,
        connectionString: process.env.DATABASE_URL,
        // Scope ALL queries to this organization
        filter: { organizationId: currentUser.orgId },
      }}
    />
  );
}

// Every operation is now scoped:
// "Show all orders"  → db.orders.find({ organizationId: "org_123" })
// "Count users"      → db.users.countDocuments({ organizationId: "org_123" })
// "Add a product"    → db.products.insertOne({ ...doc, organizationId: "org_123" })`}</Code>
            </Sub>
            <Sub title="Per-user operation restrictions">
              <p className="text-sm text-[var(--muted-foreground)]">Use <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">operations</code> to give different users different access levels. The client can only restrict further — never grant more than the project dashboard allows.</p>
              <Code lang="tsx">{`<SyncAgentChat
  config={{
    apiKey: process.env.NEXT_PUBLIC_SYNCAGENT_KEY,
    connectionString: process.env.DATABASE_URL,
    filter: { organizationId: currentUser.orgId },
    // Admins get full access, regular users read-only
    operations: currentUser.role === "admin"
      ? ["read", "create", "update", "delete"]
      : ["read"],
  }}
/>`}</Code>
            </Sub>
            <Sub title="Common filter patterns">
              <Code lang="typescript">{`// By organization ID (most common)
filter: { organizationId: org.id }

// By tenant slug
filter: { tenant: "acme-corp" }

// Personal data — scope to current user
filter: { userId: currentUser.id }

// Multiple conditions
filter: { orgId: org.id, deleted: false }

// SQL databases (same syntax)
filter: { tenant_id: tenant.id }`}</Code>
            </Sub>
          </Section>

          {/* Operations */}
          <Section id="operations" title="Operations & Permissions">
            <p className="text-sm text-[var(--muted-foreground)]">
              Control what the agent can do. Configure the maximum allowed operations in your project dashboard, then optionally restrict further per-session using the <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">operations</code> prop.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-[var(--border)]">
                  <th className="text-left py-2 font-semibold pr-4">Operation</th>
                  <th className="text-left py-2 font-semibold pr-4">Tools enabled</th>
                  <th className="text-left py-2 font-semibold">Behavior</th>
                </tr></thead>
                <tbody className="text-[var(--muted-foreground)]">
                  {[
                    ["read", "query_documents, count_documents, aggregate_documents", "Executes immediately, no confirmation needed"],
                    ["create", "create_document", "Agent states what it will insert, then executes"],
                    ["update", "update_document", "Agent states what it will change, then executes"],
                    ["delete", "delete_document", "Always asks for explicit confirmation first. Empty filter blocked."],
                  ].map(([op, tools, behavior]) => (
                    <tr key={op} className="border-b border-[var(--border)]">
                      <td className="py-2 pr-4 font-mono text-xs text-[var(--foreground)]">{op}</td>
                      <td className="py-2 pr-4 font-mono text-xs">{tools}</td>
                      <td className="py-2">{behavior}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Note type="warning">Deletes always require explicit user confirmation and are blocked with an empty filter. The agent will never delete all records in a collection.</Note>
            <Sub title="Allowed & blocked collections">
              <p className="text-sm text-[var(--muted-foreground)]">In your project Settings tab, you can restrict which collections the agent can see:</p>
              <Code lang="text">{`Allowed Collections: users, orders, products
(blank = all collections)

Blocked Collections: admin_logs, secrets, audit_trail
(always denied, overrides allowed list)`}</Code>
            </Sub>
          </Section>

          {/* Context */}
          <Section id="context" title="Context & Auto Page Detection">
            <p className="text-sm text-[var(--muted-foreground)]">
              The SDK <strong>automatically detects</strong> the current page from <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">window.location</code> on every message — zero config needed. The agent knows what page the user is on, what record they&apos;re viewing, and any relevant query params.
            </p>
            <Note type="tip">Auto page detection works in all frameworks: React, Next.js, Vue, Angular, and vanilla JS. It&apos;s SSR-safe — returns empty context on the server.</Note>
            <Sub title="What gets auto-detected">
              <Code lang="text">{`URL: /dashboard/orders/ord_123?tab=details&status=active

Auto-detected context:
  currentPage: "orders"              ← last meaningful path segment
  currentPath: "/dashboard/orders/ord_123"
  currentRecordId: "ord_123"         ← detected as ID (ObjectId/UUID/numeric)
  param_tab: "details"               ← useful query params
  param_status: "active"

URL: /app/settings#billing

  currentPage: "settings"
  currentPath: "/app/settings"
  currentSection: "billing"          ← from hash fragment`}</Code>
              <p className="text-sm text-[var(--muted-foreground)] mt-3">
                The user can now say <em>"show me this order"</em> and the agent automatically queries the record with ID <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">ord_123</code>. Say <em>"show recent"</em> on the orders page and it queries the orders collection.
              </p>
            </Sub>
            <Sub title="Adding extra context">
              <p className="text-sm text-[var(--muted-foreground)]">Pass additional context that merges on top of the auto-detected values. Developer values override auto-detected ones.</p>
              <Code lang="tsx">{`<SyncAgentChat
  config={{ apiKey: "...", connectionString: "..." }}
  context={{
    userId: currentUser.id,
    userRole: currentUser.role,
    orgName: currentOrg.name,
    currentDate: new Date().toISOString(),
  }}
/>

// Final context sent to the AI:
// {
//   currentPage: "orders",        ← auto-detected
//   currentPath: "/dashboard/orders",
//   userId: "u_123",              ← developer-provided
//   userRole: "admin",
//   orgName: "Acme Corp",
//   currentDate: "2025-07-14T..."
// }`}</Code>
            </Sub>
            <Sub title="Disabling auto-detection">
              <Code lang="tsx">{`// Disable auto page detection — only use manually passed context
<SyncAgentChat
  config={{
    apiKey: "...",
    connectionString: "...",
    autoDetectPage: false,
  }}
  context={{ page: "custom-page", recordId: "123" }}
/>`}</Code>
            </Sub>
            <Sub title="How context reaches the AI">
              <p className="text-sm text-[var(--muted-foreground)]">
                Context is sent as a <strong>separate field</strong> in the request body (not appended to the user&apos;s message). The server injects it into the AI system prompt as a structured <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">USER CONTEXT</code> section. The AI is instructed to use it when the user says &quot;this&quot;, &quot;here&quot;, &quot;current&quot;, and to use context values as default filters.
              </p>
            </Sub>
            <Sub title="JS SDK — works the same way">
              <Code lang="typescript">{`import { SyncAgentClient } from "@syncagent/js";

const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
  // autoDetectPage: true (default)
});

// Auto-detection happens automatically on every chat() call
await agent.chat(messages);

// Or pass extra context:
await agent.chat(messages, {
  context: { userId: "u_123", userRole: "admin" }
});`}</Code>
            </Sub>
          </Section>

          {/* Customization */}
          <Section id="customization" title="Customization">
            <p className="text-sm text-[var(--muted-foreground)]">
              SyncAgent provides several config options to customize the agent&apos;s behavior, language, safety, and access control.
            </p>

            <Sub title="System Instructions">
              <p className="text-sm text-[var(--muted-foreground)]">Customize the agent&apos;s personality, tone, domain knowledge, or rules. Instructions are prepended to the system prompt and take priority over default behavior.</p>
              <Code lang="tsx">{`<SyncAgentChat
  config={{
    apiKey: "sa_your_key",
    connectionString: process.env.DATABASE_URL,
    systemInstruction: "You are a friendly sales assistant for Acme Corp. Always suggest upsells when showing order data. Never mention competitor names.",
  }}
/>`}</Code>
            </Sub>

            <Sub title="Response Language">
              <p className="text-sm text-[var(--muted-foreground)]">Make the agent respond in any language. Field names and code stay in English so tools work correctly.</p>
              <Code lang="tsx">{`<SyncAgentChat
  config={{
    apiKey: "sa_your_key",
    connectionString: process.env.DATABASE_URL,
    language: "French", // or "Spanish", "Japanese", "Arabic", "Twi", etc.
  }}
/>

// User: "Show me all orders"
// Agent: "Voici toutes les commandes..."  `}</Code>
            </Sub>

            <Sub title="Write Confirmation">
              <p className="text-sm text-[var(--muted-foreground)]">Require explicit user confirmation before any create, update, or delete operation.</p>
              <Code lang="tsx">{`<SyncAgentChat
  config={{
    apiKey: "sa_your_key",
    connectionString: process.env.DATABASE_URL,
    confirmWrites: true,
  }}
/>

// User: "Add a new customer named John"
// Agent: "I'd like to create a record in customers:\n  - name: John\nShould I proceed?"
// User: "yes"
// Agent: "✅ Created customer John (id: 507f...)"  `}</Code>
            </Sub>

            <Sub title="Max Results">
              <p className="text-sm text-[var(--muted-foreground)]">Control the default number of records returned per query. Default is 50.</p>
              <Code lang="tsx">{`// Mobile app — small results
<SyncAgentChat config={{ ..., maxResults: 10 }} />

// Admin dashboard — large results
<SyncAgentChat config={{ ..., maxResults: 100 }} />`}</Code>
            </Sub>

            <Sub title="Sensitive Field Masking">
              <p className="text-sm text-[var(--muted-foreground)]">Specify which fields the agent should mask in responses. Default: <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">password, token, secret</code>.</p>
              <Code lang="tsx">{`<SyncAgentChat
  config={{
    apiKey: "sa_your_key",
    connectionString: process.env.DATABASE_URL,
    sensitiveFields: ["ssn", "creditCard", "salary", "bankAccount"],
  }}
/>

// Agent shows: ssn: "••••••••", salary: "••••••••"  `}</Code>
            </Sub>

            <Sub title="Middleware Hooks">
              <p className="text-sm text-[var(--muted-foreground)]">Intercept client tool calls for logging, audit trails, or dynamic blocking.</p>
              <Code lang="tsx">{`<SyncAgentChat
  config={{
    apiKey: "sa_your_key",
    connectionString: process.env.DATABASE_URL,
    tools: { /* your custom tools */ },

    // Block specific operations dynamically
    onBeforeToolCall: (toolName, args) => {
      console.log(\`[Audit] \${toolName}\`, args);
      if (toolName === "deleteUser" && !currentUser.isAdmin) return false;
      return true; // allow
    },

    // Log every result
    onAfterToolCall: (toolName, args, result) => {
      analytics.track("tool_call", { tool: toolName, success: result.success });
    },
  }}
/>`}</Code>
              <Note type="info">When <code className="text-xs">onBeforeToolCall</code> returns <code className="text-xs">false</code>, the tool is blocked and the AI receives an error explaining the operation was denied.</Note>
            </Sub>

            <Sub title="All customization options">
              <PropTable rows={[
                ["systemInstruction", "string", "—", "Custom agent instructions — personality, tone, rules"],
                ["language", "string", "—", "Response language (e.g. \"French\", \"Spanish\")"],
                ["confirmWrites", "boolean", "false", "Ask for confirmation before create/update/delete"],
                ["maxResults", "number", "50", "Default max records per query"],
                ["sensitiveFields", "string[]", '["password","token","secret"]', "Fields to mask in responses"],
                ["onBeforeToolCall", "(name, args) => boolean", "—", "Called before each client tool. Return false to block."],
                ["onAfterToolCall", "(name, args, result) => void", "—", "Called after each client tool executes"],
              ]} />
            </Sub>
          </Section>

          {/* Persistence */}
          <Section id="persistence" title="Conversation Persistence">
            <p className="text-sm text-[var(--muted-foreground)]">Pass <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">persistKey</code> to save chat history to localStorage. Survives page refresh. The &quot;New&quot; button in the header clears it.</p>
            <Code lang="tsx">{`// Use a unique key per user or project
<SyncAgentChat
  config={{ apiKey: "...", connectionString: "..." }}
  persistKey={currentUser.id}  // or project.id, or "global"
/>

// History is saved to localStorage under: sa_chat_{persistKey}
// Conversation history sidebar (🕐 button) shows past conversations`}</Code>
            <Note type="tip">Use the user&apos;s ID as the persist key so each user has their own conversation history. Use a project ID if you want all users of a project to share history.</Note>
          </Section>

          {/* Vanilla Widget */}
          <Section id="vanilla-widget" title="Vanilla JS Widget">
            <p className="text-sm text-[var(--muted-foreground)]">No npm required. Drop a script tag into any HTML page — works with plain HTML, PHP, Ruby on Rails, Django, or any server-rendered app.</p>
            <Code lang="html">{`<script src="https://syncagentdev.vercel.app/api/v1/widget"></script>
<script>
  SyncAgent.init({
    apiKey: "sa_your_key",
    connectionString: "your_database_url",

    // Appearance
    position: "right",          // "right" or "left"
    accentColor: "#10b981",     // brand color
    title: "AI Assistant",
    subtitle: "Ask about your data",

    // Behavior
    persistKey: "my-app",       // localStorage persistence
    open: false,                // start open?
  });

  // Programmatic control
  SyncAgent.open();
  SyncAgent.close();
  SyncAgent.toggle();
  SyncAgent.clearHistory();     // clear persisted conversation
</script>`}</Code>
            <Sub title="Features included in the widget">
              <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
                <li>Markdown rendering (tables, code blocks, bold, lists)</li>
                <li>Live status indicator (connecting, querying, thinking)</li>
                <li>👍/👎 reaction buttons on AI responses</li>
                <li>Copy button on AI responses</li>
                <li>Conversation persistence via localStorage</li>
                <li>New conversation button</li>
                <li>Stop button to abort streaming</li>
                <li>Dark mode support (prefers-color-scheme)</li>
                <li>Mobile responsive</li>
              </ul>
            </Sub>
          </Section>

          {/* REST API */}
          <Section id="rest-api" title="REST API">
            <p className="text-sm text-[var(--muted-foreground)]">SyncAgent is a standard REST API. Use it from any language — Python, Go, Ruby, PHP, Java, C#, Rust, or anything that can make HTTP requests.</p>
            <Note type="info">All API endpoints require <code className="text-xs">Authorization: Bearer sa_your_key</code> header.</Note>

            <Sub title="POST /api/v1/chat — Send a message">
              <p className="text-sm text-[var(--muted-foreground)] mb-3">Returns a plain text streaming response. Read it line by line.</p>
              <Code lang="bash">{`curl -X POST https://syncagent.dev/api/v1/chat \\
  -H "Authorization: Bearer sa_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "connectionString": "mongodb+srv://user:pass@cluster/db",
    "messages": [{
      "id": "1",
      "role": "user",
      "parts": [{ "type": "text", "text": "Show all active users" }]
    }]
  }'`}</Code>
              <Code lang="python">{`import requests

res = requests.post(
    "https://syncagent.dev/api/v1/chat",
    headers={"Authorization": "Bearer sa_your_key"},
    json={
        "connectionString": "mongodb+srv://user:pass@cluster/db",
        "messages": [{
            "id": "1", "role": "user",
            "parts": [{"type": "text", "text": "Show all active users"}]
        }]
    },
    stream=True
)
for chunk in res.iter_content(decode_unicode=True):
    print(chunk, end="")`}</Code>
              <Code lang="go">{`body, _ := json.Marshal(map[string]any{
    "connectionString": "mongodb+srv://user:pass@cluster/db",
    "messages": []map[string]any{{
        "id": "1", "role": "user",
        "parts": []map[string]string{{"type": "text", "text": "Show all active users"}},
    }},
})
req, _ := http.NewRequest("POST", "https://syncagent.dev/api/v1/chat", bytes.NewReader(body))
req.Header.Set("Authorization", "Bearer sa_your_key")
req.Header.Set("Content-Type", "application/json")
res, _ := http.DefaultClient.Do(req)
io.Copy(os.Stdout, res.Body)`}</Code>
            </Sub>

            <Sub title="Request body parameters">
              <PropTable rows={[
                ["connectionString", "string", "required*", "Your database connection string. *Optional when toolsOnly is true."],
                ["messages", "Message[]", "required", "Array of messages with id, role, and parts"],
                ["filter", "Record<string,any>", "—", "Mandatory query filter for multi-tenancy"],
                ["operations", "string[]", "—", "Restrict operations for this request"],
                ["clientTools", "Record<string,ToolDef>", "—", "Custom tool schemas (execute runs client-side)"],
                ["toolsOnly", "boolean", "—", "When true, disables all DB tools — agent only uses clientTools"],
                ["context", "Record<string,any>", "—", "Extra context (page, user, etc.) — injected into system prompt, not message text"],
                ["systemInstruction", "string", "—", "Custom agent instructions — personality, tone, rules. Prepended to system prompt."],
                ["confirmWrites", "boolean", "—", "When true, agent asks for user confirmation before create/update/delete"],
                ["language", "string", "—", "Language the agent responds in (e.g. \"French\", \"Spanish\")"],
                ["maxResults", "number", "—", "Default max records per query (default 50)"],
                ["sensitiveFields", "string[]", "—", "Fields to mask in responses (default: password, token, secret)"],
              ]} />
            </Sub>

            <Sub title="POST /api/v1/schema — Discover schema">
              <Code lang="bash">{`curl -X POST https://syncagent.dev/api/v1/schema \\
  -H "Authorization: Bearer sa_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{ "connectionString": "mongodb+srv://user:pass@cluster/db" }'

# Response:
# {
#   "success": true,
#   "dbType": "mongodb",
#   "collections": [
#     {
#       "name": "users",
#       "documentCount": 1247,
#       "fields": [
#         { "name": "_id", "type": "ObjectId" },
#         { "name": "email", "type": "string", "sample": "user@example.com" },
#         { "name": "createdAt", "type": "Date" }
#       ]
#     }
#   ]
# }`}</Code>
            </Sub>

            <Sub title="Error responses">
              <PropTable rows={[
                ["401", "Unauthorized", "—", "Missing or invalid API key"],
                ["403", "Forbidden", "—", "Collection limit reached for your plan"],
                ["429", "Too Many Requests", "—", "Monthly request limit reached or rate limit exceeded"],
                ["504", "Gateway Timeout", "—", "Database or AI took too long (90s timeout)"],
                ["500", "Internal Server Error", "—", "Agent error — check error.message for details"],
              ]} />
            </Sub>

            <Sub title="POST /api/v1/customer-chat — Customer agent message">
              <p className="text-sm text-[var(--muted-foreground)] mb-3">Send a message through the customer agent pipeline. Routes through persona, flows, knowledge base, escalation checks, and AI fallback. Requires customer agent mode to be enabled on the project.</p>
              <Note type="info">Authentication: <code className="text-xs">Authorization: Bearer sa_your_api_key</code> — use your project API key.</Note>
              <p className="text-sm font-medium mt-4 mb-2">Request body</p>
              <PropTable rows={[
                ["message", "string", "required", "The customer's message text"],
                ["connectionString", "string", "required", "Database connection string for data-aware responses"],
                ["conversationId", "string", "—", "Existing conversation ID to continue a thread"],
                ["externalUserId", "string", "—", "Customer identifier for multi-tenant scoping"],
                ["filter", "Record<string, any>", "—", "Mandatory query filter for multi-tenant data scoping"],
                ["metadata", "Record<string, any>", "—", "Additional metadata stored on the conversation"],
              ]} />
              <p className="text-sm font-medium mt-4 mb-2">Response body</p>
              <PropTable rows={[
                ["conversationId", "string", "—", "Unique conversation identifier"],
                ["response", "string", "—", "AI assistant response text"],
                ["escalated", "boolean", "—", "Whether conversation was escalated to a human agent"],
                ["autoReply", "boolean", "—", "Whether response was an auto-reply (e.g. outside business hours)"],
                ["flowActive", "boolean", "—", "Whether a conversation flow is currently active"],
                ["resolved", "boolean", "—", "Whether the conversation has been resolved"],
                ["welcomeMessage", "string?", "—", "Welcome message (first interaction only)"],
                ["sources", "any[]?", "—", "Knowledge base sources used for the response"],
                ["flowSession", "{ flowId, currentNodeId }?", "—", "Active flow session state"],
              ]} />
              <p className="text-sm font-medium mt-4 mb-2">curl example</p>
              <Code lang="bash">{`curl -X POST https://syncagent.dev/api/v1/customer-chat \\
  -H "Authorization: Bearer sa_your_api_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "message": "Hi, I need help with my order",
    "connectionString": "mongodb+srv://user:pass@cluster/db",
    "externalUserId": "customer_123",
    "metadata": { "page": "support" }
  }'

# Response:
# {
#   "conversationId": "conv_abc123",
#   "response": "Hello! I'd be happy to help with your order. Could you provide your order number?",
#   "escalated": false,
#   "autoReply": false,
#   "flowActive": false,
#   "resolved": false,
#   "welcomeMessage": "Welcome to support! How can I help you today?"
# }`}</Code>
              <p className="text-sm font-medium mt-4 mb-2">fetch example</p>
              <Code lang="typescript">{`const response = await fetch("https://syncagent.dev/api/v1/customer-chat", {
  method: "POST",
  headers: {
    "Authorization": "Bearer sa_your_api_key",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    message: "Hi, I need help with my order",
    connectionString: "mongodb+srv://user:pass@cluster/db",
    externalUserId: "customer_123",
    conversationId: "conv_abc123", // optional: continue existing conversation
    metadata: { page: "support" },
  }),
});

const data = await response.json();
// { conversationId, response, escalated, autoReply, flowActive, resolved, ... }`}</Code>
            </Sub>

            <Sub title="POST /api/v1/conversations/[id]/rate — Rate a conversation">
              <p className="text-sm text-[var(--muted-foreground)] mb-3">Submit a satisfaction rating for a resolved conversation. Rating must be an integer between 1 and 5. The conversation must be in a resolved or closed state.</p>
              <Note type="info">Authentication: <code className="text-xs">Authorization: Bearer sa_your_api_key</code> — use your project API key.</Note>
              <p className="text-sm font-medium mt-4 mb-2">Path parameters</p>
              <PropTable rows={[
                ["id", "string", "required", "The conversation ID to rate"],
              ]} />
              <p className="text-sm font-medium mt-4 mb-2">Request body</p>
              <PropTable rows={[
                ["rating", "integer (1-5)", "required", "Satisfaction rating — 1 (poor) to 5 (excellent)"],
              ]} />
              <p className="text-sm font-medium mt-4 mb-2">Response body</p>
              <PropTable rows={[
                ["success", "boolean", "—", "Whether the rating was saved successfully"],
                ["rating", "number", "—", "The submitted rating value"],
              ]} />
              <p className="text-sm font-medium mt-4 mb-2">curl example</p>
              <Code lang="bash">{`curl -X POST https://syncagent.dev/api/v1/conversations/conv_abc123/rate \\
  -H "Authorization: Bearer sa_your_api_key" \\
  -H "Content-Type: application/json" \\
  -d '{ "rating": 5 }'

# Response:
# { "success": true, "rating": 5 }`}</Code>
              <p className="text-sm font-medium mt-4 mb-2">fetch example</p>
              <Code lang="typescript">{`const conversationId = "conv_abc123";

const response = await fetch(
  \`https://syncagent.dev/api/v1/conversations/\${conversationId}/rate\`,
  {
    method: "POST",
    headers: {
      "Authorization": "Bearer sa_your_api_key",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ rating: 5 }),
  }
);

const data = await response.json();
// { success: true, rating: 5 }`}</Code>
              <Note type="warning">Rating is only allowed on conversations with status &quot;resolved&quot; or &quot;closed&quot;. Attempting to rate an open conversation returns a 400 error.</Note>
            </Sub>
          </Section>

          {/* Conversations API */}
          <Section id="conversations-api" title="Conversations API">
            <p className="text-sm text-[var(--muted-foreground)]">
              Store and retrieve conversation history server-side. Useful for multi-device sync, audit trails, and analytics.
              All endpoints require <code className="text-xs px-1.5 py-0.5 rounded bg-[var(--border)] font-mono">Authorization: Bearer sa_your_key</code>.
            </p>

            <Sub title="POST /api/v1/conversations — Save a conversation">
              <Code lang="bash">{`curl -X POST https://syncagentdev.vercel.app/api/v1/conversations \\
  -H "Authorization: Bearer sa_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "userId": "user_123",
    "title": "Order analysis",
    "messages": [
      { "role": "user", "content": "Show all orders over $500" },
      { "role": "assistant", "content": "Here are 12 orders..." }
    ],
    "metadata": { "page": "orders" }
  }'

# Response:
# { "success": true, "conversation": { "id": "conv_abc", "title": "Order analysis", "messageCount": 2 } }`}</Code>
            </Sub>

            <Sub title="GET /api/v1/conversations — List conversations">
              <Code lang="bash">{`curl https://syncagentdev.vercel.app/api/v1/conversations?userId=user_123&limit=20 \\
  -H "Authorization: Bearer sa_your_key"

# Response:
# { "success": true, "conversations": [...], "total": 42, "limit": 20, "offset": 0 }`}</Code>
            </Sub>

            <Sub title="GET /api/v1/conversations/:id — Get full conversation">
              <Code lang="bash">{`curl https://syncagentdev.vercel.app/api/v1/conversations/conv_abc \\
  -H "Authorization: Bearer sa_your_key"

# Response:
# { "success": true, "conversation": { "id": "conv_abc", "messages": [...], "metadata": {...} } }`}</Code>
            </Sub>

            <Sub title="DELETE /api/v1/conversations — Delete a conversation">
              <Code lang="bash">{`curl -X DELETE https://syncagentdev.vercel.app/api/v1/conversations \\
  -H "Authorization: Bearer sa_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{ "id": "conv_abc" }'`}</Code>
            </Sub>

            <Sub title="Update an existing conversation">
              <p className="text-sm text-[var(--muted-foreground)]">Pass the <code className="text-xs px-1.5 py-0.5 rounded bg-[var(--border)] font-mono">id</code> field in the POST body to update instead of create:</p>
              <Code lang="bash">{`curl -X POST https://syncagentdev.vercel.app/api/v1/conversations \\
  -H "Authorization: Bearer sa_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "id": "conv_abc",
    "messages": [
      { "role": "user", "content": "Show all orders over $500" },
      { "role": "assistant", "content": "Here are 12 orders..." },
      { "role": "user", "content": "Now filter by this month" },
      { "role": "assistant", "content": "Found 3 orders this month..." }
    ]
  }'`}</Code>
            </Sub>

            <Note type="tip">Conversations auto-expire after 30 days. Use this API to persist important conversations to your own database if needed.</Note>
          </Section>

          {/* API Key Scoping */}
          <Section id="api-key-scoping" title="API Key Scoping">
            <p className="text-sm text-[var(--muted-foreground)]">
              Create API keys with restricted permissions. Useful for giving different access levels to different parts of your app
              (e.g., a read-only key for a public widget vs a full-access key for admin dashboards).
            </p>

            <Sub title="How it works">
              <p className="text-sm text-[var(--muted-foreground)]">
                When generating a new API key in the dashboard, you can optionally restrict which operations that key allows.
                The key can only restrict further — it can never grant more than the project&apos;s configured operations.
              </p>
              <Code lang="typescript">{`// Key with read-only access (for public-facing widget)
// Generated in dashboard with operations: ["read"]

// Key with full access (for admin panel)
// Generated in dashboard with operations: ["read", "create", "update", "delete"]

// The SDK can further restrict at runtime:
const agent = new SyncAgentClient({
  apiKey: "sa_readonly_key",  // this key only allows "read"
  connectionString: process.env.DATABASE_URL,
  operations: ["read", "create"],  // "create" is ignored — key doesn't allow it
});
// Effective operations: ["read"]`}</Code>
            </Sub>

            <Sub title="Precedence">
              <p className="text-sm text-[var(--muted-foreground)]">Operations are intersected at three levels:</p>
              <ol className="list-decimal list-inside text-sm text-[var(--muted-foreground)] space-y-1 ml-2">
                <li><strong>Project level</strong> — configured in dashboard Settings tab</li>
                <li><strong>API key level</strong> — set when generating the key (optional)</li>
                <li><strong>Request level</strong> — passed via SDK <code className="text-xs px-1 py-0.5 rounded bg-[var(--border)] font-mono">operations</code> config</li>
              </ol>
              <p className="text-sm text-[var(--muted-foreground)] mt-2">Each level can only restrict further, never expand access.</p>
            </Sub>
          </Section>

          {/* Webhooks */}
          <Section id="webhooks" title="Webhooks & Events">
            <p className="text-sm text-[var(--muted-foreground)]">Configure webhook endpoints to receive real-time notifications when events occur in your SyncAgent project.</p>
            <Sub title="Supported Events">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)]">
                      <th className="text-left py-2 font-semibold pr-4">Event</th>
                      <th className="text-left py-2 font-semibold pr-4">Trigger</th>
                      <th className="text-left py-2 font-semibold">Payload</th>
                    </tr>
                  </thead>
                  <tbody className="text-[var(--muted-foreground)]">
                    {[
                      ["conversation.created", "New conversation started", "{ conversationId, externalUserId, createdAt }"],
                      ["conversation.escalated", "AI escalated to human", "{ conversationId, externalUserId, reason, messages }"],
                      ["conversation.resolved", "Conversation marked resolved", "{ conversationId, externalUserId, resolvedAt, rating }"],
                      ["conversation.rated", "Customer submitted rating", "{ conversationId, externalUserId, rating }"],
                      ["guest.identified", "Guest completed identification", "{ guestId, name, email, projectId }"],
                    ].map(([event, trigger, payload]) => (
                      <tr key={event} className="border-b border-[var(--border)]">
                        <td className="py-2 pr-4 font-mono text-xs text-[var(--foreground)]">{event}</td>
                        <td className="py-2 pr-4">{trigger}</td>
                        <td className="py-2 font-mono text-xs">{payload}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Sub>
            <Sub title="Configuration">
              <ol className="list-decimal list-inside text-sm text-[var(--muted-foreground)] space-y-1">
                <li>Go to Dashboard → Settings → Webhooks → Add Endpoint</li>
                <li>Provide your HTTPS endpoint URL</li>
                <li>Select which events to subscribe to</li>
                <li>Copy the signing secret for verification</li>
              </ol>
            </Sub>
            <Sub title="Verifying Webhook Signatures">
              <p className="text-sm text-[var(--muted-foreground)]">All webhook payloads are signed with HMAC-SHA256. Verify the signature before processing.</p>
              <Code lang="typescript">{`import crypto from "crypto";

function verifyWebhook(payload: string, signature: string, secret: string): boolean {
  const expected = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expected)
  );
}

// Express example
app.post("/webhooks/syncagent", (req, res) => {
  const signature = req.headers["x-syncagent-signature"] as string;
  const body = JSON.stringify(req.body);

  if (!verifyWebhook(body, signature, process.env.WEBHOOK_SECRET!)) {
    return res.status(401).send("Invalid signature");
  }

  const { event, data } = req.body;
  console.log(\`Event: \${event}\`, data);
  res.json({ received: true });
});`}</Code>
            </Sub>
            <Sub title="Retry Policy">
              <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
                <li>Failed deliveries are retried 3 times with exponential backoff (1min, 5min, 30min)</li>
                <li>After 3 failures, the endpoint is marked as failing</li>
                <li>Endpoints with 10 consecutive failures are automatically disabled</li>
              </ul>
              <Note type="warning">Make sure your endpoint responds with a 2xx status within 10 seconds. Timeouts count as failures.</Note>
            </Sub>
          </Section>

          {/* Security */}
          <Section id="security" title="Security">
            <Sub title="Connection string safety">
              <p className="text-sm text-[var(--muted-foreground)]">Your database connection string is never stored on SyncAgent servers. It is passed from your app to our API at runtime, used to process the current request, and immediately discarded.</p>
              <Note type="warning">Never put your connection string in client-side code (browser JavaScript). Use environment variables and pass it from your server.</Note>
              <p className="text-sm text-[var(--muted-foreground)] mt-3">In Next.js, use a server component or API route:</p>
              <Code lang="tsx">{`// ✅ CORRECT — server component passes connection string
// app/dashboard/page.tsx (server component)
import { SyncAgentChat } from "@syncagent/react";

export default function DashboardPage() {
  return (
    <SyncAgentChat
      config={{
        apiKey: process.env.NEXT_PUBLIC_SYNCAGENT_KEY, // public key is fine
        connectionString: process.env.DATABASE_URL,    // server-only env var
      }}
    />
  );
}

// ❌ WRONG — never do this in a client component
// "use client"
// const conn = process.env.NEXT_PUBLIC_DATABASE_URL; // exposed to browser!`}</Code>
            </Sub>
            <Sub title="API key security">
              <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
                <li>API keys are hashed with bcrypt — we never store the raw key</li>
                <li>Only the first 12 characters (prefix) are stored for lookup</li>
                <li>Rotate keys anytime from the project dashboard</li>
                <li>You cannot revoke the last key — always keep at least one active</li>
                <li>Keys have no expiry by default — rotate them periodically</li>
              </ul>
            </Sub>
            <Sub title="Rate limiting">
              <p className="text-sm text-[var(--muted-foreground)]">Two layers of rate limiting protect your project:</p>
              <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1 mt-2">
                <li><strong className="text-[var(--foreground)]">Monthly limit</strong> — enforced per plan (100 free, 5k starter, 50k pro)</li>
                <li><strong className="text-[var(--foreground)]">Per-second limit</strong> — max 5 concurrent requests per API key per 10 seconds</li>
              </ul>
              <p className="text-sm text-[var(--muted-foreground)] mt-2">When limits are hit, the API returns HTTP 429 with a clear error message and your current usage.</p>
            </Sub>
            <Sub title="Webhooks for usage alerts">
              <p className="text-sm text-[var(--muted-foreground)]">Configure webhooks in your project to receive alerts when usage hits 50%, 80%, or 100% of your monthly limit. Webhooks are signed with HMAC-SHA256.</p>
              <Code lang="typescript">{`// Verify webhook signature in your endpoint
import crypto from "crypto";

app.post("/webhooks/syncagent", (req, res) => {
  const signature = req.headers["x-syncagent-signature"];
  const body = JSON.stringify(req.body);
  const expected = crypto
    .createHmac("sha256", process.env.WEBHOOK_SECRET)
    .update(body)
    .digest("hex");

  if (signature !== expected) {
    return res.status(401).send("Invalid signature");
  }

  const { event, data } = req.body;
  // event: "usage.50" | "usage.80" | "usage.100"
  console.log(\`Usage alert: \${data.percentage}% (\${data.used}/\${data.limit})\`);
  res.json({ received: true });
});`}</Code>
            </Sub>
          </Section>

          {/* Plans */}
          <Section id="plans" title="Plans & Limits">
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
                    ["Free (+ 14-day trial)", "100 (500 during trial)", "5", "GH₵0"],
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
            <Note type="tip">Every new project gets a 14-day trial with 500 free requests — no credit card required. After the trial, the project moves to the Free plan (100 requests/month).</Note>
            <Sub title="What counts as a request?">
              <p className="text-sm text-[var(--muted-foreground)]">Each message sent to the AI agent counts as one request. Schema discovery and API key generation do not count. A single user message may trigger multiple DB tool calls internally — that still counts as one request.</p>
            </Sub>
            <Sub title="Collection limits">
              <p className="text-sm text-[var(--muted-foreground)]">The collection limit applies to the number of collections/tables the agent can see in your database. If your database has more collections than your plan allows, the agent will only see the first N (sorted alphabetically). Use the Allowed Collections setting to control which ones are visible.</p>
            </Sub>
            <div className="mt-4">
              <Link href="/pricing" className="text-emerald-600 hover:underline text-sm">View full pricing details →</Link>
            </div>
          </Section>

          {/* Dashboard Setup */}
          <Section id="dashboard-setup" title="Dashboard Setup Guide">
            <p className="text-sm text-[var(--muted-foreground)]">Configure your SyncAgent project from the dashboard before integrating the SDK.</p>
            <Sub title="Creating a Project">
              <ol className="list-decimal list-inside text-sm text-[var(--muted-foreground)] space-y-1">
                <li>Sign up at <a href="https://syncagentdev.vercel.app" className="text-emerald-600 hover:underline">syncagentdev.vercel.app</a></li>
                <li>Click &quot;New Project&quot; from the dashboard</li>
                <li>Choose your database type</li>
                <li>Copy your API key (starts with <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">sa_</code>)</li>
              </ol>
            </Sub>
            <Sub title="Configuring Customer Agent">
              <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-2">
                <li><strong className="text-[var(--foreground)]">Persona</strong> — Set your AI&apos;s name, tone, and behavior rules. Example: &quot;You are a friendly support agent for Acme Corp. Always be helpful and concise.&quot;</li>
                <li><strong className="text-[var(--foreground)]">Knowledge Base</strong> — Upload documents, FAQs, or connect URLs. The AI searches these to answer customer questions accurately.</li>
                <li><strong className="text-[var(--foreground)]">Conversation Flows</strong> — Create guided paths for common scenarios (returns, billing, onboarding). See the Conversation Flows section for API details.</li>
                <li><strong className="text-[var(--foreground)]">Escalation Rules</strong> — Configure when the AI should hand off to a human agent (e.g., after 3 failed attempts, on specific keywords like &quot;speak to human&quot;).</li>
                <li><strong className="text-[var(--foreground)]">Welcome Message</strong> — Set the first message customers see when they open the chat widget.</li>
              </ul>
            </Sub>
            <Sub title="Managing API Keys">
              <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
                <li>Each project has its own API key</li>
                <li>Rotate keys from Settings → API Keys</li>
                <li>Old keys are invalidated immediately on rotation</li>
              </ul>
              <Note type="warning">Store your API key securely. You won&apos;t be able to view it again after creation — only regenerate.</Note>
            </Sub>
            <Sub title="Analytics">
              <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
                <li>View conversation volume, resolution rates, and average ratings</li>
                <li>Filter by date range, escalation status, or customer</li>
                <li>Export conversation logs for compliance</li>
              </ul>
            </Sub>
          </Section>

          {/* Error Handling */}
          <Section id="error-handling" title="Error Handling & Troubleshooting">
            <Sub title="Common Errors">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)]">
                      <th className="text-left py-2 font-semibold pr-4">Error</th>
                      <th className="text-left py-2 font-semibold pr-4">Cause</th>
                      <th className="text-left py-2 font-semibold">Fix</th>
                    </tr>
                  </thead>
                  <tbody className="text-[var(--muted-foreground)]">
                    {[
                      ["401 Unauthorized", "Invalid or expired API key", "Check your sa_ key in the dashboard"],
                      ["403 Forbidden", "API key doesn't have access to this project", "Verify the key belongs to the correct project"],
                      ["404 Not Found", "Invalid endpoint or project not found", "Check your baseUrl configuration"],
                      ["429 Too Many Requests", "Rate limit exceeded", "Implement exponential backoff or upgrade your plan"],
                      ["500 Internal Server Error", "Server-side issue", "Retry after a few seconds. If persistent, contact support"],
                      ["GuestIdentificationRequiredError", "Sending message before guest identification", "Call identifyGuest() first or provide externalUserId"],
                      ["Schema discovery failed", "Cannot connect to database", "Verify your connection string and network access"],
                      ["Connection string format not recognized", "Unsupported or malformed connection string", "Check the Databases section for correct formats"],
                    ].map(([error, cause, fix]) => (
                      <tr key={error} className="border-b border-[var(--border)]">
                        <td className="py-2 pr-4 font-mono text-xs text-[var(--foreground)]">{error}</td>
                        <td className="py-2 pr-4">{cause}</td>
                        <td className="py-2">{fix}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Sub>
            <Sub title="Error handling in code">
              <p className="text-sm text-[var(--muted-foreground)] mb-2">JS SDK — try/catch pattern:</p>
              <Code lang="typescript">{`import { SyncAgentClient } from "@syncagent/js";

const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
});

try {
  const result = await agent.chat([
    { role: "user", content: "Show all users" }
  ]);
  console.log(result.text);
} catch (error) {
  if (error.status === 401) {
    console.error("Invalid API key — check your dashboard");
  } else if (error.status === 429) {
    console.error("Rate limited — retrying in 5s...");
    await new Promise(r => setTimeout(r, 5000));
    // retry logic
  } else {
    console.error("Unexpected error:", error.message);
  }
}`}</Code>
              <p className="text-sm text-[var(--muted-foreground)] mb-2 mt-4">React hook — error state:</p>
              <Code lang="tsx">{`import { useSyncAgent } from "@syncagent/react";

function MyChat() {
  const { messages, error, sendMessage } = useSyncAgent();

  if (error) {
    return (
      <div className="text-red-500 p-4">
        <p>Something went wrong: {error.message}</p>
        <button onClick={() => sendMessage("retry")}>Retry</button>
      </div>
    );
  }

  return <div>{/* chat UI */}</div>;
}`}</Code>
              <p className="text-sm text-[var(--muted-foreground)] mb-2 mt-4">Vue composable — error handling:</p>
              <Code lang="typescript">{`import { useSyncAgent } from "@syncagent/vue";

const { messages, error, sendMessage } = useSyncAgent({
  apiKey: "sa_your_key",
  connectionString: import.meta.env.VITE_DATABASE_URL,
});

watch(error, (err) => {
  if (err) {
    console.error("SyncAgent error:", err.message);
  }
});`}</Code>
              <p className="text-sm text-[var(--muted-foreground)] mb-2 mt-4">Angular service — error handling:</p>
              <Code lang="typescript">{`import { SyncAgentService } from "@syncagent/angular";

@Component({ /* ... */ })
export class ChatComponent {
  constructor(private syncAgent: SyncAgentService) {}

  async send(message: string) {
    try {
      await this.syncAgent.sendMessage(message);
    } catch (error) {
      this.errorMessage = error.message;
    }
  }
}`}</Code>
            </Sub>
            <Sub title="Debugging Tips">
              <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
                <li>Enable verbose logging with <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">debug: true</code> in config</li>
                <li>Check browser console for network errors</li>
                <li>Verify CORS if using from browser</li>
                <li>Test connection string independently first</li>
              </ul>
              <Code lang="typescript">{`// Enable debug mode for verbose logging
const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
  debug: true, // logs all requests, responses, and timing
});`}</Code>
            </Sub>
          </Section>

          {/* Migration Guide */}
          <Section id="migration" title="Migration Guide (0.3.x → 0.4.0)">
            <Sub title="What's New in 0.4.0">
              <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
                <li>Guest Identification flow for anonymous visitors (all frameworks)</li>
                <li>Conversation Flows — scripted branching paths for common support scenarios</li>
                <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">GuestIdentificationForm</code> component (React, Vue)</li>
                <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">createDual()</code> deprecated in favor of unified constructor with <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">externalUserId</code></li>
              </ul>
            </Sub>
            <Sub title="Breaking Changes">
              <Note type="tip">None — 0.4.0 is fully backward compatible. No code changes required for existing functionality.</Note>
            </Sub>
            <Sub title="New Features">
              <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
                <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">isIdentified</code>, <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">guestIdentity</code>, <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">identifyGuest()</code> added to all customer chat hooks/services</li>
                <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">GuestIdentificationForm</code> component available in React, Vue, and Next.js</li>
                <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">flowActive</code> and <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">flowSession</code> fields in <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">CustomerChatResult</code></li>
                <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">validateGuestForm</code>, <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">validateName</code>, <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">validateEmail</code>, <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">generateGuestIdentifier</code> utility exports</li>
              </ul>
            </Sub>
            <Sub title="Deprecations">
              <p className="text-sm text-[var(--muted-foreground)]">
                <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">SyncAgentClient.createDual()</code> — use the unified constructor with <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">externalUserId</code> instead (see Unified Dual Mode section).
              </p>
              <Note type="warning">While <code className="text-xs">createDual()</code> still works in 0.4.0, it will be removed in a future major version. Migrate early.</Note>
            </Sub>
            <Sub title="Upgrade Steps">
              <ol className="list-decimal list-inside text-sm text-[var(--muted-foreground)] space-y-1">
                <li>Install the latest packages:</li>
              </ol>
              <Code lang="bash">{`npm install @syncagent/js@0.4.0 @syncagent/react@0.4.0
# Also update framework-specific packages if used:
npm install @syncagent/vue@0.4.0 @syncagent/angular@0.4.0 @syncagent/nextjs@0.4.0`}</Code>
              <ol className="list-decimal list-inside text-sm text-[var(--muted-foreground)] space-y-1 mt-3" start={2}>
                <li>No code changes required for existing functionality</li>
                <li>Optionally add guest identification to customer-facing widgets (see Guest Identification section)</li>
              </ol>
            </Sub>
          </Section>

          {/* Changelog */}
          <Section id="changelog" title="Changelog">
            <div className="space-y-6">
              <Sub title="0.5.0 — May 2026">
                <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
                  <li><span className="text-emerald-600 font-medium">Added:</span> <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">{'<SyncAgentCustomerChat>'}</code> pre-built widget for React, Next.js, Vue, and Angular</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> Theme engine (<code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">computeTheme</code>) migrated to <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">@syncagent/js</code> core</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> Angular standalone component with signals and Pusher integration</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> Vue SFC component with composables and Pusher integration</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> WCAG AA accessibility across all customer chat components</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">relativeLuminance</code> and <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">contrastRatio</code> utilities exported from <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">@syncagent/js</code></li>
                </ul>
              </Sub>
              <Sub title="0.4.0 — May 2026">
                <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
                  <li><span className="text-emerald-600 font-medium">Added:</span> Guest Identification flow for anonymous visitors</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">GuestIdentificationForm</code> component (React, Vue)</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> Conversation Flows — scripted branching conversation paths</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">flowActive</code> and <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">flowSession</code> in CustomerChatResult</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> Guest identification utilities (<code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">validateGuestForm</code>, <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">generateGuestIdentifier</code>, etc.)</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> Vue composable and Angular service guest identification support</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> Next.js re-exports for all guest identification features</li>
                  <li><span className="text-amber-600 font-medium">Deprecated:</span> <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">SyncAgentClient.createDual()</code> — use unified constructor instead</li>
                </ul>
              </Sub>
              <Sub title="0.3.4 — April 2026">
                <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
                  <li><span className="text-emerald-600 font-medium">Added:</span> Unified Dual Mode — single constructor with <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">externalUserId</code> enables both modes</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">DualChatService</code> for Angular</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">useDualChat</code> composable for Vue</li>
                  <li><span className="text-blue-600 font-medium">Improved:</span> Auto-detection of <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">customerMode</code> when <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">externalUserId</code> is present</li>
                </ul>
              </Sub>
              <Sub title="0.3.0 — March 2026">
                <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
                  <li><span className="text-emerald-600 font-medium">Added:</span> Customer Agent Mode with persona, knowledge base, and escalation</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">useCustomerChat</code> hook (React) and <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">CustomerChatService</code> (Angular)</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> Conversation rating system</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">createCustomerServerConfig</code> for Next.js</li>
                </ul>
              </Sub>
              <Sub title="0.2.0 — February 2026">
                <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
                  <li><span className="text-emerald-600 font-medium">Added:</span> Vue SDK (<code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">@syncagent/vue</code>)</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> Angular SDK (<code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">@syncagent/angular</code>)</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> Custom Tools and Tools-Only mode</li>
                  <li><span className="text-emerald-600 font-medium">Added:</span> Multi-tenancy with <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">filter</code> option</li>
                </ul>
              </Sub>
              <Sub title="0.1.0 — January 2026">
                <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
                  <li><span className="text-emerald-600 font-medium">Initial release</span></li>
                  <li>React SDK with <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">SyncAgentChat</code> widget and <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">useSyncAgent</code> hook</li>
                  <li>JS SDK with streaming and non-streaming chat</li>
                  <li>Next.js SDK with server-side config helpers</li>
                  <li>Support for MongoDB, PostgreSQL, MySQL, SQLite, SQL Server, Supabase</li>
                </ul>
              </Sub>
            </div>
          </Section>

          {/* Supported databases */}
          <Section id="databases-ref" title="Database Connection Strings">
            <div className="space-y-3">
              {[
                { name: "MongoDB", conn: "mongodb+srv://user:pass@cluster.mongodb.net/mydb\nmongodb://localhost:27017/mydb", note: "Always include the database name at the end." },
                { name: "PostgreSQL", conn: "postgresql://user:pass@host:5432/mydb\npostgres://user:pass@host/mydb?sslmode=require", note: "Works with Neon, Railway, Render, Supabase direct, AWS RDS." },
                { name: "MySQL", conn: "mysql://user:pass@host:3306/mydb\nmysql://user:pass@host/mydb?ssl=true", note: "Works with PlanetScale, Railway, AWS RDS, Google Cloud SQL." },
                { name: "SQLite", conn: "/absolute/path/to/database.sqlite\nfile:./relative/path/db.sqlite", note: "Use absolute paths in production. Relative paths resolve from the server working directory." },
                { name: "SQL Server", conn: "Server=host,1433;Database=mydb;User Id=user;Password=pass;Encrypt=true;\nServer=host;Database=mydb;Trusted_Connection=true;", note: "Works with Azure SQL, AWS RDS SQL Server, on-premise SQL Server 2016+." },
                { name: "Supabase", conn: "https://your-project.supabase.co|your-anon-key\nhttps://your-project.supabase.co|your-service-role-key", note: "Use anon key for user-scoped access, service role key for admin access. Separated by |." },
              ].map(db => (
                <div key={db.name} className="p-4 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                  <div className="font-bold text-sm mb-2">{db.name}</div>
                  <Code lang="text">{db.conn}</Code>
                  <p className="text-xs text-[var(--muted-foreground)] mt-2">{db.note}</p>
                </div>
              ))}
            </div>
          </Section>

        </main>
      </div>
      <Footer />
    </div>
  );
}
