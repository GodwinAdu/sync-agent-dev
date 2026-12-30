"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getPusherClient } from "@/lib/realtime/pusher-client";
import type { CrawlJobStatus } from "@/lib/models/crawl-job";

// ─── Types ─────────────────────────────────────────────────────────────────

interface CrawlJobData {
  id: string;
  status: CrawlJobStatus;
  pagesDiscovered: number;
  pagesProcessed: number;
  pagesFailed: number;
  totalChunksCreated: number;
  error?: string;
  errorType?: string;
}

interface CrawlProgressViewProps {
  projectId: string;
  jobId: string;
  onCompleted?: (job: CrawlJobData) => void;
}

// ─── Status Badge Config ───────────────────────────────────────────────────

const statusConfig: Record<CrawlJobStatus, { label: string; className: string }> = {
  queued: {
    label: "Queued",
    className: "bg-slate-100 text-slate-700 dark:bg-slate-800/50 dark:text-slate-300",
  },
  crawling: {
    label: "Crawling",
    className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  },
  processing: {
    label: "Processing",
    className: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  },
  completed: {
    label: "Completed",
    className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  },
  failed: {
    label: "Failed",
    className: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  },
  "limit-reached": {
    label: "Limit Reached",
    className: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-gray-100 text-gray-700 dark:bg-gray-800/50 dark:text-gray-300",
  },
  cancelling: {
    label: "Cancelling…",
    className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  },
};

// ─── Component ─────────────────────────────────────────────────────────────

export function CrawlProgressView({ projectId, jobId, onCompleted }: CrawlProgressViewProps) {
  const [job, setJob] = useState<CrawlJobData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancelConfirm, setCancelConfirm] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const completedCalledRef = useRef(false);

  // ─── Fetch job data ────────────────────────────────────────────────────

  const fetchJob = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/crawl-jobs/${jobId}`);
      if (!res.ok) {
        setError("Failed to fetch crawl job status");
        return;
      }
      const data = await res.json();
      if (data.success && data.job) {
        setJob({
          id: data.job.id,
          status: data.job.status,
          pagesDiscovered: data.job.pagesDiscovered,
          pagesProcessed: data.job.pagesProcessed,
          pagesFailed: data.job.pagesFailed,
          totalChunksCreated: data.job.totalChunksCreated,
          error: data.job.error,
          errorType: data.job.errorType,
        });
      }
    } catch {
      setError("Network error — could not fetch crawl status");
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  // ─── Polling (every 5 seconds) ────────────────────────────────────────

  useEffect(() => {
    fetchJob();

    pollIntervalRef.current = setInterval(fetchJob, 5000);

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [fetchJob]);

  // ─── Stop polling on terminal status ───────────────────────────────────

  useEffect(() => {
    if (!job) return;

    const terminalStatuses: CrawlJobStatus[] = ["completed", "failed", "cancelled", "limit-reached"];
    if (terminalStatuses.includes(job.status)) {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }

      if (
        (job.status === "completed" || job.status === "limit-reached") &&
        !completedCalledRef.current
      ) {
        completedCalledRef.current = true;
        onCompleted?.(job);
      }
    }
  }, [job, onCompleted]);

  // ─── Pusher subscription for instant updates ───────────────────────────

  useEffect(() => {
    const pusher = getPusherClient();
    if (!pusher) return; // the progress is also fetched every few seconds
    const channelName = `private-project-${projectId}`;
    const channel = pusher.subscribe(channelName);

    channel.bind("crawl:started", (data: { jobId: string }) => {
      if (data.jobId === jobId) {
        setJob((prev) => (prev ? { ...prev, status: "crawling" } : prev));
      }
    });

    channel.bind(
      "crawl:progress",
      (data: {
        jobId: string;
        pagesDiscovered: number;
        pagesProcessed: number;
        pagesFailed: number;
      }) => {
        if (data.jobId === jobId) {
          setJob((prev) =>
            prev
              ? {
                  ...prev,
                  status: "crawling",
                  pagesDiscovered: data.pagesDiscovered,
                  pagesProcessed: data.pagesProcessed,
                  pagesFailed: data.pagesFailed,
                }
              : prev
          );
        }
      }
    );

    channel.bind(
      "crawl:completed",
      (data: { jobId: string; status: string; pagesProcessed: number; totalChunksCreated: number }) => {
        if (data.jobId === jobId) {
          setJob((prev) =>
            prev
              ? {
                  ...prev,
                  status: data.status as CrawlJobStatus,
                  pagesProcessed: data.pagesProcessed,
                  totalChunksCreated: data.totalChunksCreated,
                }
              : prev
          );
        }
      }
    );

    channel.bind("crawl:failed", (data: { jobId: string; error: string; errorType?: string }) => {
      if (data.jobId === jobId) {
        setJob((prev) =>
          prev
            ? { ...prev, status: "failed", error: data.error, errorType: data.errorType }
            : prev
        );
      }
    });

    channel.bind("crawl:cancelled", (data: { jobId: string }) => {
      if (data.jobId === jobId) {
        setJob((prev) => (prev ? { ...prev, status: "cancelled" } : prev));
        setCancelling(false);
        setCancelConfirm(false);
      }
    });

    return () => {
      channel.unbind("crawl:started");
      channel.unbind("crawl:progress");
      channel.unbind("crawl:completed");
      channel.unbind("crawl:failed");
      channel.unbind("crawl:cancelled");
      pusher.unsubscribe(channelName);
    };
  }, [projectId, jobId]);

  // ─── Cancel handler ────────────────────────────────────────────────────

  async function handleCancel() {
    setCancelling(true);
    setError("");

    try {
      const res = await fetch(`/api/v1/crawl-jobs/${jobId}/cancel`, { method: "POST" });
      if (!res.ok) {
        setError("Failed to cancel crawl job");
        setCancelling(false);
        return;
      }
      // Optimistically show "cancelling" status
      setJob((prev) => (prev ? { ...prev, status: "cancelling" } : prev));
    } catch {
      setError("Network error — could not cancel crawl");
      setCancelling(false);
    }
  }

  // ─── Render ────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">
        Loading crawl progress…
      </p>
    );
  }

  if (!job) {
    return (
      <div className="p-3 bg-red-50 border border-red-200 rounded-lg dark:bg-red-900/20 dark:border-red-800">
        <p className="text-xs text-red-700 dark:text-red-300">
          {error || "Could not load crawl job"}
        </p>
      </div>
    );
  }

  const canCancel = job.status === "queued" || job.status === "crawling";
  const badge = statusConfig[job.status];

  return (
    <div className="space-y-4">
      {/* Status badge */}
      <div className="flex items-center justify-between">
        <span className={`text-xs px-2 py-1 rounded-full font-medium ${badge.className}`}>
          {badge.label}
        </span>

        {/* Cancel button */}
        {canCancel && !cancelConfirm && (
          <button
            onClick={() => setCancelConfirm(true)}
            className="text-xs text-red-500 hover:text-red-700 font-medium"
          >
            Cancel Crawl
          </button>
        )}

        {/* Cancel confirmation */}
        {canCancel && cancelConfirm && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--muted-foreground)]">Cancel crawl?</span>
            <button
              onClick={handleCancel}
              disabled={cancelling}
              className="text-xs text-red-500 hover:text-red-700 font-medium disabled:opacity-50"
            >
              {cancelling ? "…" : "Yes"}
            </button>
            <button
              onClick={() => setCancelConfirm(false)}
              className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            >
              No
            </button>
          </div>
        )}
      </div>

      {/* Progress counters */}
      <div className="grid grid-cols-3 gap-3">
        <div className="p-3 bg-[var(--muted)] rounded-lg text-center">
          <p className="text-lg font-semibold">{job.pagesDiscovered}</p>
          <p className="text-xs text-[var(--muted-foreground)]">Discovered</p>
        </div>
        <div className="p-3 bg-[var(--muted)] rounded-lg text-center">
          <p className="text-lg font-semibold text-emerald-600 dark:text-emerald-400">
            {job.pagesProcessed}
          </p>
          <p className="text-xs text-[var(--muted-foreground)]">Processed</p>
        </div>
        <div className="p-3 bg-[var(--muted)] rounded-lg text-center">
          <p className="text-lg font-semibold text-red-600 dark:text-red-400">
            {job.pagesFailed}
          </p>
          <p className="text-xs text-[var(--muted-foreground)]">Failed</p>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg dark:bg-red-900/20 dark:border-red-800 flex items-center justify-between">
          <p className="text-xs text-red-700 dark:text-red-300">{error}</p>
          <button onClick={() => setError("")} className="text-red-500 text-xs ml-2">
            ✕
          </button>
        </div>
      )}

      {/* Job error (from server) */}
      {job.error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg dark:bg-red-900/20 dark:border-red-800">
          <p className="text-xs font-medium text-red-700 dark:text-red-300">
            {job.errorType && <span className="font-mono mr-1">[{job.errorType}]</span>}
            {job.error}
          </p>
        </div>
      )}
    </div>
  );
}
