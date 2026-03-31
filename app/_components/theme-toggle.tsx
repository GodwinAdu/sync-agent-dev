"use client";

import { useTheme } from "./theme-provider";

const icons: Record<string, string> = { light: "☀️", dark: "🌙", system: "💻" };
const next: Record<string, "light" | "dark" | "system"> = { light: "dark", dark: "system", system: "light" };

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return (
    <button
      onClick={() => setTheme(next[theme])}
      className="w-8 h-8 flex items-center justify-center rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] transition text-sm"
      title={`Theme: ${theme}`}
    >
      {icons[theme]}
    </button>
  );
}
