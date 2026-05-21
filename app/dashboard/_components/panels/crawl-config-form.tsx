"use client";

import { useState } from "react";

interface CrawlConfigFormProps {
  projectId: string;
  onCrawlStarted: (jobId: string) => void;
}

interface FieldErrors {
  rootUrl?: string;
  maxPages?: string;
  maxDepth?: string;
}

/**
 * CrawlConfigForm — "Site Crawl" upload type form for the Knowledge Base panel.
 *
 * Renders input fields for Root URL, Max Pages, and Max Depth with client-side
 * validation and inline error messages. On submit, POSTs to /api/v1/crawl-jobs
 * and calls onCrawlStarted with the new job ID.
 *
 * Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 10.1, 10.2, 10.3, 10.4, 10.5
 */
export function CrawlConfigForm({ projectId, onCrawlStarted }: CrawlConfigFormProps) {
  const [rootUrl, setRootUrl] = useState("");
  const [maxPages, setMaxPages] = useState("50");
  const [maxDepth, setMaxDepth] = useState("3");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  /**
   * Validate the Root URL field.
   * Must be HTTPS, well-formed, valid hostname, max 2048 chars.
   */
  function validateRootUrl(value: string): string | undefined {
    if (!value.trim()) {
      return "Root URL is required";
    }
    if (value.length > 2048) {
      return "Root URL must not exceed 2048 characters";
    }
    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      return "URL is malformed";
    }
    if (parsed.protocol !== "https:") {
      return "Root URL must use HTTPS protocol";
    }
    // Validate hostname has at least one dot and valid labels
    const labels = parsed.hostname.split(".");
    if (labels.length < 2) {
      return "Root URL must contain a valid hostname";
    }
    for (const label of labels) {
      if (label.length === 0 || label.length > 63) {
        return "Root URL must contain a valid hostname";
      }
      if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/i.test(label)) {
        return "Root URL must contain a valid hostname";
      }
    }
    const tld = labels[labels.length - 1];
    if (/^\d+$/.test(tld)) {
      return "Root URL must contain a valid hostname";
    }
    return undefined;
  }

  /**
   * Validate the Max Pages field.
   * Must be a whole number between 1 and 200 inclusive.
   */
  function validateMaxPages(value: string): string | undefined {
    if (!value.trim()) {
      return "Max Pages is required";
    }
    const num = Number(value);
    if (!Number.isInteger(num)) {
      return "Max Pages must be a whole number";
    }
    if (num < 1 || num > 200) {
      return "Max Pages must be between 1 and 200";
    }
    return undefined;
  }

  /**
   * Validate the Max Depth field.
   * Must be a whole number between 1 and 5 inclusive.
   */
  function validateMaxDepth(value: string): string | undefined {
    if (!value.trim()) {
      return "Max Depth is required";
    }
    const num = Number(value);
    if (!Number.isInteger(num)) {
      return "Max Depth must be a whole number";
    }
    if (num < 1 || num > 5) {
      return "Max Depth must be between 1 and 5";
    }
    return undefined;
  }

  /**
   * Validate all fields and return whether the form is valid.
   */
  function validateAll(): boolean {
    const errors: FieldErrors = {
      rootUrl: validateRootUrl(rootUrl),
      maxPages: validateMaxPages(maxPages),
      maxDepth: validateMaxDepth(maxDepth),
    };
    setFieldErrors(errors);
    return !errors.rootUrl && !errors.maxPages && !errors.maxDepth;
  }

  /**
   * Determine if the submit button should be disabled.
   */
  function isSubmitDisabled(): boolean {
    if (submitting) return true;
    if (!rootUrl.trim() || !maxPages.trim() || !maxDepth.trim()) return true;
    // Check current validation state without updating errors (for real-time disable)
    if (validateRootUrl(rootUrl)) return true;
    if (validateMaxPages(maxPages)) return true;
    if (validateMaxDepth(maxDepth)) return true;
    return false;
  }

  /**
   * Handle field blur — validate the specific field and show inline error.
   */
  function handleBlur(field: keyof FieldErrors) {
    let error: string | undefined;
    switch (field) {
      case "rootUrl":
        error = validateRootUrl(rootUrl);
        break;
      case "maxPages":
        error = validateMaxPages(maxPages);
        break;
      case "maxDepth":
        error = validateMaxDepth(maxDepth);
        break;
    }
    setFieldErrors((prev) => ({ ...prev, [field]: error }));
  }

  /**
   * Handle form submission — validate, POST to API, navigate to progress view.
   */
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError("");

    if (!validateAll()) return;

    setSubmitting(true);

    try {
      const res = await fetch("/api/v1/crawl-jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          rootUrl: rootUrl.trim(),
          maxPages: Number(maxPages),
          maxDepth: Number(maxDepth),
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setSubmitError(data.error || "Failed to start crawl job");
        setSubmitting(false);
        return;
      }

      onCrawlStarted(data.job.id);
    } catch {
      setSubmitError("Network error — could not start crawl job");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {/* Submit error banner */}
      {submitError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg dark:bg-red-900/20 dark:border-red-800 flex items-center justify-between">
          <p className="text-xs text-red-700 dark:text-red-300">{submitError}</p>
          <button
            type="button"
            onClick={() => setSubmitError("")}
            className="text-red-500 text-xs ml-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Root URL */}
      <div>
        <label htmlFor="crawl-root-url" className="block text-xs font-medium text-[var(--foreground)] mb-1">
          Root URL
        </label>
        <input
          id="crawl-root-url"
          type="text"
          value={rootUrl}
          onChange={(e) => {
            setRootUrl(e.target.value);
            if (fieldErrors.rootUrl) {
              setFieldErrors((prev) => ({ ...prev, rootUrl: validateRootUrl(e.target.value) }));
            }
          }}
          onBlur={() => handleBlur("rootUrl")}
          placeholder="https://docs.example.com"
          maxLength={2048}
          className={`w-full px-3 py-2 border rounded-lg bg-[var(--background)] text-sm ${
            fieldErrors.rootUrl
              ? "border-red-400 dark:border-red-600"
              : "border-[var(--border)]"
          }`}
        />
        {fieldErrors.rootUrl && (
          <p className="text-xs text-red-600 dark:text-red-400 mt-1">{fieldErrors.rootUrl}</p>
        )}
      </div>

      {/* Max Pages and Max Depth side by side */}
      <div className="grid grid-cols-2 gap-3">
        {/* Max Pages */}
        <div>
          <label htmlFor="crawl-max-pages" className="block text-xs font-medium text-[var(--foreground)] mb-1">
            Max Pages
          </label>
          <input
            id="crawl-max-pages"
            type="number"
            value={maxPages}
            onChange={(e) => {
              setMaxPages(e.target.value);
              if (fieldErrors.maxPages) {
                setFieldErrors((prev) => ({ ...prev, maxPages: validateMaxPages(e.target.value) }));
              }
            }}
            onBlur={() => handleBlur("maxPages")}
            min={1}
            max={200}
            step={1}
            className={`w-full px-3 py-2 border rounded-lg bg-[var(--background)] text-sm ${
              fieldErrors.maxPages
                ? "border-red-400 dark:border-red-600"
                : "border-[var(--border)]"
            }`}
          />
          {fieldErrors.maxPages && (
            <p className="text-xs text-red-600 dark:text-red-400 mt-1">{fieldErrors.maxPages}</p>
          )}
        </div>

        {/* Max Depth */}
        <div>
          <label htmlFor="crawl-max-depth" className="block text-xs font-medium text-[var(--foreground)] mb-1">
            Max Depth
          </label>
          <input
            id="crawl-max-depth"
            type="number"
            value={maxDepth}
            onChange={(e) => {
              setMaxDepth(e.target.value);
              if (fieldErrors.maxDepth) {
                setFieldErrors((prev) => ({ ...prev, maxDepth: validateMaxDepth(e.target.value) }));
              }
            }}
            onBlur={() => handleBlur("maxDepth")}
            min={1}
            max={5}
            step={1}
            className={`w-full px-3 py-2 border rounded-lg bg-[var(--background)] text-sm ${
              fieldErrors.maxDepth
                ? "border-red-400 dark:border-red-600"
                : "border-[var(--border)]"
            }`}
          />
          {fieldErrors.maxDepth && (
            <p className="text-xs text-red-600 dark:text-red-400 mt-1">{fieldErrors.maxDepth}</p>
          )}
        </div>
      </div>

      {/* Help text */}
      <p className="text-xs text-[var(--muted-foreground)]">
        Crawls all pages within the same domain and path prefix. Max 200 pages, depth 1–5.
      </p>

      {/* Submit button */}
      <button
        type="submit"
        disabled={isSubmitDisabled()}
        className="px-4 py-2 bg-emerald-500 text-white rounded-lg text-xs font-medium hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {submitting ? "Starting Crawl..." : "Start Site Crawl"}
      </button>
    </form>
  );
}
