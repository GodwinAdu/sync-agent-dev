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
  { id: "quickstart",     label: "Quick Start" },
  { id: "databases",      label: "Databases" },
  { id: "react-sdk",      label: "React SDK" },
  { id: "js-sdk",         label: "JS SDK" },
  { id: "nextjs-sdk",     label: "Next.js SDK" },
  { id: "vue-sdk",        label: "Vue SDK" },
  { id: "angular-sdk",    label: "Angular SDK" },
  { id: "custom-tools",   label: "Custom Tools" },
  { id: "tools-only",      label: "Tools-Only Mode" },
  { id: "multitenancy",   label: "Multi-tenancy" },
  { id: "operations",     label: "Operations" },
  { id: "context",        label: "Context & Auto Page" },
  { id: "customization",   label: "Customization" },
  { id: "persistence",    label: "Persistence" },
  { id: "vanilla-widget", label: "Vanilla Widget" },
  { id: "rest-api",       label: "REST API" },
  { id: "security",       label: "Security" },
  { id: "plans",          label: "Plans & Limits" },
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
        // baseUrl: "http://localhost:3100", // dev only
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
          </Section>

          {/* JS SDK */}
          <Section id="js-sdk" title="JS SDK — @syncagent/js">
            <p className="text-sm text-[var(--muted-foreground)]">Use in Node.js, Express, Fastify, or any server-side JS runtime. Also works in the browser.</p>
            <Sub title="Basic usage">
              <Code lang="typescript">{`import { SyncAgentClient } from "@syncagent/js";

const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
  // baseUrl: "http://localhost:3100", // dev only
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
