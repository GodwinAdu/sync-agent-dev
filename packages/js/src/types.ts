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

export interface CustomerChatResult {
  conversationId: string;
  response: string;
  escalated: boolean;
  autoReply: boolean;
  flowActive: boolean;
  resolved: boolean;
  welcomeMessage?: string;
  sources?: any[];
  flowSession?: { flowId: string; currentNodeId: string };
}

/** A message a person from your team wrote */
export interface AgentMessage {
  id: string;
  content: string;
  timestamp: string;
}

/** What is new in a conversation that a person answers */
export interface ConversationUpdates {
  status: "open" | "pending_handoff" | "human_assigned" | "resolved" | "closed";
  messages: AgentMessage[];
}

export interface WatchConversationOptions {
  /** Id of the last message you already show, to get only newer ones */
  after?: string;
  /** Called for every message a person writes, in order */
  onMessage: (message: AgentMessage) => void;
  /** Called once, when your team resolves the conversation. Watching stops then. */
  onResolved?: () => void;
  /** How often to ask for news, in milliseconds. Default: 4000 */
  interval?: number;
}

/** Guest identity data collected from the identification form */
export interface GuestIdentity {
  name: string;
  email: string;
  phone: string | null;
  /** The generated guest_XXXX identifier */
  guestId: string;
}

/** Configuration for the guest identification form */
export interface GuestFormConfig {
  /** Custom title text (default: "Welcome") */
  title?: string;
  /** Custom subtitle text (default: "Please introduce yourself to get started") */
  subtitle?: string;
  /** Custom submit button text (default: "Start Chat") */
  submitButtonText?: string;
  /** Placeholder for name field */
  namePlaceholder?: string;
  /** Placeholder for email field */
  emailPlaceholder?: string;
  /** Placeholder for phone field */
  phonePlaceholder?: string;
  /** Custom CSS class applied to the form container */
  className?: string;
  /** Called after successful form submission with the guest identity */
  onSubmit?: (identity: GuestIdentity) => void;
}

/** Validation result for a single field */
export interface FieldValidationResult {
  valid: boolean;
  error?: string;
}

export interface CustomerChatOptions {
  /** Existing conversation ID to continue */
  conversationId?: string;
  /** Additional metadata to store on the conversation */
  metadata?: Record<string, any>;
  /** Called when the conversation is escalated to a human agent */
  onEscalated?: () => void;
  /** Called when the conversation is resolved */
  onResolved?: (conversationId: string) => void;
  /** Called when a guest completes identification (JS-only usage) */
  onGuestIdentified?: (identity: GuestIdentity) => void;
}

/**
 * Shared config for `SyncAgentClient.createDual()`.
 * Omits `customerMode` since both modes are created automatically.
 */
export interface DualClientConfig {
  apiKey: string;
  connectionString: string;
  /** Customer identifier — scopes customer agent conversations to this user. Required. */
  externalUserId: string;
  baseUrl?: string;
  filter?: Record<string, any>;
  operations?: ("read" | "create" | "update" | "delete")[];
  tools?: Record<string, ToolDefinition>;
  toolsOnly?: boolean;
  autoDetectPage?: boolean;
  systemInstruction?: string;
  confirmWrites?: boolean;
  language?: string;
  maxResults?: number;
  sensitiveFields?: string[];
  onBeforeToolCall?: (toolName: string, args: Record<string, any>) => boolean | Promise<boolean>;
  onAfterToolCall?: (toolName: string, args: Record<string, any>, result: any) => void | Promise<void>;
}

export interface DualClient {
  /** Database agent — for internal/admin use. Calls `chat()` for direct DB access. */
  db: import("./client").SyncAgentClient;
  /** Customer agent — for end-user support. Calls `customerChat()` for the support pipeline. */
  support: import("./client").SyncAgentClient;
}

export interface SyncAgentConfig {
  /**
   * URL of the SyncAgent handler in your own backend, such as "/api/syncagent".
   * Use this in browsers. The handler from @syncagent/server holds the API key and
   * connection string and decides what each user may see, so nothing secret is here.
   */
  endpoint?: string;
  /** Your SyncAgent API key. For server code only: use `endpoint` in browsers. */
  apiKey?: string;
  /** Your database connection string. For server code only: use `endpoint` in browsers. */
  connectionString?: string;
  /** Enable customer agent mode. Routes messages through the customer support pipeline instead of direct DB agent. */
  customerMode?: boolean;
  /** Customer identifier for multi-tenant scoping. Required when customerMode is true. */
  externalUserId?: string;
  /** Custom tools the AI agent can call — executed client-side in your app */
  tools?: Record<string, ToolDefinition>;
  /**
   * Override the API base URL. Defaults to https://syncagentdev.vercel.app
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
  /**
   * Configuration for the guest identification form.
   * Only used when customerMode is true and no externalUserId is provided.
   */
  guestForm?: GuestFormConfig;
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
  /** Called for each complete message (user or assistant) — useful for logging/analytics */
  onMessage?: (message: Message) => void;
  /** Extra context injected into the request — merged with auto-detected page context */
  context?: Record<string, any>;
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

/** Return type for the React useDualChat() hook and framework equivalents */
export interface DualChatReturn {
  db: {
    messages: Message[];
    isLoading: boolean;
    error: Error | null;
    status: { step: string; label: string } | null;
    lastData: ToolData | null;
    sendMessage: (content: string) => Promise<void>;
    stop: () => void;
    reset: () => void;
  };
  support: {
    messages: Message[];
    conversationId: string | null;
    isLoading: boolean;
    isEscalated: boolean;
    isResolved: boolean;
    error: Error | null;
    welcomeMessage: string | null;
    sendMessage: (content: string, metadata?: Record<string, any>) => Promise<void>;
    rateConversation: (rating: number) => Promise<void>;
    reset: () => void;
  };
}

/** Options for useDualChat() hook/composable */
export interface DualChatOptions {
  context?: Record<string, any>;
  onData?: (data: ToolData) => void;
  onEscalated?: () => void;
  onResolved?: (conversationId: string) => void;
}

/** Config type alias for unified client (SyncAgentConfig with externalUserId required) */
export type UnifiedConfig = SyncAgentConfig & { externalUserId: string };
