"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  generateNewApiKey,
  updateProject,
  deleteProject,
  revokeApiKey,
  renameApiKey,
  clearSchemaCache,
  updateCollectionAccess,
} from "@/lib/actions/project.action";
import { ThemeToggle } from "@/app/_components/theme-toggle";
import { AnalyticsPanel } from "../../_components/panels/analytics-panel";
import { TeamPanel } from "../../_components/panels/team-panel";
import { WebhooksPanel } from "../../_components/panels/webhooks-panel";
import { PlaygroundPanel } from "../../_components/panels/playground-panel";
import { SchemaPanel } from "../../_components/panels/schema-panel";
import { CustomerAgentPanel } from "../../_components/panels/customer-agent-panel";
import { KnowledgeBasePanel } from "../../_components/panels/knowledge-base-panel";
import { FlowsPanel } from "../../_components/panels/flows-panel";
import { ChannelsPanel } from "../../_components/panels/channels-panel";

interface ApiKey { id: string; prefix: string; name: string; createdAt: string; lastUsedAt: string | null }

interface ProjectData {
  id: string;
  name: string;
  dbType: string;
  allowedOperations: string[];
  plan: string;
  requestsThisMonth: number;
  keys: ApiKey[];
  lastSchemaSync: string | null;
  createdAt: string;
  isOwner: boolean;
  memberCount: number;
  subscriptionStatus: string;
  hasSubscription: boolean;
  allowedCollections: string[];
  blockedCollections: string[];
  knownCollections: string[];
  schemaCache: Record<string, any>;
  trialEndsAt: string | null;
  isOnTrial: boolean;
}

type Tab = "overview" | "playground" | "schema" | "keys" | "analytics" | "team" | "webhooks" | "customer-agent" | "inbox" | "knowledge-base" | "flows" | "channels" | "billing" | "setup" | "settings";

const TABS: { id: Tab; label: string; icon: string; href?: string }[] = [
  { id: "overview", label: "Overview", icon: "📋" },
  { id: "playground", label: "Playground", icon: "🧪" },
  { id: "schema", label: "Schema", icon: "🗄️" },
  { id: "keys", label: "API Keys", icon: "🔑" },
  { id: "analytics", label: "Analytics", icon: "📊" },
  { id: "team", label: "Team", icon: "👥" },
  { id: "webhooks", label: "Webhooks", icon: "🔔" },
  { id: "customer-agent", label: "Customer Agent", icon: "🤖" },
  { id: "inbox", label: "Live Inbox", icon: "📨", href: "inbox" },
  { id: "knowledge-base", label: "Knowledge Base", icon: "📚" },
  { id: "flows", label: "Flows", icon: "🔀" },
  { id: "channels", label: "Channels", icon: "📡" },
  { id: "billing", label: "Billing", icon: "💳" },
  { id: "setup", label: "Setup Guide", icon: "📖" },
  { id: "settings", label: "Settings", icon: "⚙️" },
];

export function ProjectDetail({
  user,
  project: initialProject,
}: {
  user: { id: string; name: string; email: string };
  project: ProjectData;
}) {
  const router = useRouter();
  const [project, setProject] = useState(initialProject);
  const [tab, setTab] = useState<Tab>("overview");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [showKeyNameModal, setShowKeyNameModal] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");

  // Settings form
  const [editName, setEditName] = useState(project.name);
  const [editOps, setEditOps] = useState(project.allowedOperations);
  const [editAllowed, setEditAllowed] = useState(project.allowedCollections.join(", "));
  const [editBlocked, setEditBlocked] = useState(project.blockedCollections.join(", "));
  const [billingLoading, setBillingLoading] = useState<string | null>(null);
  // Account settings
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [deletePw, setDeletePw] = useState("");
  const [accountMsg, setAccountMsg] = useState("");

  function showError(msg: string) {
    setError(msg);
    setTimeout(() => setError(""), 5000);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/auth/login");
  }

  async function handleNewKey() {
    if (!newKeyName.trim()) {
      showError("Please enter a name for the API key");
      return;
    }
    setActionLoading("newkey");
    try {
      const result = await generateNewApiKey(project.id, newKeyName.trim());
      if (result.success) {
        setNewKey(result.apiKey!);
        setProject((p) => ({
          ...p,
          keys: [...p.keys, { id: `new-${Date.now()}`, prefix: result.apiKey!.substring(0, 12), name: newKeyName.trim(), createdAt: new Date().toISOString(), lastUsedAt: null }],
        }));
        setShowKeyNameModal(false);
        setNewKeyName("");
      } else showError(result.error || "Failed to generate key");
    } catch { showError("Network error"); }
    setActionLoading(null);
  }

  async function handleRevoke(keyId: string) {
    if (!confirm("Revoke this API key? Any apps using it will stop working.")) return;
    setActionLoading(`revoke-${keyId}`);
    try {
      const result = await revokeApiKey(project.id, keyId);
      if (result.success) setProject((p) => ({ ...p, keys: p.keys.filter((k) => k.id !== keyId) }));
      else showError(result.error || "Failed to revoke key");
    } catch { showError("Network error"); }
    setActionLoading(null);
  }

  async function handleRename(keyId: string) {
    if (!renameValue.trim()) return;
    setActionLoading(`rename-${keyId}`);
    try {
      const result = await renameApiKey(project.id, keyId, renameValue.trim());
      if (result.success) {
        setProject((p) => ({ ...p, keys: p.keys.map((k) => k.id === keyId ? { ...k, name: renameValue.trim() } : k) }));
        setRenamingKey(null);
      } else showError(result.error || "Failed to rename key");
    } catch { showError("Network error"); }
    setActionLoading(null);
  }

  async function handleSaveSettings() {
    setActionLoading("settings");
    try {
      const result = await updateProject(project.id, { name: editName, allowedOperations: editOps });
      if (result.success) {
        // Also save collection access
        const allowed = editAllowed.split(",").map(s => s.trim()).filter(Boolean);
        const blocked = editBlocked.split(",").map(s => s.trim()).filter(Boolean);
        await updateCollectionAccess(project.id, { allowedCollections: allowed, blockedCollections: blocked });
        setProject((p) => ({ ...p, name: editName, allowedOperations: editOps, allowedCollections: allowed, blockedCollections: blocked }));
      } else showError(result.error || "Failed to update");
    } catch { showError("Network error"); }
    setActionLoading(null);
  }

  async function handleDelete() {
    if (!confirm("Delete this project permanently? This cannot be undone.")) return;
    setActionLoading("delete");
    try {
      const result = await deleteProject(project.id);
      if (result.success) router.push("/dashboard");
      else showError("Failed to delete project");
    } catch { showError("Network error"); }
    setActionLoading(null);
  }

  const toggleOp = (op: string) =>
    setEditOps((prev) => prev.includes(op) ? prev.filter((o) => o !== op) : [...prev, op]);

  const dbColors: Record<string, string> = {
    mongodb: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
    postgresql: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
    mysql: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Nav */}
      <nav className="sticky top-0 z-40 bg-[var(--background)]/80 backdrop-blur border-b border-[var(--border)]">
        <div className="max-w-6xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">S</div>
              <span className="font-bold text-lg">SyncAgent</span>
            </Link>
            <span className="text-[var(--muted-foreground)]">/</span>
            <Link href="/dashboard" className="text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)]">Projects</Link>
            <span className="text-[var(--muted-foreground)]">/</span>
            <span className="text-sm font-medium">{project.name}</span>
          </div>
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

      <div className="max-w-6xl mx-auto px-6 py-8">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl dark:bg-red-900/20 dark:border-red-800 flex items-center justify-between">
            <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
            <button onClick={() => setError("")} className="text-red-500 text-xs ml-4">✕</button>
          </div>
        )}

        {newKey && (
          <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl dark:bg-amber-900/20 dark:border-amber-800">
            <p className="font-semibold text-amber-800 dark:text-amber-200 text-sm mb-2">🔑 Copy your API key now — it won&apos;t be shown again</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 p-3 bg-white dark:bg-black rounded-lg text-sm font-mono break-all border">{newKey}</code>
              <button onClick={() => navigator.clipboard.writeText(newKey)} className="px-4 py-2.5 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700">Copy</button>
            </div>
            <button onClick={() => setNewKey(null)} className="mt-2 text-xs text-amber-600 hover:underline">Dismiss</button>
          </div>
        )}

        <div className="flex gap-8">
          {/* Sidebar */}
          <div className="w-48 shrink-0">
            <nav className="space-y-1 sticky top-24">
              {TABS.map((t) => (
                t.href ? (
                  <Link
                    key={t.id}
                    href={`/dashboard/${project.id}/${t.href}`}
                    className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 transition text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]"
                  >
                    <span>{t.icon}</span>
                    {t.label}
                  </Link>
                ) : (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 transition ${
                      tab === t.id
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-medium"
                        : "text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]"
                    }`}
                  >
                    <span>{t.icon}</span>
                    {t.label}
                  </button>
                )
              ))}
            </nav>
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            {/* Overview */}
            {tab === "overview" && (
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500/10 to-teal-600/10 flex items-center justify-center text-emerald-600 font-bold text-lg">
                    {project.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold">{project.name}</h1>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${dbColors[project.dbType] || ""}`}>{project.dbType}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--muted)] text-[var(--muted-foreground)] font-medium capitalize">{project.plan}</span>
                      {!project.isOwner && <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 font-medium">Shared</span>}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { label: "Requests this month", value: project.requestsThisMonth.toLocaleString() },
                    { label: "API Keys", value: project.keys.length.toString() },
                    { label: "Team members", value: project.memberCount.toString() },
                    { label: "Collections", value: (() => {
                      const count = project.knownCollections.length;
                      if (project.isOnTrial) return `${count} (trial)`;
                      const limits: Record<string,number> = { free:5, starter:20, pro:Infinity, enterprise:Infinity };
                      const limit = limits[project.plan] ?? 5;
                      return limit === Infinity ? count.toString() : `${count}/${limit}`;
                    })() },
                  ].map((s) => (
                    <div key={s.label} className="p-4 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                      <p className="text-xs text-[var(--muted-foreground)]">{s.label}</p>
                      <p className="text-lg font-semibold mt-1">{s.value}</p>
                    </div>
                  ))}
                </div>

                {/* Usage bar */}
                {(() => {
                  const limits: Record<string,number> = { free:100, starter:5000, pro:50000, enterprise:Infinity };
                  const limit = limits[project.plan] ?? 100;
                  if (limit === Infinity) return null;
                  const pct = Math.min((project.requestsThisMonth / limit) * 100, 100);
                  const color = pct >= 90 ? "#ef4444" : pct >= 70 ? "#f59e0b" : "#10b981";
                  return (
                    <div className="p-4 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-medium">Monthly Usage</p>
                        <span className="text-xs text-[var(--muted-foreground)]">{project.requestsThisMonth.toLocaleString()} / {limit.toLocaleString()} requests</span>
                      </div>
                      <div className="w-full bg-[var(--muted)] rounded-full h-2">
                        <div className="h-2 rounded-full transition-all" style={{ width:`${pct}%`, background:color }}/>
                      </div>
                      {pct >= 80 && (
                        <p className="text-xs mt-2" style={{ color }}>
                          {pct >= 100 ? "⛔ Limit reached — upgrade to continue" : `⚠️ ${Math.round(pct)}% used — consider upgrading`}
                        </p>
                      )}
                    </div>
                  );
                })()}

                {/* Collection limit warning */}
                {(() => {
                  if (project.isOnTrial) return null; // No collection limit during trial
                  const collLimits: Record<string,number> = { free:5, starter:20, pro:Infinity, enterprise:Infinity };
                  const limit = collLimits[project.plan] ?? 5;
                  if (limit === Infinity) return null;
                  const count = project.knownCollections.length;
                  const pct = (count / limit) * 100;
                  if (pct < 70) return null;
                  const color = pct >= 90 ? "#ef4444" : "#f59e0b";
                  return (
                    <div className="p-4 border rounded-xl" style={{ borderColor: color, backgroundColor: `${color}10` }}>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-medium" style={{ color }}>Collection Limit</p>
                        <span className="text-xs" style={{ color }}>{count} / {limit} collections</span>
                      </div>
                      <p className="text-xs" style={{ color }}>
                        {pct >= 100 ? "⛔ Collection limit reached — upgrade to discover more collections" : `⚠️ ${Math.round(pct)}% of collection limit used`}
                      </p>
                    </div>
                  );
                })()}

                <div className="p-4 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                  <p className="text-sm font-medium mb-2">Quick info</p>
                  <div className="grid grid-cols-2 gap-y-2 text-sm">
                    <span className="text-[var(--muted-foreground)]">Created</span>
                    <span>{new Date(project.createdAt).toLocaleDateString()}</span>
                    <span className="text-[var(--muted-foreground)]">Last schema sync</span>
                    <span>{project.lastSchemaSync ? new Date(project.lastSchemaSync).toLocaleDateString() : "Never"}</span>
                    <span className="text-[var(--muted-foreground)]">Subscription</span>
                    <span className="capitalize">{project.subscriptionStatus}</span>
                    {project.knownCollections.length > 0 && (
                      <>
                        <span className="text-[var(--muted-foreground)]">Discovered collections</span>
                        <span className="font-mono text-xs">{project.knownCollections.join(", ")}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* API Keys */}
            {tab === "keys" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold">API Keys</h2>
                  <button onClick={() => setShowKeyNameModal(true)}
                    className="px-4 py-2 bg-emerald-500 text-white rounded-lg text-sm font-medium hover:bg-emerald-600">
                    + Generate Key
                  </button>
                </div>

                {/* Key name modal */}
                {showKeyNameModal && (
                  <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowKeyNameModal(false)}>
                    <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
                      <h3 className="text-lg font-bold mb-4">Name your API key</h3>
                      <p className="text-sm text-[var(--muted-foreground)] mb-4">Give this key a descriptive name to help you identify it later (e.g., "Production", "Development", "Mobile App").</p>
                      <input
                        type="text"
                        value={newKeyName}
                        onChange={(e) => setNewKeyName(e.target.value)}
                        placeholder="e.g., Production API Key"
                        className="w-full px-4 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm mb-4"
                        autoFocus
                        onKeyDown={(e) => { if (e.key === "Enter") handleNewKey(); if (e.key === "Escape") { setShowKeyNameModal(false); setNewKeyName(""); } }}
                      />
                      <div className="flex gap-3 justify-end">
                        <button
                          onClick={() => { setShowKeyNameModal(false); setNewKeyName(""); }}
                          className="px-4 py-2 border border-[var(--border)] rounded-lg text-sm font-medium hover:bg-[var(--muted)]"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleNewKey}
                          disabled={actionLoading === "newkey" || !newKeyName.trim()}
                          className="px-4 py-2 bg-emerald-500 text-white rounded-lg text-sm font-medium hover:bg-emerald-600 disabled:opacity-50"
                        >
                          {actionLoading === "newkey" ? "Generating..." : "Generate Key"}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  {project.keys.map((k) => (
                    <div key={k.id} className="flex items-center gap-3 p-4 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                      <code className="text-xs font-mono text-[var(--muted-foreground)] shrink-0">{k.prefix}...</code>
                      <div className="flex-1 min-w-0">
                        {renamingKey === k.id ? (
                          <div className="flex items-center gap-2">
                            <input value={renameValue} onChange={(e) => setRenameValue(e.target.value)}
                              className="px-2 py-1 border border-[var(--border)] rounded text-sm bg-[var(--background)] w-48" autoFocus
                              onKeyDown={(e) => { if (e.key === "Enter") handleRename(k.id); if (e.key === "Escape") setRenamingKey(null); }} />
                            <button onClick={() => handleRename(k.id)} disabled={actionLoading === `rename-${k.id}`}
                              className="text-sm text-emerald-600 hover:underline disabled:opacity-50">
                              {actionLoading === `rename-${k.id}` ? "..." : "Save"}
                            </button>
                            <button onClick={() => setRenamingKey(null)} className="text-sm text-[var(--muted-foreground)] hover:underline">Cancel</button>
                          </div>
                        ) : (
                          <span className="font-medium">{k.name}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-4 shrink-0 text-xs text-[var(--muted-foreground)]">
                        <span>Created {new Date(k.createdAt).toLocaleDateString()}</span>
                        {k.lastUsedAt && <span>Used {new Date(k.lastUsedAt).toLocaleDateString()}</span>}
                        {(() => {
                          const ageMs = Date.now() - new Date(k.createdAt).getTime();
                          const ageDays = Math.floor(ageMs / (1000 * 60 * 60 * 24));
                          const unusedDays = k.lastUsedAt ? 0 : ageDays;
                          if (ageDays > 180) return <span className="text-xs text-amber-500 font-medium">⚠️ {ageDays}d old</span>;
                          if (!k.lastUsedAt && ageDays > 30) return <span className="text-xs text-amber-500 font-medium">⚠️ Never used</span>;
                          return null;
                        })()}
                      </div>
                      {renamingKey !== k.id && (
                        <div className="flex gap-3 shrink-0">
                          <button onClick={() => { setRenamingKey(k.id); setRenameValue(k.name); }}
                            className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]">Rename</button>
                          <button onClick={() => handleRevoke(k.id)}
                            disabled={actionLoading === `revoke-${k.id}` || project.keys.length <= 1}
                            className="text-xs text-red-500 hover:text-red-700 disabled:opacity-30 disabled:cursor-not-allowed"
                            title={project.keys.length <= 1 ? "Cannot revoke the last key" : "Revoke"}>
                            {actionLoading === `revoke-${k.id}` ? "..." : "Revoke"}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                {project.keys.length === 0 && (
                  <p className="text-sm text-[var(--muted-foreground)] text-center py-8">No API keys. Generate one to get started.</p>
                )}
              </div>
            )}

            {/* Analytics */}
            {tab === "analytics" && (
              <div>
                <h2 className="text-xl font-bold mb-4">Analytics</h2>
                <AnalyticsPanel projectId={project.id} />
              </div>
            )}

            {/* Playground */}
            {tab === "playground" && (
              <div>
                <h2 className="text-xl font-bold mb-4">Playground</h2>
                <p className="text-sm text-[var(--muted-foreground)] mb-4">
                  Test your agent directly in the dashboard. Enter your API key and connection string to start chatting.
                </p>
                <PlaygroundPanel
                  projectId={project.id}
                  apiKeyPrefix={project.keys[0]?.prefix || "sa_"}
                  dbType={project.dbType}
                />
              </div>
            )}

            {/* Schema */}
            {tab === "schema" && (
              <div>
                <h2 className="text-xl font-bold mb-4">Schema Explorer</h2>
                <SchemaPanel
                  knownCollections={project.knownCollections}
                  schemaCache={(project as any).schemaCache || {}}
                  lastSchemaSync={project.lastSchemaSync}
                  onRefresh={async () => {
                    try {
                      await clearSchemaCache(project.id);
                      // Reload the page to get fresh data
                      window.location.reload();
                    } catch {}
                  }}
                />
              </div>
            )}

            {/* Team */}
            {tab === "team" && (
              <div>
                <h2 className="text-xl font-bold mb-4">Team ({project.memberCount} member{project.memberCount !== 1 ? "s" : ""})</h2>
                <TeamPanel projectId={project.id} isOwner={project.isOwner} />
              </div>
            )}

            {/* Webhooks */}
            {tab === "webhooks" && (
              <div>
                <h2 className="text-xl font-bold mb-4">Webhooks</h2>
                <WebhooksPanel projectId={project.id} />
              </div>
            )}

            {/* Customer Agent */}
            {tab === "customer-agent" && (
              <div>
                <h2 className="text-xl font-bold mb-4">Customer Agent</h2>
                <CustomerAgentPanel projectId={project.id} />
              </div>
            )}

            {/* Knowledge Base */}
            {tab === "knowledge-base" && (
              <div>
                <h2 className="text-xl font-bold mb-4">Knowledge Base</h2>
                <KnowledgeBasePanel projectId={project.id} />
              </div>
            )}

            {/* Flows */}
            {tab === "flows" && (
              <div>
                <h2 className="text-xl font-bold mb-4">Flows</h2>
                <FlowsPanel projectId={project.id} />
              </div>
            )}

            {/* Channels */}
            {tab === "channels" && (
              <div>
                <h2 className="text-xl font-bold mb-4">Channels</h2>
                <ChannelsPanel projectId={project.id} />
              </div>
            )}

            {/* Billing */}
            {tab === "billing" && (
              <div className="space-y-6">
                <h2 className="text-xl font-bold">Billing</h2>

                {/* Current plan */}
                <div className="p-5 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-[var(--muted-foreground)]">Current plan</p>
                      <p className="text-2xl font-bold capitalize mt-1">{project.plan}</p>
                    </div>
                    <span className={`text-xs px-2.5 py-1 rounded-full font-medium capitalize ${
                      project.subscriptionStatus === "active"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                        : "bg-[var(--muted)] text-[var(--muted-foreground)]"
                    }`}>
                      {project.subscriptionStatus}
                    </span>
                  </div>
                  <div className="mt-3 text-sm text-[var(--muted-foreground)]">
                    {project.plan === "free" && "100 requests/month · 5 collections"}
                    {project.plan === "starter" && "5,000 requests/month · 20 collections"}
                    {project.plan === "pro" && "50,000 requests/month · Unlimited collections"}
                    {project.plan === "enterprise" && "Unlimited requests · Unlimited collections"}
                    {project.plan === "custom" && "Unlimited requests · Unlimited collections · Custom"}
                  </div>
                </div>

                {/* Plan options */}
                {project.isOwner && project.plan !== "enterprise"  && (
                  <div>
                    <p className="text-sm font-medium mb-3">{project.plan === "free" ? "Upgrade your plan" : "Change plan"}</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {[
                        { id: "starter", name: "Starter", price: "GH₵150", desc: "5,000 requests/mo · 20 collections", features: ["Email support", "Schema caching"] },
                        { id: "pro", name: "Pro", price: "GH₵500", desc: "50,000 requests/mo · Unlimited collections", features: ["Priority support", "Advanced analytics"], popular: true },
                      ].filter((p) => p.id !== project.plan).map((plan) => (
                        <div key={plan.id} className={`p-5 border rounded-xl ${
                          plan.popular ? "border-emerald-500 bg-emerald-500/5" : "border-[var(--border)] bg-[var(--card)]"
                        }`}>
                          {plan.popular && <p className="text-xs text-emerald-600 font-semibold mb-2">Most Popular</p>}
                          <div className="flex items-baseline gap-1 mb-1">
                            <span className="text-2xl font-bold">{plan.price}</span>
                            <span className="text-sm text-[var(--muted-foreground)]">/month</span>
                          </div>
                          <p className="text-sm text-[var(--muted-foreground)] mb-3">{plan.desc}</p>
                          <ul className="space-y-1.5 mb-4">
                            {plan.features.map((f) => (
                              <li key={f} className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                                <svg className="w-3.5 h-3.5 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                                </svg>
                                {f}
                              </li>
                            ))}
                          </ul>
                          <button
                            onClick={async () => {
                              setBillingLoading(plan.id);
                              try {
                                const res = await fetch("/api/billing/subscribe", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ plan: plan.id, projectId: project.id }),
                                });
                                const data = await res.json();
                                if (data.url) window.location.href = data.url;
                                else showError(data.error || "Failed to start checkout");
                              } catch { showError("Network error"); }
                              setBillingLoading(null);
                            }}
                            disabled={billingLoading === plan.id}
                            className={`w-full py-2.5 rounded-lg text-sm font-semibold transition disabled:opacity-50 ${
                              plan.popular
                                ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white hover:opacity-90"
                                : "border border-[var(--border)] hover:bg-[var(--muted)]"
                            }`}
                          >
                            {billingLoading === plan.id ? "Redirecting..." : project.plan === "free" ? `Upgrade to ${plan.name}` : `Switch to ${plan.name}`}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Enterprise CTA */}
                {project.isOwner && project.plan !== "enterprise" && project.plan !== "custom" && (
                  <div className="p-5 border border-[var(--border)] rounded-xl bg-[var(--card)] flex items-center justify-between">
                    <div>
                      <p className="font-medium">Enterprise</p>
                      <p className="text-sm text-[var(--muted-foreground)]">Unlimited everything, SLA, dedicated support.</p>
                    </div>
                    <Link href="/contact" className="px-4 py-2 border border-[var(--border)] rounded-lg text-sm font-medium hover:bg-[var(--muted)]">Contact Sales</Link>
                  </div>
                )}

                {/* Cancel subscription */}
                {project.isOwner && project.hasSubscription && project.subscriptionStatus === "active" && (
                  <div className="p-5 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                    <p className="text-sm text-[var(--muted-foreground)] mb-3">Cancel your subscription to downgrade to the Free plan at the end of your billing cycle.</p>
                    <button
                      onClick={async () => {
                        if (!confirm("Cancel subscription? Your project will downgrade to Free at the end of the billing cycle.")) return;
                        setBillingLoading("cancel");
                        try {
                          const res = await fetch("/api/billing/manage", {
                            method: "DELETE",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ projectId: project.id }),
                          });
                          const data = await res.json();
                          if (data.success) {
                            setProject((p) => ({ ...p, plan: "free", subscriptionStatus: "cancelled", hasSubscription: false }));
                          } else showError(data.error || "Failed to cancel");
                        } catch { showError("Network error"); }
                        setBillingLoading(null);
                      }}
                      disabled={billingLoading === "cancel"}
                      className="px-4 py-2 border border-red-200 text-red-600 rounded-lg text-sm font-medium hover:bg-red-50 dark:border-red-800 dark:hover:bg-red-900/20 disabled:opacity-50"
                    >
                      {billingLoading === "cancel" ? "Cancelling..." : "Cancel Subscription"}
                    </button>
                  </div>
                )}

                {!project.isOwner && (
                  <div className="p-5 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                    <p className="text-sm text-[var(--muted-foreground)]">Only the project owner can manage billing.</p>
                  </div>
                )}
              </div>
            )}

            {/* Setup Guide */}
            {tab === "setup" && (
              <div className="space-y-5">
                <h2 className="text-xl font-bold">Setup Guide</h2>
                <div>
                  <p className="text-sm font-medium mb-2">Install the SDK</p>
                  <pre className="p-3 bg-gray-900 text-gray-300 rounded-lg text-sm overflow-x-auto">npm install @syncagent/react @syncagent/js</pre>
                </div>
                <div>
                  <p className="text-sm font-medium mb-2">React — Drop-in widget</p>
                  <pre className="p-3 bg-gray-900 text-gray-300 rounded-lg text-xs overflow-x-auto">
{`import { SyncAgentChat } from "@syncagent/react";

<SyncAgentChat
  config={{
    apiKey: "sa_your_key",
    connectionString: process.env.DATABASE_URL,
  }}
/>`}
                  </pre>
                </div>
                <div>
                  <p className="text-sm font-medium mb-2">Node.js / Backend</p>
                  <pre className="p-3 bg-gray-900 text-gray-300 rounded-lg text-xs overflow-x-auto">
{`import { SyncAgentClient } from "@syncagent/js";

const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
});

const result = await agent.chat([
  { role: "user", content: "Show all active users" }
]);`}
                  </pre>
                </div>
                <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-lg">
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    🔒 Your database URL is sent directly from your app to our API at runtime — it&apos;s never stored on our servers.
                  </p>
                </div>
              </div>
            )}

            {/* Settings */}
            {tab === "settings" && (
              <div className="space-y-6">
                <h2 className="text-xl font-bold">Settings</h2>

                {project.isOwner ? (
                  <>
                    <div className="p-5 border border-[var(--border)] rounded-xl bg-[var(--card)] space-y-4">
                      <div>
                        <label className="block text-sm font-medium mb-1">Project Name</label>
                        <input value={editName} onChange={(e) => setEditName(e.target.value)}
                          className="w-full px-4 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2">Allowed Operations</label>
                        <div className="flex gap-3 flex-wrap">
                          {["read", "create", "update", "delete"].map((op) => (
                            <label key={op} className="flex items-center gap-2 text-sm cursor-pointer">
                              <input type="checkbox" checked={editOps.includes(op)} onChange={() => toggleOp(op)} className="rounded" />
                              <span className="capitalize">{op}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                      <button onClick={handleSaveSettings} disabled={actionLoading === "settings"}
                        className="px-5 py-2.5 bg-emerald-500 text-white rounded-lg text-sm font-medium hover:bg-emerald-600 disabled:opacity-50">
                        {actionLoading === "settings" ? "Saving..." : "Save Changes"}
                      </button>
                    </div>

                    {/* Collection access */}
                    <div className="p-5 border border-[var(--border)] rounded-xl bg-[var(--card)] space-y-4">
                      <h3 className="font-semibold mb-1">Collection Access</h3>
                      <p className="text-xs text-[var(--muted-foreground)] mb-3">
                        Control which collections the agent can see. Leave blank to allow all.
                        {project.knownCollections.length > 0 && (
                          <span className="ml-1">Known: <span className="font-mono text-emerald-600 text-xs">{project.knownCollections.join(", ")}</span></span>
                        )}
                      </p>
                      <div>
                        <label className="block text-sm font-medium mb-1">Allowed Collections <span className="text-[var(--muted-foreground)] font-normal text-xs">(comma-separated, blank = all)</span></label>
                        <input value={editAllowed} onChange={e => setEditAllowed(e.target.value)} placeholder="users, orders, products"
                          className="w-full px-4 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm font-mono" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-1">Blocked Collections <span className="text-[var(--muted-foreground)] font-normal text-xs">(always denied, overrides allowed)</span></label>
                        <input value={editBlocked} onChange={e => setEditBlocked(e.target.value)} placeholder="admin_logs, secrets"
                          className="w-full px-4 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm font-mono" />
                      </div>
                    </div>

                    
<div className="p-5 border border-amber-200 dark:border-amber-800 rounded-xl bg-amber-50 dark:bg-amber-900/10">
                      <h3 className="font-semibold text-amber-700 dark:text-amber-400 mb-2">Schema Cache</h3>
                      <p className="text-sm text-amber-600 dark:text-amber-400 mb-4">
                        If the AI agent is not finding your collections or returning empty results, clear the schema cache to force a fresh discovery on the next request.
                      </p>
                      <button
                        onClick={async () => {
                          setActionLoading("schema");
                          const result = await clearSchemaCache(project.id);
                          if (result.success) showError("Schema cache cleared — the agent will re-discover your database on the next request.");
                          else showError(result.error || "Failed to clear cache");
                          setActionLoading(null);
                        }}
                        disabled={actionLoading === "schema"}
                        className="px-5 py-2.5 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 disabled:opacity-50"
                      >
                        {actionLoading === "schema" ? "Clearing..." : "Clear Schema Cache"}
                      </button>
                    </div>

                    {/* Change password */}
                    <div className="p-5 border border-[var(--border)] rounded-xl bg-[var(--card)] space-y-3">
                      <h3 className="font-semibold mb-1">Change Password</h3>
                      {accountMsg && <p className="text-sm text-emerald-600">{accountMsg}</p>}
                      <input type="password" value={currentPw} onChange={e => setCurrentPw(e.target.value)} placeholder="Current password"
                        className="w-full px-4 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm" />
                      <input type="password" value={newPw} onChange={e => setNewPw(e.target.value)} placeholder="New password (min 6 chars)"
                        className="w-full px-4 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm" />
                      <input type="password" value={confirmPw} onChange={e => setConfirmPw(e.target.value)} placeholder="Confirm new password"
                        className="w-full px-4 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm" />
                      <button onClick={async () => {
                        if (newPw !== confirmPw) { showError("Passwords do not match"); return; }
                        setActionLoading("pw");
                        try {
                          const res = await fetch("/api/auth/change-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword: currentPw, newPassword: newPw }) });
                          const data = await res.json();
                          if (data.success) { setAccountMsg("Password changed successfully"); setCurrentPw(""); setNewPw(""); setConfirmPw(""); setTimeout(() => setAccountMsg(""), 4000); }
                          else showError(data.error || "Failed to change password");
                        } catch { showError("Network error"); }
                        setActionLoading(null);
                      }} disabled={actionLoading === "pw" || !currentPw || !newPw || !confirmPw}
                        className="px-5 py-2.5 bg-emerald-500 text-white rounded-lg text-sm font-medium hover:bg-emerald-600 disabled:opacity-50">
                        {actionLoading === "pw" ? "Changing..." : "Change Password"}
                      </button>
                    </div>

                    
                    {/* Delete Account */}
                    <div className="p-5 border border-orange-200 dark:border-orange-800 rounded-xl bg-orange-50 dark:bg-orange-900/10">
                      <h3 className="font-semibold text-orange-700 dark:text-orange-400 mb-2">Delete Account</h3>
                      <p className="text-sm text-orange-600 dark:text-orange-400 mb-4">Permanently delete your account and all projects. This cannot be undone.</p>
                      <input type="password" value={deletePw} onChange={e => setDeletePw(e.target.value)} placeholder="Enter your password to confirm"
                        className="w-full px-4 py-2.5 border border-orange-200 dark:border-orange-700 rounded-lg bg-[var(--background)] text-sm mb-3" />
                      <button onClick={async () => {
                        if (!confirm("Delete your account permanently? All projects and API keys will be removed.")) return;
                        setActionLoading("deleteaccount");
                        try {
                          const res = await fetch("/api/auth/delete-account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: deletePw }) });
                          const data = await res.json();
                          if (data.success) router.push("/");
                          else showError(data.error || "Failed to delete account");
                        } catch { showError("Network error"); }
                        setActionLoading(null);
                      }} disabled={actionLoading === "deleteaccount" || !deletePw}
                        className="px-5 py-2.5 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-50">
                        {actionLoading === "deleteaccount" ? "Deleting..." : "Delete My Account"}
                      </button>
                    </div>

<div className="p-5 border border-red-200 dark:border-red-800 rounded-xl bg-red-50 dark:bg-red-900/10">
                      <h3 className="font-semibold text-red-700 dark:text-red-400 mb-2">Danger Zone</h3>
                      <p className="text-sm text-red-600 dark:text-red-400 mb-4">Deleting this project will revoke all API keys and remove all team members. This cannot be undone.</p>
                      <button onClick={handleDelete} disabled={actionLoading === "delete"}
                        className="px-5 py-2.5 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50">
                        {actionLoading === "delete" ? "Deleting..." : "Delete Project"}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="p-5 border border-[var(--border)] rounded-xl bg-[var(--card)]">
                    <p className="text-sm text-[var(--muted-foreground)]">Only the project owner can modify settings.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
