/**
 * @syncagent/nextjs/server
 *
 * For Route Handlers. createSyncAgentHandler() keeps the API key and connection
 * string on your server; give its path to the components as `endpoint`.
 *
 * The create*Config() helpers are deprecated. Next.js sends the props of a client
 * component to the browser, so a config passed to one shows both secrets to anyone
 * who opens the page.
 */

export {
  createSyncAgentHandler,
  type Access,
  type DatabaseAccess,
  type SupportAccess,
  type SyncAgentHandlerOptions,
} from "@syncagent/server";
import type { SyncAgentConfig } from "@syncagent/js";

let warned = false;
function warnDeprecated(): void {
  if (warned) return;
  warned = true;
  console.warn(
    "@syncagent/nextjs: a config from this helper contains your API key and connection string, and a client component sends both to the browser. Use createSyncAgentHandler() and the `endpoint` option instead."
  );
}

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
 *
 * @deprecated Passing the result to a client component sends your API key and connection
 * string to the browser. Use createSyncAgentHandler() and the `endpoint` option.
 */
export function createServerConfig(options: ServerConfigOptions): SyncAgentConfig {
  warnDeprecated();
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
 * @deprecated See createServerConfig().
 */
export function createServerConfigFromEnv(
  overrides?: Partial<ServerConfigOptions>
): SyncAgentConfig {
  const apiKey = overrides?.apiKey || process.env.SYNCAGENT_KEY;
  const connectionString = overrides?.connectionString || process.env.DATABASE_URL || process.env.SYNCAGENT_CONNECTION_STRING;

  if (!apiKey) throw new Error("@syncagent/nextjs: Set SYNCAGENT_KEY environment variable");
  if (!connectionString && !overrides?.toolsOnly) throw new Error("@syncagent/nextjs: Set DATABASE_URL environment variable (or set toolsOnly: true)");

  return createServerConfig({ apiKey, connectionString, ...overrides } as ServerConfigOptions);
}

/**
 * Create a SyncAgent config for customer agent mode on the server.
 * Convenience wrapper that sets customerMode: true and validates externalUserId.
 *
 * @deprecated See createServerConfig().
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
 * @deprecated See createServerConfig().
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
