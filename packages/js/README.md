# @syncagent/js

Core JavaScript SDK for SyncAgent — add an AI database agent to any app.

## Install

```bash
npm install @syncagent/js
```

## Usage

```typescript
import { SyncAgentClient } from "@syncagent/js";

const agent = new SyncAgentClient({
  apiKey: "sa_your_api_key",
  baseUrl: "https://your-syncagent-instance.com",
  connectionString: process.env.DATABASE_URL, // your DB — never stored on our servers
});

// Streaming chat
await agent.chat(
  [{ role: "user", content: "Show me all active users" }],
  {
    onToken: (token) => process.stdout.write(token),
    onComplete: (text) => console.log("\n\nDone:", text),
  }
);

// Non-streaming
const result = await agent.chat([{ role: "user", content: "Count all orders" }]);
console.log(result.text);

// Get database schema
const schema = await agent.getSchema();
```

## API

### `new SyncAgentClient(config)`

| Option             | Type   | Required | Description                                    |
| ------------------ | ------ | -------- | ---------------------------------------------- |
| `apiKey`           | string | ✅       | Your SyncAgent API key                         |
| `baseUrl`          | string | ✅       | Your SyncAgent instance URL                    |
| `connectionString` | string | ✅       | Your database URL (sent at runtime, not stored) |

### `client.chat(messages, options?)`

| Option       | Type                       | Description              |
| ------------ | -------------------------- | ------------------------ |
| `onToken`    | `(token: string) => void`  | Called on each text chunk |
| `onComplete` | `(text: string) => void`   | Called when done          |
| `onError`    | `(error: Error) => void`   | Called on error           |
| `signal`     | `AbortSignal`              | For cancellation         |

### `client.getSchema()`

Returns `Promise<CollectionSchema[]>`.
