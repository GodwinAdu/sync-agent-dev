interface ToolParameter {
    type: "string" | "number" | "boolean" | "object" | "array";
    description?: string;
    required?: boolean;
    enum?: string[];
}
interface ToolDefinition {
    description: string;
    inputSchema: Record<string, ToolParameter>;
    execute: (args: Record<string, any>) => any | Promise<any>;
}
interface SyncAgentConfig {
    apiKey: string;
    /** Your database connection string — sent at runtime, never stored on SyncAgent servers. Optional when toolsOnly is true. */
    connectionString?: string;
    /** Custom tools the AI agent can call — executed client-side in your app */
    tools?: Record<string, ToolDefinition>;
    /**
     * Override the API base URL. Defaults to https://syncagent.dev
     * Use this in development: baseUrl: "http://localhost:3100"
     */
    baseUrl?: string;
    /**
     * Mandatory query filter applied to EVERY database operation.
     * Use this for multi-tenant SaaS apps to scope the agent to the current user's data.
     *
     * @example
     * // MongoDB — scope to current organization
     * filter: { organizationId: currentUser.orgId }
     *
     * // SQL — scope to current tenant
     * filter: { tenant_id: currentUser.tenantId }
     *
     * // Multiple fields
     * filter: { org_id: org.id, deleted: false }
     */
    filter?: Record<string, any>;
    /**
     * Restrict which operations the agent can perform for this session.
     * Must be a subset of the operations enabled in your project dashboard.
     * Use this to give different users different levels of access.
     *
     * @example
     * // Read-only for regular users
     * operations: ["read"]
     *
     * // Full access for admins
     * operations: ["read", "create", "update", "delete"]
     */
    operations?: ("read" | "create" | "update" | "delete")[];
    /**
     * When true, the agent will ONLY use the client-provided tools (passed via `tools`).
     * All built-in database tools (query, create, update, delete, etc.) are disabled.
     * Use this when you want full control over what the agent can do.
     */
    toolsOnly?: boolean;
    /**
     * Auto-detect the current page from window.location and include it in context.
     * Detects: currentPage, currentPath, currentRecordId, and useful query params.
     * Defaults to true in browser environments. Set false to disable.
     *
     * @example
     * // URL: /dashboard/orders/ord_123?tab=details
     * // Auto-detected context: { currentPage: "orders", currentPath: "/dashboard/orders/ord_123", currentRecordId: "ord_123", param_tab: "details" }
     */
    autoDetectPage?: boolean;
    /**
     * Custom instructions for the AI agent. Prepended to the system prompt.
     * Use this to customize the agent's personality, tone, domain knowledge, or rules.
     *
     * @example
     * systemInstruction: "You are a friendly sales assistant for Acme Corp. Always greet the user by name if available."
     */
    systemInstruction?: string;
    /**
     * When true, the agent will describe write operations (create/update/delete) and ask
     * for explicit user confirmation before executing. Default: false.
     *
     * @example
     * confirmWrites: true
     */
    confirmWrites?: boolean;
    /**
     * Language the agent should respond in. Default: "English".
     * Pass any language name — the agent will respond entirely in that language.
     *
     * @example
     * language: "French"
     * language: "Spanish"
     * language: "Japanese"
     * language: "Twi"
     */
    language?: string;
    /**
     * Default max records returned per query. The agent uses this as the LIMIT.
     * Default: 50. Set lower for mobile apps, higher for dashboards.
     *
     * @example
     * maxResults: 10   // mobile app
     * maxResults: 100  // admin dashboard
     */
    maxResults?: number;
    /**
     * Fields the agent should mask in responses. Values are replaced with "••••••••".
     * Default: ["password", "token", "secret"]. Pass your own list to override.
     *
     * @example
     * sensitiveFields: ["ssn", "creditCard", "salary", "password"]
     */
    sensitiveFields?: string[];
    /**
     * Called before every database tool executes. Return false to block the tool call.
     * Use for audit logging, dynamic permission checks, or blocking specific operations.
     *
     * @example
     * onBeforeToolCall: (toolName, args) => {
     *   console.log(`[Audit] ${toolName}`, args);
     *   if (toolName === "delete_document") return false; // block all deletes
     *   return true;
     * }
     */
    onBeforeToolCall?: (toolName: string, args: Record<string, any>) => boolean | Promise<boolean>;
    /**
     * Called after every database tool executes. Use for logging, analytics, or side effects.
     *
     * @example
     * onAfterToolCall: (toolName, args, result) => {
     *   analytics.track("db_tool_call", { tool: toolName, collection: args.collection, success: result.success });
     * }
     */
    onAfterToolCall?: (toolName: string, args: Record<string, any>, result: any) => void | Promise<void>;
}
interface Message {
    role: "user" | "assistant";
    content: string;
}
/** Structured data returned from a DB tool call */
interface ToolData {
    /** The tool that produced this data */
    tool: string;
    /** Collection/table that was queried */
    collection: string;
    /** Raw result rows/documents */
    data: Record<string, any>[];
    /** Total count if available */
    count?: number;
}
interface ChatOptions {
    onToken?: (token: string) => void;
    onComplete?: (text: string) => void;
    onError?: (error: Error) => void;
    onToolCall?: (toolName: string, args: Record<string, any>, result: any) => void;
    onStatus?: (step: string, label: string) => void;
    /** Called whenever a DB tool returns structured data */
    onData?: (data: ToolData) => void;
    /** Called when the server signals a context action (warning, compacted, force_compact) */
    onAction?: (action: {
        type: string;
        [key: string]: any;
    }) => void;
    /** Called for each complete message (user or assistant) — useful for logging/analytics */
    onMessage?: (message: Message) => void;
    /** Extra context injected into the request — merged with auto-detected page context */
    context?: Record<string, any>;
    signal?: AbortSignal;
}
interface ChatResult {
    text: string;
}
interface SchemaField {
    name: string;
    type: string;
    sampleValue?: any;
}
interface CollectionSchema {
    name: string;
    fields: SchemaField[];
    documentCount?: number;
}

declare class SyncAgentClient {
    private apiKey;
    private baseUrl;
    private connectionString;
    private tools;
    private filter;
    private operations;
    private toolsOnly;
    private autoDetectPage;
    private systemInstruction;
    private confirmWrites;
    private language;
    private maxResults;
    private sensitiveFields;
    private onBeforeToolCall;
    private onAfterToolCall;
    constructor(config: SyncAgentConfig);
    private validateConnectionString;
    private headers;
    private toWireMessages;
    private serializeTools;
    private buildRequestBody;
    chat(messages: Message[], options?: ChatOptions & {
        context?: Record<string, any>;
    }): Promise<ChatResult>;
    private chatLoop;
    getSchema(): Promise<CollectionSchema[]>;
}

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
declare function detectPageContext(): Record<string, any>;

export { type ChatOptions, type ChatResult, type CollectionSchema, type Message, type SchemaField, SyncAgentClient, type SyncAgentConfig, type ToolData, type ToolDefinition, type ToolParameter, detectPageContext };
