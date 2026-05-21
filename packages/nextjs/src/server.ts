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

/**
 * Create a SyncAgent config for customer agent mode on the server.
 * Convenience wrapper that sets customerMode: true and validates externalUserId.
 *
 * @example
 * // app/support/page.tsx (Server Component)
 * import { createCustomerServerConfig } from "@syncagent/nextjs/server";
 * import { useCustomerChat } from "@syncagent/nextjs";
 *
 * export default async function SupportPage() {
 *   const session = await getSession();
 *   const config = createCustomerServerConfig({
 *     apiKey: process.env.SYNCAGENT_KEY!,
 *     connectionString: process.env.DATABASE_URL!,
 *     externalUserId: session.user.id,
 *     filter: { organizationId: session.user.orgId },
 *   });
 *   return <CustomerWidget config={config} />;
 * }
 */
export function createCustomerServerConfig(
  options: ServerConfigOptions & { externalUserId: string }
): SyncAgentConfig {
  if (!options.externalUserId) {
    throw new Error("@syncagent/nextjs: externalUserId is required for customer mode");
  }
  return createServerConfig({ ...options, customerMode: true });
}

/**
 * Return type for createDualServerConfig().
 * Contains separate configs for database agent mode and customer agent mode.
 */
export interface DualServerConfig {
  /** Config for database agent mode — no customerMode set */
  db: SyncAgentConfig;
  /** Config for customer agent mode — customerMode: true with externalUserId */
  support: SyncAgentConfig;
}

/**
 * Create a unified server config for both database agent and customer agent modes.
 * Returns two configs: one for DB queries and one for customer support,
 * both derived from the same base options.
 *
 * @example
 * // app/dashboard/page.tsx (Server Component)
 * import { createDualServerConfig } from "@syncagent/nextjs/server";
 *
 * export default async function Page() {
 *   const session = await getSession();
 *   const { db, support } = createDualServerConfig({
 *     apiKey: process.env.SYNCAGENT_KEY!,
 *     connectionString: process.env.DATABASE_URL!,
 *     externalUserId: session.user.id,
 *     filter: { organizationId: session.user.orgId },
 *   });
 *   return <DualChat dbConfig={db} supportConfig={support} />;
 * }
 */
export function createDualServerConfig(
  options: ServerConfigOptions & { externalUserId: string }
): DualServerConfig {
  if (!options.apiKey) {
    throw new Error("@syncagent/nextjs: apiKey is required");
  }
  if (!options.externalUserId) {
    throw new Error("@syncagent/nextjs: externalUserId is required for dual mode");
  }
  if (!options.connectionString && !options.toolsOnly) {
    throw new Error("@syncagent/nextjs: connectionString is required (or set toolsOnly: true)");
  }

  const { externalUserId, ...shared } = options;

  const db = createServerConfig(shared);
  const support = createServerConfig({
    ...shared,
    customerMode: true,
    externalUserId,
  });

  return { db, support };
}
