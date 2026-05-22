export { DualChatReturn, GuestIdentificationForm, GuestIdentificationFormProps, SyncAgentChat, SyncAgentChatProps, SyncAgentCustomerChat, SyncAgentCustomerChatProps, SyncAgentProvider, UseCustomerChatOptions, UseCustomerChatReturn, UseDualChatOptions, useCustomerChat, useDualChat, useSyncAgent, useSyncAgentClient } from '@syncagent/react';
import { SyncAgentConfig } from '@syncagent/js';
export { ChatOptions, ChatResult, CustomerChatOptions, CustomerChatResult, FieldValidationResult, GuestFormConfig, GuestIdentificationRequiredError, GuestIdentity, Message, SyncAgentClient, SyncAgentConfig, ToolData, ToolDefinition, ToolParameter, detectPageContext, generateGuestIdentifier, validateEmail, validateGuestForm, validateName } from '@syncagent/js';

/**
 * @syncagent/nextjs/server
 *
 * Server-side utilities for Next.js.
 * Import from this path in Server Components, Route Handlers, and Server Actions.
 * These functions run on the server — your connection string never reaches the browser.
 */

/**
 * Options for createServerConfig.
 * Extends SyncAgentConfig so all SDK options (toolsOnly, systemInstruction,
 * language, confirmWrites, maxResults, sensitiveFields, etc.) are available.
 */
interface ServerConfigOptions extends SyncAgentConfig {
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
declare function createServerConfig(options: ServerConfigOptions): SyncAgentConfig;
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
declare function createServerConfigFromEnv(overrides?: Partial<ServerConfigOptions>): SyncAgentConfig;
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
declare function createCustomerServerConfig(options: ServerConfigOptions & {
    externalUserId: string;
}): SyncAgentConfig;
/**
 * Return type for createDualServerConfig().
 * Contains separate configs for database agent mode and customer agent mode.
 */
interface DualServerConfig {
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
declare function createDualServerConfig(options: ServerConfigOptions & {
    externalUserId: string;
}): DualServerConfig;

export { type DualServerConfig, createCustomerServerConfig, createDualServerConfig, createServerConfig, createServerConfigFromEnv };
