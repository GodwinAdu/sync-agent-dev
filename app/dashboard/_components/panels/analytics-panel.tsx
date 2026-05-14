"use client";

import { useEffect, useState } from "react";
import { getProjectAnalytics } from "@/lib/actions/analytics.action";

interface DailyData { date: string; count: number; errors: number; avgLatency: number }
interface ErrorEntry { id: string; timestamp: string; status: number; latencyMs: number; error: string | null; toolsUsed: string[] }
interface Summary { totalRequests: number; totalErrors: number; avgLatency: number; requestsThisMonth: number; monthlyLimit: number | null; plan: string }

export function AnalyticsPanel({ projectId }: { projectId: string }) {
  const [daily, setDaily] = useState<DailyData[]>([]);
  const [errors, setErrors] = useState<ErrorEntry[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"chart" | "errors">("chart");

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
        {(["chart", "errors"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`pb-2 text-sm font-medium border-b-2 transition ${tab === t ? "border-emerald-500 text-[var(--foreground)]" : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"}`}
          >
            {t === "chart" ? "Request History" : `Errors (${errors.length})`}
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
      ) : (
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
      )}
    </div>
  );
}
