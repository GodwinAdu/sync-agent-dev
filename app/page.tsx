import Link from "next/link";
import { Navbar } from "@/app/_components/navbar";
import { Footer } from "@/app/_components/footer";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <Navbar />

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-6 py-24 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-full text-sm text-emerald-600 mb-6">
          ✨ Works with MongoDB, PostgreSQL, MySQL, SQLite, SQL Server & Supabase
        </div>
        <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6">
          AI Agent for{" "}
          <span className="bg-gradient-to-r from-emerald-500 to-teal-600 bg-clip-text text-transparent">
            Any Database
          </span>
        </h1>
        <p className="text-xl text-[var(--muted-foreground)] max-w-2xl mx-auto mb-10">
          Drop an AI assistant into your app with 2 lines of code. It connects to your database,
          understands your schema, and lets users query, create, and analyze data using natural language.
        </p>
        <div className="flex justify-center gap-4">
          <Link href="/auth/register" className="px-8 py-3 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-xl font-semibold text-lg hover:opacity-90 transition">
            Get Started Free
          </Link>
          <Link href="/docs" className="px-8 py-3 border border-[var(--border)] rounded-xl font-semibold text-lg hover:bg-[var(--muted)] transition">
            View Docs
          </Link>
        </div>

        {/* Code snippet */}
        <div className="mt-16 max-w-2xl mx-auto text-left">
          <div className="bg-gray-900 rounded-xl p-6 text-sm font-mono text-gray-300 overflow-x-auto">
            <div className="text-gray-500 mb-2">{"// npm install @syncagent/react"}</div>
            <div>
              <span className="text-pink-400">import</span>
              <span className="text-gray-400">{" { "}</span>
              <span className="text-blue-300">SyncAgentChat</span>
              <span className="text-gray-400">{" } "}</span>
              <span className="text-pink-400">from</span>
              <span className="text-amber-300">{' "@syncagent/react"'}</span>
            </div>
            <div className="mt-3">
              <span className="text-pink-400">{"<"}</span>
              <span className="text-blue-300">SyncAgentChat</span>
            </div>
            <div className="pl-4">
              <span className="text-emerald-400">config</span>
              <span className="text-gray-400">{"={{ "}</span>
            </div>
            <div className="pl-8">
              <span className="text-emerald-400">apiKey</span>
              <span className="text-gray-400">{": "}</span>
              <span className="text-amber-300">{'"sa_your_key"'}</span>
              <span className="text-gray-400">,</span>
            </div>
            <div className="pl-8">
              <span className="text-emerald-400">connectionString</span>
              <span className="text-gray-400">{": "}</span>
              <span className="text-blue-300">process.env</span>
              <span className="text-gray-400">.</span>
              <span className="text-amber-300">DATABASE_URL</span>
            </div>
            <div className="pl-4">
              <span className="text-gray-400">{"}} "}</span>
              <span className="text-pink-400">{" />"}</span>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold text-center mb-4">How It Works</h2>
        <p className="text-center text-[var(--muted-foreground)] mb-12 max-w-xl mx-auto">Three steps to give your app an AI brain.</p>
        <div className="grid md:grid-cols-3 gap-8">
          {[
            { step: "01", title: "Create a Project", desc: "Sign up, pick your database type, and configure permissions. Your DB URL never leaves your code." },
            { step: "02", title: "Get Your API Key", desc: "Generate an API key and install the SDK. Pass your database URL through the SDK — we never store it." },
            { step: "03", title: "Embed the Widget", desc: "Add 2 lines of code to your app. Your users can now talk to your database in plain English." },
          ].map((item) => (
            <div key={item.step} className="p-6 rounded-xl border border-[var(--border)] bg-[var(--card)]">
              <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center text-white font-bold text-sm mb-4">
                {item.step}
              </div>
              <h3 className="font-semibold text-lg mb-2">{item.title}</h3>
              <p className="text-[var(--muted-foreground)] text-sm">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold text-center mb-12">What the Agent Can Do</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { icon: "🔍", title: "Smart Queries", desc: "\"Show me all orders over $500 from last month\" → translates to the right query for your DB" },
            { icon: "📊", title: "Aggregations", desc: "\"What's the average order value by country?\" → GROUP BY, SUM, AVG, COUNT" },
            { icon: "➕", title: "Create Records", desc: "\"Add a new customer named John Doe\" → inserts with the right schema" },
            { icon: "✏️", title: "Update Records", desc: "\"Mark order #1234 as shipped\" → finds and updates the right document" },
            { icon: "🛡️", title: "Safety First", desc: "Confirms before writes, blocks dangerous deletes, respects your permission config" },
            { icon: "🧠", title: "Schema Aware", desc: "Auto-discovers your tables/collections, field types, and relationships" },
            { icon: "🧩", title: "Custom Tools", desc: "Give the agent superpowers — send emails, create invoices, trigger webhooks. Your code runs client-side." },
            { icon: "🌐", title: "Any Language", desc: "Use our React/JS SDK or call the REST API from Python, Go, Ruby, Java, C#, Rust — anything." },
          ].map((f) => (
            <div key={f.title} className="p-5 rounded-xl border border-[var(--border)] bg-[var(--card)]">
              <div className="text-2xl mb-3">{f.icon}</div>
              <h3 className="font-semibold mb-1">{f.title}</h3>
              <p className="text-sm text-[var(--muted-foreground)]">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Supported DBs */}
      <section className="max-w-6xl mx-auto px-6 py-20 text-center">
        <h2 className="text-3xl font-bold mb-8">Supported Databases</h2>
        <div className="flex justify-center gap-6 flex-wrap">
          {[
            { name: "MongoDB", color: "text-green-600" },
            { name: "PostgreSQL", color: "text-blue-600" },
            { name: "MySQL", color: "text-orange-600" },
            { name: "SQLite", color: "text-gray-600" },
            { name: "SQL Server", color: "text-red-600" },
            { name: "Supabase", color: "text-teal-600" },
          ].map((db) => (
            <div key={db.name} className="px-8 py-4 rounded-xl border border-[var(--border)] bg-[var(--card)]">
              <span className={`text-xl font-bold ${db.color}`}>{db.name}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing preview */}
      <section id="pricing" className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold text-center mb-4">Simple Pricing</h2>
        <p className="text-center text-[var(--muted-foreground)] mb-12">Start free. Scale as you grow.</p>
        <div className="grid md:grid-cols-4 gap-6 max-w-5xl mx-auto">
          {[
            { name: "Free", price: "GH₵0", requests: "100/mo", collections: "5", cta: "Get Started", href: "/auth/register", trial: "14-day trial: 500 req + ∞ collections" },
            { name: "Starter", price: "GH₵150", requests: "5,000/mo", collections: "20", cta: "Get Started", href: "/auth/register" },
            { name: "Pro", price: "GH₵500", requests: "50,000/mo", collections: "Unlimited", cta: "Get Started", href: "/auth/register", popular: true },
            { name: "Enterprise", price: "Custom", requests: "Unlimited", collections: "Unlimited", cta: "Contact Sales", href: "/contact" },
          ].map((plan) => (
            <div key={plan.name} className={`p-6 rounded-xl border ${plan.popular ? "border-emerald-500 bg-emerald-500/5 shadow-lg" : "border-[var(--border)] bg-[var(--card)]"} flex flex-col`}>
              {plan.popular && <div className="text-xs font-semibold text-emerald-600 mb-2">MOST POPULAR</div>}
              <h3 className="font-bold text-lg">{plan.name}</h3>
              <div className="text-3xl font-bold mt-2 mb-4">{plan.price}<span className="text-sm font-normal text-[var(--muted-foreground)]">/mo</span></div>
              <div className="space-y-2 text-sm text-[var(--muted-foreground)] flex-1">
                {plan.trial && <p className="text-emerald-600 font-medium text-xs">✨ {plan.trial}</p>}
                <p>✓ {plan.requests} requests</p>
                <p>✓ {plan.collections} collections</p>
                <p>✓ All database types</p>
                <p>✓ Embeddable widget</p>
              </div>
              <Link href={plan.href} className={`mt-6 block text-center w-full py-2.5 rounded-lg font-semibold text-sm transition ${plan.popular ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white" : "border border-[var(--border)] hover:bg-[var(--muted)]"}`}>
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
        <p className="text-center mt-6">
          <Link href="/pricing" className="text-sm text-emerald-600 hover:underline">View full plan comparison →</Link>
        </p>
      </section>

      {/* CTA */}
      <section className="max-w-6xl mx-auto px-6 py-24 text-center">
        <div className="p-12 rounded-2xl bg-gradient-to-br from-emerald-500/10 to-teal-600/10 border border-emerald-500/20">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to ship smarter?</h2>
          <p className="text-[var(--muted-foreground)] max-w-lg mx-auto mb-8">
            Give your users the power to talk to your database. Set up in under 5 minutes.
          </p>
          <div className="flex justify-center gap-4">
            <Link href="/auth/register" className="px-8 py-3 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-xl font-semibold hover:opacity-90 transition">
              Get Started Free
            </Link>
            <Link href="/docs" className="px-8 py-3 border border-[var(--border)] rounded-xl font-semibold hover:bg-[var(--muted)] transition">
              Read the Docs
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
