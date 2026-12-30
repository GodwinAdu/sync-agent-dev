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
          <p className="text-[var(--muted-foreground)]">Last updated: December 30, 2026</p>
        </div>

        <div className="prose-custom space-y-10">
          <section>
            <h2 className="text-xl font-semibold mb-3">Overview</h2>
            <p className="text-[var(--muted-foreground)] text-sm leading-relaxed">
              SyncAgent (&quot;we&quot;, &quot;our&quot;, &quot;us&quot;) is committed to protecting your privacy. This policy explains how we collect, use, and safeguard your information when you use our hosted service. SyncAgent is open source: if you use a copy that someone else runs, their policy applies instead.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Our Core Privacy Principle</h2>
            <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl">
              <p className="text-sm text-emerald-800 dark:text-emerald-200 font-medium mb-1">🔒 Your database password is never saved.</p>
              <p className="text-sm text-emerald-700 dark:text-emerald-300">
                Your server sends your connection string with each request. We use it to answer that request and then discard it.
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
                <h3 className="font-medium text-[var(--foreground)] mb-2">Project Settings</h3>
                <p>We save your project&apos;s name, database type, team members, permissions, agent settings and webhooks. If you connect a channel such as WhatsApp or Slack, we save its credentials, with the secret ones encrypted.</p>
              </div>
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)]">
                <h3 className="font-medium text-[var(--foreground)] mb-2">Database Structure</h3>
                <p>We save the names, field types and record counts of your tables or collections, so the agent doesn&apos;t have to look them up each time. This doesn&apos;t include your records.</p>
              </div>
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)]">
                <h3 className="font-medium text-[var(--foreground)] mb-2">Support Conversations</h3>
                <p>We save conversations with the support agent, including what customers write, their customer id, ratings and which data the agent looked up. They are deleted 30 days after the last message. The agent can also remember a customer&apos;s preferences and past issues, for as long as the project&apos;s settings say.</p>
              </div>
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)]">
                <h3 className="font-medium text-[var(--foreground)] mb-2">Knowledge Base</h3>
                <p>We save the documents you upload and the pages you ask us to crawl.</p>
              </div>
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)]">
                <h3 className="font-medium text-[var(--foreground)] mb-2">Request Logs</h3>
                <p>For each request we save the time, status, tools used, errors and the first 500 characters of the message. Logs are deleted after 90 days.</p>
              </div>
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)]">
                <h3 className="font-medium text-[var(--foreground)] mb-2">Changes Waiting for Confirmation</h3>
                <p>When the agent asks before changing your database, we save the change until it is confirmed or expires a short time later.</p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">How We Use Your Information</h2>
            <ul className="space-y-2 text-sm text-[var(--muted-foreground)]">
              <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">✓</span>To provide and maintain the SyncAgent service</li>
              <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">✓</span>To authenticate your identity and secure your account</li>
              <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">✓</span>To show you logs and usage statistics</li>
              <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">✓</span>To improve our service and fix bugs</li>
              <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">✓</span>To communicate important service updates</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">What We Don&apos;t Save</h2>
            <ul className="space-y-2 text-sm text-[var(--muted-foreground)]">
              <li className="flex gap-2"><span className="text-red-500 mt-0.5">✗</span>Your database connection strings (used at runtime only)</li>
              <li className="flex gap-2"><span className="text-red-500 mt-0.5">✗</span>Copies of your database. An answer in a support conversation can quote records, and is saved with it</li>
              <li className="flex gap-2"><span className="text-red-500 mt-0.5">✗</span>Answers from the database agent. Its chat history stays in the user&apos;s browser</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Third-Party Services</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              We use OpenAI&apos;s API, or another AI provider chosen by whoever runs this server, to power the AI agent. When a user sends a message, the message, the conversation so far, your database structure, any attachments and the records the agent looks up are sent to OpenAI for processing. Knowledge base text is sent too, to make it searchable. Fields marked as sensitive are hidden first. OpenAI&apos;s data usage policies apply to this interaction. We recommend reviewing <a href="https://openai.com/policies/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-emerald-600 hover:underline">OpenAI&apos;s Privacy Policy</a> for details.
            </p>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed mt-3">
              If you set up Pusher, it tells the live inbox at once that a conversation changed. It gets the conversation’s id and status, not the messages. Channels you connect, such as WhatsApp or Slack, receive the messages you send through them.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Data Security</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              Connections use TLS. Passwords and API keys are saved as bcrypt hashes, channel secrets are encrypted, and sign-in cookies can&apos;t be read by scripts.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Data Retention & Deletion</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              You can delete your projects at any time from the dashboard. This permanently deletes its conversations, knowledge base, logs, settings and API keys. You can delete your account, with all its projects, in the same place. For questions, contact us at <a href="mailto:support@syncagent.dev" className="text-emerald-600 hover:underline">support@syncagent.dev</a>.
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
