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
          ✨ Database Agent + Customer Support AI — React, Vue, Angular, Next.js
        </div>
        <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6">
          AI Agent for{" "}
          <span className="bg-gradient-to-r from-emerald-500 to-teal-600 bg-clip-text text-transparent">
            Your Database
          </span>
          {" & "}
          <span className="bg-gradient-to-r from-emerald-500 to-teal-600 bg-clip-text text-transparent">
            Your Customers
          </span>
        </h1>
        <p className="text-xl text-[var(--muted-foreground)] max-w-2xl mx-auto mb-10">
          Embed an AI assistant that queries your database in natural language OR powers your customer support with persona, knowledge base, conversation flows, and smart escalation. 2 lines of code. Any framework.
        </p>
        <div className="flex justify-center gap-4">
          <Link href="/auth/register" className="px-8 py-3 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-xl font-semibold text-lg hover:opacity-90 transition">
            Get Started Free
          </Link>
          <Link href="/docs" className="px-8 py-3 border border-[var(--border)] rounded-xl font-semibold text-lg hover:bg-[var(--muted)] transition">
            View Docs
          </Link>
        </div>

        {/* Code snippets */}
        <div className="mt-16 max-w-4xl mx-auto">
          <div className="grid md:grid-cols-2 gap-4 text-left">
            {/* Database Agent snippet */}
            <div>
              <div className="text-xs font-semibold text-emerald-600 mb-2 uppercase tracking-wide">Database Agent</div>
              <div className="bg-gray-900 rounded-xl p-6 text-sm font-mono text-gray-300 overflow-x-auto">
                <div className="text-gray-500 mb-2">{"// Database Agent Mode"}</div>
                <div>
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
                  <span className="text-pink-400">{"/>"}</span>
                </div>
              </div>
            </div>

            {/* Customer Support snippet */}
            <div>
              <div className="text-xs font-semibold text-emerald-600 mb-2 uppercase tracking-wide">Customer Chat Widget</div>
              <div className="bg-gray-900 rounded-xl p-6 text-sm font-mono text-gray-300 overflow-x-auto">
                <div className="text-gray-500 mb-2">{"// Drop-in Customer Support"}</div>
                <div>
                  <span className="text-pink-400">{"<"}</span>
                  <span className="text-blue-300">SyncAgentCustomerChat</span>
                </div>
                <div className="pl-4">
                  <span className="text-emerald-400">apiKey</span>
                  <span className="text-gray-400">{"="}</span>
                  <span className="text-amber-300">{'"sa_your_key"'}</span>
                </div>
                <div className="pl-4">
                  <span className="text-emerald-400">connectionString</span>
                  <span className="text-gray-400">{"={"}</span>
                  <span className="text-blue-300">process.env</span>
                  <span className="text-gray-400">.</span>
                  <span className="text-amber-300">DATABASE_URL</span>
                  <span className="text-gray-400">{"}"}</span>
                </div>
                <div className="pl-4">
                  <span className="text-emerald-400">accentColor</span>
                  <span className="text-gray-400">{"="}</span>
                  <span className="text-amber-300">{'"#6366f1"'}</span>
                </div>
                <div className="pl-4">
                  <span className="text-emerald-400">darkMode</span>
                </div>
                <div>
                  <span className="text-pink-400">{"/>"}</span>
                </div>
              </div>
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

      {/* Two Powerful Modes */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold text-center mb-4">Two Powerful Modes</h2>
        <p className="text-center text-[var(--muted-foreground)] mb-12 max-w-xl mx-auto">One SDK, two ways to supercharge your app.</p>
        <div className="grid md:grid-cols-2 gap-8">
          {/* Database Agent Card */}
          <div className="p-8 rounded-xl border border-[var(--border)] bg-[var(--card)]">
            <div className="text-4xl mb-4">🗄️</div>
            <h3 className="text-xl font-bold mb-3">Database Agent</h3>
            <p className="text-[var(--muted-foreground)] text-sm mb-4">
              Your users query, create, and analyze data using natural language. The agent understands your schema and translates questions into real queries.
            </p>
            <ul className="space-y-2 text-sm mb-4">
              {["Smart queries", "Aggregations", "CRUD operations", "Schema-aware", "Multi-tenant filtering"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span className="text-emerald-500">✓</span> {item}
                </li>
              ))}
            </ul>
            <p className="text-xs text-[var(--muted-foreground)] border-t border-[var(--border)] pt-3">
              Best for: Admin dashboards, internal tools, analytics
            </p>
          </div>

          {/* Customer Support Agent Card */}
          <div className="p-8 rounded-xl border border-[var(--border)] bg-[var(--card)]">
            <div className="text-4xl mb-4">�</div>
            <h3 className="text-xl font-bold mb-3">Customer Support Agent</h3>
            <p className="text-[var(--muted-foreground)] text-sm mb-4">
              AI-powered support that knows your product. Persona, knowledge base, conversation flows, guest identification, and automatic escalation to humans.
            </p>
            <ul className="space-y-2 text-sm mb-4">
              {["Custom persona & tone", "Knowledge base RAG", "Conversation flows", "Guest identification", "Human escalation"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span className="text-emerald-500">✓</span> {item}
                </li>
              ))}
            </ul>
            <p className="text-xs text-[var(--muted-foreground)] border-t border-[var(--border)] pt-3">
              Best for: Help desks, support widgets, customer portals
            </p>
          </div>
        </div>
      </section>

      {/* Customer Chat Widget Showcase */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-sm text-indigo-600 mb-4">
            🆕 New in v0.5.0
          </div>
          <h2 className="text-3xl font-bold mb-4">Pre-built Customer Chat Widget</h2>
          <p className="text-[var(--muted-foreground)] max-w-2xl mx-auto">
            Drop in a complete customer support experience with zero custom UI. Guest identification, AI messaging, human escalation, satisfaction rating, and WCAG AA accessibility — all in one component.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 items-start">
          {/* Widget features */}
          <div className="space-y-4">
            {[
              { icon: "🎨", title: "Themeable", desc: "Pass an accent color and dark mode flag — the theme engine generates a full WCAG-compliant palette automatically. 4.5:1 text contrast guaranteed." },
              { icon: "♿", title: "Accessible", desc: "ARIA roles, keyboard navigation, focus management, live regions for screen readers, and reduced motion support." },
              { icon: "🔌", title: "Real-time Escalation", desc: "Pusher integration for live human agent messages during escalation, with automatic polling fallback." },
              { icon: "👤", title: "Guest Identification", desc: "Built-in form for anonymous visitors. Returning guests are recognized automatically via localStorage." },
              { icon: "⭐", title: "Satisfaction Rating", desc: "Star rating widget appears after resolution. Ratings are tracked in your dashboard analytics." },
              { icon: "🌐", title: "Every Framework", desc: "Same component API across React, Next.js, Vue 3, and Angular 17+. One docs page, consistent behavior." },
            ].map((f) => (
              <div key={f.title} className="flex gap-3 p-4 rounded-xl border border-[var(--border)] bg-[var(--card)]">
                <div className="text-xl shrink-0">{f.icon}</div>
                <div>
                  <h4 className="font-semibold text-sm mb-0.5">{f.title}</h4>
                  <p className="text-xs text-[var(--muted-foreground)]">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Code example */}
          <div className="sticky top-24">
            <div className="bg-gray-900 rounded-xl p-6 text-sm font-mono text-gray-300 overflow-x-auto">
              <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-700">
                <span className="w-3 h-3 rounded-full bg-red-500" />
                <span className="w-3 h-3 rounded-full bg-yellow-500" />
                <span className="w-3 h-3 rounded-full bg-green-500" />
                <span className="text-gray-500 text-xs ml-2">SupportWidget.tsx</span>
              </div>
              <div className="text-purple-400">import</div>
              <div className="pl-2">{"{ "}<span className="text-blue-300">SyncAgentCustomerChat</span>{" }"}</div>
              <div className="text-purple-400 pl-2">from <span className="text-amber-300">{'"@syncagent/react"'}</span>;</div>
              <div className="mt-3 text-purple-400">export default function <span className="text-blue-300">Support</span>() {"{"}</div>
              <div className="pl-2 text-purple-400">return (</div>
              <div className="pl-4">
                <span className="text-pink-400">{"<"}</span>
                <span className="text-blue-300">SyncAgentCustomerChat</span>
              </div>
              <div className="pl-6"><span className="text-emerald-400">apiKey</span><span className="text-gray-400">=</span><span className="text-amber-300">{'"sa_your_key"'}</span></div>
              <div className="pl-6"><span className="text-emerald-400">connectionString</span><span className="text-gray-400">={"{"}</span><span className="text-blue-300">process.env.DATABASE_URL</span><span className="text-gray-400">{"}"}</span></div>
              <div className="pl-6"><span className="text-emerald-400">accentColor</span><span className="text-gray-400">=</span><span className="text-amber-300">{'"#6366f1"'}</span></div>
              <div className="pl-6"><span className="text-emerald-400">title</span><span className="text-gray-400">=</span><span className="text-amber-300">{'"Support"'}</span></div>
              <div className="pl-6"><span className="text-emerald-400">darkMode</span></div>
              <div className="pl-6"><span className="text-emerald-400">onEscalated</span><span className="text-gray-400">={"{"}</span><span className="text-gray-500">{"() => notify()"}</span><span className="text-gray-400">{"}"}</span></div>
              <div className="pl-4"><span className="text-pink-400">{"/>"}</span></div>
              <div className="pl-2 text-purple-400">);</div>
              <div className="text-purple-400">{"}"}</div>
            </div>
            <p className="text-xs text-[var(--muted-foreground)] mt-3 text-center">
              That&apos;s it. A floating chat button appears with full support pipeline behind it.
            </p>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold text-center mb-12">What the Agent Can Do</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-6">
          {[
            { icon: "🔍", title: "Smart Queries", desc: "\"Show me all orders over $500\" → real DB queries" },
            { icon: "�", title: "Customer Support", desc: "AI persona with knowledge base and conversation flows" },
            { icon: "🧠", title: "Schema Aware", desc: "Auto-discovers tables, fields, and relationships" },
            { icon: "🔄", title: "Conversation Flows", desc: "Scripted branching paths for common support scenarios" },
            { icon: "👤", title: "Guest Identification", desc: "Anonymous visitors identify before chatting, returning visitors recognized" },
            { icon: "🛡️", title: "Safety First", desc: "Confirms writes, blocks dangerous ops, respects permissions" },
            { icon: "🧩", title: "Custom Tools", desc: "Give the agent superpowers with client-side tool execution" },
            { icon: "📚", title: "Knowledge Base", desc: "RAG-powered answers from your docs and FAQs" },
            { icon: "🚀", title: "Escalation", desc: "Auto-handoff to human agents when AI can't resolve" },
            { icon: "🌐", title: "Every Framework", desc: "React, Vue, Angular, Next.js, vanilla JS, REST API" },
          ].map((f) => (
            <div key={f.title} className="p-5 rounded-xl border border-[var(--border)] bg-[var(--card)]">
              <div className="text-2xl mb-3">{f.icon}</div>
              <h3 className="font-semibold mb-1">{f.title}</h3>
              <p className="text-sm text-[var(--muted-foreground)]">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SDK Frameworks */}
      <section className="max-w-6xl mx-auto px-6 py-20 text-center">
        <h2 className="text-3xl font-bold mb-4">Works With Your Stack</h2>
        <p className="text-[var(--muted-foreground)] mb-10">One SDK for all. Same API, same features, every framework.</p>
        <div className="flex justify-center gap-6 flex-wrap">
          {[
            { name: "React", color: "text-blue-500" },
            { name: "Vue", color: "text-green-500" },
            { name: "Angular", color: "text-red-500" },
            { name: "Next.js", color: "text-gray-800 dark:text-gray-200" },
            { name: "Node.js", color: "text-green-600" },
            { name: "REST API", color: "text-purple-600" },
          ].map((fw) => (
            <div key={fw.name} className="px-6 py-3 rounded-xl border border-[var(--border)] bg-[var(--card)]">
              <span className={`text-lg font-bold ${fw.color}`}>{fw.name}</span>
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
            Give your users the power to talk to your database AND get instant AI support. Set up in under 5 minutes.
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
