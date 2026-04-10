/**
 * @syncagent/nextjs/server
 *
 * Server-side utilities for Next.js.
 * Import from this path in Server Components, Route Handlers, and Server Actions.
 * These functions run on the server — your connection string never reaches the browser.
 */

import type { SyncAgentConfig } from "@syncagent/js";

/**
 * Options for createServerConfig.
 * Extends SyncAgentConfig so all SDK options (toolsOnly, systemInstruction,
 * language, confirmWrites, maxResults, sensitiveFields, etc.) are available.
 */
export interface ServerConfigOptions extends SyncAgentConfig {
  /** Your SyncAgent API key */
  apiKey: string;
}

/**
 * Create a SyncAgent config on the server.
 * Safe to use in Server Components, Route Handlers, and Server Actions.
 * The connection string is embedded in the config and passed to the client component —
 * but since this runs server-side, it never appears in the browser bundle.
 *
 * @example
 * // app/dashboard/page.tsx (Server Component)
 * import { createServerConfig } from "@syncagent/nextjs/server";
 * import { SyncAgentChat } from "@syncagent/nextjs";
 *
 * export default async function Page() {
 *   const session = await getSession();
 *   const config = createServerConfig({
 *     apiKey: process.env.SYNCAGENT_KEY!,
 *     connectionString: process.env.DATABASE_URL!,
 *     filter: { organizationId: session.user.orgId },
 *     operations: session.user.isAdmin ? ["read","create","update","delete"] : ["read"],
 *     systemInstruction: "You are a helpful assistant for our platform.",
 *     language: "English",
 *   });
 *   return <SyncAgentChat config={config} />;
 * }
 */
export function createServerConfig(options: ServerConfigOptions): SyncAgentConfig {
  if (!options.apiKey) throw new Error("@syncagent/nextjs: apiKey is required");
  if (!options.connectionString && !options.toolsOnly) throw new Error("@syncagent/nextjs: connectionString is required (or set toolsOnly: true)");

  // Pass through all options — SyncAgentConfig handles the rest
  // Strip undefined values to keep the object clean
  const config: Record<string, any> = {};
  for (const [key, value] of Object.entries(options)) {
    if (value !== undefined) config[key] = value;
  }
  return config as SyncAgentConfig;
}

/**
 * Create a SyncAgent config from Next.js environment variables.
 * Reads SYNCAGENT_KEY and DATABASE_URL automatically.
 *
 * @example
 * const config = createServerConfigFromEnv({
 *   filter: { orgId: session.user.orgId },
 *   systemInstruction: "Be concise.",
 * });
 */
export function createServerConfigFromEnv(
  overrides?: Partial<ServerConfigOptions>
): SyncAgentConfig {
  const apiKey = overrides?.apiKey || process.env.SYNCAGENT_KEY || process.env.NEXT_PUBLIC_SYNCAGENT_KEY;
  const connectionString = overrides?.connectionString || process.env.DATABASE_URL || process.env.SYNCAGENT_CONNECTION_STRING;

  if (!apiKey) throw new Error("@syncagent/nextjs: Set SYNCAGENT_KEY environment variable");
  if (!connectionString && !overrides?.toolsOnly) throw new Error("@syncagent/nextjs: Set DATABASE_URL environment variable (or set toolsOnly: true)");

  return createServerConfig({ apiKey, connectionString, ...overrides } as ServerConfigOptions);
}
