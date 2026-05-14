import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-[var(--border)]">
      <div className="max-w-6xl mx-auto px-6 py-16">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-10">
          {/* Brand */}
          <div className="col-span-2">
            <Link href="/" className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">S</div>
              <span className="font-bold text-lg">SyncAgent</span>
            </Link>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed max-w-xs">
              AI-powered database agent for any app. Your connection strings never touch our servers — privacy by design.
            </p>
            <div className="flex gap-3 mt-5">
              <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="w-9 h-9 rounded-lg border border-[var(--border)] flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--foreground)]/20 transition">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>
              </a>
              <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="w-9 h-9 rounded-lg border border-[var(--border)] flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--foreground)]/20 transition">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
              </a>
            </div>
          </div>

          {/* Product */}
          <div>
            <h4 className="font-semibold text-sm mb-4">Product</h4>
            <ul className="space-y-2.5 text-sm text-[var(--muted-foreground)]">
              <li><Link href="/auth/register" className="hover:text-[var(--foreground)] transition">Get Started</Link></li>
              <li><Link href="/pricing" className="hover:text-[var(--foreground)] transition">Pricing</Link></li>
              <li><Link href="/docs" className="hover:text-[var(--foreground)] transition">Documentation</Link></li>
              <li><Link href="/dashboard" className="hover:text-[var(--foreground)] transition">Dashboard</Link></li>
              <li><Link href="/changelog" className="hover:text-[var(--foreground)] transition flex items-center gap-1.5">Changelog <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500 text-white">v0.3.4</span></Link></li>
            </ul>
          </div>

          {/* Developers */}
          <div>
            <h4 className="font-semibold text-sm mb-4">Developers</h4>
            <ul className="space-y-2.5 text-sm text-[var(--muted-foreground)]">
              <li><Link href="/docs#quick-start" className="hover:text-[var(--foreground)] transition">Quick Start</Link></li>
              <li><Link href="/docs#react-sdk" className="hover:text-[var(--foreground)] transition">React SDK</Link></li>
              <li><Link href="/docs#javascript-sdk" className="hover:text-[var(--foreground)] transition">JavaScript SDK</Link></li>
              <li><Link href="/docs#nodejs" className="hover:text-[var(--foreground)] transition">Node.js</Link></li>
              <li><Link href="/docs#custom-tools" className="hover:text-[var(--foreground)] transition">Custom Tools</Link></li>
              <li><Link href="/docs#rest-api" className="hover:text-[var(--foreground)] transition">REST API</Link></li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="font-semibold text-sm mb-4">Company</h4>
            <ul className="space-y-2.5 text-sm text-[var(--muted-foreground)]">
              <li><Link href="/privacy" className="hover:text-[var(--foreground)] transition">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-[var(--foreground)] transition">Terms of Service</Link></li>
              <li><Link href="/contact" className="hover:text-[var(--foreground)] transition">Contact Us</Link></li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 pt-8 border-t border-[var(--border)] flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <span className="text-xs text-[var(--muted-foreground)]">Works with</span>
            <div className="flex gap-2">
              <span className="text-xs px-2.5 py-1 rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 font-medium">MongoDB</span>
              <span className="text-xs px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 font-medium">PostgreSQL</span>
              <span className="text-xs px-2.5 py-1 rounded-full bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 font-medium">MySQL</span>
            </div>
          </div>
          <p className="text-xs text-[var(--muted-foreground)]">
            &copy; {new Date().getFullYear()} SyncAgent. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
