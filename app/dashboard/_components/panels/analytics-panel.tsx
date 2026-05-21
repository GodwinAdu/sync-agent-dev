"use client";

import { useEffect, useState } from "react";
import { getProjectAnalytics } from "@/lib/actions/analytics.action";

interface DailyData { date: string; count: number; errors: number; avgLatency: number }
interface ErrorEntry { id: string; timestamp: string; status: number; latencyMs: number; error: string | null; toolsUsed: string[] }
interface Summary { totalRequests: number; totalErrors: number; avgLatency: number; requestsThisMonth: number; monthlyLimit: number | null; plan: string }

interface CustomerAnalytics {
  resolutionRate: number;
  avgResponseTime: number;
  satisfactionScore: number;
  commonTopics: { topic: string; count: number }[];
  handoffMetrics: {
    total: number;
    avgResolutionMinutes: number;
    reasons: { reason: string; count: number }[];
  };
  flaggedConversations: {
    id: string;
    title: string;
    externalUserId: string | null;
    status: string;
    channel: string;
    sentimentScore: number | null;
    lastActivity: string;
    preview: string;
  }[];
  unresolvedAlerts: {
    id: string;
    title: string;
    externalUserId: string | null;
    status: string;
    channel: string;
    lastActivity: string;
    preview: string;
  }[];
}

export function AnalyticsPanel({ projectId }: { projectId: string }) {
  const [daily, setDaily] = useState<DailyData[]>([]);
  const [errors, setErrors] = useState<ErrorEntry[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"chart" | "errors" | "customer">("chart");

  // Customer analytics state
  const [customerAnalytics, setCustomerAnalytics] = useState<CustomerAnalytics | null>(null);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [customerPeriod, setCustomerPeriod] = useState<"daily" | "weekly" | "monthly">("weekly");

  useEffect(() => {
    getProjectAnalytics(projectId).then((res) => {
      if (res.success && res.data) {
        setDaily(res.data.daily);
        setErrors(res.data.errors);
        setSummary(res.data.summary);
      }
      setLoading(false);
    });
  }, [projectId]);

  // Fetch customer analytics when tab is selected or period changes
  useEffect(() => {
    if (tab !== "customer") return;
    setCustomerLoading(true);
    const endDate = new Date().toISOString();
    const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    fetch(`/api/v1/analytics/customer?projectId=${projectId}&period=${customerPeriod}&startDate=${startDate}&endDate=${endDate}`, {
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setCustomerAnalytics(data.analytics);
        }
      })
      .catch(() => {})
      .finally(() => setCustomerLoading(false));
  }, [projectId, tab, customerPeriod]);

  if (loading) return <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">Loading analytics...</p>;
  if (!summary) return <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">No data yet.</p>;

  const maxCount = Math.max(...daily.map((d) => d.count), 1);
  const usagePct = summary.monthlyLimit ? Math.min((summary.requestsThisMonth / summary.monthlyLimit) * 100, 100) : 0;

  return (
    <div className="space-y-4">
      {/* Summary cards */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "Requests (30d)", value: summary.totalRequests.toLocaleString() },
          { label: "Errors (30d)", value: summary.totalErrors.toLocaleString() },
          { label: "Avg Latency", value: `${summary.avgLatency}ms` },
          { label: "This Month", value: summary.monthlyLimit ? `${summary.requestsThisMonth} / ${summary.monthlyLimit.toLocaleString()}` : `${summary.requestsThisMonth}` },
        ].map((c) => (
          <div key={c.label} className="p-3 bg-[var(--background)] border border-[var(--border)] rounded-lg">
            <p className="text-xs text-[var(--muted-foreground)]">{c.label}</p>
            <p className="text-lg font-semibold mt-1">{c.value}</p>
          </div>
        ))}
      </div>

      {/* Export button */}
      {daily.length > 0 && (
        <div className="flex justify-end">
          <button
            onClick={() => {
              const header = "Date,Requests,Errors,Avg Latency (ms)";
              const rows = daily.map((d) => `${d.date},${d.count},${d.errors},${d.avgLatency}`);
              const csv = [header, ...rows].join("\n");
              const blob = new Blob([csv], { type: "text/csv" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `syncagent-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] border border-[var(--border)] px-3 py-1.5 rounded-lg hover:bg-[var(--muted)] transition"
          >
            ⬇ Export CSV
          </button>
        </div>
      )}

      {/* Usage bar */}
      {summary.monthlyLimit && (
        <div>
          <div className="flex justify-between text-xs text-[var(--muted-foreground)] mb-1">
            <span>Monthly usage</span>
            <span>{Math.round(usagePct)}%</span>
          </div>
          <div className="h-2 bg-[var(--muted)] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${usagePct >= 90 ? "bg-red-500" : usagePct >= 70 ? "bg-amber-500" : "bg-emerald-500"}`}
              style={{ width: `${usagePct}%` }}
            />
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-4 border-b border-[var(--border)]">
        {(["chart", "errors", "customer"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`pb-2 text-sm font-medium border-b-2 transition ${tab === t ? "border-emerald-500 text-[var(--foreground)]" : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"}`}
          >
            {t === "chart" ? "Request History" : t === "errors" ? `Errors (${errors.length})` : "Customer Agent"}
          </button>
        ))}
      </div>

      {tab === "chart" ? (
        daily.length === 0 ? (
          <p className="text-sm text-[var(--muted-foreground)] text-center py-6">No requests in the last 30 days.</p>
        ) : (
          <div className="space-y-2">
            <div className="flex items-end gap-1 h-40 bg-gray-100 dark:bg-gray-900 rounded-lg p-3 border border-[var(--border)]">
              {daily.map((d) => {
                const barHeight = Math.max((d.count / maxCount) * 100, 2);
                return (
                  <div key={d.date} className="flex-1 flex flex-col justify-end items-center group relative h-full">
                    <div
                      className="w-full bg-emerald-500 hover:bg-emerald-600 transition-colors rounded-t"
                      style={{ height: `${barHeight}%` }}
                    />
                    {d.errors > 0 && (
                      <div
                        className="w-full bg-red-500 rounded-t absolute bottom-0"
                        style={{ height: `${Math.max((d.errors / maxCount) * 100, 2)}%` }}
                      />
                    )}
                    <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-gray-900 text-white border border-gray-700 rounded px-2 py-1 text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition z-10 shadow-lg">
                      <div className="font-semibold">{d.date}</div>
                      <div>{d.count} requests</div>
                      {d.errors > 0 && <div className="text-red-400">{d.errors} errors</div>}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-center gap-4 text-xs text-[var(--muted-foreground)]">
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 bg-emerald-500 rounded"></div>
                <span>Requests</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 bg-red-500 rounded"></div>
                <span>Errors</span>
              </div>
            </div>
          </div>
        )
      ) : tab === "errors" ? (
        errors.length === 0 ? (
          <p className="text-sm text-[var(--muted-foreground)] text-center py-6">No errors 🎉</p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {errors.map((e) => (
              <details key={e.id} className="group">
                <summary className="p-3 bg-[var(--background)] border border-[var(--border)] rounded-lg text-xs cursor-pointer hover:bg-[var(--muted)] transition list-none">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-red-500 font-bold">{e.status}</span>
                      {e.toolsUsed.length > 0 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--muted)] text-[var(--muted-foreground)]">
                          {e.toolsUsed[e.toolsUsed.length - 1]}
                        </span>
                      )}
                    </div>
                    <span className="text-[var(--muted-foreground)]">{new Date(e.timestamp).toLocaleString()}</span>
                  </div>
                  {e.error && <p className="text-[var(--muted-foreground)] truncate">{e.error}</p>}
                </summary>
                <div className="mt-1 p-3 bg-[var(--muted)] border border-[var(--border)] rounded-lg text-xs space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[var(--muted-foreground)]">Status:</span>
                      <span className="ml-1 font-mono text-red-500">{e.status}</span>
                    </div>
                    <div>
                      <span className="text-[var(--muted-foreground)]">Latency:</span>
                      <span className="ml-1">{e.latencyMs}ms</span>
                    </div>
                  </div>
                  {e.error && (
                    <div>
                      <span className="text-[var(--muted-foreground)]">Error:</span>
                      <p className="mt-1 p-2 bg-[var(--background)] rounded font-mono text-red-500 whitespace-pre-wrap break-all">{e.error}</p>
                    </div>
                  )}
                  {e.toolsUsed.length > 0 && (
                    <div>
                      <span className="text-[var(--muted-foreground)]">Tools used:</span>
                      <div className="flex gap-1 flex-wrap mt-1">
                        {e.toolsUsed.map((t, i) => (
                          <span key={i} className="px-1.5 py-0.5 rounded bg-[var(--background)] text-[var(--muted-foreground)] text-[10px]">{t}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </details>
            ))}
          </div>
        )
      ) : (
        <CustomerAgentAnalytics
          analytics={customerAnalytics}
          loading={customerLoading}
          period={customerPeriod}
          onPeriodChange={setCustomerPeriod}
        />
      )}
    </div>
  );
}

// ── Customer Agent Analytics Sub-component ──────────────────────────────────

function CustomerAgentAnalytics({
  analytics,
  loading,
  period,
  onPeriodChange,
}: {
  analytics: CustomerAnalytics | null;
  loading: boolean;
  period: "daily" | "weekly" | "monthly";
  onPeriodChange: (p: "daily" | "weekly" | "monthly") => void;
}) {
  const [subTab, setSubTab] = useState<"overview" | "topics" | "flagged" | "alerts">("overview");

  if (loading) {
    return <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">Loading customer agent analytics...</p>;
  }

  if (!analytics) {
    return <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">No customer agent data available. Enable customer agent mode to start collecting metrics.</p>;
  }

  return (
    <div className="space-y-4">
      {/* Period selector */}
      <div className="flex items-center justify-between">
        <div className="flex gap-1">
          {(["daily", "weekly", "monthly"] as const).map((p) => (
            <button
              key={p}
              onClick={() => onPeriodChange(p)}
              className={`px-3 py-1 text-xs rounded-lg transition ${period === p ? "bg-emerald-500 text-white" : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"}`}
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Key metrics cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard
          label="Resolution Rate"
          value={`${(analytics.resolutionRate * 100).toFixed(1)}%`}
          description="AI-resolved without human"
          color={analytics.resolutionRate >= 0.7 ? "emerald" : analytics.resolutionRate >= 0.4 ? "amber" : "red"}
        />
        <MetricCard
          label="Avg Response Time"
          value={formatResponseTime(analytics.avgResponseTime)}
          description="Time to first reply"
          color={analytics.avgResponseTime <= 30 ? "emerald" : analytics.avgResponseTime <= 120 ? "amber" : "red"}
        />
        <MetricCard
          label="Satisfaction"
          value={analytics.satisfactionScore > 0 ? `${analytics.satisfactionScore.toFixed(1)} / 5` : "N/A"}
          description="Post-conversation rating"
          color={analytics.satisfactionScore >= 4 ? "emerald" : analytics.satisfactionScore >= 3 ? "amber" : "red"}
        />
        <MetricCard
          label="Handoffs"
          value={analytics.handoffMetrics.total.toString()}
          description={`Avg ${analytics.handoffMetrics.avgResolutionMinutes.toFixed(0)}min resolution`}
          color="blue"
        />
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-3 border-b border-[var(--border)]">
        {([
          { key: "overview", label: "Overview" },
          { key: "topics", label: "Common Topics" },
          { key: "flagged", label: `Flagged (${analytics.flaggedConversations.length})` },
          { key: "alerts", label: `Alerts (${analytics.unresolvedAlerts.length})` },
        ] as const).map((t) => (
          <button
            key={t.key}
            onClick={() => setSubTab(t.key)}
            className={`pb-2 text-xs font-medium border-b-2 transition ${subTab === t.key ? "border-emerald-500 text-[var(--foreground)]" : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Sub-tab content */}
      {subTab === "overview" && (
        <OverviewSection analytics={analytics} />
      )}
      {subTab === "topics" && (
        <TopicsSection topics={analytics.commonTopics} />
      )}
      {subTab === "flagged" && (
        <FlaggedSection conversations={analytics.flaggedConversations} />
      )}
      {subTab === "alerts" && (
        <AlertsSection alerts={analytics.unresolvedAlerts} />
      )}
    </div>
  );
}

// ── Metric Card ─────────────────────────────────────────────────────────────

function MetricCard({ label, value, description, color }: {
  label: string;
  value: string;
  description: string;
  color: "emerald" | "amber" | "red" | "blue";
}) {
  const colorMap = {
    emerald: "text-emerald-600 dark:text-emerald-400",
    amber: "text-amber-600 dark:text-amber-400",
    red: "text-red-600 dark:text-red-400",
    blue: "text-blue-600 dark:text-blue-400",
  };

  return (
    <div className="p-3 bg-[var(--background)] border border-[var(--border)] rounded-lg">
      <p className="text-xs text-[var(--muted-foreground)]">{label}</p>
      <p className={`text-lg font-semibold mt-1 ${colorMap[color]}`}>{value}</p>
      <p className="text-[10px] text-[var(--muted-foreground)] mt-0.5">{description}</p>
    </div>
  );
}

// ── Overview Section ────────────────────────────────────────────────────────

function OverviewSection({ analytics }: { analytics: CustomerAnalytics }) {
  const { handoffMetrics } = analytics;

  return (
    <div className="space-y-4">
      {/* Handoff reason distribution */}
      {handoffMetrics.reasons.length > 0 && (
        <div>
          <p className="text-xs font-medium text-[var(--muted-foreground)] mb-2">Handoff Reasons</p>
          <div className="space-y-2">
            {handoffMetrics.reasons.map((r) => {
              const pct = handoffMetrics.total > 0 ? (r.count / handoffMetrics.total) * 100 : 0;
              return (
                <div key={r.reason} className="flex items-center gap-3">
                  <span className="text-xs text-[var(--foreground)] w-32 truncate">{r.reason}</span>
                  <div className="flex-1 h-2 bg-[var(--muted)] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-xs text-[var(--muted-foreground)] w-12 text-right">{r.count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Summary stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="p-3 bg-[var(--muted)] rounded-lg">
          <p className="text-xs text-[var(--muted-foreground)]">Total Handoffs</p>
          <p className="text-sm font-semibold mt-1">{handoffMetrics.total}</p>
        </div>
        <div className="p-3 bg-[var(--muted)] rounded-lg">
          <p className="text-xs text-[var(--muted-foreground)]">Avg Human Resolution</p>
          <p className="text-sm font-semibold mt-1">{handoffMetrics.avgResolutionMinutes.toFixed(1)} min</p>
        </div>
      </div>
    </div>
  );
}

// ── Topics Section ──────────────────────────────────────────────────────────

function TopicsSection({ topics }: { topics: { topic: string; count: number }[] }) {
  if (topics.length === 0) {
    return <p className="text-sm text-[var(--muted-foreground)] text-center py-6">No topics classified yet. Topics are generated when conversations are resolved.</p>;
  }

  const maxCount = Math.max(...topics.map((t) => t.count), 1);

  return (
    <div className="space-y-2 max-h-64 overflow-y-auto">
      {topics.map((t, i) => {
        const pct = (t.count / maxCount) * 100;
        return (
          <div key={`${t.topic}-${i}`} className="flex items-center gap-3 p-2 rounded-lg hover:bg-[var(--muted)] transition">
            <span className="text-xs font-medium text-[var(--foreground)] w-40 truncate" title={t.topic}>{t.topic}</span>
            <div className="flex-1 h-2 bg-[var(--muted)] rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-xs text-[var(--muted-foreground)] w-8 text-right">{t.count}</span>
          </div>
        );
      })}
    </div>
  );
}

// ── Flagged Conversations Section ───────────────────────────────────────────

function FlaggedSection({ conversations }: { conversations: CustomerAnalytics["flaggedConversations"] }) {
  if (conversations.length === 0) {
    return <p className="text-sm text-[var(--muted-foreground)] text-center py-6">No flagged conversations. Conversations are flagged when sentiment drops below the threshold.</p>;
  }

  return (
    <div className="space-y-2 max-h-64 overflow-y-auto">
      {conversations.map((c) => (
        <div key={c.id} className="p-3 bg-[var(--background)] border border-[var(--border)] rounded-lg">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[var(--foreground)]">{c.externalUserId || "Anonymous"}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400">
                Sentiment: {c.sentimentScore?.toFixed(2) ?? "N/A"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--muted)] text-[var(--muted-foreground)]">{c.channel}</span>
              <span className="text-[10px] text-[var(--muted-foreground)]">{formatTimeAgo(c.lastActivity)}</span>
            </div>
          </div>
          <p className="text-xs text-[var(--muted-foreground)] truncate">{c.preview || "No preview available"}</p>
          <div className="flex items-center gap-2 mt-1">
            <span className={`text-[10px] px-1.5 py-0.5 rounded ${getStatusColor(c.status)}`}>{c.status}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Unresolved Alerts Section ───────────────────────────────────────────────

function AlertsSection({ alerts }: { alerts: CustomerAnalytics["unresolvedAlerts"] }) {
  if (alerts.length === 0) {
    return <p className="text-sm text-[var(--muted-foreground)] text-center py-6">No unresolved alerts. Alerts appear when conversations remain open beyond the configured duration.</p>;
  }

  return (
    <div className="space-y-2 max-h-64 overflow-y-auto">
      {alerts.map((a) => (
        <div key={a.id} className="p-3 bg-[var(--background)] border border-amber-200 dark:border-amber-800 rounded-lg">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <span className="text-amber-500">⚠</span>
              <span className="text-xs font-medium text-[var(--foreground)]">{a.externalUserId || "Anonymous"}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--muted)] text-[var(--muted-foreground)]">{a.channel}</span>
              <span className="text-[10px] text-[var(--muted-foreground)]">{formatTimeAgo(a.lastActivity)}</span>
            </div>
          </div>
          <p className="text-xs text-[var(--muted-foreground)] truncate">{a.preview || "No preview available"}</p>
          <div className="flex items-center gap-2 mt-1">
            <span className={`text-[10px] px-1.5 py-0.5 rounded ${getStatusColor(a.status)}`}>{a.status}</span>
            <span className="text-[10px] text-amber-600 dark:text-amber-400">Unresolved</span>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function formatResponseTime(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(0)}s`;
  if (seconds < 3600) return `${(seconds / 60).toFixed(1)}m`;
  return `${(seconds / 3600).toFixed(1)}h`;
}

function formatTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function getStatusColor(status: string): string {
  switch (status) {
    case "open": return "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400";
    case "pending_handoff": return "bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400";
    case "human_assigned": return "bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400";
    case "resolved": return "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400";
    case "closed": return "bg-gray-100 dark:bg-gray-900/30 text-gray-600 dark:text-gray-400";
    default: return "bg-[var(--muted)] text-[var(--muted-foreground)]";
  }
}
