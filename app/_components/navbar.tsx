"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "./theme-toggle";

export function Navbar({ variant = "default" }: { variant?: "default" | "auth" | "dashboard" }) {
  const pathname = usePathname();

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
        <div className="flex items-center gap-6">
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
      </div>
    </nav>
  );
}
