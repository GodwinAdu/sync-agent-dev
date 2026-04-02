"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createProject } from "@/lib/actions/project.action";
import { ThemeToggle } from "@/app/_components/theme-toggle";

interface Project {
  id: string;
  name: string;
  dbType: string;
  allowedOperations: string[];
  plan: string;
  requestsThisMonth: number;
  keyCount: number;
  keys: { id: string; prefix: string; name: string; createdAt: string; lastUsedAt: string | null }[];
  lastSchemaSync: string | null;
  createdAt: string;
  isOwner: boolean;
  memberCount: number;
}

export function DashboardClient({
  user,
  initialProjects,
}: {
  user: { id: string; name: string; email: string };
  initialProjects: Project[];
}) {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [showCreate, setShowCreate] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [dbType, setDbType] = useState<"mongodb" | "postgresql" | "mysql">("mongodb");
  const [ops, setOps] = useState<string[]>(["read", "create", "update", "delete"]);

  function showError(msg: string) {
    setError(msg);
    setTimeout(() => setError(""), 5000);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/auth/login");
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const result = await createProject({ name, dbType, allowedOperations: ops });
      if (result.success) {
        setNewKey(result.apiKey!);
        setProjects((prev) => [
          {
            id: result.project!.id,
            name: result.project!.name,
            dbType,
            allowedOperations: ops,
            plan: "free",
            requestsThisMonth: 0,
            keyCount: 1,
            keys: [{ id: "new", prefix: result.apiKey!.substring(0, 12), name: "Default Key", createdAt: new Date().toISOString(), lastUsedAt: null }],
            lastSchemaSync: null,
            createdAt: new Date().toISOString(),
            isOwner: true,
            memberCount: 1,
          },
          ...prev,
        ]);
        setShowCreate(false);
        setName("");
      } else {
        showError(result.error || "Failed to create project");
      }
    } catch {
      showError("Network error — could not create project.");
    }
    setLoading(false);
  }

  const toggleOp = (op: string) =>
    setOps((prev) => (prev.includes(op) ? prev.filter((o) => o !== op) : [...prev, op]));

  const dbColors: Record<string, string> = {
    mongodb: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
    postgresql: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
    mysql: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
    sqlite: "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400",
    mssql: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    supabase: "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400",
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <nav className="sticky top-0 z-40 bg-[var(--background)]/80 backdrop-blur border-b border-[var(--border)]">
        <div className="max-w-5xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">S</div>
            <span className="font-bold text-lg">SyncAgent</span>
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/docs" className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]">Docs</Link>
            <ThemeToggle />
            <div className="flex items-center gap-3 pl-4 border-l border-[var(--border)]">
              <span className="text-[var(--muted-foreground)]">{user.name}</span>
              <button onClick={handleLogout} className="text-[var(--muted-foreground)] hover:text-red-500 text-xs">Logout</button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-6 py-10">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl dark:bg-red-900/20 dark:border-red-800 flex items-center justify-between">
            <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
            <button onClick={() => setError("")} className="text-red-500 hover:text-red-700 text-xs ml-4">✕</button>
          </div>
        )}

        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">Projects</h1>
            <p className="text-[var(--muted-foreground)] text-sm mt-1">
              Each project represents one app. Click a project to manage it.
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-lg font-semibold text-sm hover:opacity-90"
          >
            + New Project
          </button>
        </div>

        {newKey && (
          <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl dark:bg-amber-900/20 dark:border-amber-800">
            <p className="font-semibold text-amber-800 dark:text-amber-200 text-sm mb-2">
              🔑 Your API Key (copy it now — it won&apos;t be shown again)
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 p-3 bg-white dark:bg-black rounded-lg text-sm font-mono break-all border">{newKey}</code>
              <button onClick={() => navigator.clipboard.writeText(newKey)} className="px-4 py-2.5 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700">Copy</button>
            </div>
            <button onClick={() => setNewKey(null)} className="mt-2 text-xs text-amber-600 hover:underline">Dismiss</button>
          </div>
        )}

        {showCreate && (
          <div className="mb-8 p-6 border border-[var(--border)] rounded-xl bg-[var(--card)]">
            <h2 className="font-semibold text-lg mb-4">Create Project</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Project Name</label>
                <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="My App"
                  className="w-full px-4 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Database Type</label>
                <select value={dbType} onChange={(e) => setDbType(e.target.value as any)}
                  className="w-full px-4 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm">
                  <option value="mongodb">MongoDB</option>
                  <option value="postgresql">PostgreSQL</option>
                  <option value="mysql">MySQL</option>
                  <option value="sqlite">SQLite</option>
                  <option value="mssql">SQL Server</option>
                  <option value="supabase">Supabase</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Allowed Operations</label>
                <div className="flex gap-3 flex-wrap">
                  {["read", "create", "update", "delete"].map((op) => (
                    <label key={op} className="flex items-center gap-2 text-sm cursor-pointer">
                      <input type="checkbox" checked={ops.includes(op)} onChange={() => toggleOp(op)} className="rounded" />
                      <span className="capitalize">{op}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                <p className="text-xs text-blue-700 dark:text-blue-300">
                  💡 Your database connection string is never stored here. You&apos;ll pass it through the SDK in your own code.
                </p>
              </div>
              <div className="flex gap-3">
                <button type="submit" disabled={loading}
                  className="px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-lg font-semibold text-sm hover:opacity-90 disabled:opacity-50">
                  {loading ? "Creating..." : "Create Project"}
                </button>
                <button type="button" onClick={() => setShowCreate(false)}
                  className="px-6 py-2.5 border border-[var(--border)] rounded-lg text-sm hover:bg-[var(--muted)]">Cancel</button>
              </div>
            </form>
          </div>
        )}

        {projects.length === 0 ? (
          <div className="text-center py-20 text-[var(--muted-foreground)]">
            <p className="text-4xl mb-4">📦</p>
            <p className="text-lg font-medium">No projects yet</p>
            <p className="text-sm mt-1">Create your first project to get started.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.map((p) => (
              <Link
                key={p.id}
                href={`/dashboard/${p.id}`}
                className="block border border-[var(--border)] rounded-xl bg-[var(--card)] p-5 hover:border-emerald-500/50 hover:shadow-sm transition group"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-500/10 to-teal-600/10 flex items-center justify-center text-emerald-600 font-bold text-sm">
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold truncate group-hover:text-emerald-600 transition">{p.name}</h3>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${dbColors[p.dbType] || ""}`}>{p.dbType}</span>
                      <span className="text-xs px-1.5 py-0.5 rounded-full bg-[var(--muted)] text-[var(--muted-foreground)] font-medium capitalize">{p.plan}</span>
                      {!p.isOwner && <span className="text-xs px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 font-medium">Shared</span>}
                    </div>
                  </div>
                  <svg className="w-5 h-5 text-[var(--muted-foreground)] group-hover:text-emerald-600 transition shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                  </svg>
                </div>
                <div className="flex gap-4 text-xs text-[var(--muted-foreground)]">
                  <span>{p.requestsThisMonth} requests</span>
                  <span>{p.keys.length} key{p.keys.length !== 1 ? "s" : ""}</span>
                  <span>{p.memberCount} member{p.memberCount !== 1 ? "s" : ""}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
