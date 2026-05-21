"use client";

import { CrawlJobStatus, ICrawlPageResult } from "@/lib/models/crawl-job";

// ─── Types ─────────────────────────────────────────────────────────────────

export interface CrawlCompletionData {
  id: string;
  rootUrl: string;
  status: CrawlJobStatus;
  pagesProcessed: number;
  pagesFailed: number;
  totalChunksCreated: number;
  completedAt?: string;
  pageResults: ICrawlPageResult[];
}

interface CrawlCompletionSummaryProps {
  job: CrawlCompletionData;
  onReCrawl: (previousJobId: string) => void;
}

// ─── Component ─────────────────────────────────────────────────────────────

export function CrawlCompletionSummary({ job, onReCrawl }: CrawlCompletionSummaryProps) {
  const failedPages = job.pageResults
    .filter((r) => r.status === "failed")
    .slice(0, 50);

  const isLimitReached = job.status === "limit-reached";

  return (
    <div className="space-y-4">
      {/* Summary header */}
      <div className="p-4 border border-[var(--border)] rounded-lg bg-[var(--background)]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium">Crawl Complete</h3>
          <StatusBadge status={job.status} />
        </div>

        {/* Limit-reached indicator */}
        {isLimitReached && (
          <div className="mb-3 p-2 bg-amber-50 border border-amber-200 rounded-lg dark:bg-amber-900/20 dark:border-amber-800">
            <p className="text-xs text-amber-700 dark:text-amber-400">
              ⚠️ Page limit reached — some pages were not crawled. Increase the max pages limit or narrow the crawl scope.
            </p>
          </div>
        )}

        {/* Stats grid */}
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="Pages Crawled" value={job.pagesProcessed} />
          <StatCard label="Chunks Created" value={job.totalChunksCreated} />
        </div>

        {job.pagesFailed > 0 && (
          <div className="mt-3">
            <StatCard label="Pages Failed" value={job.pagesFailed} variant="error" />
          </div>
        )}

        {/* Completed timestamp */}
        {job.completedAt && (
          <p className="text-xs text-[var(--muted-foreground)] mt-3">
            Completed {formatDate(job.completedAt)}
          </p>
        )}

        {/* Re-crawl button */}
        <div className="mt-4">
          <button
            onClick={() => onReCrawl(job.id)}
            className="px-4 py-2 bg-emerald-500 text-white rounded-lg text-xs font-medium hover:bg-emerald-600 transition"
          >
            🔄 Re-crawl Site
          </button>
        </div>
      </div>

      {/* Failed pages list */}
      {failedPages.length > 0 && (
        <div className="p-4 border border-[var(--border)] rounded-lg bg-[var(--background)]">
          <h4 className="text-xs font-medium mb-2">
            Failed Pages ({failedPages.length}{job.pagesFailed > 50 ? " of " + job.pagesFailed : ""})
          </h4>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {failedPages.map((page, idx) => (
              <div
                key={idx}
                className="p-2 bg-red-50 border border-red-200 rounded text-xs dark:bg-red-900/10 dark:border-red-800"
              >
                <p className="text-red-700 dark:text-red-300 font-medium truncate" title={page.url}>
                  {page.url}
                </p>
                {page.error && (
                  <p className="text-red-600 dark:text-red-400 mt-0.5">
                    {page.errorType && <span className="font-medium">{page.errorType}: </span>}
                    {page.error}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Sub-components ────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  variant = "default",
}: {
  label: string;
  value: number;
  variant?: "default" | "error";
}) {
  const styles =
    variant === "error"
      ? "bg-red-50 border-red-200 dark:bg-red-900/10 dark:border-red-800"
      : "bg-[var(--muted)] border-[var(--border)]";

  const valueColor =
    variant === "error"
      ? "text-red-700 dark:text-red-300"
      : "text-[var(--foreground)]";

  return (
    <div className={`p-3 border rounded-lg ${styles}`}>
      <p className="text-xs text-[var(--muted-foreground)]">{label}</p>
      <p className={`text-lg font-semibold ${valueColor}`}>{value.toLocaleString()}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: CrawlJobStatus }) {
  const styles: Record<string, string> = {
    completed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    "limit-reached": "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    failed: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    cancelled: "bg-gray-100 text-gray-600 dark:bg-gray-800/30 dark:text-gray-400",
  };

  const labels: Record<string, string> = {
    completed: "Completed",
    "limit-reached": "Limit Reached",
    failed: "Failed",
    cancelled: "Cancelled",
  };

  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${styles[status] || styles.completed}`}>
      {labels[status] || status}
    </span>
  );
}

// ─── Helpers ───────────────────────────────────────────────────────────────

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
