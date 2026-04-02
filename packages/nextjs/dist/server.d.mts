import { SyncAgentConfig } from '@syncagent/js';

/**
 * @syncagent/nextjs/server
 *
 * Server-side utilities for Next.js.
 * Import from this path in Server Components, Route Handlers, and Server Actions.
 * These functions run on the server — your connection string never reaches the browser.
 */

interface ServerConfigOptions {
    /** Your SyncAgent API key */
    apiKey: string;
    /** Your database connection string — stays on the server */
    connectionString: string;
    /** Mandatory query filter for multi-tenancy */
    filter?: Record<string, any>;
    /** Restrict operations for this session */
    operations?: ("read" | "create" | "update" | "delete")[];
    /** Override API base URL (dev only) */
    baseUrl?: string;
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
 *   });
 *   return <SyncAgentChat config={config} />;
 * }
 */
declare function createServerConfig(options: ServerConfigOptions): SyncAgentConfig;
/**
 * Create a SyncAgent config from Next.js environment variables.
 * Reads SYNCAGENT_KEY and DATABASE_URL automatically.
 *
 * @example
 * const config = createServerConfigFromEnv({
 *   filter: { orgId: session.user.orgId },
 * });
 */
declare function createServerConfigFromEnv(overrides?: Partial<ServerConfigOptions>): SyncAgentConfig;

export { type ServerConfigOptions, createServerConfig, createServerConfigFromEnv };
