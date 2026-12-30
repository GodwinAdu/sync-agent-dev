# @syncagent/server

The server side of [SyncAgent](https://syncagentdev.vercel.app). It keeps your API key and database password out of the browser, and limits what each user can reach.

```
browser  →  your route (@syncagent/server)  →  SyncAgent
            adds the secrets and the limits
```

## Install

```bash
npm install @syncagent/server
```

## Next.js, Remix, Hono, Bun, Deno

The handler takes a web `Request` and returns a `Response`. Mount it on a catch-all route:

```typescript
// Next.js: app/api/syncagent/[...path]/route.ts
import { createSyncAgentHandler } from "@syncagent/server";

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

## Express and Node

```typescript
import express from "express";
import { createSyncAgentHandler, toNodeHandler } from "@syncagent/server";

const app = express();
app.use("/api/syncagent", toNodeHandler(createSyncAgentHandler({ /* as above */ })));
```

## In the browser

```tsx
<SyncAgentChat config={{ endpoint: "/api/syncagent" }} />
<SyncAgentCustomerChat endpoint="/api/syncagent" />
```

## Options

| Option | Required | Description |
|--------|----------|-------------|
| `baseUrl` | yes | Where SyncAgent runs, such as `https://syncagent.example.com`. It receives your connection string |
| `apiKey` | yes | Your SyncAgent API key |
| `connectionString` | — | Your database. Leave it out if the agents only use custom tools or the knowledge base |
| `authorize(request)` | yes | Decides what the person behind the request may do |

## `authorize()`

Look the user up from your own session, never from the request body. Return `null` to refuse.

| Field | Default | Description |
|-------|---------|-------------|
| `database.filter` | required | Added to every query and write. `null` gives access to every record |
| `database.operations` | `["read"]` | `read`, `create`, `update`, `delete` |
| `database.confirmWrites` | `true` | Ask the user before every change |
| `database.sensitiveFields` | password, token, secret | Fields whose values are hidden |
| `database.maxResults` | — | Most records per query |
| `support.externalUserId` | — | Your id for this customer. Leave it out for visitors |
| `support.filter` | `{ userId: externalUserId }` | Limits the support agent's lookups |
| `support.metadata` | — | Saved with the conversation, for your support team |

An agent you leave out isn't available to that user. A filter with an `undefined` value is refused, so a missing `user.orgId` can't turn into access to everything.

## License

MIT
