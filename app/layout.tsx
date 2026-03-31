import type { Metadata } from "next";
import { ThemeProvider } from "./_components/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "SyncAgent — AI Database Agent for Any App",
  description: "Drop an AI agent into any application. It connects to your database, understands your schema, and lets users interact with data using natural language.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
