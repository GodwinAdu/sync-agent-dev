"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "./theme-toggle";

export function Navbar({ variant = "default" }: { variant?: "default" | "auth" | "dashboard" }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (variant === "auth") {
    return (
      <nav className="sticky top-0 z-40 bg-[var(--background)]/80 backdrop-blur border-b border-[var(--border)]">
        <div className="max-w-6xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">S</div>
            <span className="font-bold text-lg">SyncAgent</span>
          </Link>
          <ThemeToggle />
        </div>
      </nav>
    );
  }

  return (
    <nav className="sticky top-0 z-40 bg-[var(--background)]/80 backdrop-blur border-b border-[var(--border)]">
      <div className="max-w-6xl mx-auto px-6 py-4 flex justify-between items-center">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">S</div>
          <span className="font-bold text-lg">SyncAgent</span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-6">
          <Link
            href="/pricing"
            className={`text-sm transition ${pathname === "/pricing" ? "text-[var(--foreground)] font-medium" : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"}`}
          >
            Pricing
          </Link>
          <Link
            href="/docs"
            className={`text-sm transition ${pathname === "/docs" ? "text-[var(--foreground)] font-medium" : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"}`}
          >
            Docs
          </Link>
          <ThemeToggle />
          <Link href="/auth/login" className="text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition">
            Sign In
          </Link>
          <Link href="/auth/register" className="text-sm px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-lg font-medium hover:opacity-90 transition">
            Get Started
          </Link>
        </div>

        {/* Mobile hamburger */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden p-2 rounded-lg hover:bg-[var(--muted)] transition"
          aria-label="Toggle menu"
        >
          {mobileOpen ? (
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
            </svg>
          )}
        </button>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[var(--border)] bg-[var(--background)] px-6 py-4 space-y-3">
          <Link href="/pricing" onClick={() => setMobileOpen(false)} className="block text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition py-1">
            Pricing
          </Link>
          <Link href="/docs" onClick={() => setMobileOpen(false)} className="block text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition py-1">
            Docs
          </Link>
          <Link href="/auth/login" onClick={() => setMobileOpen(false)} className="block text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition py-1">
            Sign In
          </Link>
          <Link href="/auth/register" onClick={() => setMobileOpen(false)} className="block text-sm px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-lg font-medium text-center hover:opacity-90 transition">
            Get Started
          </Link>
          <div className="pt-2 border-t border-[var(--border)]">
            <ThemeToggle />
          </div>
        </div>
      )}
    </nav>
  );
}
