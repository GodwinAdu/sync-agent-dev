/**
 * Auto-detect page context from window.location.
 * Works in any browser environment: React, Vue, Angular, Next.js, vanilla JS.
 * Returns empty object on the server (SSR-safe).
 *
 * Detects:
 * - currentPage: last meaningful path segment (e.g. "orders")
 * - currentPath: full pathname (e.g. "/dashboard/orders/ord_123")
 * - currentRecordId: if the last segment looks like an ID
 * - param_*: useful query params (tab, view, status, filter, category, type, q, search, sort, page)
 */
export function detectPageContext(): Record<string, any> {
  if (typeof window === "undefined") return {};
  const loc = window.location;
  const path = loc.pathname;

  const segments = path.split("/").filter(Boolean);
  const last = segments.length > 0 ? segments[segments.length - 1] : "home";

  // Check if last segment looks like an ID (MongoDB ObjectId, UUID, or numeric)
  const isId = /^[0-9a-f]{24}$|^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$|^\d+$/.test(last);
  const pageName = isId && segments.length > 1 ? segments[segments.length - 2] : last;
  const recordId = isId ? last : undefined;

  const ctx: Record<string, any> = {
    currentPage: pageName,
    currentPath: path,
  };
  if (recordId) ctx.currentRecordId = recordId;

  // Extract useful query params
  const params = new URLSearchParams(loc.search);
  const useful = ["tab", "view", "status", "filter", "category", "type", "q", "search", "sort", "page"];
  for (const key of useful) {
    const val = params.get(key);
    if (val) ctx[`param_${key}`] = val;
  }

  // Include hash if present (e.g. #settings)
  if (loc.hash && loc.hash.length > 1) {
    ctx.currentSection = loc.hash.slice(1);
  }

  return ctx;
}
