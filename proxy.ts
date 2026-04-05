import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Pages anyone can access without being logged in
const PUBLIC_PAGES = [
  "/",
  "/pricing",
  "/docs",
  "/contact",
  "/privacy",
  "/terms",
  "/changelog"
];

// Auth pages that should stay accessible even when logged in
const ALWAYS_ACCESSIBLE_AUTH = [
  "/auth/forgot-password",
  "/auth/reset-password",
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("sa_token")?.value;

  // ── CORS for public SDK API routes ──────────────────────────────────────
  if (pathname.startsWith("/api/v1/")) {
    if (request.method === "OPTIONS") {
      return new NextResponse(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
          "Access-Control-Max-Age": "86400",
        },
      });
    }
    const response = NextResponse.next();
    response.headers.set("Access-Control-Allow-Origin", "*");
    response.headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    response.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    return response;
  }

  // ── Protect dashboard — redirect to login if not authenticated ───────────
  if (pathname.startsWith("/dashboard")) {
    if (!token) {
      return NextResponse.redirect(new URL("/auth/login", request.url));
    }
    return NextResponse.next();
  }

  // ── Auth pages — redirect logged-in users to dashboard ──────────────────
  // except forgot-password and reset-password which are always accessible
  if (pathname.startsWith("/auth/")) {
    const alwaysOpen = ALWAYS_ACCESSIBLE_AUTH.some((p) => pathname.startsWith(p));
    if (!alwaysOpen && token) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    return NextResponse.next();
  }

  // ── Public pages — always allow ──────────────────────────────────────────
  const isPublic = PUBLIC_PAGES.some((p) => pathname === p || pathname.startsWith(p + "/"));
  if (isPublic) {
    return NextResponse.next();
  }

  // ── Public API routes — billing webhook, contact, auth endpoints ─────────
  if (
    pathname.startsWith("/api/auth/") ||
    pathname.startsWith("/api/billing/callback") ||
    pathname.startsWith("/api/billing/webhook") ||
    pathname.startsWith("/api/contact")
  ) {
    return NextResponse.next();
  }

  // ── Everything else — require auth ───────────────────────────────────────
  if (!token) {
    return NextResponse.redirect(new URL("/auth/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico, sitemap.xml, robots.txt
     * - public folder assets
     */
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)",
  ],
};
