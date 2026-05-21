"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getKnowledgeBaseDocuments,
  uploadDocument,
  deleteKnowledgeBaseDocument,
  KBDocumentEntry,
} from "@/lib/actions/knowledge-base.action";
import { CrawlConfigForm } from "./crawl-config-form";
import { CrawlProgressView } from "./crawl-progress-view";
import { CrawlCompletionSummary, CrawlCompletionData } from "./crawl-completion-summary";

// ─── Types ─────────────────────────────────────────────────────────────────

type UploadType = "pdf" | "markdown" | "url" | "site-crawl";

interface CrawlJobSummary {
  id: string;
  rootUrl: string;
  status: string;
  pagesProcessed: number;
  pagesFailed: number;
  totalChunksCreated: number;
  createdAt: string;
  completedAt?: string;
  pageResults?: any[];
}

// ─── Component ─────────────────────────────────────────────────────────────

export function KnowledgeBasePanel({ projectId }: { projectId: string }) {
  const [documents, setDocuments] = useState<KBDocumentEntry[]>([]);
  const [totalChunks, setTotalChunks] = useState(0);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  // Upload form state
  const [uploadType, setUploadType] = useState<UploadType>("pdf");
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadUrl, setUploadUrl] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  // Crawl state
  const [activeCrawlJobId, setActiveCrawlJobId] = useState<string | null>(null);
  const [completedCrawlJob, setCompletedCrawlJob] = useState<CrawlCompletionData | null>(null);
  const [crawlJobs, setCrawlJobs] = useState<CrawlJobSummary[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getKnowledgeBaseDocuments(projectId).then((res) => {
      if (res.success) {
        setDocuments(res.documents || []);
        setTotalChunks(res.totalChunks || 0);
      }
      setLoading(false);
    });
  }, [projectId]);

  // Fetch recent crawl jobs for this project
  useEffect(() => {
    async function fetchCrawlJobs() {
      try {
        const res = await fetch(`/api/v1/crawl-jobs?projectId=${projectId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.jobs) {
            setCrawlJobs(data.jobs);
            // If there's an active job (queued/crawling/processing/cancelling), show progress
            const activeJob = data.jobs.find((j: CrawlJobSummary) =>
              ["queued", "crawling", "processing", "cancelling"].includes(j.status)
            );
            if (activeJob) {
              setActiveCrawlJobId(activeJob.id);
            }
          }
        }
      } catch {
        // Silently fail — crawl jobs are supplementary
      }
    }
    fetchCrawlJobs();
  }, [projectId]);

  function resetUploadForm() {
    setUploadType("pdf");
    setUploadTitle("");
    setUploadUrl("");
    setUploadFile(null);
    setError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleFileSelect(file: File) {
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext === "pdf") {
      setUploadType("pdf");
    } else if (ext === "md" || ext === "markdown" || ext === "txt") {
      setUploadType("markdown");
    } else {
      setError("Unsupported file type. Please upload a PDF or Markdown file.");
      return;
    }
    setUploadFile(file);
    if (!uploadTitle) {
      setUploadTitle(file.name.replace(/\.[^/.]+$/, ""));
    }
  }

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
      setShowUpload(true);
    }
  }, [uploadTitle]);

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadTitle.trim()) {
      setError("Please provide a document title");
      return;
    }

    if (uploadType === "url" && !uploadUrl.trim()) {
      setError("Please provide a URL");
      return;
    }

    if ((uploadType === "pdf" || uploadType === "markdown") && !uploadFile) {
      setError("Please select a file");
      return;
    }

    setUploading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.set("type", uploadType);
      formData.set("title", uploadTitle.trim());

      if (uploadType === "url") {
        formData.set("url", uploadUrl.trim());
      } else {
        formData.set("file", uploadFile!);
      }

      const res = await uploadDocument(projectId, formData);
      if (res.success && res.document) {
        setDocuments((prev) => [res.document!, ...prev]);
        setTotalChunks((prev) => prev + (res.document!.chunkCount || 0));
        resetUploadForm();
        setShowUpload(false);
      } else {
        setError(res.error || "Upload failed");
      }
    } catch {
      setError("Network error — could not upload document");
    }
    setUploading(false);
  }

  async function handleDelete(documentId: string) {
    setDeleting(documentId);
    try {
      const res = await deleteKnowledgeBaseDocument(projectId, documentId);
      if (res.success) {
        const removed = documents.find((d) => d.id === documentId);
        setDocuments((prev) => prev.filter((d) => d.id !== documentId));
        if (removed) setTotalChunks((prev) => Math.max(0, prev - removed.chunkCount));
      } else {
        setError(res.error || "Failed to delete document");
      }
    } catch {
      setError("Network error");
    }
    setDeleting(null);
    setDeleteConfirm(null);
  }

  // ─── Crawl handlers ─────────────────────────────────────────────────────

  function handleCrawlStarted(jobId: string) {
    setActiveCrawlJobId(jobId);
    setCompletedCrawlJob(null);
    setShowUpload(false);
  }

  function handleCrawlCompleted(job: { id: string; status: any; pagesProcessed: number; pagesFailed: number; totalChunksCreated: number }) {
    setActiveCrawlJobId(null);
    // Fetch full job details for the completion summary
    fetchCompletedJob(job.id);
    // Refresh documents list to show newly crawled documents
    refreshDocuments();
  }

  async function fetchCompletedJob(jobId: string) {
    try {
      const res = await fetch(`/api/v1/crawl-jobs/${jobId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.job) {
          setCompletedCrawlJob({
            id: data.job.id,
            rootUrl: data.job.rootUrl,
            status: data.job.status,
            pagesProcessed: data.job.pagesProcessed,
            pagesFailed: data.job.pagesFailed,
            totalChunksCreated: data.job.totalChunksCreated,
            completedAt: data.job.completedAt,
            pageResults: data.job.pageResults || [],
          });
        }
      }
    } catch {
      // Silently fail
    }
  }

  async function refreshDocuments() {
    const res = await getKnowledgeBaseDocuments(projectId);
    if (res.success) {
      setDocuments(res.documents || []);
      setTotalChunks(res.totalChunks || 0);
    }
  }

  function handleReCrawl(previousJobId: string) {
    // Show the crawl config form pre-filled for re-crawl
    setCompletedCrawlJob(null);
    setShowUpload(true);
    setUploadType("site-crawl");
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────

  function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  const statusColors: Record<string, string> = {
    ready: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    processing: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    error: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  };

  const typeIcons: Record<string, string> = {
    pdf: "📄",
    url: "🔗",
    markdown: "📝",
    "site-crawl": "🕷️",
  };

  // ─── Group documents by crawlJobId ───────────────────────────────────────

  function groupDocuments(docs: KBDocumentEntry[]) {
    const crawlGroups: Record<string, KBDocumentEntry[]> = {};
    const ungrouped: KBDocumentEntry[] = [];

    for (const doc of docs) {
      if (doc.crawlJobId) {
        if (!crawlGroups[doc.crawlJobId]) {
          crawlGroups[doc.crawlJobId] = [];
        }
        crawlGroups[doc.crawlJobId].push(doc);
      } else {
        ungrouped.push(doc);
      }
    }

    return { crawlGroups, ungrouped };
  }

  // ─── Render ──────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">
        Loading knowledge base...
      </p>
    );
  }

  const { crawlGroups, ungrouped } = groupDocuments(documents);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="text-xs text-[var(--muted-foreground)]">
          {documents.length} document{documents.length !== 1 ? "s" : ""} · {totalChunks} chunk{totalChunks !== 1 ? "s" : ""} indexed
        </div>
        <button
          onClick={() => { setShowUpload(!showUpload); if (showUpload) resetUploadForm(); }}
          className="text-xs text-emerald-600 hover:underline font-medium"
        >
          {showUpload ? "Cancel" : "+ Add Document"}
        </button>
      </div>

      {/* Error banner */}
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg dark:bg-red-900/20 dark:border-red-800 flex items-center justify-between">
          <p className="text-xs text-red-700 dark:text-red-300">{error}</p>
          <button onClick={() => setError("")} className="text-red-500 text-xs ml-2">✕</button>
        </div>
      )}

      {/* Active crawl progress view */}
      {activeCrawlJobId && (
        <div className="p-4 border border-[var(--border)] rounded-lg bg-[var(--background)]">
          <h3 className="text-xs font-medium mb-3 flex items-center gap-1.5">
            🕷️ Site Crawl in Progress
          </h3>
          <CrawlProgressView
            projectId={projectId}
            jobId={activeCrawlJobId}
            onCompleted={handleCrawlCompleted}
          />
        </div>
      )}

      {/* Completed crawl summary */}
      {completedCrawlJob && !activeCrawlJobId && (
        <CrawlCompletionSummary
          job={completedCrawlJob}
          onReCrawl={handleReCrawl}
        />
      )}

      {/* Upload form */}
      {showUpload && (
        <div className="space-y-3 p-4 border border-[var(--border)] rounded-lg bg-[var(--background)]">
          {/* Type selector */}
          <div className="flex gap-2 flex-wrap">
            {(["pdf", "markdown", "url", "site-crawl"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setUploadType(t);
                  setUploadFile(null);
                  setUploadUrl("");
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  uploadType === t
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
                    : "bg-[var(--muted)] text-[var(--muted-foreground)] border border-transparent hover:border-[var(--border)]"
                }`}
              >
                {typeIcons[t]} {t === "pdf" ? "PDF" : t === "markdown" ? "Markdown" : t === "url" ? "URL" : "Site Crawl"}
              </button>
            ))}
          </div>

          {/* Site Crawl form */}
          {uploadType === "site-crawl" && (
            <CrawlConfigForm
              projectId={projectId}
              onCrawlStarted={handleCrawlStarted}
            />
          )}

          {/* Standard upload form (PDF, Markdown, URL) */}
          {uploadType !== "site-crawl" && (
            <form onSubmit={handleUpload} className="space-y-3">
              {/* Title */}
              <input
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Document title"
                className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
              />

              {/* File drop zone (PDF / Markdown) */}
              {uploadType !== "url" && (
                <div
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition ${
                    dragOver
                      ? "border-emerald-500 bg-emerald-500/5"
                      : "border-[var(--border)] hover:border-emerald-500/50"
                  }`}
                >
                  {uploadFile ? (
                    <div className="flex items-center justify-center gap-2">
                      <span className="text-sm">{typeIcons[uploadType]}</span>
                      <span className="text-sm font-medium">{uploadFile.name}</span>
                      <span className="text-xs text-[var(--muted-foreground)]">({formatBytes(uploadFile.size)})</span>
                    </div>
                  ) : (
                    <div>
                      <p className="text-sm text-[var(--muted-foreground)]">
                        Drop a {uploadType === "pdf" ? "PDF" : "Markdown"} file here or click to browse
                      </p>
                      <p className="text-xs text-[var(--muted-foreground)] mt-1">
                        Max {uploadType === "pdf" ? "50 MB" : "10 MB"}
                      </p>
                    </div>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={uploadType === "pdf" ? ".pdf" : ".md,.markdown,.txt"}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileSelect(file);
                    }}
                    className="hidden"
                  />
                </div>
              )}

              {/* URL input */}
              {uploadType === "url" && (
                <input
                  type="url"
                  value={uploadUrl}
                  onChange={(e) => setUploadUrl(e.target.value)}
                  placeholder="https://docs.example.com/page"
                  className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
                />
              )}

              {/* Size limits info */}
              <p className="text-xs text-[var(--muted-foreground)]">
                Supported formats: PDF (text-based, max 50 MB), Markdown (max 10 MB), URL (single page crawl)
              </p>

              {/* Submit */}
              <button
                type="submit"
                disabled={uploading}
                className="px-4 py-2 bg-emerald-500 text-white rounded-lg text-xs font-medium hover:bg-emerald-600 disabled:opacity-50"
              >
                {uploading ? "Uploading..." : "Upload Document"}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Drag-and-drop zone when upload form is hidden */}
      {!showUpload && documents.length > 0 && (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`border-2 border-dashed rounded-lg p-3 text-center transition ${
            dragOver
              ? "border-emerald-500 bg-emerald-500/5"
              : "border-transparent"
          }`}
        >
          {dragOver && (
            <p className="text-xs text-emerald-600 font-medium">Drop file to upload</p>
          )}
        </div>
      )}

      {/* Document list */}
      {documents.length === 0 && !activeCrawlJobId ? (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`text-center py-10 border-2 border-dashed rounded-lg transition ${
            dragOver
              ? "border-emerald-500 bg-emerald-500/5"
              : "border-[var(--border)]"
          }`}
        >
          <p className="text-2xl mb-2">📚</p>
          <p className="text-sm text-[var(--muted-foreground)]">No documents yet</p>
          <p className="text-xs text-[var(--muted-foreground)] mt-1">
            Upload PDFs, Markdown files, add URLs, or crawl a site to build your knowledge base
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Crawl job groups */}
          {Object.entries(crawlGroups).map(([crawlJobId, docs]) => (
            <CrawlDocumentGroup
              key={crawlJobId}
              crawlJobId={crawlJobId}
              documents={docs}
              crawlJobs={crawlJobs}
              onDelete={(docId) => setDeleteConfirm(docId)}
              deleteConfirm={deleteConfirm}
              deleting={deleting}
              handleDelete={handleDelete}
              setDeleteConfirm={setDeleteConfirm}
              formatBytes={formatBytes}
              formatDate={formatDate}
              statusColors={statusColors}
              typeIcons={typeIcons}
            />
          ))}

          {/* Ungrouped documents */}
          {ungrouped.map((doc) => (
            <DocumentRow
              key={doc.id}
              doc={doc}
              deleteConfirm={deleteConfirm}
              deleting={deleting}
              handleDelete={handleDelete}
              setDeleteConfirm={setDeleteConfirm}
              formatBytes={formatBytes}
              formatDate={formatDate}
              statusColors={statusColors}
              typeIcons={typeIcons}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Crawl Document Group ──────────────────────────────────────────────────

function CrawlDocumentGroup({
  crawlJobId,
  documents,
  crawlJobs,
  onDelete,
  deleteConfirm,
  deleting,
  handleDelete,
  setDeleteConfirm,
  formatBytes,
  formatDate,
  statusColors,
  typeIcons,
}: {
  crawlJobId: string;
  documents: KBDocumentEntry[];
  crawlJobs: CrawlJobSummary[];
  onDelete: (docId: string) => void;
  deleteConfirm: string | null;
  deleting: string | null;
  handleDelete: (docId: string) => void;
  setDeleteConfirm: (id: string | null) => void;
  formatBytes: (bytes: number) => string;
  formatDate: (dateStr: string) => string;
  statusColors: Record<string, string>;
  typeIcons: Record<string, string>;
}) {
  const [expanded, setExpanded] = useState(false);
  const job = crawlJobs.find((j) => j.id === crawlJobId);
  const rootUrl = job?.rootUrl || documents[0]?.sourceUrl || "Site Crawl";

  // Show a short domain label
  let domainLabel = "Site Crawl";
  try {
    const url = new URL(rootUrl);
    domainLabel = url.hostname + (url.pathname !== "/" ? url.pathname : "");
  } catch {
    domainLabel = rootUrl;
  }

  return (
    <div className="border border-[var(--border)] rounded-lg overflow-hidden">
      {/* Group header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full p-3 flex items-center justify-between bg-[var(--muted)] hover:bg-[var(--muted)]/80 transition text-left"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-base shrink-0">🕷️</span>
          <span className="text-sm font-medium truncate">{domainLabel}</span>
          <span className="text-xs text-[var(--muted-foreground)] shrink-0">
            {documents.length} page{documents.length !== 1 ? "s" : ""}
          </span>
        </div>
        <span className="text-xs text-[var(--muted-foreground)]">
          {expanded ? "▼" : "▶"}
        </span>
      </button>

      {/* Expanded document list */}
      {expanded && (
        <div className="divide-y divide-[var(--border)]">
          {documents.map((doc) => (
            <DocumentRow
              key={doc.id}
              doc={doc}
              deleteConfirm={deleteConfirm}
              deleting={deleting}
              handleDelete={handleDelete}
              setDeleteConfirm={setDeleteConfirm}
              formatBytes={formatBytes}
              formatDate={formatDate}
              statusColors={statusColors}
              typeIcons={typeIcons}
              compact
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Document Row ──────────────────────────────────────────────────────────

function DocumentRow({
  doc,
  deleteConfirm,
  deleting,
  handleDelete,
  setDeleteConfirm,
  formatBytes,
  formatDate,
  statusColors,
  typeIcons,
  compact = false,
}: {
  doc: KBDocumentEntry;
  deleteConfirm: string | null;
  deleting: string | null;
  handleDelete: (docId: string) => void;
  setDeleteConfirm: (id: string | null) => void;
  formatBytes: (bytes: number) => string;
  formatDate: (dateStr: string) => string;
  statusColors: Record<string, string>;
  typeIcons: Record<string, string>;
  compact?: boolean;
}) {
  return (
    <div className={`${compact ? "px-3 py-2" : "p-3 bg-[var(--background)] border border-[var(--border)] rounded-lg"} text-sm`}>
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-base shrink-0">{typeIcons[doc.type] || "📄"}</span>
          <span className="font-medium truncate">{doc.title}</span>
          <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium shrink-0 ${statusColors[doc.status]}`}>
            {doc.status}
          </span>
        </div>
        <div className="flex gap-2 shrink-0">
          {deleteConfirm === doc.id ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--muted-foreground)]">Delete?</span>
              <button
                onClick={() => handleDelete(doc.id)}
                disabled={deleting === doc.id}
                className="text-xs text-red-500 hover:text-red-700 font-medium disabled:opacity-50"
              >
                {deleting === doc.id ? "..." : "Yes"}
              </button>
              <button
                onClick={() => setDeleteConfirm(null)}
                className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                No
              </button>
            </div>
          ) : (
            <button
              onClick={() => setDeleteConfirm(doc.id)}
              className="text-xs text-red-500 hover:text-red-700"
            >
              Delete
            </button>
          )}
        </div>
      </div>

      {/* Document details */}
      <div className="flex items-center gap-3 text-xs text-[var(--muted-foreground)]">
        <span>{doc.chunkCount} chunk{doc.chunkCount !== 1 ? "s" : ""}</span>
        <span>{formatBytes(doc.sizeBytes)}</span>
        <span>{formatDate(doc.uploadedAt)}</span>
        {doc.sourceUrl && (
          <a
            href={doc.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-emerald-600 hover:underline truncate max-w-[200px]"
          >
            {doc.sourceUrl}
          </a>
        )}
      </div>

      {/* Error message for failed documents */}
      {doc.status === "error" && doc.error && (
        <div className="mt-2 p-2 bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800 rounded text-xs text-red-700 dark:text-red-300">
          {doc.error}
        </div>
      )}
    </div>
  );
}
