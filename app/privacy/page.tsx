import { Navbar } from "@/app/_components/navbar";
import { Footer } from "@/app/_components/footer";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <Navbar />

      <div className="max-w-3xl mx-auto px-6 py-16">
        <div className="mb-12">
          <p className="text-sm text-emerald-600 font-medium mb-3">Legal</p>
          <h1 className="text-4xl font-bold mb-4">Privacy Policy</h1>
          <p className="text-[var(--muted-foreground)]">Last updated: {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>
        </div>

        <div className="prose-custom space-y-10">
          <section>
            <h2 className="text-xl font-semibold mb-3">Overview</h2>
            <p className="text-[var(--muted-foreground)] text-sm leading-relaxed">
              SyncAgent (&quot;we&quot;, &quot;our&quot;, &quot;us&quot;) is committed to protecting your privacy. This policy explains how we collect, use, and safeguard your information when you use our platform and services.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Our Core Privacy Principle</h2>
            <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl">
              <p className="text-sm text-emerald-800 dark:text-emerald-200 font-medium mb-1">🔒 Your database credentials are never stored.</p>
              <p className="text-sm text-emerald-700 dark:text-emerald-300">
                Unlike traditional platforms, SyncAgent does not store your database connection strings on our servers. They are passed through the SDK at runtime, used to process your request, and immediately discarded. We have zero access to your database credentials at rest.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Information We Collect</h2>
            <div className="space-y-4 text-sm text-[var(--muted-foreground)]">
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)]">
                <h3 className="font-medium text-[var(--foreground)] mb-2">Account Information</h3>
                <p>When you register, we collect your name, email address, and a hashed version of your password. We never store passwords in plain text.</p>
              </div>
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)]">
                <h3 className="font-medium text-[var(--foreground)] mb-2">Project Configuration</h3>
                <p>We store your project name, database type (e.g. MongoDB, PostgreSQL), allowed operations, and permission settings. We do not store your database connection string or any of your database contents.</p>
              </div>
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)]">
                <h3 className="font-medium text-[var(--foreground)] mb-2">Schema Cache</h3>
                <p>To improve performance, we temporarily cache your database schema (table/collection names and field types). This cache contains structure only — never actual data from your database.</p>
              </div>
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)]">
                <h3 className="font-medium text-[var(--foreground)] mb-2">Usage Data</h3>
                <p>We track API request counts per project for usage statistics and rate limiting. We do not log the content of your queries or the data returned from your database.</p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">How We Use Your Information</h2>
            <ul className="space-y-2 text-sm text-[var(--muted-foreground)]">
              <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">✓</span>To provide and maintain the SyncAgent service</li>
              <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">✓</span>To authenticate your identity and secure your account</li>
              <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">✓</span>To show usage statistics and enforce rate limits</li>
              <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">✓</span>To improve our service and fix bugs</li>
              <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">✓</span>To communicate important service updates</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Data We Never Collect</h2>
            <ul className="space-y-2 text-sm text-[var(--muted-foreground)]">
              <li className="flex gap-2"><span className="text-red-500 mt-0.5">✗</span>Your database connection strings (used at runtime only)</li>
              <li className="flex gap-2"><span className="text-red-500 mt-0.5">✗</span>The actual data stored in your database</li>
              <li className="flex gap-2"><span className="text-red-500 mt-0.5">✗</span>Query results returned to your users</li>
              <li className="flex gap-2"><span className="text-red-500 mt-0.5">✗</span>Chat message content or conversation history</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Third-Party Services</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              We use OpenAI&apos;s API to power the AI agent. When a user sends a message, the query (along with your database schema) is sent to OpenAI for processing. OpenAI&apos;s data usage policies apply to this interaction. We recommend reviewing <a href="https://openai.com/policies/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-emerald-600 hover:underline">OpenAI&apos;s Privacy Policy</a> for details.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Data Security</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              We implement industry-standard security measures including encrypted connections (TLS), hashed passwords (bcrypt), hashed API keys, and httpOnly authentication cookies. Your data is stored in encrypted databases with access controls.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Data Retention & Deletion</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              You can delete your projects at any time from the dashboard. When a project is deleted, all associated data including API keys, schema cache, and usage records are permanently removed. To delete your account entirely, contact us at <a href="mailto:support@syncagent.dev" className="text-emerald-600 hover:underline">support@syncagent.dev</a>.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Your Rights</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed mb-3">
              Depending on your jurisdiction, you may have the right to:
            </p>
            <ul className="space-y-2 text-sm text-[var(--muted-foreground)]">
              <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">•</span>Access the personal data we hold about you</li>
              <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">•</span>Request correction of inaccurate data</li>
              <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">•</span>Request deletion of your data</li>
              <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">•</span>Export your data in a portable format</li>
              <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">•</span>Withdraw consent for data processing</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Changes to This Policy</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              We may update this privacy policy from time to time. We will notify you of any material changes by posting the new policy on this page and updating the &quot;Last updated&quot; date.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Contact</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              If you have questions about this privacy policy or our data practices, contact us at{" "}
              <a href="mailto:support@syncagent.dev" className="text-emerald-600 hover:underline">support@syncagent.dev</a>.
            </p>
          </section>
        </div>
      </div>

      <Footer />
    </div>
  );
}
