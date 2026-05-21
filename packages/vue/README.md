# @syncagent/vue

Vue 3 SDK for [SyncAgent](https://syncagentdev.vercel.app) — composables for AI database chat in Vue apps.

Works with **MongoDB**, **PostgreSQL**, **MySQL**, **SQLite**, **SQL Server**, and **Supabase**.

[![npm version](https://img.shields.io/npm/v/@syncagent/vue)](https://www.npmjs.com/package/@syncagent/vue)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](https://opensource.org/licenses/MIT)

## Get Your API Key

1. [Sign up](https://syncagentdev.vercel.app/auth/register) for a free account
2. Go to your [Dashboard](https://syncagentdev.vercel.app/dashboard) → **New Project** → choose your database type
3. Copy your API key (starts with `sa_`)

> Every new project gets a **14-day trial** with 500 free requests — no credit card required. After the trial, you get 100 free requests/month on the Free plan.

## Install

```bash
npm install @syncagent/vue @syncagent/js
```

## Quick Start

```vue
<script setup lang="ts">
import { ref } from "vue";
import { SyncAgentClient } from "@syncagent/js";
import { useSyncAgent } from "@syncagent/vue";

const client = new SyncAgentClient({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
  connectionString: import.meta.env.VITE_DATABASE_URL,
});

const { messages, isLoading, error, status, sendMessage, stop, reset } = useSyncAgent({ client });
const input = ref("");

function send() {
  if (!input.value.trim()) return;
  sendMessage(input.value);
  input.value = "";
}
</script>

<template>
  <div class="chat">
    <div v-if="status" class="status">⏳ {{ status.label }}</div>

    <div class="messages">
      <div v-for="(msg, i) in messages" :key="i" :class="['message', msg.role]">
        {{ msg.content }}
      </div>
    </div>

    <div v-if="error" class="error">⚠️ {{ error.message }}</div>

    <div class="input-row">
      <input v-model="input" @keydown.enter="send" placeholder="Ask about your data..." :disabled="isLoading" />
      <button @click="send" :disabled="isLoading || !input.trim()">Send</button>
      <button v-if="isLoading" @click="stop">Stop</button>
      <button @click="reset">Clear</button>
    </div>
  </div>
</template>
```

## Environment Variables

```env
# .env (Vite)
VITE_SYNCAGENT_KEY=sa_your_api_key
VITE_DATABASE_URL=mongodb+srv://user:pass@cluster/db
```

> ⚠️ **Security note**: In production, pass the connection string from your server/API route instead of exposing it in client-side env vars.

## Multi-tenant SaaS

```vue
<script setup lang="ts">
import { computed } from "vue";
import { SyncAgentClient } from "@syncagent/js";
import { useSyncAgent } from "@syncagent/vue";
import { useAuth } from "@/composables/auth";

const { user } = useAuth();

const client = computed(() => new SyncAgentClient({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
  connectionString: import.meta.env.VITE_DATABASE_URL,
  filter: { organizationId: user.value.orgId },
  operations: user.value.isAdmin
    ? ["read", "create", "update", "delete"]
    : ["read"],
}));

const { messages, isLoading, sendMessage } = useSyncAgent({
  client: client.value,
  context: { userId: user.value.id, page: "dashboard" },
});
</script>
```

## Custom Tools

```vue
<script setup lang="ts">
import { SyncAgentClient } from "@syncagent/js";
import { useSyncAgent } from "@syncagent/vue";

const client = new SyncAgentClient({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
  connectionString: import.meta.env.VITE_DATABASE_URL,
  tools: {
    sendNotification: {
      description: "Send a push notification to a user",
      inputSchema: {
        userId:  { type: "string", description: "User ID" },
        message: { type: "string", description: "Notification message" },
      },
      execute: async ({ userId, message }) => {
        await pushService.send(userId, message);
        return { sent: true };
      },
    },
  },
});

const { messages, sendMessage } = useSyncAgent({ client });
</script>
```

## Tools-only Mode

Use `toolsOnly: true` when you want the agent to only call your custom tools — no database access:

```vue
<script setup lang="ts">
import { SyncAgentClient } from "@syncagent/js";
import { useSyncAgent } from "@syncagent/vue";

const client = new SyncAgentClient({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
  toolsOnly: true,
  tools: {
    searchProducts: {
      description: "Search products by name",
      inputSchema: { query: { type: "string" } },
      execute: async ({ query }) => {
        const res = await fetch(`/api/products?q=${query}`);
        return res.json();
      },
    },
  },
});

const { messages, sendMessage } = useSyncAgent({ client });
</script>
```

## Customer Agent Mode

Use `useCustomerChat` to build customer support interfaces with Vue reactive state. This composable wraps the JS SDK's `customerChat` method, managing conversation state, escalation, and resolution as Vue `Ref` values.

```vue
<script setup lang="ts">
import { ref } from "vue";
import { SyncAgentClient } from "@syncagent/js";
import { useCustomerChat } from "@syncagent/vue";

const client = new SyncAgentClient({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
  connectionString: import.meta.env.VITE_DATABASE_URL,
  externalUserId: "user_abc123",
});

const {
  messages,
  conversationId,
  isLoading,
  isEscalated,
  isResolved,
  error,
  welcomeMessage,
  sendMessage,
  rateConversation,
  reset,
} = useCustomerChat({
  client,
  onEscalated: () => {
    console.log("Conversation escalated to a human agent");
  },
  onResolved: (id) => {
    console.log(`Conversation ${id} resolved`);
  },
});

const input = ref("");

function send() {
  if (!input.value.trim()) return;
  sendMessage(input.value);
  input.value = "";
}
</script>

<template>
  <div class="customer-chat">
    <div v-if="welcomeMessage" class="welcome">{{ welcomeMessage }}</div>

    <div class="messages">
      <div v-for="(msg, i) in messages" :key="i" :class="['message', msg.role]">
        {{ msg.content }}
      </div>
    </div>

    <div v-if="isEscalated" class="notice">🙋 You've been connected to a human agent.</div>
    <div v-if="isResolved" class="notice">
      ✅ Conversation resolved.
      <button @click="rateConversation(5)">Rate ⭐⭐⭐⭐⭐</button>
    </div>

    <div v-if="error" class="error">⚠️ {{ error.message }}</div>

    <div class="input-row">
      <input v-model="input" @keydown.enter="send" placeholder="Ask a question..." :disabled="isLoading" />
      <button @click="send" :disabled="isLoading || !input.trim()">Send</button>
      <button @click="reset">Clear</button>
    </div>
  </div>
</template>
```

### Return Values

| Name | Type | Description |
|------|------|-------------|
| `messages` | `Ref<Message[]>` | Conversation message history |
| `conversationId` | `Ref<string \| null>` | Current conversation ID |
| `isLoading` | `Ref<boolean>` | True while awaiting a response |
| `isEscalated` | `Ref<boolean>` | True when escalated to a human agent |
| `isResolved` | `Ref<boolean>` | True when the conversation is resolved |
| `error` | `Ref<Error \| null>` | Last error, if any |
| `welcomeMessage` | `Ref<string \| null>` | Welcome message (first interaction only) |
| `sendMessage` | `(content: string, metadata?: Record<string, any>) => Promise<void>` | Send a customer message |
| `rateConversation` | `(rating: number) => Promise<void>` | Rate the conversation (1-5) |
| `reset` | `() => void` | Clear all state and start fresh |

### `UseCustomerChatOptions`

| Option | Type | Description |
|--------|------|-------------|
| `client` | `SyncAgentClient` | Required. Must be configured with `externalUserId` |
| `onEscalated` | `() => void` | Called when the conversation is escalated to a human agent |
| `onResolved` | `(conversationId: string) => void` | Called when the conversation is resolved |

### Guest Identification

When no `externalUserId` is provided, the composable activates a guest identification flow. Guests must identify themselves before sending messages. The composable exposes reactive refs and a method for managing this flow.

#### Guest Fields from `useCustomerChat`

| Name | Type | Description |
|------|------|-------------|
| `isIdentified` | `Ref<boolean>` | `true` when the guest has been identified (via form or stored identity) |
| `guestIdentity` | `Ref<GuestIdentity \| null>` | The current guest identity object, or `null` if not yet identified |
| `identifyGuest` | `(data: { name: string; email: string; phone?: string }) => void` | Submit guest identification data — validates, generates ID, persists, and transitions state |

#### Using the `GuestIdentificationForm` Component

The `GuestIdentificationForm` SFC provides a ready-made form with built-in validation. It emits a `submit` event with the complete `GuestIdentity` when the guest provides valid data.

```vue
<script setup lang="ts">
import { SyncAgentClient } from "@syncagent/js";
import { useCustomerChat, GuestIdentificationForm } from "@syncagent/vue";
import type { GuestIdentity, GuestFormConfig } from "@syncagent/vue";

const client = new SyncAgentClient({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
});

const { messages, isIdentified, sendMessage, identifyGuest } = useCustomerChat({
  client,
  onGuestIdentified: (identity) => {
    console.log("Guest identified:", identity.name, identity.email);
  },
});

const formConfig: GuestFormConfig = {
  title: "Welcome!",
  subtitle: "Tell us a bit about yourself to get started.",
  submitButtonText: "Start Chat",
  namePlaceholder: "Your name",
  emailPlaceholder: "you@example.com",
};

function handleGuestSubmit(identity: GuestIdentity) {
  identifyGuest(identity);
}
</script>

<template>
  <div class="chat">
    <GuestIdentificationForm
      v-if="!isIdentified"
      :config="formConfig"
      class-name="guest-form"
      @submit="handleGuestSubmit"
    />

    <div v-else>
      <div v-for="(msg, i) in messages" :key="i" :class="msg.role">
        {{ msg.content }}
      </div>
      <!-- chat input here -->
    </div>
  </div>
</template>
```

#### Manual Guest Identification via Composable

You can build your own form and call `identifyGuest` directly:

```vue
<script setup lang="ts">
import { ref } from "vue";
import { SyncAgentClient } from "@syncagent/js";
import { useCustomerChat } from "@syncagent/vue";

const client = new SyncAgentClient({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
});

const { isIdentified, guestIdentity, identifyGuest, error, messages, sendMessage } = useCustomerChat({
  client,
  onGuestIdentified: (identity) => {
    console.log("Guest identified:", identity.guestId);
  },
});

const name = ref("");
const email = ref("");
const phone = ref("");

function submitGuestForm() {
  identifyGuest({
    name: name.value,
    email: email.value,
    phone: phone.value || undefined,
  });
}
</script>

<template>
  <div>
    <form v-if="!isIdentified" @submit.prevent="submitGuestForm">
      <input v-model="name" placeholder="Name" required />
      <input v-model="email" type="email" placeholder="Email" required />
      <input v-model="phone" type="tel" placeholder="Phone (optional)" />
      <button type="submit">Start Chat</button>
      <p v-if="error" class="error">{{ error.message }}</p>
    </form>

    <div v-else>
      <p>Welcome, {{ guestIdentity?.name }}!</p>
      <div v-for="(msg, i) in messages" :key="i" :class="msg.role">
        {{ msg.content }}
      </div>
      <!-- chat input here -->
    </div>
  </div>
</template>
```

> **Note:** If `identifyGuest` is called with invalid data (empty name or invalid email), the `error` ref is set with a validation message and `isIdentified` remains `false`. Messages cannot be sent until the guest is identified.

### Dual Mode (Database + Customer Agent)

> ⚠️ **Deprecated:** `createDual()` will be removed in a future major version. Use `useDualChat()` instead — pass `externalUserId` directly to enable both modes on a single instance.

**Legacy pattern (deprecated):**

```vue
<script setup lang="ts">
import { SyncAgentClient } from "@syncagent/js";
import { useSyncAgent, useCustomerChat } from "@syncagent/vue";

const { db, support } = SyncAgentClient.createDual({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
  connectionString: import.meta.env.VITE_DATABASE_URL,
  externalUserId: "customer_123",
});

// Database agent for admin queries
const { messages: adminMessages, sendMessage: adminSend } = useSyncAgent({ client: db });

// Customer agent for support
const { messages: supportMessages, sendMessage: supportSend } = useCustomerChat({ client: support });
</script>
```

**Before (deprecated):**

```vue
<script setup lang="ts">
import { SyncAgentClient } from "@syncagent/js";
import { useSyncAgent, useCustomerChat } from "@syncagent/vue";

const { db, support } = SyncAgentClient.createDual({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
  connectionString: import.meta.env.VITE_DATABASE_URL,
  externalUserId: "customer_123",
});

const { messages: adminMessages, sendMessage: adminSend } = useSyncAgent({ client: db });
const { messages: supportMessages, sendMessage: supportSend } = useCustomerChat({ client: support });
</script>
```

**After (recommended):**

```vue
<script setup lang="ts">
import { SyncAgentClient } from "@syncagent/js";
import { useDualChat } from "@syncagent/vue";

const dualClient = SyncAgentClient.createDual({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
  connectionString: import.meta.env.VITE_DATABASE_URL,
  externalUserId: "customer_123",
});

const { db, support } = useDualChat({ client: dualClient });
</script>
```

## Unified Dual Mode

The `useDualChat()` composable provides a single reactive interface for both database and customer chat on the same client instance. Pass `externalUserId` to a `DualClient` to enable both `db` (database agent) and `support` (customer agent) namespaces from one setup.

```vue
<script setup lang="ts">
import { ref } from "vue";
import { SyncAgentClient } from "@syncagent/js";
import { useDualChat } from "@syncagent/vue";

const dualClient = SyncAgentClient.createDual({
  apiKey: import.meta.env.VITE_SYNCAGENT_KEY,
  connectionString: import.meta.env.VITE_DATABASE_URL,
  externalUserId: "user_abc123",
});

const { db, support } = useDualChat({ client: dualClient });

const dbInput = ref("");
const supportInput = ref("");

function sendDbMessage() {
  if (!dbInput.value.trim()) return;
  db.sendMessage(dbInput.value);
  dbInput.value = "";
}

function sendSupportMessage() {
  if (!supportInput.value.trim()) return;
  support.sendMessage(supportInput.value);
  supportInput.value = "";
}
</script>

<template>
  <div class="dual-chat">
    <!-- Database Agent -->
    <div class="panel">
      <h3>Database Agent</h3>
      <div v-for="(msg, i) in db.messages" :key="'db-' + i" :class="msg.role">
        {{ msg.content }}
      </div>
      <input v-model="dbInput" @keydown.enter="sendDbMessage" placeholder="Query your data..." />
      <button @click="sendDbMessage" :disabled="db.isLoading">Send</button>
    </div>

    <!-- Customer Support -->
    <div class="panel">
      <h3>Customer Support</h3>
      <div v-for="(msg, i) in support.messages" :key="'support-' + i" :class="msg.role">
        {{ msg.content }}
      </div>
      <input v-model="supportInput" @keydown.enter="sendSupportMessage" placeholder="Ask support..." />
      <button @click="sendSupportMessage" :disabled="support.isLoading">Send</button>
    </div>
  </div>
</template>
```

### `DualChatReturn`

All properties are Vue reactive refs.

#### `db` namespace

| Name | Type | Description |
|------|------|-------------|
| `db.messages` | `Ref<Message[]>` | Database agent conversation history |
| `db.isLoading` | `Ref<boolean>` | True while the database agent is streaming |
| `db.error` | `Ref<Error \| null>` | Last error from the database agent |
| `db.status` | `Ref<{ step: string; label: string } \| null>` | Live status (connecting, querying, thinking, done) |
| `db.lastData` | `Ref<ToolData \| null>` | Last DB query result |
| `db.sendMessage` | `(content: string) => Promise<void>` | Send a message to the database agent |
| `db.stop` | `() => void` | Abort the current database agent stream |
| `db.reset` | `() => void` | Clear database agent messages |

#### `support` namespace

| Name | Type | Description |
|------|------|-------------|
| `support.messages` | `Ref<Message[]>` | Customer support conversation history |
| `support.conversationId` | `Ref<string \| null>` | Current support conversation ID |
| `support.isLoading` | `Ref<boolean>` | True while awaiting a support response |
| `support.isEscalated` | `Ref<boolean>` | True when escalated to a human agent |
| `support.isResolved` | `Ref<boolean>` | True when the conversation is resolved |
| `support.error` | `Ref<Error \| null>` | Last error from the support agent |
| `support.welcomeMessage` | `Ref<string \| null>` | Welcome message (first interaction only) |
| `support.sendMessage` | `(content: string, metadata?: Record<string, any>) => Promise<void>` | Send a message to customer support |
| `support.rateConversation` | `(rating: number) => Promise<void>` | Rate the support conversation (1-5) |
| `support.reset` | `() => void` | Clear support state and start fresh |

### `UseDualChatOptions`

| Option | Type | Required | Description |
|--------|------|----------|-------------|
| `client` | `DualClient` | Yes | A client created via `SyncAgentClient.createDual()` with `externalUserId` |
| `context` | `Record<string, any>` | No | Extra context injected into every message for both agents |
| `onData` | `(data: ToolData) => void` | No | Called when the database agent tool returns data |
| `onEscalated` | `() => void` | No | Called when the support conversation is escalated to a human agent |
| `onResolved` | `(conversationId: string) => void` | No | Called when the support conversation is resolved |

### Error Handling

If `useDualChat()` is called without a valid `DualClient` instance, it throws:

```
useDualChat: a valid DualClient instance is required
```

Ensure you pass a client created via `SyncAgentClient.createDual()` with a valid `externalUserId`.

## API Reference

### `useSyncAgent(options)`

| Option | Type | Description |
|--------|------|-------------|
| `client` | `SyncAgentClient` | Required. Create with `new SyncAgentClient(config)` |
| `context` | `Record<string,any>` | Extra context injected into every message |
| `onData` | `(data: ToolData) => void` | Called when a DB tool returns data |

### Returns

| Name | Type | Description |
|------|------|-------------|
| `messages` | `Readonly<Ref<Message[]>>` | Conversation history |
| `isLoading` | `Readonly<Ref<boolean>>` | True while streaming |
| `error` | `Readonly<Ref<Error\|null>>` | Last error |
| `status` | `Readonly<Ref<{step,label}\|null>>` | Live status (connecting, querying, thinking, done) |
| `lastData` | `Readonly<Ref<ToolData\|null>>` | Last DB query result |
| `sendMessage` | `(content: string) => Promise<void>` | Send a message |
| `stop` | `() => void` | Abort current stream |
| `reset` | `() => void` | Clear all messages |

## Supported Databases

| Database | Connection String Format |
|----------|------------------------|
| MongoDB | `mongodb+srv://user:pass@cluster.mongodb.net/mydb` |
| PostgreSQL | `postgresql://user:pass@host:5432/mydb` |
| MySQL | `mysql://user:pass@host:3306/mydb` |
| SQLite | `/absolute/path/to/database.sqlite` |
| SQL Server | `Server=host,1433;Database=mydb;User Id=user;Password=pass;Encrypt=true;` |
| Supabase | `https://xxx.supabase.co\|your-anon-key` |

## Security

- Your database connection string is **never stored** on SyncAgent servers
- Passed at runtime, used once, immediately discarded
- API keys are hashed with bcrypt — raw keys are never stored

## Plans & Pricing

| Plan | Requests/mo | Collections | Price |
|------|-------------|-------------|-------|
| Free (+ 14-day trial) | 100 (500 during trial) | 5 | GH₵0 |
| Starter | 5,000 | 20 | GH₵150/mo |
| Pro | 50,000 | Unlimited | GH₵500/mo |
| Enterprise | Unlimited | Unlimited | Custom |

[View full pricing →](https://syncagentdev.vercel.app/pricing)

## Resources

- [Documentation](https://syncagentdev.vercel.app/docs)
- [Dashboard](https://syncagentdev.vercel.app/dashboard)
- [Pricing](https://syncagentdev.vercel.app/pricing)
- [Changelog](https://syncagentdev.vercel.app/changelog)

## License

MIT
