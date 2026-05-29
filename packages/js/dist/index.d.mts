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
interface CustomerChatResult {
    conversationId: string;
    response: string;
    escalated: boolean;
    autoReply: boolean;
    flowActive: boolean;
    resolved: boolean;
    welcomeMessage?: string;
    sources?: any[];
    flowSession?: {
        flowId: string;
        currentNodeId: string;
    };
}
/** Guest identity data collected from the identification form */
interface GuestIdentity {
    name: string;
    email: string;
    phone: string | null;
    /** The generated guest_XXXX identifier */
    guestId: string;
}
/** Configuration for the guest identification form */
interface GuestFormConfig {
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
interface FieldValidationResult {
    valid: boolean;
    error?: string;
}
interface CustomerChatOptions {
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
interface DualClientConfig {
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
interface DualClient {
    /** Database agent — for internal/admin use. Calls `chat()` for direct DB access. */
    db: SyncAgentClient;
    /** Customer agent — for end-user support. Calls `customerChat()` for the support pipeline. */
    support: SyncAgentClient;
}
interface SyncAgentConfig {
    apiKey: string;
    /** Your database connection string — sent at runtime, never stored on SyncAgent servers. Optional when toolsOnly is true. */
    connectionString?: string;
    /** Enable customer agent mode. Routes messages through the customer support pipeline instead of direct DB agent. */
    customerMode?: boolean;
    /** Customer identifier for multi-tenant scoping. Required when customerMode is true. */
    externalUserId?: string;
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
    /**
     * Configuration for the guest identification form.
     * Only used when customerMode is true and no externalUserId is provided.
     */
    guestForm?: GuestFormConfig;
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
/** Return type for the React useDualChat() hook and framework equivalents */
interface DualChatReturn {
    db: {
        messages: Message[];
        isLoading: boolean;
        error: Error | null;
        status: {
            step: string;
            label: string;
        } | null;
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
interface DualChatOptions {
    context?: Record<string, any>;
    onData?: (data: ToolData) => void;
    onEscalated?: () => void;
    onResolved?: (conversationId: string) => void;
}
/** Config type alias for unified client (SyncAgentConfig with externalUserId required) */
type UnifiedConfig = SyncAgentConfig & {
    externalUserId: string;
};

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
    private customerMode;
    private externalUserId;
    private guestStorage;
    private guestFormConfig;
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
    /**
     * Send a message in customer agent mode.
     * Routes through the customer support pipeline (persona → flow → KB → escalation → AI).
     *
     * When no externalUserId is configured (guest mode):
     * - Checks GuestStorageManager for a previously stored identity
     * - If found, uses the stored guestId as externalUserId
     * - If not found, throws GuestIdentificationRequiredError (caught by framework layers to show form)
     */
    customerChatStream(message: string, options?: CustomerChatOptions & {
        onToken?: (token: string) => void;
        history?: {
            role: string;
            content: string;
        }[];
    }): Promise<CustomerChatResult>;
    customerChat(message: string, options?: CustomerChatOptions): Promise<CustomerChatResult>;
    /**
     * Submit a satisfaction rating (1-5) for a resolved conversation.
     */
    rateConversation(conversationId: string, rating: number): Promise<void>;
    /**
     * Set guest identity after form completion.
     * Persists the identity to storage and sets the externalUserId for subsequent API calls.
     * Called by framework layers (React hook, etc.) after the guest identification form is submitted.
     */
    setGuestIdentity(identity: GuestIdentity): void;
    /**
     * Get the current guest identity from storage.
     * Returns null if no guest identity has been stored.
     */
    getGuestIdentity(): GuestIdentity | null;
    /**
     * Get the guest form configuration provided at client construction.
     * Returns undefined if no guestForm config was provided.
     */
    getGuestFormConfig(): GuestFormConfig | undefined;
    /**
     * Create both a database agent and a customer agent from a single config.
     * Convenience factory for apps that serve both internal users and end-customers.
     *
     * @example
     * const { db, support } = SyncAgentClient.createDual({
     *   apiKey: "sa_your_key",
     *   connectionString: "postgresql://...",
     *   externalUserId: currentUser.id,
     * });
     *
     * // Admin: direct database queries
     * const result = await db.chat([{ role: "user", content: "Show all orders" }]);
     *
     * // Customer: support pipeline
     * const reply = await support.customerChat("I need help with my order");
     */
    static createDual(config: DualClientConfig): DualClient;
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

/**
 * Thrown when customerChat() is called without guest identification in guest mode.
 * Framework layers catch this error to display the guest identification form.
 */
declare class GuestIdentificationRequiredError extends Error {
    constructor();
}

/**
 * Generate a deterministic guest identifier from an email address.
 *
 * Applies FNV-1a 32-bit hash to the lowercase-trimmed email and returns
 * a string in the format: "guest_" + hex hash.
 *
 * This is a pure function with no side effects.
 *
 * @param email - The guest's email address
 * @returns A deterministic identifier string prefixed with "guest_"
 */
declare function generateGuestIdentifier(email: string): string;

/**
 * Manages persistence of guest identity data.
 * Uses localStorage when available, falls back to in-memory storage
 * for private browsing or quota-exceeded scenarios.
 */
declare class GuestStorageManager {
    private memoryFallback;
    private storageAvailable;
    constructor();
    /** Check if localStorage is available and writable */
    private checkStorageAvailability;
    /** Retrieve stored guest identity, returns null if not found or corrupted */
    get(): GuestIdentity | null;
    /** Store guest identity, falls back to memory if localStorage unavailable */
    set(identity: GuestIdentity): void;
    /** Clear stored identity from both localStorage and memory fallback */
    clear(): void;
}

/**
 * Validate name: must contain at least one non-whitespace character.
 */
declare function validateName(name: string): FieldValidationResult;
/**
 * Validate email: must match local@domain.tld pattern.
 * Requires non-empty local part, @ symbol, non-empty domain, dot, and non-empty TLD.
 */
declare function validateEmail(email: string): FieldValidationResult;
/**
 * Validate the complete guest form submission.
 * Returns an object with `valid` boolean and `errors` record mapping field names to error messages.
 */
declare function validateGuestForm(data: {
    name: string;
    email: string;
    phone?: string;
}): {
    valid: boolean;
    errors: Record<string, string>;
};

/**
 * Theme computation for customer chat components.
 *
 * Generates all color tokens from an accent color and dark mode flag,
 * ensuring WCAG AA compliance:
 * - 4.5:1 contrast ratio for text against backgrounds
 * - 3:1 contrast ratio for focus indicators against adjacent colors
 */
interface ThemeColors {
    background: string;
    surface: string;
    text: string;
    textSecondary: string;
    border: string;
    accent: string;
    accentHover: string;
    userBubble: string;
    userBubbleText: string;
    assistantBubble: string;
    assistantBubbleText: string;
    inputBackground: string;
    inputBorder: string;
}
/**
 * Compute relative luminance per WCAG 2.1.
 * https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
 */
declare function relativeLuminance(r: number, g: number, b: number): number;
/**
 * Compute contrast ratio between two colors (each as [r, g, b]).
 * Returns a value between 1 and 21.
 */
declare function contrastRatio(color1: [number, number, number], color2: [number, number, number]): number;
/**
 * Compute a complete theme color palette from an accent color and dark mode flag.
 *
 * Ensures:
 * - WCAG AA 4.5:1 contrast ratio for text colors against their backgrounds
 * - 3:1 contrast ratio for focus indicators (accent against background)
 *
 * @param accentColor - CSS color string (hex, rgb, or hsl). Falls back to default if invalid.
 * @param darkMode - Whether to use dark color scheme.
 * @returns Complete ThemeColors object with all tokens.
 */
declare function computeTheme(accentColor?: string, darkMode?: boolean): ThemeColors;

export { type ChatOptions, type ChatResult, type CollectionSchema, type CustomerChatOptions, type CustomerChatResult, type DualChatOptions, type DualChatReturn, type DualClient, type DualClientConfig, type FieldValidationResult, type GuestFormConfig, GuestIdentificationRequiredError, type GuestIdentity, GuestStorageManager, type Message, type SchemaField, SyncAgentClient, type SyncAgentConfig, type ThemeColors, type ToolData, type ToolDefinition, type ToolParameter, type UnifiedConfig, computeTheme, contrastRatio, detectPageContext, generateGuestIdentifier, relativeLuminance, validateEmail, validateGuestForm, validateName };
