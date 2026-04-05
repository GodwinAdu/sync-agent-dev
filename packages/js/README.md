# @syncagent/js

Core JavaScript/TypeScript SDK for [SyncAgent](https://syncagent.dev) — add an AI database agent to any app.

## Install

```bash
npm install @syncagent/js
```

## Quick Start

```typescript
import { SyncAgentClient } from "@syncagent/js";

const agent = new SyncAgentClient({
  apiKey: "sa_your_api_key",
  connectionString: process.env.DATABASE_URL,
  // baseUrl: "http://localhost:3100", // dev only — defaults to https://syncagent.dev
});

const result = await agent.chat([
  { role: "user", content: "How many users do we have?" }
]);
console.log(result.text);
```

## Configuration

```typescript
new SyncAgentClient(config: SyncAgentConfig)
```

| Option             | Type                             | Required | Description                                                    |
| ------------------ | -------------------------------- | -------- | -------------------------------------------------------------- |
| `apiKey`           | `string`                         | ✅       | Your SyncAgent API key (`sa_...`)                              |
| `connectionString` | `string`                         | ✅       | Your database URL — sent at runtime, never stored              |
| `tools`            | `Record<string, ToolDefinition>` | —        | Custom tools the agent can call client-side                    |
| `baseUrl`          | `string`                         | —        | Override API URL. Defaults to `https://syncagent.dev`          |
| `filter`           | `Record<string, any>`            | —        | Mandatory query filter — scopes ALL operations to matching records. Use for multi-tenant SaaS. |
| `operations`       | `("read"\|"create"\|"update"\|"delete")[]` | — | Restrict which operations are allowed for this session. Must be a subset of the project's configured operations. |
| `toolsOnly`        | `boolean`                        | —        | When `true`, disables all built-in DB tools — the agent only uses your custom `tools`. `connectionString` becomes optional. |

## `client.chat(messages, options?)`

```typescript
const result = await agent.chat(messages, options);
```

**`messages`** — `Message[]`

```typescript
{ role: "user" | "assistant"; content: string }
```

**`options`** — `ChatOptions`

| Option       | Type                                             | Description                                    |
| ------------ | ------------------------------------------------ | ---------------------------------------------- |
| `onToken`    | `(token: string) => void`                        | Called for each streamed text chunk            |
| `onComplete` | `(text: string) => void`                         | Called with the full response text             |
| `onError`    | `(error: Error) => void`                         | Called on error                                |
| `onStatus`   | `(step: string, label: string) => void`          | Called with live status updates while working  |
| `onData`     | `(data: ToolData) => void`                       | Called when a DB tool returns structured data  |
| `onToolCall` | `(name: string, args: any, result: any) => void` | Called when a custom tool executes             |
| `signal`     | `AbortSignal`                                    | Cancel the request                             |
| `context`    | `Record<string, any>`                            | Extra context injected into every message      |

**Returns** `Promise<ChatResult>` → `{ text: string }`

### Status steps

`onStatus` fires with these `step` values:
- `"connecting"` — connecting to the database
- `"schema"` — discovering schema
- `"thinking"` — AI is reasoning
- `"querying"` — executing a DB tool
- `"done"` — complete

## `client.getSchema()`

```typescript
const schema = await agent.getSchema();
// CollectionSchema[]
```

## Context injection

Pass per-message context so the agent knows what the user is looking at:

```typescript
await agent.chat(messages, {
  context: {
    userId: "user_123",
    currentPage: "orders",
    selectedOrderId: "ord_456",
  }
});
```

## `onData` callback

React to structured query results in your own UI:

```typescript
const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
});

await agent.chat(messages, {
  onData: (data) => {
    // data.tool — "query_documents" | "aggregate_documents"
    // data.collection — e.g. "orders"
    // data.data — array of result rows
    // data.count — number of results
    console.log(`Got ${data.count} rows from ${data.collection}`);
    setTableData(data.data); // update your own table component
  }
});
```

## Custom Tools

```typescript
const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
  tools: {
    sendEmail: {
      description: "Send an email to a user",
      inputSchema: {
        to:      { type: "string", description: "Recipient email" },
        subject: { type: "string", description: "Subject line" },
        body:    { type: "string", description: "Email body" },
      },
      execute: async ({ to, subject, body }) => {
        await mailer.send({ to, subject, text: body });
        return { sent: true };
      },
    },
  },
});
```

## Multi-tenant SaaS — scoping queries per organization

When building a SaaS app, multiple organizations share the same database. Pass `filter` to scope every agent operation to the current user's organization. The agent cannot query, insert, update, or delete outside this scope — it's enforced server-side.

```typescript
import { SyncAgentClient } from "@syncagent/js";

// Scope to the current user's organization
const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
  filter: { organizationId: currentUser.orgId },
});

// Every query is now automatically scoped:
// "Show all orders" → db.orders.find({ organizationId: "org_123" })
// "Count users"     → db.users.countDocuments({ organizationId: "org_123" })
// "Add a product"   → db.products.insertOne({ ...doc, organizationId: "org_123" })
```

**Without `filter`** — agent queries everything (suitable for single-tenant apps or admin tools).

**With `filter`** — every read, write, update, and delete is strictly scoped. The agent is told about the scope in its system prompt and cannot override it.

Common patterns:

```typescript
// By organization ID
filter: { organizationId: org.id }

// By tenant slug
filter: { tenant: "acme-corp" }

// By user ID (personal data)
filter: { userId: currentUser.id }

// Multiple fields
filter: { orgId: org.id, deleted: false }

// SQL databases (same syntax)
filter: { tenant_id: tenant.id }
```

## Multi-turn conversations

```typescript
const history: Message[] = [];

history.push({ role: "user", content: "Show top 5 customers" });
const r1 = await agent.chat(history);
history.push({ role: "assistant", content: r1.text });

history.push({ role: "user", content: "Now email all of them" });
const r2 = await agent.chat(history);
```

## Abort / cancel

```typescript
const controller = new AbortController();
agent.chat(messages, { signal: controller.signal });
controller.abort(); // cancel at any time
```

## TypeScript types

```typescript
import type {
  SyncAgentConfig, Message, ChatOptions, ChatResult,
  CollectionSchema, SchemaField, ToolDefinition, ToolParameter, ToolData,
} from "@syncagent/js";
```

## License

MIT

## Per-user operation restrictions

Use `operations` to give different users different levels of access within the same project. The client can only restrict further — it can never grant more than what the project dashboard allows.

```typescript
// Read-only for regular users
const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
  filter: { organizationId: currentUser.orgId },
  operations: ["read"],
});

// Full access for admins
const adminAgent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
  filter: { organizationId: currentUser.orgId },
  operations: ["read", "create", "update", "delete"],
});
```

## Tools-only mode

When you want the agent to **only** use your custom tools — with no database access at all — set `toolsOnly: true`. This is useful when you want to build an AI assistant powered by your own APIs, webhooks, or business logic.

```typescript
const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  toolsOnly: true, // no connectionString needed
  tools: {
    searchProducts: {
      description: "Search products by name or category",
      inputSchema: {
        query: { type: "string", description: "Search query" },
      },
      execute: async ({ query }) => {
        const res = await fetch(`/api/products?q=${query}`);
        return res.json();
      },
    },
    createOrder: {
      description: "Create a new order for a customer",
      inputSchema: {
        productId: { type: "string", description: "Product ID" },
        quantity:  { type: "number", description: "Quantity" },
      },
      execute: async ({ productId, quantity }) => {
        const res = await fetch("/api/orders", {
          method: "POST",
          body: JSON.stringify({ productId, quantity }),
        });
        return res.json();
      },
    },
  },
});

// The agent will ONLY call searchProducts and createOrder.
// No database queries, no schema discovery, no DB connection.
```

You can also combine `toolsOnly` with a `connectionString` if you want — the DB connection is simply skipped when `toolsOnly` is enabled.
