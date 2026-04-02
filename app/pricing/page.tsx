import Link from "next/link";
import { Navbar } from "@/app/_components/navbar";
import { Footer } from "@/app/_components/footer";

const plans = [
  {
    name: "Free",
    price: "GH₵0",
    period: "forever",
    desc: "Perfect for trying out SyncAgent.",
    features: [
      "14-day trial: 500 requests + unlimited collections",
      "Then: 100 requests / month",
      "5 collections",
      "All database types",
      "Embeddable widget",
      "Community support",
    ],
    cta: "Get Started",
    href: "/auth/register",
  },
  {
    name: "Starter",
    price: "GH₵150",
    period: "/month",
    desc: "For small apps and side projects.",
    features: [
      "5,000 requests / month",
      "20 collections",
      "All database types",
      "Embeddable widget + SDK",
      "Email support",
      "Schema caching",
    ],
    cta: "Get Started",
    href: "/auth/register",
  },
  {
    name: "Pro",
    price: "GH₵500",
    period: "/month",
    desc: "For production apps with real users.",
    popular: true,
    features: [
      "50,000 requests / month",
      "Unlimited collections",
      "All database types",
      "Embeddable widget + SDK",
      "Priority support",
      "Schema caching",
      "Advanced analytics",
    ],
    cta: "Get Started",
    href: "/auth/register",
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    desc: "For teams that need more.",
    features: [
      "Unlimited requests",
      "Unlimited collections",
      "All database types",
      "Embeddable widget + SDK",
      "Dedicated support",
      "Custom model selection",
      "SLA guarantee",
      "On-premise option",
    ],
    cta: "Contact Sales",
    href: "/contact",
  },
];

const faqs = [
  {
    q: "What's included in the 14-day free trial?",
    a: "All new free accounts get a 14-day trial with 500 requests and unlimited collections. After the trial, your account continues on the Free plan with 100 requests/month and 5 collections. No credit card required.",
  },
  {
    q: "Do you store my database connection string?",
    a: "No. Your connection string is passed through the SDK at runtime and is never stored on our servers. It's used only to process the current request and immediately discarded.",
  },
  {
    q: "What databases are supported?",
    a: "We support MongoDB, PostgreSQL, MySQL, SQLite, SQL Server (MSSQL), and Supabase. More databases are on the roadmap — contact us if you need a specific one.",
  },
  {
    q: "What counts as a request?",
    a: "Each message sent to the AI agent counts as one request. Schema discovery and API key generation do not count toward your limit.",
  },
  {
    q: "Can I switch plans at any time?",
    a: "Yes. You can upgrade or downgrade your plan at any time. When upgrading, the new limits take effect immediately. When downgrading, the change takes effect at the start of your next billing cycle.",
  },
  {
    q: "Is there a rate limit per second?",
    a: "We don't enforce a strict per-second rate limit. However, requests are processed sequentially per API key. For high-throughput use cases, contact us about the Enterprise plan.",
  },
  {
    q: "Do you use my data to train AI models?",
    a: "No. We do not use your data, queries, or database contents to train any models. We use OpenAI's API with data processing agreements that prevent training on your data.",
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <Navbar />

      {/* Hero */}
      <div className="max-w-6xl mx-auto px-6 pt-16 pb-8 text-center">
        <p className="text-sm text-emerald-600 font-medium mb-3">Pricing</p>
        <h1 className="text-4xl md:5xl font-bold mb-4">Simple, transparent pricing</h1>
        <p className="text-[var(--muted-foreground)] max-w-lg mx-auto mb-3">
          Start free with 100 requests per month. Upgrade when you&apos;re ready to scale.
        </p>
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-full text-sm text-emerald-600">
          ✨ New accounts get a 14-day trial with 500 requests + unlimited collections
        </div>
      </div>

      {/* Plans */}
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`relative p-6 rounded-2xl border flex flex-col ${
                plan.popular
                  ? "border-emerald-500 bg-emerald-500/5 shadow-lg shadow-emerald-500/10"
                  : "border-[var(--border)] bg-[var(--card)]"
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-semibold rounded-full">
                  Most Popular
                </div>
              )}
              <h3 className="font-bold text-lg">{plan.name}</h3>
              <div className="mt-3 mb-1">
                <span className="text-4xl font-bold">{plan.price}</span>
                <span className="text-sm text-[var(--muted-foreground)]">{plan.period}</span>
              </div>
              <p className="text-sm text-[var(--muted-foreground)] mb-6">{plan.desc}</p>

              <ul className="space-y-3 text-sm flex-1">
                {plan.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <svg className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                    </svg>
                    <span className="text-[var(--muted-foreground)]">{f}</span>
                  </li>
                ))}
              </ul>

              <Link
                href={plan.href}
                className={`mt-8 block text-center py-2.5 rounded-xl font-semibold text-sm transition ${
                  plan.popular
                    ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white hover:opacity-90"
                    : "border border-[var(--border)] hover:bg-[var(--muted)]"
                }`}
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </div>

      {/* Comparison table */}
      <div className="max-w-4xl mx-auto px-6 py-16">
        <h2 className="text-2xl font-bold text-center mb-8">Compare plans</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)]">
                <th className="text-left py-3 font-semibold">Feature</th>
                <th className="text-center py-3 font-semibold">Free</th>
                <th className="text-center py-3 font-semibold">Starter</th>
                <th className="text-center py-3 font-semibold text-emerald-600">Pro</th>
                <th className="text-center py-3 font-semibold">Enterprise</th>
              </tr>
            </thead>
            <tbody className="text-[var(--muted-foreground)]">
              {[
                ["Requests / month", "100 (500 trial)", "5,000", "50,000", "Unlimited"],
                ["Collections", "5 (∞ trial)", "20", "Unlimited", "Unlimited"],
                ["MongoDB", "✓", "✓", "✓", "✓"],
                ["PostgreSQL", "✓", "✓", "✓", "✓"],
                ["MySQL", "✓", "✓", "✓", "✓"],
                ["SQLite", "✓", "✓", "✓", "✓"],
                ["SQL Server", "✓", "✓", "✓", "✓"],
                ["Supabase", "✓", "✓", "✓", "✓"],
                ["React SDK", "✓", "✓", "✓", "✓"],
                ["JS SDK", "✓", "✓", "✓", "✓"],
                ["Embeddable widget", "✓", "✓", "✓", "✓"],
                ["Schema caching", "—", "✓", "✓", "✓"],
                ["Email support", "—", "✓", "✓", "✓"],
                ["Priority support", "—", "—", "✓", "✓"],
                ["Custom model", "—", "—", "—", "✓"],
                ["SLA", "—", "—", "—", "✓"],
              ].map(([feature, ...values]) => (
                <tr key={feature} className="border-b border-[var(--border)]">
                  <td className="py-3 text-[var(--foreground)]">{feature}</td>
                  {values.map((v, i) => (
                    <td key={i} className={`py-3 text-center ${v === "✓" ? "text-emerald-500" : v === "—" ? "text-[var(--muted-foreground)]/40" : ""}`}>
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* FAQ */}
      <div className="max-w-3xl mx-auto px-6 py-16">
        <h2 className="text-2xl font-bold text-center mb-10">Frequently asked questions</h2>
        <div className="space-y-4">
          {faqs.map((faq) => (
            <details key={faq.q} className="group p-5 rounded-xl border border-[var(--border)] bg-[var(--card)]">
              <summary className="font-medium cursor-pointer list-none flex items-center justify-between">
                <span className="text-sm">{faq.q}</span>
                <svg className="w-4 h-4 text-[var(--muted-foreground)] shrink-0 ml-4 group-open:rotate-180 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
              </summary>
              <p className="mt-3 text-sm text-[var(--muted-foreground)] leading-relaxed">{faq.a}</p>
            </details>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="max-w-6xl mx-auto px-6 py-16">
        <div className="p-12 rounded-2xl bg-gradient-to-br from-emerald-500/10 to-teal-600/10 border border-emerald-500/20 text-center">
          <h2 className="text-3xl font-bold mb-4">Start building for free</h2>
          <p className="text-[var(--muted-foreground)] max-w-md mx-auto mb-8">
            No credit card required. Get 100 free requests every month.
          </p>
          <Link href="/auth/register" className="inline-block px-8 py-3 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-xl font-semibold hover:opacity-90 transition">
            Get Started Free
          </Link>
        </div>
      </div>

      <Footer />
    </div>
  );
}
