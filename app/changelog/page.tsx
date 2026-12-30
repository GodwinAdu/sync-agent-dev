import { Navbar } from "@/app/_components/navbar";
import { Footer } from "@/app/_components/footer";

const CHANGELOG = [
  {
    version: "0.7.0",
    date: "Unreleased",
    tag: "next",
    summary: "SyncAgent becomes open source, and secrets and limits move to your own server",
    changes: [
      { type: "new", text: "@syncagent/server — a route handler that adds your API key, connection string and each user's limits, so the browser never sees or changes them." },
      { type: "new", text: "npm run example starts SyncAgent with a small SQLite shop, and a page with both chats." },
      { type: "new", text: "endpoint option in every SDK and in the script tag, in place of apiKey and connectionString." },
      { type: "new", text: "Both agents run on Kernova: use OpenAI, Anthropic, Groq, free models or a model on your own computer, set with SYNCAGENT_MODEL." },
      { type: "new", text: "SYNCAGENT_EMBEDDINGS picks the embedding model of the knowledge base." },
      { type: "new", text: "What your team writes in the inbox appears in the web chat, in every SDK and the script widget. Before, it never arrived." },
      { type: "new", text: "watchConversation() in @syncagent/js, for a chat you build yourself." },
      { type: "new", text: "The inbox shows the whole conversation, with new messages as they come in." },
      { type: "improved", text: "Connecting a channel now asks the provider if the credentials work, and shows the webhook address to enter there." },
      { type: "improved", text: "Pusher is optional. Without it, the inbox looks for news every 5 seconds, and handing a chat to a person no longer fails." },
      { type: "improved", text: "The Discord channel is gone: it had no way to receive messages." },
      { type: "improved", text: "SyncAgent now runs as a web app and an agent server. npm run dev and npm start run both, and a serverless host can't run it whole." },
      { type: "improved", text: "One model setting for the whole server replaces the model saved with each project." },
      { type: "improved", text: "The agent stops working when the person closes the page. The request log shows the tools and tokens each request really used." },
      { type: "improved", text: "Open source under the MIT license. Plans, trials, billing and request limits are gone." },
      { type: "improved", text: "The support agent only uses the database for identified customers, and a conversation can only be continued by its own customer." },
      { type: "improved", text: "Messages from WhatsApp, Slack, SMS and email must have a valid signature. WhatsApp needs the app secret." },
      { type: "improved", text: "Deleting a project or an account now permanently deletes its data." },
      { type: "improved", text: "Outgoing requests to private network addresses are refused, unless ALLOW_PRIVATE_NETWORK is set." },
      { type: "improved", text: "The create*Config() helpers of @syncagent/nextjs are deprecated: they sent your API key and connection string to the browser." },
      { type: "fix", text: "Replies from the assistant and from your team are now sent on WhatsApp, email, SMS and Slack. Before, no channel could send." },
      { type: "fix", text: "A message that a provider delivers twice is answered once, and several WhatsApp messages in one notification are all answered." },
      { type: "fix", text: "A conversation flow that ends with a person now puts the conversation in the inbox." },
      { type: "fix", text: "Limits on operations, collections and tenants apply to every query, including joins, aggregations and raw queries." },
      { type: "fix", text: "Example values and value lists of sensitive fields, such as passwords, are no longer sent to the model." },
      { type: "fix", text: "Text from the database or a customer can no longer run code in the chat window." },
      { type: "fix", text: "Custom tools work again: the agent receives their result and carries on." },
      { type: "fix", text: "The support agent finishes its answer after using a tool in the non-streaming API and in channels, where the reply used to be empty." },
      { type: "fix", text: "The support agent hides passwords, tokens and secrets found in the database." },
      { type: "fix", text: "The support agent no longer answers every message with an error." },
      { type: "fix", text: "Replies keep their line breaks when the network splits them." },
      { type: "fix", text: "Keyboard focus, screen reader labels and the rating retry button are back in the React support chat." },
    ],
  },
  {
    version: "0.5.0",
    date: "June 2, 2026",
    summary: "Pre-built Customer Chat Widget for React, Next.js, Vue & Angular — drop-in support chat with WCAG AA theming, Pusher real-time, and guest identification",
    changes: [
      { type: "new", text: "<SyncAgentCustomerChat> pre-built widget available in @syncagent/react, @syncagent/nextjs, @syncagent/vue, and @syncagent/angular — zero custom UI required for a complete customer support experience." },
      { type: "new", text: "Theme engine (computeTheme) migrated to @syncagent/js core — generates WCAG AA-compliant color palettes from any accent color + dark mode flag. Guarantees 4.5:1 text contrast and 3:1 focus indicator contrast." },
      { type: "new", text: "Angular standalone component (syncagent-customer-chat) with signals, computed theme, PusherService, and full accessibility." },
      { type: "new", text: "Vue SFC component (SyncAgentCustomerChat.vue) with composables, Pusher integration, and scoped styles." },
      { type: "new", text: "relativeLuminance() and contrastRatio() utilities exported from @syncagent/js for custom theme work." },
      { type: "new", text: "Playground now supports Customer Chat mode — test the support pipeline (persona, KB, flows, escalation) directly from the dashboard." },
      { type: "new", text: "useDualChat hook re-exported from @syncagent/nextjs — no longer requires importing from @syncagent/react separately." },
      { type: "fix", text: "Knowledge Base site crawler now actually saves crawled content — pages are ingested into KB documents with chunking and embeddings. Previously, fetched HTML was discarded after link extraction." },
      { type: "fix", text: "Crawler now computes SHA-256 fingerprints for each page — enables incremental re-crawl change detection." },
      { type: "fix", text: "Crawler startCrawl() now ensures database connection and wraps execution in try/catch — jobs no longer get stuck in 'crawling' status on unhandled errors." },
      { type: "fix", text: "Angular tsup config now externalizes @angular/forms and pusher-js — prevents accidental bundling of peer dependencies." },
      { type: "fix", text: "pusher-js added as optional peer dependency to @syncagent/vue and @syncagent/angular packages." },
      { type: "improved", text: "Comprehensive documentation added to all 5 SDK README files covering the Customer Chat Widget with props tables, code examples, theming, and accessibility." },
      { type: "improved", text: "Frontend docs page (app/docs/page.tsx) updated with Customer Chat Widget section, per-SDK setup guides, and 0.5.0 changelog entry." },
      { type: "improved", text: "Cross-framework documentation consistency — all packages use identical default values, terminology, and WCAG contrast numbers." },
    ],
  },
  {
    version: "0.4.0",
    date: "May 21, 2026",
    summary: "Guest Identification flow, Conversation Flows, GuestIdentificationForm component, and comprehensive documentation update",
    changes: [
      { type: "new", text: "Guest Identification flow — anonymous visitors identify themselves (name, email, phone) before chatting. Identity persisted to localStorage for returning visitors." },
      { type: "new", text: "GuestIdentificationForm component for React and Vue — pre-built accessible form with validation, customizable text, and ARIA attributes." },
      { type: "new", text: "Conversation Flows — scripted branching conversation paths with decision, response, and terminal nodes. Trigger phrase matching with priority-based selection." },
      { type: "new", text: "flowActive and flowSession fields in CustomerChatResult — detect when a customer is inside a guided flow." },
      { type: "new", text: "Vue useCustomerChat composable extended with isIdentified, guestIdentity, and identifyGuest() for guest flow support." },
      { type: "new", text: "Angular CustomerChatService extended with isIdentified signal, guestIdentity signal, isIdentified$ observable, guestIdentified$ observable, and identifyGuest() method." },
      { type: "new", text: "Next.js package re-exports GuestIdentificationForm, GuestIdentificationFormProps, and all guest utilities from @syncagent/js." },
      { type: "new", text: "Guest validation utilities exported from all packages: validateGuestForm, validateName, validateEmail, generateGuestIdentifier." },
      { type: "new", text: "GuestIdentificationRequiredError — thrown when sendMessage() is called before guest identification." },
      { type: "new", text: "REST API endpoints for Conversation Flows: GET/POST/PUT/DELETE /api/v1/flows with validation rules." },
      { type: "new", text: "Documentation: Choose Your Mode decision tree, Dashboard Setup guide, Error Handling & Troubleshooting, Webhooks & Events, Migration Guide, and Changelog sections added to docs page." },
      { type: "improved", text: "All SDK package READMEs updated with Guest Identification and Conversation Flows documentation." },
      { type: "improved", text: "Docs page now has 29 sidebar sections covering the complete user journey from mode selection to production troubleshooting." },
      { type: "improved", text: "Vue dual-chat composable now correctly passes externalUserId to bypass guest flow on the support side." },
    ],
  },
  {
    version: "0.3.4",
    date: "May 14, 2026",
    summary: "Bug fixes, new features across all SDKs, and Vue/Angular version alignment",
    changes: [
      { type: "fix", text: "baseUrl config was ignored — always used hardcoded URL. Now correctly respects user-provided baseUrl for development/self-hosted setups." },
      { type: "fix", text: "React Provider useMemo only tracked apiKey/connectionString — now detects changes to filter, operations, language, and all other config options." },
      { type: "fix", text: "Vue composable mutated placeholder message object directly — now uses separate streaming variable for clean reactivity." },
      { type: "fix", text: "React hook stale isLoading closure could allow double-sends — now uses ref to check current value." },
      { type: "new", text: "context field added to ChatOptions type — TypeScript users now get autocomplete for context in chat options." },
      { type: "new", text: "onMessage callback in ChatOptions — fires for each complete message, useful for logging/analytics." },
      { type: "new", text: "getSchema() now retries once on network errors — matches the retry behavior of chat()." },
      { type: "new", text: "Connection string validation — warns on unrecognized format at construction time (doesn't throw, just console.warn)." },
      { type: "new", text: "setMessages exposed from React useSyncAgent and Vue useSyncAgent — lets users hydrate conversation history from their own backend." },
      { type: "new", text: "Angular: isConfigured signal — templates can disable inputs until configure() is called." },
      { type: "new", text: "Angular: onError and onStatus callbacks in SyncAgentServiceConfig — log errors to Sentry/etc without subscribing to observables." },
      { type: "new", text: "Vue: onStatus callback in useSyncAgent options — react to status changes without watching the ref." },
      { type: "new", text: "detectPageContext() now exported from all framework packages (@syncagent/react, @syncagent/vue, @syncagent/angular, @syncagent/nextjs)." },
      { type: "improved", text: "Deduplicated request body construction in JS SDK — extracted buildRequestBody() helper to prevent drift between retry paths." },
      { type: "improved", text: "Vue and Angular packages bumped from 0.1.0 to 0.3.4 — all packages now share the same version number." },
      { type: "improved", text: "All package.json files now include homepage and repository fields for better npm discoverability." },
      { type: "improved", text: "README files updated across all packages with Get Your API Key section, pricing table, supported databases, and links to docs." },
    ],
  },
  {
    version: "0.3.3",
    date: "April 15, 2026",
    summary: "System instructions, write confirmation, language, maxResults, sensitive fields, middleware hooks & bug fixes",
    changes: [
      { type: "new", text: "systemInstruction config — customize the agent's personality, tone, domain rules. Prepended to system prompt with priority." },
      { type: "new", text: "confirmWrites config — agent describes write operations and waits for explicit user confirmation before executing" },
      { type: "new", text: "language config — agent responds entirely in the specified language (French, Spanish, Japanese, etc.). Field names stay in English." },
      { type: "new", text: "maxResults config — configurable default query limit (default 50). Set lower for mobile, higher for dashboards." },
      { type: "new", text: "sensitiveFields config — specify which fields the agent masks. Default: password, token, secret." },
      { type: "new", text: "onBeforeToolCall / onAfterToolCall middleware hooks — intercept client tool calls for logging, audit, or dynamic blocking" },
      { type: "new", text: "Vanilla JS widget now supports filter, context, systemInstruction, language, and confirmWrites" },
      { type: "fix", text: "database_overview now always counts live from DB instead of using stale cached schema counts" },
      { type: "fix", text: "React hook streaming no longer mutates state objects directly — uses ref-based accumulator" },
      { type: "new", text: "Automatic retry on network errors — 1 retry with 1s delay on fetch failures (not on HTTP errors or aborts)" },
    ],
  },
  {
    version: "0.3.2",
    date: "April 8, 2026",
    summary: "Auto page detection, structured context, and multi-tenant filter fixes",
    changes: [
      { type: "new", text: "Auto page detection — SDK automatically detects currentPage, currentPath, currentRecordId, and query params from window.location on every message" },
      { type: "new", text: "detectPageContext() exported from @syncagent/js — works in React, Vue, Angular, Next.js, and vanilla JS (SSR-safe)" },
      { type: "new", text: "autoDetectPage config option (default: true) — set false to disable auto-detection" },
      { type: "new", text: "Context sent as dedicated field in request body and injected into AI system prompt as structured USER CONTEXT section" },
      { type: "fix", text: "MongoDB parseFilter now converts ALL ObjectId-like strings (not just _id) — fixes multi-tenant filters returning 0 results" },
      { type: "fix", text: "MongoDB aggregate now parses ObjectId strings in $match stages — fixes scoped aggregations returning empty" },
      { type: "fix", text: "All SQL connectors (PostgreSQL, MySQL, SQLite, MSSQL, Supabase) now apply $match stages as WHERE clauses in aggregations" },
      { type: "fix", text: "Supabase count now handles operator filters ($gt, $lt, etc.) instead of silently dropping them" },
      { type: "fix", text: "7 advanced tools now respect mandatory filter — field_distribution, find_duplicates, sample_data, collection_stats, database_overview, get_distinct_values, copy_collection" },
      { type: "fix", text: "raw_query and rename_collection disabled in multi-tenant mode — they bypassed tenant scoping" },
      { type: "fix", text: "cross_search no longer uses $regex (broke SQL connectors) — uses universal scoped approach" },
      { type: "fix", text: "Dead code bug: __sa_data emission was after a return statement — onData callback now fires correctly" },
    ],
  },
  {
    version: "0.3.1",
    date: "April 5, 2026",
    summary: "Tools-only mode — use the agent with only your custom tools, no database required",
    changes: [
      { type: "new", text: "toolsOnly config option — disables all built-in database tools so the agent only calls your custom tools" },
      { type: "new", text: "connectionString is now optional when toolsOnly is enabled — no DB connection needed" },
      { type: "new", text: "Dedicated tools-only system prompt that instructs the agent to exclusively use client-provided tools" },
      { type: "new", text: "Server skips DB connection, schema discovery, and schema refresh entirely in tools-only mode" },
      { type: "improved", text: "Edge case handling — toolsOnly without tools gracefully falls back to requiring connectionString" },
      { type: "improved", text: "Documentation updated across all SDK READMEs and the docs page with tools-only examples" },
    ],
  },
  {
    version: "0.3.0",
    date: "April 2, 2026",
    summary: "TypeScript intellisense fix & package exports",
    changes: [
      { type: "fix", text: "TypeScript intellisense — full autocomplete and Go-to-Definition now works out of the box" },
      { type: "fix", text: "package.json exports pointing to wrong file paths (.cjs → .js to match tsup output)" },
      { type: "new", text: "typesVersions fallback for all moduleResolution settings (node, node16, nodenext, bundler)" },
      { type: "new", text: "Conditional types in exports — separate .d.mts for ESM and .d.ts for CJS" },
      { type: "improved", text: "Schema cache TTL reduced from 1 hour to 5 minutes for faster schema change detection" },
      { type: "new", text: "Auto schema refresh — when a tool hits a 'collection not found' error, the agent automatically re-discovers the schema and retries" },
    ],
  },
  {
    version: "0.2.9",
    date: "April 2, 2026",
    summary: "Modern UI overhaul for the chat widget",
    changes: [
      { type: "new", text: "Tables with accent-colored headers, zebra striping, rounded corners, and hover highlights" },
      { type: "new", text: "Code blocks with language label header and inline copy button" },
      { type: "new", text: "Bar chart with value labels, gradient bars, grow animation, and total count" },
      { type: "new", text: "Status bar with SVG spinner, shimmer animation, and orchestrator event badges (retrying, healing, recovered, failed)" },
      { type: "new", text: "Redesigned welcome screen with 2×2 capability cards" },
      { type: "new", text: "ActionBtn component for consistent action button styling" },
      { type: "new", text: "Error banner with gradient background, icon box, and two-line layout" },
      { type: "new", text: "Rounded square FAB with stronger shadow and spring animation" },
      { type: "improved", text: "Markdown renderer: proper numbered lists, accent-colored bullet points, blockquotes with tint" },
      { type: "improved", text: "Typography: better heading sizes, link hover effects, improved line height" },
    ],
  },
  {
    version: "0.2.8",
    date: "April 2, 2026",
    summary: "Token management & empty response prevention",
    changes: [
      { type: "new", text: "Server-side token estimation — auto-compacts conversation when context exceeds ~27k tokens" },
      { type: "new", text: "Empty response detection with automatic retry using trimmed context" },
      { type: "new", text: "onAction callback in JS SDK for context_warning, context_compacted, force_compact events" },
      { type: "new", text: "Client-side Compact History button wired to server-driven alerts" },
      { type: "fix", text: "raw_query params schema — z.any() replaced with explicit union type for OpenAI validation" },
      { type: "fix", text: "Removed dynamic tools that caused OpenAI schema validation 400 errors" },
      { type: "fix", text: "Empty response detection was checking protocol prefixes in plain text stream" },
    ],
  },
  {
    version: "0.2.7",
    date: "April 2, 2026",
    summary: "Power tools, self-healing orchestrator & autonomous agent",
    changes: [
      { type: "new", text: "18 advanced database tools: bulk ops, index management, field analysis, cross-search, data health check, and more" },
      { type: "new", text: "Self-healing orchestrator — auto-retries failed tools, uses AI to analyze errors and return recovery hints" },
      { type: "new", text: "MongoDB, PostgreSQL, MySQL connectors upgraded with rawQuery, listIndexes, createIndex, bulkDelete, findDuplicates, and more" },
      { type: "new", text: "Autonomous agent system prompt — chains tools, never stops on errors, uses power tools aggressively" },
      { type: "improved", text: "Step limit increased from 50 to 80 for longer tool chains" },
      { type: "improved", text: "Advanced tools receive mandatoryFilter for multi-tenant scoping" },
    ],
  },
  {
    version: "0.2.6",
    date: "April 2, 2026",
    summary: "SDK updates & documentation improvements",
    changes: [
      { type: "new", text: "Updated SDK packages with latest agent improvements" },
      { type: "improved", text: "Documentation page code examples with view/copy functionality" },
      { type: "fix", text: "Code block display on docs page" },
    ],
  },
  {
    version: "0.2.4",
    date: "April 1, 2026",
    summary: "Multi-database connector support",
    changes: [
      { type: "new", text: "SQLite connector with WAL mode support" },
      { type: "new", text: "MSSQL (SQL Server) connector with parameterized queries" },
      { type: "new", text: "Supabase connector via REST API with two connection string formats" },
      { type: "improved", text: "Connector factory pattern — createConnector() auto-selects the right driver" },
    ],
  },
  {
    version: "0.2.3",
    date: "April 1, 2026",
    summary: "Widget endpoint & SDK packaging fixes",
    changes: [
      { type: "new", text: "Widget API endpoint (/api/v1/widget) for embeddable chat" },
      { type: "fix", text: "SDK build output and packaging issues" },
    ],
  },
  {
    version: "0.2.2",
    date: "April 1, 2026",
    summary: "Documentation & SDK refinements",
    changes: [
      { type: "improved", text: "Documentation page with Quick Start, React SDK, JS SDK, Node.js, Custom Tools, and REST API sections" },
      { type: "improved", text: "SDK README files with usage examples" },
    ],
  },
  {
    version: "0.2.1",
    date: "April 1, 2026",
    summary: "New features & agent improvements",
    changes: [
      { type: "new", text: "Webhook system for real-time event notifications" },
      { type: "new", text: "Team management with role-based access" },
      { type: "new", text: "Analytics panel with request logging" },
      { type: "improved", text: "Agent query handling and response quality" },
    ],
  },
  {
    version: "0.2.0",
    date: "March 31, 2026",
    summary: "Major feature release — chat widget, multi-tenant filter, client tools",
    changes: [
      { type: "new", text: "Floating chat widget with slash commands, suggestions, history, and pinned messages" },
      { type: "new", text: "Mandatory filter support — scope all queries to a tenant (multi-tenant SaaS)" },
      { type: "new", text: "Client-side custom tools — define tools that execute in the user's browser" },
      { type: "new", text: "Operations restriction — limit agent to read/create/update/delete per session" },
      { type: "new", text: "Structured data streaming (__sa_data events) for charts and tables" },
      { type: "new", text: "Status streaming (__sa_status events) for real-time progress indicators" },
    ],
  },
  {
    version: "0.1.9",
    date: "March 31, 2026",
    summary: "Schema caching & agent prompt improvements",
    changes: [
      { type: "new", text: "Schema caching — 1-hour TTL, reduces discovery overhead on every request" },
      { type: "improved", text: "System prompt with date context, business metric patterns, and smart field mapping" },
      { type: "improved", text: "Aggregation pipeline support for MongoDB with $group, $sort, $limit, $lookup" },
    ],
  },
  {
    version: "0.1.8",
    date: "March 31, 2026",
    summary: "React SDK chat component",
    changes: [
      { type: "new", text: "SyncAgentChat React component with floating and inline modes" },
      { type: "new", text: "useSyncAgent hook for custom chat UIs" },
      { type: "new", text: "SyncAgentProvider context for shared client instance" },
      { type: "new", text: "Markdown rendering with tables, code blocks, lists, and headings" },
    ],
  },
  {
    version: "0.1.7",
    date: "March 31, 2026",
    summary: "Advanced agent features",
    changes: [
      { type: "new", text: "Advanced tools: bulk_insert, bulk_update, explain_query, get_distinct_values, sample_data, validate_query, get_collection_stats" },
      { type: "new", text: "Database-specific query guides (MongoDB, PostgreSQL, MySQL, SQLite, MSSQL)" },
      { type: "improved", text: "System prompt with self-healing strategies and error recovery instructions" },
    ],
  },
  {
    version: "0.1.6",
    date: "March 31, 2026",
    summary: "Agent prompt & clear cache",
    changes: [
      { type: "new", text: "Clear schema cache action for forcing re-discovery" },
      { type: "improved", text: "Agent system prompt with conversation continuity, pagination, and proactive insights" },
      { type: "improved", text: "Number and currency formatting in agent responses" },
    ],
  },
  {
    version: "0.1.5",
    date: "March 31, 2026",
    summary: "Prompt improvements",
    changes: [
      { type: "improved", text: "Agent prompt with smart field name mapping and relationship inference" },
      { type: "improved", text: "Better handling of ambiguous boolean/status values" },
      { type: "improved", text: "Data validation before write operations" },
    ],
  },
  {
    version: "0.1.4",
    date: "March 31, 2026",
    summary: "Agent prompt refinements",
    changes: [
      { type: "improved", text: "System prompt with bulk operation safety, cross-collection search, and schema-aware suggestions" },
      { type: "improved", text: "Error recovery with 5 fallback strategies" },
    ],
  },
  {
    version: "0.1.3",
    date: "March 31, 2026",
    summary: "Database connection fix",
    changes: [
      { type: "fix", text: "Database connection error when connection string was missing database name" },
      { type: "new", text: "MongoDB auto-database selection — scans all databases to find the right one" },
    ],
  },
  {
    version: "0.1.2",
    date: "March 31, 2026",
    summary: "Error handling improvements",
    changes: [
      { type: "fix", text: "Various connection and query error handling improvements" },
      { type: "improved", text: "Better error messages for common failure scenarios" },
    ],
  },
  {
    version: "0.1.1",
    date: "March 31, 2026",
    summary: "Initial bug fixes",
    changes: [
      { type: "fix", text: "SDK build configuration and export paths" },
      { type: "fix", text: "Stream parsing for status and data events" },
    ],
  },
  {
    version: "0.1.0",
    date: "March 31, 2026",
    summary: "Initial release",
    changes: [
      { type: "new", text: "SyncAgent platform — AI-powered database agent as a service" },
      { type: "new", text: "Dashboard with project management, API key generation, and usage analytics" },
      { type: "new", text: "Chat API endpoint (/api/v1/chat) with streaming responses" },
      { type: "new", text: "MongoDB connector with schema discovery, CRUD operations, and aggregation" },
      { type: "new", text: "PostgreSQL connector with parameterized queries and aggregation translation" },
      { type: "new", text: "MySQL connector with full CRUD and aggregation support" },
      { type: "new", text: "@syncagent/js — JavaScript SDK with streaming chat client" },
      { type: "new", text: "@syncagent/react — React SDK with provider, hook, and chat component" },
      { type: "new", text: "AI agent with tool-calling: query, count, aggregate, create, update, delete" },
      { type: "new", text: "Collection-level access control (allowed/blocked collections)" },
      { type: "new", text: "Operation-level permissions (read, create, update, delete)" },
      { type: "new", text: "API key authentication with request logging" },
      { type: "new", text: "Paystack billing integration with subscription plans" },
      { type: "new", text: "Rate limiting — 5 concurrent requests per API key" },
      { type: "new", text: "Connection pooling with 2-minute cache TTL" },
      { type: "new", text: "Landing page, pricing, docs, privacy policy, terms of service, and contact page" },
    ],
  },
];

const TYPE_STYLES: Record<string, { label: string; bg: string; text: string; darkBg: string; darkText: string }> = {
  new:      { label: "New",      bg: "bg-emerald-100", text: "text-emerald-700", darkBg: "dark:bg-emerald-900/30", darkText: "dark:text-emerald-400" },
  fix:      { label: "Fix",      bg: "bg-red-100",     text: "text-red-700",     darkBg: "dark:bg-red-900/30",     darkText: "dark:text-red-400" },
  improved: { label: "Improved", bg: "bg-blue-100",    text: "text-blue-700",    darkBg: "dark:bg-blue-900/30",    darkText: "dark:text-blue-400" },
};

export default function ChangelogPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen">
        {/* Hero */}
        <section className="pt-32 pb-16 px-6">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-center gap-3 mb-4">
              <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">Changelog</h1>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                v{CHANGELOG[0].version}
              </span>
            </div>
            <p className="text-[var(--muted-foreground)] text-lg">
              All notable changes to <code className="text-sm px-1.5 py-0.5 rounded bg-[var(--border)] font-mono">@syncagent/js</code>, <code className="text-sm px-1.5 py-0.5 rounded bg-[var(--border)] font-mono">@syncagent/react</code>, <code className="text-sm px-1.5 py-0.5 rounded bg-[var(--border)] font-mono">@syncagent/vue</code>, <code className="text-sm px-1.5 py-0.5 rounded bg-[var(--border)] font-mono">@syncagent/angular</code>, and <code className="text-sm px-1.5 py-0.5 rounded bg-[var(--border)] font-mono">@syncagent/nextjs</code>.
            </p>
            <div className="flex gap-3 mt-6">
              <a href="https://www.npmjs.com/package/@syncagent/js" target="_blank" rel="noopener noreferrer" className="text-xs font-medium px-3 py-1.5 rounded-lg border border-[var(--border)] hover:border-[var(--foreground)]/20 transition text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
                npm: @syncagent/js
              </a>
              <a href="https://www.npmjs.com/package/@syncagent/react" target="_blank" rel="noopener noreferrer" className="text-xs font-medium px-3 py-1.5 rounded-lg border border-[var(--border)] hover:border-[var(--foreground)]/20 transition text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
                npm: @syncagent/react
              </a>
            </div>
          </div>
        </section>

        {/* Timeline */}
        <section className="pb-24 px-6">
          <div className="max-w-3xl mx-auto">
            <div className="relative">
              {/* Vertical line */}
              <div className="absolute left-[15px] top-2 bottom-2 w-px bg-[var(--border)]" />

              <div className="space-y-10">
                {CHANGELOG.map((release) => (
                  <div key={release.version} className="relative pl-12">
                    {/* Dot */}
                    <div className={`absolute left-[9px] top-1.5 w-[13px] h-[13px] rounded-full border-2 ${
                      release.tag === "latest"
                        ? "bg-emerald-500 border-emerald-500 shadow-[0_0_8px_rgba(16,185,129,.4)]"
                        : "bg-[var(--background)] border-[var(--border)]"
                    }`} />

                    {/* Header */}
                    <div className="flex flex-wrap items-center gap-3 mb-2">
                      <h2 className="font-mono text-lg font-bold">v{release.version}</h2>
                      {release.tag && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500 text-white uppercase tracking-wider">
                          {release.tag}
                        </span>
                      )}
                      <span className="text-sm text-[var(--muted-foreground)]">{release.date}</span>
                    </div>

                    {/* Summary */}
                    <p className="text-sm text-[var(--muted-foreground)] mb-3 font-medium">{release.summary}</p>

                    {/* Changes */}
                    <div className="space-y-1.5">
                      {release.changes.map((change, i) => {
                        const style = TYPE_STYLES[change.type] || TYPE_STYLES.new;
                        return (
                          <div key={i} className="flex gap-2.5 items-start">
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded mt-0.5 shrink-0 ${style.bg} ${style.text} ${style.darkBg} ${style.darkText}`}>
                              {style.label}
                            </span>
                            <span className="text-sm text-[var(--muted-foreground)] leading-relaxed">{change.text}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
