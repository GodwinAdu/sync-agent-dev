# @syncagent/nextjs

Next.js SDK for [SyncAgent](https://syncagentdev.vercel.app): an AI agent for your database, and one for customer support.

Works with **MongoDB**, **PostgreSQL**, **MySQL**, **SQLite**, **SQL Server**, and **Supabase**.

## Install

```bash
npm install @syncagent/nextjs @syncagent/js @syncagent/react
```

```env
# .env.local (no NEXT_PUBLIC_ prefix: these stay on your server)
SYNCAGENT_KEY=sa_your_api_key
DATABASE_URL=postgresql://user:pass@host:5432/mydb
```

Create the API key in your SyncAgent [dashboard](https://syncagentdev.vercel.app/dashboard).

## Quick Start

**1. Add a route.** It holds the secrets and decides what each user may do.

```typescript
// app/api/syncagent/[...path]/route.ts
import { createSyncAgentHandler } from "@syncagent/nextjs/server";

export const POST = createSyncAgentHandler({
  baseUrl: process.env.SYNCAGENT_URL!,
  apiKey: process.env.SYNCAGENT_KEY!,
  connectionString: process.env.DATABASE_URL!,
  async authorize(request) {
    const user = await getUser(request); // your own session
    if (!user) return null;
    return {
      database: {
        filter: { organizationId: user.orgId },
        operations: user.isAdmin ? ["read", "create", "update", "delete"] : ["read"],
      },
      support: { externalUserId: user.id },
    };
  },
});
```

**2. Add the chat.** It only knows the route's path.

```tsx
// app/dashboard/page.tsx
import { SyncAgentChat } from "@syncagent/nextjs";

export default function DashboardPage() {
  return <SyncAgentChat config={{ endpoint: "/api/syncagent" }} />;
}
```

## Customer Support Chat

```tsx
import { SyncAgentCustomerChat } from "@syncagent/nextjs";

export default async function SupportPage() {
  const user = await getUser();
  return <SyncAgentCustomerChat endpoint="/api/syncagent" externalUserId={user?.id} title="Support" />;
}
```

With `externalUserId`, the chat skips the guest form. Which customer the conversation belongs to is decided by `support.externalUserId` in `authorize()`, not by this prop. Visitors who aren't signed in need `authorize()` to return `{ support: {} }` instead of `null`.

## What `authorize()` Returns

| Field | Default | Description |
|-------|---------|-------------|
| `database.filter` | required | Added to every query and write. `null` gives access to every record |
| `database.operations` | `["read"]` | `read`, `create`, `update`, `delete` |
| `database.confirmWrites` | `true` | Ask the user before every change |
| `database.sensitiveFields` | password, token, secret | Fields whose values are hidden |
| `database.maxResults` | — | Most records per query |
| `support.externalUserId` | — | Your id for this customer |
| `support.filter` | `{ userId: externalUserId }` | Limits the support agent's lookups |
| `support.metadata` | — | Saved with the conversation |

Leave out `database` or `support` to turn that agent off for the user. Return `null` to refuse the request.

## Custom Tools and Hooks

Functions can't be passed from a Server Component, so define tools in a Client Component:

```tsx
"use client";
import { SyncAgentChat } from "@syncagent/nextjs";

export function Chat() {
  return (
    <SyncAgentChat
      config={{
        endpoint: "/api/syncagent",
        tools: {
          searchProducts: {
            description: "Search products by name",
            inputSchema: { query: { type: "string", description: "Search text" } },
            execute: async ({ query }) => (await fetch(`/api/products?q=${encodeURIComponent(query)}`)).json(),
          },
        },
      }}
    />
  );
}
```

## Everything Else

All components, hooks and types of [`@syncagent/react`](https://www.npmjs.com/package/@syncagent/react) are exported from `@syncagent/nextjs`. Its README describes the props, theming, `useSyncAgent`, `useCustomerChat` and `useDualChat`.

## Moving From `createServerConfig()`

`createServerConfig()`, `createServerConfigFromEnv()`, `createCustomerServerConfig()` and `createDualServerConfig()` are deprecated. Next.js sends the props of a Client Component to the browser, so passing their result to one showed your API key and connection string to anyone who opened the page.

1. Add the route above, and move `filter`, `operations`, `confirmWrites` and `sensitiveFields` into `authorize()`
2. Replace `config={config}` with `config={{ endpoint: "/api/syncagent" }}`
3. Change the database password and API key that were used before

## License

MIT
