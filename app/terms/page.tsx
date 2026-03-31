import { Navbar } from "@/app/_components/navbar";
import { Footer } from "@/app/_components/footer";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <Navbar />

      <div className="max-w-3xl mx-auto px-6 py-16">
        <div className="mb-12">
          <p className="text-sm text-emerald-600 font-medium mb-3">Legal</p>
          <h1 className="text-4xl font-bold mb-4">Terms of Service</h1>
          <p className="text-[var(--muted-foreground)]">Last updated: {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>
        </div>

        <div className="space-y-10">
          <section>
            <h2 className="text-xl font-semibold mb-3">1. Acceptance of Terms</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              By accessing or using SyncAgent (&quot;the Service&quot;), you agree to be bound by these Terms of Service. If you are using the Service on behalf of an organization, you represent that you have the authority to bind that organization to these terms.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">2. Description of Service</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              SyncAgent provides an AI-powered database agent that developers can embed into their applications. The Service includes API endpoints, SDKs, embeddable widgets, and a developer dashboard for project management. The Service processes natural language queries against your database in real-time.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">3. Account Registration</h2>
            <div className="space-y-3 text-sm text-[var(--muted-foreground)] leading-relaxed">
              <p>To use the Service, you must create an account with accurate and complete information. You are responsible for:</p>
              <ul className="space-y-2 pl-1">
                <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">•</span>Maintaining the confidentiality of your account credentials</li>
                <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">•</span>Safeguarding your API keys and not sharing them publicly</li>
                <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">•</span>All activities that occur under your account</li>
                <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">•</span>Notifying us immediately of any unauthorized use</li>
              </ul>
            </div>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">4. Your Database & Data</h2>
            <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl mb-4">
              <p className="text-sm text-emerald-800 dark:text-emerald-200 font-medium">
                You retain full ownership of your data. SyncAgent does not store your database connection strings or the data within your databases.
              </p>
            </div>
            <div className="space-y-3 text-sm text-[var(--muted-foreground)] leading-relaxed">
              <p>You are solely responsible for:</p>
              <ul className="space-y-2 pl-1">
                <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">•</span>The data stored in your database and its compliance with applicable laws</li>
                <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">•</span>Configuring appropriate permissions (read, create, update, delete) for your projects</li>
                <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">•</span>Ensuring your end users have appropriate authorization to access the data</li>
                <li className="flex gap-2"><span className="text-emerald-500 mt-0.5">•</span>Backing up your database — SyncAgent is not a backup service</li>
              </ul>
            </div>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">5. Acceptable Use</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed mb-3">You agree not to use the Service to:</p>
            <ul className="space-y-2 text-sm text-[var(--muted-foreground)]">
              <li className="flex gap-2"><span className="text-red-500 mt-0.5">✗</span>Violate any applicable laws or regulations</li>
              <li className="flex gap-2"><span className="text-red-500 mt-0.5">✗</span>Process or store data that you do not have the right to use</li>
              <li className="flex gap-2"><span className="text-red-500 mt-0.5">✗</span>Attempt to gain unauthorized access to our systems or other users&apos; data</li>
              <li className="flex gap-2"><span className="text-red-500 mt-0.5">✗</span>Reverse engineer, decompile, or disassemble the Service</li>
              <li className="flex gap-2"><span className="text-red-500 mt-0.5">✗</span>Use the Service to build a competing product</li>
              <li className="flex gap-2"><span className="text-red-500 mt-0.5">✗</span>Exceed your plan&apos;s rate limits through circumvention</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">6. Plans & Billing</h2>
            <div className="space-y-3 text-sm text-[var(--muted-foreground)] leading-relaxed">
              <p>The Service offers multiple plans with different usage limits. By subscribing to a paid plan, you agree to pay the applicable fees. Fees are billed monthly and are non-refundable except as required by law.</p>
              <p>We reserve the right to modify pricing with 30 days&apos; notice. Continued use of the Service after a price change constitutes acceptance of the new pricing.</p>
            </div>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">7. API Keys & Security</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              API keys are credentials that authenticate requests to the Service. You must keep your API keys confidential and not embed them in client-side code that is publicly accessible. If you believe an API key has been compromised, you should immediately generate a new key and revoke the old one from your dashboard.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">8. Service Availability</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              We strive to maintain high availability but do not guarantee uninterrupted access to the Service. We may perform maintenance, updates, or experience outages. We will make reasonable efforts to notify you of planned downtime in advance.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">9. Limitation of Liability</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              To the maximum extent permitted by law, SyncAgent shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including loss of data, revenue, or profits, arising from your use of the Service. Our total liability shall not exceed the amount you paid us in the 12 months preceding the claim.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">10. Disclaimer of Warranties</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              The Service is provided &quot;as is&quot; and &quot;as available&quot; without warranties of any kind, either express or implied. We do not warrant that the AI agent will always produce accurate results. You are responsible for validating any data modifications made through the Service.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">11. Termination</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              You may terminate your account at any time by contacting us. We may suspend or terminate your access if you violate these terms. Upon termination, your right to use the Service ceases immediately, and we may delete your account data after a reasonable retention period.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">12. Changes to Terms</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              We may update these terms from time to time. Material changes will be communicated via email or a notice on the Service. Continued use after changes take effect constitutes acceptance of the revised terms.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">13. Contact</h2>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              For questions about these terms, contact us at{" "}
              <a href="mailto:support@syncagent.dev" className="text-emerald-600 hover:underline">support@syncagent.dev</a>.
            </p>
          </section>
        </div>
      </div>

      <Footer />
    </div>
  );
}
