import { vi } from "vitest";

// Tests replace the global fetch to answer outgoing requests. safeFetch doesn't use
// it, so route it there. Its own tests use the real one.
vi.mock("@/lib/net/safe-fetch", async (original) => ({
  ...(await original<typeof import("@/lib/net/safe-fetch")>()),
  safeFetch: (...args: Parameters<typeof fetch>) => globalThis.fetch(...args),
}));
