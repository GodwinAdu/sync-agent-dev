export interface ToolParameter {
  type: "string" | "number" | "boolean" | "object" | "array";
  description?: string;
  required?: boolean;
  enum?: string[];
}

export interface ToolDefinition {
  description: string;
  inputSchema: Record<string, ToolParameter>;
  execute: (args: Record<string, any>) => any | Promise<any>;
}

export interface SyncAgentConfig {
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
   *
   * @example
   * toolsOnly: true,
   * tools: {
   *   searchProducts: { description: "Search products", inputSchema: { query: { type: "string" } }, execute: (args) => fetch(`/api/products?q=${args.query}`) },
   * }
   */
  toolsOnly?: boolean;
}

export interface Message {
  role: "user" | "assistant";
  content: string;
}

/** Structured data returned from a DB tool call */
export interface ToolData {
  /** The tool that produced this data */
  tool: string;
  /** Collection/table that was queried */
  collection: string;
  /** Raw result rows/documents */
  data: Record<string, any>[];
  /** Total count if available */
  count?: number;
}

export interface ChatOptions {
  onToken?: (token: string) => void;
  onComplete?: (text: string) => void;
  onError?: (error: Error) => void;
  onToolCall?: (toolName: string, args: Record<string, any>, result: any) => void;
  onStatus?: (step: string, label: string) => void;
  /** Called whenever a DB tool returns structured data */
  onData?: (data: ToolData) => void;
  /** Called when the server signals a context action (warning, compacted, force_compact) */
  onAction?: (action: { type: string; [key: string]: any }) => void;
  signal?: AbortSignal;
}

export interface ChatResult {
  text: string;
}

export interface SchemaField {
  name: string;
  type: string;
  sampleValue?: any;
}

export interface CollectionSchema {
  name: string;
  fields: SchemaField[];
  documentCount?: number;
}
