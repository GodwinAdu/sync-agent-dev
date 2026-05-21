# Design Document: Customer Agent Mode

## Overview

Customer Agent Mode transforms SyncAgent from a pure AI database assistant into a dual-purpose platform that also serves as a customer-facing support and engagement agent. This design extends the existing architecture — preserving the current `/api/v1/chat` flow, Project model, and Conversation model — while adding new subsystems for knowledge retrieval (RAG), multi-channel message ingestion, human handoff, conversation flows, analytics, and real-time agent inbox.

The core architectural principle is **additive extension**: every new capability is layered on top of existing infrastructure. The existing database agent mode continues to work unchanged. When a Project enables customer agent mode, additional middleware activates: the Knowledge Base injects RAG context into the system prompt, the Channel Router normalizes inbound messages from external channels, the Handoff Engine monitors escalation rules, and the Live Inbox provides real-time connectivity for human agents via Pusher Channels.

### Key Design Decisions

1. **MongoDB Atlas Vector Search** for embeddings — avoids adding a separate vector DB (Pinecone, Weaviate) since the platform already uses MongoDB. Atlas Vector Search supports cosine similarity natively.
2. **Pusher Channels** for real-time — Vercel-compatible managed WebSocket service. API routes publish events via `pusher.trigger()`, Live Inbox clients subscribe via Pusher's client SDK. No custom server needed. Free tier: 200k messages/day, 100 concurrent connections.
3. **Channel Router as a unified ingestion layer** — all channels (WhatsApp, Email, SMS, Slack, Discord, Widget) normalize into the same Conversation message format before hitting the agent.
4. **Conversation state machine** — conversations transition through defined statuses (`open` → `pending_handoff` → `human_assigned` → `resolved` → `closed`) with guards preventing invalid transitions.
5. **Existing auth preserved** — API key auth for SDK/widget, JWT for dashboard. Human agents authenticate via JWT. Pusher private channels use a Next.js API route (`/api/pusher/auth`) for authorization.

---

## Architecture

### High-Level System Diagram

```mermaid
graph TB
    subgraph "Client Layer"
        W[Widget / SDK]
        WA[WhatsApp]
        EM[Email]
        SM[SMS / Twilio]
        SL[Slack]
        DC[Discord]
        LI[Live Inbox Dashboard]
    end

    subgraph "Ingestion Layer"
        CR[Channel Router]
        WH_IN[Webhook Receivers]
    end

    subgraph "Core Engine"
        CA[Customer Agent]
        HE[Handoff Engine]
        KB[Knowledge Base / RAG]
        CF[Conversation Flow Engine]
        SP[System Prompt Builder]
        ORC[Orchestrator]
        DB_TOOLS[Database Tools]
    end

    subgraph "Real-Time Layer"
        PS[Pusher Channels]
    end

    subgraph "Data Layer"
        MONGO[(MongoDB Atlas)]
        VS[(Atlas Vector Search)]
    end

    subgraph "Analytics"
        AE[Analytics Engine]
        SENT[Sentiment Analyzer]
    end

    W --> CR
    WA --> WH_IN --> CR
    EM --> WH_IN --> CR
    SM --> WH_IN --> CR
    SL --> WH_IN --> CR
    DC --> WH_IN --> CR

    CR --> CA
    CA --> KB
    CA --> CF
    CA --> SP
    SP --> ORC --> DB_TOOLS
    CA --> HE
    HE --> PS
    PS --> LI

    CA --> MONGO
    KB --> VS
    AE --> MONGO
    SENT --> AE
```

### Deployment Architecture

```mermaid
graph LR
    subgraph "Vercel"
        NEXT[Next.js App Router]
        API[API Routes]
        AUTH_RT[/api/pusher/auth]
    end

    subgraph "Managed Services"
        PS[Pusher Channels]
    end

    subgraph "MongoDB Atlas"
        DB[(Platform DB)]
        VEC[(Vector Index)]
    end

    subgraph "External Services"
        OAI[OpenAI API]
        TWI[Twilio]
        WA_API[WhatsApp Business API]
        SMTP[SMTP / Email]
    end

    NEXT --> API
    API --> DB
    API --> PS
    AUTH_RT --> PS
    API --> OAI
    API --> VEC
```

The entire application deploys to Vercel as a single Next.js app. Real-time events are handled by Pusher Channels (managed service). API routes publish events via `pusher.trigger()` server-side, and the Live Inbox dashboard subscribes to private channels via Pusher's client SDK. Authorization for private channels is handled by a Next.js API route (`/api/pusher/auth`) that validates the user's JWT before granting access to project-specific channels.

---

## Components and Interfaces

### 1. Extended Project Model

The existing `IProject` interface gains a `customerAgent` configuration block:

```typescript
interface IProjectCustomerAgent {
  enabled: boolean;
  persona: {
    name: string;           // max 50 chars
    avatarUrl: string;      // HTTPS URL
    welcomeMessage: string; // max 500 chars
    toneDirective: string;  // max 200 chars — injected into system prompt
    fallbackMessage: string; // max 500 chars
  };
  businessHours: {
    enabled: boolean;
    timezone: string;       // IANA timezone e.g. "America/New_York"
    schedule: { day: number; start: string; end: string }[]; // 0=Sun, "09:00"
    autoReply: string;      // max 500 chars — sent outside hours
  };
  escalation: {
    rules: IEscalationRule[];
    timeoutMinutes: number; // 1-60, default 5
  };
  channels: IChannelConfig[];
  confirmWrites: boolean;   // require customer confirmation for writes
  knowledgeBaseId: mongoose.Types.ObjectId | null;
}

interface IEscalationRule {
  id: string;
  name: string;
  type: "sentiment" | "keyword" | "repeated_failure" | "manual_request";
  config: Record<string, any>; // e.g. { threshold: -0.5 } or { keywords: ["speak to human"] }
  priority: number;            // higher = evaluated first
  isActive: boolean;
}

interface IChannelConfig {
  type: "whatsapp" | "email" | "sms" | "slack" | "discord";
  status: "connected" | "disconnected" | "error";
  credentials: Record<string, string>; // encrypted at rest
  activatedAt: Date | null;
  lastError: string | null;
}
```

### 2. Extended Conversation Model

The existing `IConversation` gains status, channel, and assignment fields:

```typescript
interface IConversation extends Document {
  // ... existing fields preserved ...
  projectId: mongoose.Types.ObjectId;
  externalUserId: string | null;
  title: string;
  messages: IConversationMessage[];
  metadata: Record<string, any>;

  // New fields for customer agent mode
  status: "open" | "pending_handoff" | "human_assigned" | "resolved" | "closed";
  channel: "widget" | "whatsapp" | "email" | "sms" | "slack" | "discord";
  assignedTo: mongoose.Types.ObjectId | null;  // Human agent userId
  escalationReason: string | null;
  sentimentScore: number | null;               // -1.0 to 1.0
  satisfactionRating: number | null;           // 1-5
  resolvedAt: Date | null;
  resolvedBy: "ai" | "human" | null;
  dbOperations: IDbOperationLog[];
  deliveryStatus: "ok" | "failed" | null;
  deliveryError: string | null;
}

interface IConversationMessage {
  role: "user" | "assistant" | "human_agent" | "system";
  content: string;
  timestamp: Date;
  channel?: string;
  attachments?: { type: string; url: string; placeholder: string }[];
}

interface IDbOperationLog {
  type: "read" | "create" | "update" | "delete";
  collection: string;
  success: boolean;
  timestamp: Date;
}
```

### 3. Knowledge Base Model

```typescript
interface IKnowledgeBase extends Document {
  projectId: mongoose.Types.ObjectId;
  documents: IKBDocument[];
  totalChunks: number;
  createdAt: Date;
  updatedAt: Date;
}

interface IKBDocument {
  id: string;
  title: string;
  type: "pdf" | "url" | "markdown";
  sourceUrl?: string;
  sizeBytes: number;
  chunkCount: number;
  status: "processing" | "ready" | "error";
  error?: string;
  uploadedAt: Date;
}

interface IKBChunk extends Document {
  projectId: mongoose.Types.ObjectId;
  documentId: string;
  content: string;
  embedding: number[];       // 1536-dim (text-embedding-3-small)
  metadata: {
    documentTitle: string;
    chunkIndex: number;
    pageNumber?: number;
  };
}
```

The `IKBChunk` collection has a MongoDB Atlas Vector Search index on the `embedding` field with cosine similarity.

### 4. Conversation Flow Model

```typescript
interface IConversationFlow extends Document {
  projectId: mongoose.Types.ObjectId;
  name: string;
  triggerPhrases: string[];
  priority: number;          // higher = selected first on conflict
  isActive: boolean;
  nodes: IFlowNode[];
  createdAt: Date;
  updatedAt: Date;
}

interface IFlowNode {
  id: string;
  type: "decision" | "response" | "terminal";
  content: string;           // message to display
  options?: { label: string; nextNodeId: string }[];
  terminalAction?: "resolve" | "escalate";
  isEntry?: boolean;         // true for the root node
}
```

### 5. Channel Router Interface

```typescript
interface ChannelMessage {
  channel: "whatsapp" | "email" | "sms" | "slack" | "discord";
  senderId: string;          // phone, email, slack user ID, discord user ID
  content: string;
  timestamp: Date;
  metadata: Record<string, any>;  // channel-specific (thread ID, subject, etc.)
  attachments?: { type: string; url: string }[];
}

interface IChannelRouter {
  /** Normalize an inbound webhook payload into a ChannelMessage */
  normalize(channel: string, rawPayload: any): ChannelMessage;

  /** Find or create a conversation for this message */
  routeInbound(projectId: string, message: ChannelMessage): Promise<IConversation>;

  /** Deliver an outbound message to the customer's channel */
  deliverOutbound(conversation: IConversation, content: string): Promise<{ success: boolean; error?: string }>;

  /** Retry a failed delivery (up to 3 attempts) */
  retryDelivery(conversation: IConversation, content: string, attempt: number): Promise<{ success: boolean; error?: string }>;
}
```

### 6. Handoff Engine Interface

```typescript
interface IHandoffEngine {
  /** Evaluate escalation rules against a conversation turn */
  evaluate(project: IProject, conversation: IConversation, latestMessage: string): Promise<EscalationResult>;

  /** Transition conversation to pending_handoff and notify agents */
  escalate(conversation: IConversation, reason: string, ruleId: string): Promise<void>;

  /** Assign conversation to a human agent */
  assign(conversationId: string, agentId: string): Promise<{ success: boolean; error?: string }>;

  /** Mark conversation as resolved by human */
  resolve(conversationId: string, agentId: string): Promise<void>;

  /** Handle timeout — no agent accepted within configured period */
  handleTimeout(conversation: IConversation): Promise<void>;
}

interface EscalationResult {
  shouldEscalate: boolean;
  reason?: string;
  ruleId?: string;
}
```

### 7. Knowledge Base Service Interface

```typescript
interface IKnowledgeBaseService {
  /** Upload and process a document (PDF, URL, or Markdown) */
  ingestDocument(projectId: string, input: { type: "pdf" | "url" | "markdown"; content: Buffer | string; title: string }): Promise<IKBDocument>;

  /** Delete a document and its chunks */
  deleteDocument(projectId: string, documentId: string): Promise<void>;

  /** Retrieve top-k similar chunks for a query */
  search(projectId: string, query: string, topK?: number): Promise<{ content: string; documentTitle: string; documentId: string; score: number }[]>;
}
```

### 8. Analytics Engine Interface

```typescript
interface IAnalyticsEngine {
  /** Compute resolution rate for a time period */
  getResolutionRate(projectId: string, period: "daily" | "weekly" | "monthly", range: { start: Date; end: Date }): Promise<number>;

  /** Compute average response time */
  getAvgResponseTime(projectId: string, period: "daily" | "weekly" | "monthly", range: { start: Date; end: Date }): Promise<number>;

  /** Get satisfaction scores */
  getSatisfactionScore(projectId: string, period: "daily" | "weekly" | "monthly", range: { start: Date; end: Date }): Promise<number>;

  /** Get common topics */
  getCommonTopics(projectId: string, range: { start: Date; end: Date }, limit?: number): Promise<{ topic: string; count: number }[]>;

  /** Get handoff metrics */
  getHandoffMetrics(projectId: string, period: "daily" | "weekly" | "monthly", range: { start: Date; end: Date }): Promise<{ total: number; avgResolutionMinutes: number; reasons: { reason: string; count: number }[] }>;

  /** Classify conversation topic on resolution */
  classifyTopic(conversation: IConversation): Promise<string>;

  /** Compute sentiment for a message */
  analyzeSentiment(text: string): Promise<number>;
}
```

### 9. Real-Time Layer (Pusher Channels)

Since the app deploys to Vercel (serverless), persistent WebSocket connections are not possible from API routes. Instead, we use **Pusher Channels** as a managed real-time service.

#### Architecture

- **Server-side (API routes)**: Import `pusher` and call `pusher.trigger(channel, event, data)` whenever a real-time event occurs (escalation, new message, status change).
- **Client-side (Live Inbox)**: Import `pusher-js` and subscribe to private channels. Pusher handles reconnection, buffering, and delivery guarantees.
- **Authorization**: Private channels (e.g., `private-project-{projectId}`) require auth. A Next.js API route at `/api/pusher/auth` validates the user's JWT and returns a signed auth token.

#### Pusher Configuration

```typescript
// lib/realtime/pusher-server.ts
import Pusher from "pusher";

export const pusher = new Pusher({
  appId: process.env.PUSHER_APP_ID!,
  key: process.env.NEXT_PUBLIC_PUSHER_KEY!,
  secret: process.env.PUSHER_SECRET!,
  cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
  useTLS: true,
});
```

```typescript
// lib/realtime/pusher-client.ts (used in Live Inbox)
import PusherClient from "pusher-js";

export const pusherClient = new PusherClient(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
  cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
  authEndpoint: "/api/pusher/auth",
});
```

#### Channel Naming Convention

| Channel | Purpose | Auth |
|---|---|---|
| `private-project-{projectId}` | All events for a project's Live Inbox | JWT required |
| `private-conversation-{conversationId}` | Per-conversation messages (for agents viewing a specific chat) | JWT required |
| `presence-inbox-{projectId}` | Agent online/away/offline presence tracking | JWT required |

#### Events Published (Server → Client)

```typescript
interface PusherEvents {
  // Published to private-project-{projectId}
  "conversation:new": { conversationId: string; preview: ConversationPreview };
  "conversation:updated": { conversationId: string; status: string; assignedTo?: string };
  "notification:escalation": { conversationId: string; reason: string };
  "channel:status_changed": { channel: string; status: string };

  // Published to private-conversation-{conversationId}
  "conversation:message": { conversationId: string; message: IConversationMessage };

  // Presence events (automatic via presence-inbox-{projectId})
  // pusher:member_added, pusher:member_removed — used for agent status
}
```

#### Client Actions (Client → Server via API routes)

Since Pusher is unidirectional (server publishes, client subscribes), client actions go through standard API routes:

| Action | API Route | Method |
|---|---|---|
| Set agent status | `POST /api/v1/inbox/status` | `{ status: "online" | "away" | "offline" }` |
| Accept conversation | `POST /api/v1/inbox/accept` | `{ conversationId }` |
| Send message | `POST /api/v1/inbox/message` | `{ conversationId, content }` |
| Resolve conversation | `POST /api/v1/inbox/resolve` | `{ conversationId }` |

These API routes update MongoDB and then call `pusher.trigger()` to broadcast the change to all connected clients.

#### Presence Channel for Agent Status

The `presence-inbox-{projectId}` channel automatically tracks which agents are online. When an agent subscribes, Pusher fires `pusher:member_added`; when they disconnect, `pusher:member_removed`. The Live Inbox uses this to show agent availability without polling.

#### Publishing Example (in Handoff Engine)

```typescript
// When escalation is triggered:
await pusher.trigger(`private-project-${projectId}`, "notification:escalation", {
  conversationId: conversation._id.toString(),
  reason: escalationReason,
});
```

### 10. Extended Webhook Events

The existing webhook system (`lib/webhooks/dispatch.ts`) is extended with new event types:

```typescript
// New events added to Webhook model's events enum
type WebhookEvent =
  | "usage.50" | "usage.80" | "usage.100" | "request.error"  // existing
  | "conversation.created"
  | "conversation.escalated"
  | "conversation.resolved"
  | "conversation.db_operation";
```

---

## Data Models

### MongoDB Collections (New)

| Collection | Purpose | Key Indexes |
|---|---|---|
| `knowledgebases` | Per-project KB metadata | `{ projectId: 1 }` |
| `kbchunks` | Vector chunks for RAG | Atlas Vector Search on `embedding`, `{ projectId: 1, documentId: 1 }` |
| `conversationflows` | Decision tree definitions | `{ projectId: 1, isActive: 1 }` |
| `humanagents` | Agent availability/routing | `{ projectId: 1, userId: 1 }` |

### MongoDB Collections (Extended)

| Collection | Changes |
|---|---|
| `projects` | Add `customerAgent` subdocument |
| `conversations` | Add `status`, `channel`, `assignedTo`, `escalationReason`, `sentimentScore`, `satisfactionRating`, `resolvedAt`, `resolvedBy`, `dbOperations`, `deliveryStatus`, `deliveryError` fields |
| `webhooks` | Extend `events` enum with conversation events |

### Human Agent Model

```typescript
interface IHumanAgent extends Document {
  projectId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  status: "online" | "away" | "offline";
  skills: string[];
  maxConcurrent: number;     // max simultaneous conversations
  activeConversations: number;
  lastActiveAt: Date;
}
```

### Conversation Status State Machine

```mermaid
stateDiagram-v2
    [*] --> open: Message received
    open --> pending_handoff: Escalation rule triggered
    open --> resolved: AI resolves
    pending_handoff --> human_assigned: Agent accepts
    pending_handoff --> open: Timeout + no agent (fallback to AI)
    human_assigned --> resolved: Agent resolves
    resolved --> open: New message from customer
    resolved --> closed: TTL expires or manual close
    closed --> [*]
```

### Embedding Pipeline

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant API as Upload API
    participant Parser as Document Parser
    participant Chunker as Text Chunker
    participant OAI as OpenAI Embeddings
    participant DB as MongoDB Atlas

    Dev->>API: Upload PDF/URL/Markdown
    API->>Parser: Extract text
    Parser->>Chunker: Split into ~500 token chunks
    Chunker->>OAI: Generate embeddings (text-embedding-3-small)
    OAI-->>DB: Store chunks + vectors
    DB-->>API: Document ready
    API-->>Dev: Success response
```

### Customer Agent Request Flow

```mermaid
sequenceDiagram
    participant C as Customer
    participant CR as Channel Router
    participant CA as Customer Agent
    participant KB as Knowledge Base
    participant HE as Handoff Engine
    participant DB as Database Tools
    participant PS as Pusher

    C->>CR: Send message (any channel)
    CR->>CA: Normalized message + conversation
    CA->>KB: Search for relevant context (top 5)
    KB-->>CA: RAG chunks
    CA->>HE: Evaluate escalation rules
    alt Escalation triggered
        HE->>PS: pusher.trigger("notification:escalation")
        PS-->>C: "Connecting you to a human agent"
    else No escalation
        CA->>DB: Query/mutate if needed
        DB-->>CA: Results
        CA-->>CR: AI response
        CR-->>C: Deliver via original channel
    end
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Multi-tenant filter enforcement

*For any* mandatory filter configuration and any database query executed by the Customer Agent, the query filter object SHALL always include all key-value pairs from the mandatory filter, ensuring customer data isolation regardless of what the customer asks.

**Validates: Requirements 1.2, 1.5**

### Property 2: Collection access filtering

*For any* project configuration with allowedCollections and blockedCollections lists, and any set of discovered database collections, the schema presented to the agent SHALL contain only collections that are in the allowed list (if non-empty) AND not in the blocked list.

**Validates: Requirements 1.5**

### Property 3: Database operation logging

*For any* database operation executed during a customer conversation (of type read, create, update, or delete, targeting any collection, with any success/failure outcome), the conversation's dbOperations array SHALL grow by exactly one entry containing the operation type, collection name, success boolean, and a timestamp.

**Validates: Requirements 1.7**

### Property 4: Channel message routing (create-or-append)

*For any* channel type, sender identifier, and project, calling routeInbound SHALL either create a new conversation (if no open conversation exists for that sender in that project) or append the message to the most recently updated open conversation for that sender — never creating a duplicate when an open conversation already exists.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5**

### Property 5: Message normalization

*For any* valid inbound channel payload (from any supported channel, with or without attachments), the normalized message SHALL have role="user", a non-empty content string, a valid timestamp, and the source channel identifier stored in metadata. If attachments are present, the message SHALL contain attachment references and a text placeholder for each attachment.

**Validates: Requirements 2.6, 2.9**

### Property 6: Outbound channel consistency

*For any* conversation with a recorded source channel, outbound message delivery SHALL target the same channel that the customer used to initiate the conversation.

**Validates: Requirements 2.7**

### Property 7: Delivery failure after retries

*For any* conversation where outbound delivery fails on all 3 retry attempts, the conversation SHALL have deliveryStatus set to "failed" and deliveryError set to a non-empty string describing the failure reason.

**Validates: Requirements 2.8**

### Property 8: Text chunking round-trip

*For any* markdown or plain text input, chunking the text and then concatenating all chunks (in order) SHALL produce a string equal to the original input. Additionally, each individual chunk SHALL be at most the configured maximum chunk size in tokens.

**Validates: Requirements 3.3**

### Property 9: Knowledge Base search result bounds

*For any* query against a Knowledge Base with any number of stored chunks, the search SHALL return at most 5 results, each with a cosine similarity score between 0 and 1, ordered by descending score.

**Validates: Requirements 3.4, 3.5**

### Property 10: Conversation flow validation

*For any* flow definition submitted by a developer, the validator SHALL accept it only if it contains at least one trigger condition, at least one decision node, and at least one terminal node. Flows with circular references or non-terminal nodes with no outgoing branches SHALL be rejected.

**Validates: Requirements 4.1, 4.7**

### Property 11: Flow trigger selection by priority

*For any* customer message and set of active conversation flows where multiple flows have trigger phrases matching the message, the flow engine SHALL select the flow with the highest priority value.

**Validates: Requirements 4.2, 4.3**

### Property 12: Flow traversal correctness

*For any* valid flow tree and sequence of user option selections that match available branches, the flow engine SHALL advance the current position to the correct next node. For any input that does not match any available branch at a decision node, the flow engine SHALL return a fallback signal indicating flow exit.

**Validates: Requirements 4.4, 4.6**

### Property 13: Conversation state machine transitions

*For any* conversation, the following state transitions SHALL be the only valid transitions: open→pending_handoff (escalation), open→resolved (AI resolves), pending_handoff→human_assigned (agent accepts), pending_handoff→open (timeout fallback), human_assigned→resolved (agent resolves), resolved→open (new customer message), resolved→closed (TTL/manual). Any attempt to perform an invalid transition SHALL be rejected. Additionally, accepting an already-assigned conversation SHALL fail.

**Validates: Requirements 5.2, 5.3, 5.4, 5.6**

### Property 14: Escalation rule evaluation order

*For any* set of escalation rules with distinct priorities and any conversation content, the Handoff Engine SHALL evaluate rules in descending priority order and return the first matching rule. If no rules match, no escalation SHALL occur.

**Validates: Requirements 5.1**

### Property 15: AI response suppression in assigned state

*For any* conversation with status "human_assigned", the shouldAIRespond() function SHALL return false, preventing automatic AI responses.

**Validates: Requirements 5.4**

### Property 16: Agent persona field validation

*For any* Agent Persona configuration input, the validator SHALL reject configurations where name exceeds 50 characters, welcomeMessage exceeds 500 characters, toneDirective exceeds 200 characters, or fallbackMessage exceeds 500 characters. Avatar URL must be a valid HTTPS URL.

**Validates: Requirements 6.5**

### Property 17: Tone directive inclusion in system prompt

*For any* non-empty tone directive string configured in the Agent Persona, the generated system prompt for customer agent mode SHALL contain that exact tone directive string.

**Validates: Requirements 6.2**

### Property 18: Business hours detection

*For any* business hours configuration (timezone, schedule of day/start/end pairs) and any timestamp, the isOutsideBusinessHours() function SHALL return true if and only if the timestamp falls outside all configured schedule windows when converted to the configured timezone.

**Validates: Requirements 6.3**

### Property 19: Offline agent exclusion from routing

*For any* set of human agents with various availability statuses, the routing function SHALL never select an agent with status "offline". Only agents with status "online" or "away" SHALL be eligible for assignment.

**Validates: Requirements 7.5**

### Property 20: Round-robin routing fairness

*For any* set of N available agents using round-robin routing, after N consecutive assignments, each agent SHALL have been assigned exactly once (modulo agents reaching maxConcurrent capacity).

**Validates: Requirements 7.6**

### Property 21: Analytics resolution rate computation

*For any* set of conversations with known resolution paths, the resolution rate SHALL equal the count of conversations that reached "resolved" status without ever being in "human_assigned" status, divided by the total count of resolved conversations in the selected time period.

**Validates: Requirements 8.1**

### Property 22: Analytics response time computation

*For any* set of conversation messages with known timestamps, the average response time SHALL equal the arithmetic mean of all (next_agent_reply_timestamp - customer_message_timestamp) durations within the selected time period.

**Validates: Requirements 8.2**

### Property 23: Satisfaction score filtering

*For any* set of conversations where some have satisfaction ratings (1-5) and some have null ratings, the average satisfaction score SHALL be computed using only conversations with non-null ratings. Conversations without submitted ratings SHALL be excluded from the calculation.

**Validates: Requirements 8.3, 8.8**

### Property 24: Sentiment threshold flagging

*For any* conversation turn with a computed sentiment score and any configured threshold, the conversation SHALL be marked as "negative_sentiment_flagged" if and only if the sentiment score is strictly less than the threshold.

**Validates: Requirements 8.5**

### Property 25: Unresolved conversation alerting

*For any* conversation with status "open" or "pending_handoff" whose age (time since creation or last activity) exceeds the project's configured unresolved duration, the alert check SHALL return true, triggering a notification.

**Validates: Requirements 8.6**

### Property 26: Webhook payload completeness

*For any* webhook event of type "conversation.created", the payload SHALL contain event type, conversation ID, project ID, customer identifier, channel, and an ISO 8601 timestamp. For "conversation.escalated", it SHALL contain escalation reason, rule ID, and conversation ID. For "conversation.resolved", it SHALL contain resolved_by, duration in seconds, satisfaction_score (if available), and conversation ID. For "conversation.db_operation", it SHALL contain conversation ID, operation type, collection name, and success boolean.

**Validates: Requirements 9.1, 9.2, 9.3, 9.4**

### Property 27: Webhook retry backoff calculation

*For any* retry attempt number n (where n is 1, 2, or 3), the computed backoff delay SHALL equal 5 × 5^(n-1) seconds (producing delays of 5s, 25s, 125s respectively).

**Validates: Requirements 9.5**

### Property 28: Webhook endpoint filtering

*For any* set of webhook endpoints with various active/inactive states and event subscription lists, and any fired event type, the system SHALL deliver the webhook only to endpoints that are both active (isActive=true) AND have the fired event type in their events subscription array.

**Validates: Requirements 9.6**

### Property 29: Webhook HMAC signature verification (round-trip)

*For any* webhook payload string and any secret string, computing HMAC-SHA256(secret, payload) and then verifying the resulting signature against the same payload and secret SHALL always succeed.

**Validates: Requirements 9.7**

### Property 30: Unique inbound email address generation

*For any* two distinct projects, the generated inbound email addresses SHALL be different (uniqueness guarantee).

**Validates: Requirements 10.2**

---

## Error Handling

### Channel Router Errors

| Error Scenario | Handling Strategy |
|---|---|
| Channel webhook payload malformed | Log error, return 400 to webhook sender, do not create conversation |
| Channel credentials expired | Mark channel as "disconnected", publish Pusher event, send email notification to project owner |
| Outbound delivery fails | Retry up to 3 times with exponential backoff (5s, 25s, 125s). After 3 failures, mark conversation deliveryStatus="failed" |
| Channel rate limit hit | Queue message for delayed delivery, respect channel-specific rate limits |

### Knowledge Base Errors

| Error Scenario | Handling Strategy |
|---|---|
| PDF parsing fails (scanned/image) | Return error: "Only text-based PDFs are supported" |
| Document exceeds size limit | Return error with limit (50MB PDF, 10MB markdown) |
| Embedding API failure | Retry once, then mark document status="error" with reason |
| Vector search timeout | Fall back to DB-only response, log warning |

### Handoff Engine Errors

| Error Scenario | Handling Strategy |
|---|---|
| No agents available | Start timeout timer, inform customer of expected wait |
| Agent accepts already-assigned conversation | Return error "Conversation already assigned to another agent" |
| WebSocket disconnection during handoff | Pusher handles delivery guarantees; client syncs on reconnect via API |
| Timeout expires with no agent | Send contact form to customer, keep conversation in "pending_handoff" |

### Conversation Flow Errors

| Error Scenario | Handling Strategy |
|---|---|
| Flow has circular reference | Reject on save with error indicating the cycle path |
| Dead-end non-terminal node | Reject on save with error indicating the problematic node |
| Customer input matches no branch | Exit flow, fall back to free-form AI response |
| Flow references deleted node | Validate on load, deactivate flow if broken |

### WebSocket Errors

| Error Scenario | Handling Strategy |
|---|---|
| Pusher connection lost | Pusher client SDK auto-reconnects with exponential backoff |
| Missed events during disconnection | On reconnect, client fetches latest state from API route (`GET /api/v1/inbox/conversations`) to sync missed updates |
| Authentication token expired | Pusher auth endpoint returns 403, client prompts re-authentication |
| Pusher service unavailable | Graceful degradation — Live Inbox falls back to polling API every 5 seconds |

### General Error Principles

1. **Never expose internal details** — error messages to customers should be generic ("Something went wrong") while internal logs capture full details
2. **Graceful degradation** — if Knowledge Base is unavailable, agent still responds using DB tools only; if DB is unavailable, agent responds from KB only
3. **Non-blocking side effects** — webhook firing, analytics logging, and email notifications are fire-and-forget with their own error handling
4. **Idempotent operations** — channel webhook receivers handle duplicate deliveries gracefully using message IDs

---

## Testing Strategy

### Unit Tests

Unit tests cover individual component logic with specific examples and edge cases:

- **Conversation state machine**: Test each valid transition, test rejection of invalid transitions
- **Channel Router normalization**: Test each channel's payload format with concrete examples
- **Flow validator**: Test acceptance of valid flows, rejection of cycles, rejection of dead-ends
- **Persona validator**: Test field length limits, URL validation
- **Business hours calculator**: Test timezone edge cases (DST transitions, midnight boundaries)
- **Webhook backoff calculator**: Test specific delay values for each attempt
- **Analytics aggregation**: Test with known datasets and expected outputs

### Property-Based Tests

Property-based tests verify universal properties across randomly generated inputs. Each property test runs a minimum of 100 iterations.

**Library**: `fast-check` (TypeScript property-based testing library)

**Configuration**:
- Minimum 100 iterations per property
- Each test tagged with: `Feature: customer-agent-mode, Property {N}: {title}`

**Key property tests**:
- State machine transitions (Property 13) — generate random sequences of transitions, verify only valid ones succeed
- Channel routing create-or-append (Property 4) — generate random sender IDs and existing conversation states
- Message normalization (Property 5) — generate random payloads per channel type
- Flow validation (Property 10) — generate random graph structures, verify acceptance/rejection
- Flow priority selection (Property 11) — generate random flow sets with overlapping triggers
- Analytics computations (Properties 21-25) — generate random conversation datasets, verify math
- Webhook filtering (Property 28) — generate random endpoint configurations and event types
- HMAC round-trip (Property 29) — generate random payloads and secrets
- Business hours detection (Property 18) — generate random schedules and timestamps
- Persona validation (Property 16) — generate random strings of various lengths

### Integration Tests

Integration tests verify end-to-end flows with real (or mocked) external services:

- **RAG pipeline**: Upload document → verify chunks created → query → verify relevant results returned
- **Channel webhook flow**: Simulate WhatsApp/Slack/Discord webhook → verify conversation created → verify response delivered
- **Escalation flow**: Send messages triggering escalation → verify status change → verify Pusher event published
- **Human handoff flow**: Escalate → agent accepts via API → agent responds → agent resolves → verify state transitions
- **Webhook delivery**: Trigger event → verify webhook fired with correct payload and signature
- **Pusher reconnection**: Disconnect → reconnect → verify client syncs via API

### End-to-End Tests

- Full customer journey: widget message → AI response with KB context → DB query → escalation → human takeover → resolution → satisfaction rating
- Multi-channel: same customer contacts via WhatsApp then email → verify single conversation thread
- Business hours: message outside hours → auto-reply → message during hours → normal response
