# Implementation Plan: Customer Agent Mode

## Overview

This plan transforms SyncAgent from a pure AI database agent into a dual-purpose platform supporting customer-facing support and engagement. The implementation extends existing models (Project, Conversation), adds new subsystems (Knowledge Base/RAG, Channel Router, Handoff Engine, Conversation Flows, Analytics, Live Inbox), and integrates Pusher Channels for real-time communication. All code is TypeScript targeting the existing Next.js App Router architecture deployed on Vercel.

## Tasks

- [x] 1. Extend data models and core interfaces
  - [x] 1.1 Extend the Project model with customerAgent configuration
    - Add `IProjectCustomerAgent` interface and subdocument to `lib/models/project.ts`
    - Include `persona`, `businessHours`, `escalation`, `channels`, `confirmWrites`, and `knowledgeBaseId` fields
    - Add `IEscalationRule` and `IChannelConfig` interfaces
    - Add Mongoose schema validation for field constraints (name max 50 chars, welcomeMessage max 500 chars, etc.)
    - _Requirements: 6.5, 1.5, 10.1-10.9_

  - [x] 1.2 Extend the Conversation model with customer agent fields
    - Add `status`, `channel`, `assignedTo`, `escalationReason`, `sentimentScore`, `satisfactionRating`, `resolvedAt`, `resolvedBy`, `dbOperations`, `deliveryStatus`, `deliveryError` fields to `lib/models/conversation.ts`
    - Add `IDbOperationLog` interface
    - Extend `IConversationMessage` with `channel`, `attachments` fields and `human_agent`/`system` roles
    - Set default status to "open" for new conversations
    - _Requirements: 1.7, 2.6, 5.2, 5.3, 8.8_

  - [x] 1.3 Create the Knowledge Base and KBChunk models
    - Create `lib/models/knowledge-base.ts` with `IKnowledgeBase` and `IKBDocument` interfaces
    - Create `lib/models/kb-chunk.ts` with `IKBChunk` interface and schema
    - Define Atlas Vector Search index configuration on the `embedding` field (1536 dimensions, cosine similarity)
    - Add compound index on `{ projectId: 1, documentId: 1 }` for chunk lookups
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

  - [x] 1.4 Create the Conversation Flow model
    - Create `lib/models/conversation-flow.ts` with `IConversationFlow` and `IFlowNode` interfaces
    - Define schema with `projectId`, `name`, `triggerPhrases`, `priority`, `isActive`, `nodes` array
    - Add index on `{ projectId: 1, isActive: 1 }`
    - _Requirements: 4.1, 4.2_

  - [x] 1.5 Create the Human Agent model
    - Create `lib/models/human-agent.ts` with `IHumanAgent` interface
    - Include `projectId`, `userId`, `status`, `skills`, `maxConcurrent`, `activeConversations`, `lastActiveAt`
    - Add index on `{ projectId: 1, userId: 1 }`
    - _Requirements: 7.4, 7.5, 7.6_

  - [x] 1.6 Extend the Webhook model with new event types
    - Add `conversation.created`, `conversation.escalated`, `conversation.resolved`, `conversation.db_operation` to the events enum in `lib/models/webhook.ts`
    - _Requirements: 9.1, 9.2, 9.3, 9.4_

- [x] 2. Implement conversation state machine and handoff engine
  - [x] 2.1 Implement the conversation state machine
    - Create `lib/agent/customer/state-machine.ts`
    - Define valid transitions: open→pending_handoff, open→resolved, pending_handoff→human_assigned, pending_handoff→open, human_assigned→resolved, resolved→open, resolved→closed
    - Implement `transition(conversation, targetStatus)` function that validates and applies transitions
    - Implement `shouldAIRespond(conversation)` that returns false for "human_assigned" and "pending_handoff" statuses
    - Reject invalid transitions with descriptive errors
    - _Requirements: 5.2, 5.3, 5.4, 5.5, 5.6_

  - [x]* 2.2 Write property test for conversation state machine transitions
    - **Property 13: Conversation state machine transitions**
    - **Validates: Requirements 5.2, 5.3, 5.4, 5.6**

  - [x]* 2.3 Write property test for AI response suppression
    - **Property 15: AI response suppression in assigned state**
    - **Validates: Requirements 5.4**

  - [x] 2.4 Implement the Handoff Engine
    - Create `lib/agent/customer/handoff-engine.ts` implementing `IHandoffEngine`
    - Implement `evaluate()` — check escalation rules in descending priority order against conversation content
    - Implement `escalate()` — transition to pending_handoff, publish Pusher event within 2 seconds
    - Implement `assign()` — transition to human_assigned, reject if already assigned
    - Implement `resolve()` — transition to resolved, record resolvedBy and resolvedAt
    - Implement `handleTimeout()` — send contact form after configured timeout (default 5 min)
    - _Requirements: 5.1, 5.2, 5.3, 5.6, 5.7_

  - [x]* 2.5 Write property test for escalation rule evaluation order
    - **Property 14: Escalation rule evaluation order**
    - **Validates: Requirements 5.1**

  - [x]* 2.6 Write property test for offline agent exclusion
    - **Property 19: Offline agent exclusion from routing**
    - **Validates: Requirements 7.5**

  - [x]* 2.7 Write property test for round-robin routing fairness
    - **Property 20: Round-robin routing fairness**
    - **Validates: Requirements 7.6**

- [x] 3. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Implement Knowledge Base and RAG layer
  - [x] 4.1 Implement the Knowledge Base service
    - Create `lib/agent/customer/knowledge-base.ts` implementing `IKnowledgeBaseService`
    - Implement `ingestDocument()` — parse PDF (text extraction), crawl URL (single page), or accept markdown
    - Implement text chunking (~500 tokens per chunk) with overlap
    - Implement embedding generation using OpenAI `text-embedding-3-small` (1536 dimensions)
    - Store chunks with embeddings in the `kbchunks` collection
    - Implement `deleteDocument()` — remove document metadata and all associated chunks
    - Implement `search()` — Atlas Vector Search with cosine similarity, return top 5 results
    - Support incremental updates (only re-index changed documents)
    - Validate file sizes (50MB PDF, 10MB markdown) and reject scanned/image PDFs with no extractable text
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_

  - [x]* 4.2 Write property test for text chunking round-trip
    - **Property 8: Text chunking round-trip**
    - **Validates: Requirements 3.3**

  - [x]* 4.3 Write property test for Knowledge Base search result bounds
    - **Property 9: Knowledge Base search result bounds**
    - **Validates: Requirements 3.4, 3.5**

  - [x] 4.4 Create Knowledge Base API routes
    - Create `app/api/v1/knowledge-base/route.ts` — GET (list documents), POST (upload document)
    - Create `app/api/v1/knowledge-base/[documentId]/route.ts` — DELETE (remove document)
    - Validate auth (JWT for dashboard), validate file type and size
    - Return appropriate error messages for unsupported formats
    - _Requirements: 3.1, 3.2, 3.3, 3.7, 3.8_

  - [x] 4.5 Create Knowledge Base dashboard panel
    - Create `app/dashboard/_components/panels/knowledge-base-panel.tsx`
    - Implement document upload UI (drag-and-drop for PDF/markdown, URL input field)
    - Display document list with status (processing, ready, error), chunk count, upload date
    - Implement document deletion with confirmation
    - Show error messages for failed uploads
    - _Requirements: 3.1, 3.2, 3.3, 3.7, 3.8_

- [x] 5. Implement Conversation Flows engine
  - [x] 5.1 Implement the flow validator
    - Create `lib/agent/customer/flow-validator.ts`
    - Validate: at least one trigger condition, at least one decision node, at least one terminal node
    - Detect circular references using DFS cycle detection
    - Detect non-terminal nodes with no outgoing branches
    - Return descriptive error messages for structural issues
    - _Requirements: 4.1, 4.7_

  - [x]* 5.2 Write property test for conversation flow validation
    - **Property 10: Conversation flow validation**
    - **Validates: Requirements 4.1, 4.7**

  - [x] 5.3 Implement the flow execution engine
    - Create `lib/agent/customer/flow-engine.ts`
    - Implement trigger matching — match customer message against flow trigger phrases
    - Implement priority-based flow selection when multiple flows match
    - Implement flow traversal — track current node, present options, advance on user selection
    - Implement fallback — exit flow and return to free-form AI when input matches no branch
    - Handle terminal nodes: "resolve" (mark resolved) and "escalate" (trigger handoff)
    - _Requirements: 4.2, 4.3, 4.4, 4.5, 4.6_

  - [x]* 5.4 Write property test for flow trigger selection by priority
    - **Property 11: Flow trigger selection by priority**
    - **Validates: Requirements 4.2, 4.3**

  - [x]* 5.5 Write property test for flow traversal correctness
    - **Property 12: Flow traversal correctness**
    - **Validates: Requirements 4.4, 4.6**

  - [x] 5.6 Create Conversation Flow API routes and dashboard UI
    - Create `app/api/v1/flows/route.ts` — GET (list flows), POST (create flow)
    - Create `app/api/v1/flows/[flowId]/route.ts` — PUT (update), DELETE (remove)
    - Create `app/dashboard/_components/panels/flows-panel.tsx` — visual flow builder with nodes, conditions, and responses
    - _Requirements: 4.1, 4.7_

- [x] 6. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Implement Channel Router and multi-channel ingestion
  - [x] 7.1 Implement the Channel Router core
    - Create `lib/agent/customer/channel-router.ts` implementing `IChannelRouter`
    - Implement `normalize()` — extract text content, set role="user", record timestamp, store channel metadata
    - Implement `routeInbound()` — find or create conversation by sender ID + project (create-or-append logic)
    - Implement `deliverOutbound()` — route response to the originating channel
    - Implement `retryDelivery()` — retry up to 3 times with exponential backoff (5s, 25s, 125s)
    - Handle attachments: store reference in metadata, include text placeholder
    - On 3 failed retries, mark conversation deliveryStatus="failed" with error reason
    - _Requirements: 2.1-2.9_

  - [x]* 7.2 Write property test for channel message routing (create-or-append)
    - **Property 4: Channel message routing (create-or-append)**
    - **Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5**

  - [x]* 7.3 Write property test for message normalization
    - **Property 5: Message normalization**
    - **Validates: Requirements 2.6, 2.9**

  - [x]* 7.4 Write property test for outbound channel consistency
    - **Property 6: Outbound channel consistency**
    - **Validates: Requirements 2.7**

  - [x]* 7.5 Write property test for delivery failure after retries
    - **Property 7: Delivery failure after retries**
    - **Validates: Requirements 2.8**

  - [x] 7.6 Implement channel-specific webhook receivers
    - Create `app/api/v1/channels/whatsapp/route.ts` — WhatsApp Business API webhook handler
    - Create `app/api/v1/channels/email/route.ts` — inbound email webhook handler
    - Create `app/api/v1/channels/sms/route.ts` — Twilio SMS webhook handler
    - Create `app/api/v1/channels/slack/route.ts` — Slack Events API webhook handler
    - Create `app/api/v1/channels/discord/route.ts` — Discord webhook handler
    - Each handler validates the webhook signature, normalizes the payload, and calls `routeInbound()`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

  - [x] 7.7 Implement channel credential validation and management
    - Create `lib/agent/customer/channel-manager.ts`
    - Implement credential validation for each channel type (WhatsApp, Email, SMS, Slack, Discord)
    - Validate within 30 seconds, activate on success, reject on failure
    - Generate unique inbound email address for email channel
    - Handle credential expiry detection and notification
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9_

  - [x]* 7.8 Write property test for unique inbound email address generation
    - **Property 30: Unique inbound email address generation**
    - **Validates: Requirements 10.2**

- [x] 8. Implement Agent Persona and system prompt builder
  - [x] 8.1 Implement the Agent Persona validator and system prompt builder
    - Create `lib/agent/customer/persona-validator.ts` — validate field lengths and avatar URL format
    - Extend `lib/agent/system-prompt.ts` with customer agent mode prompt construction
    - Inject tone directive into system prompt
    - Include RAG context (top 5 KB chunks) in system prompt
    - Include persona name, welcome message, and fallback message in prompt context
    - _Requirements: 6.1, 6.2, 6.5, 6.7_

  - [x]* 8.2 Write property test for agent persona field validation
    - **Property 16: Agent persona field validation**
    - **Validates: Requirements 6.5**

  - [x]* 8.3 Write property test for tone directive inclusion in system prompt
    - **Property 17: Tone directive inclusion in system prompt**
    - **Validates: Requirements 6.2**

  - [x] 8.4 Implement business hours detection
    - Create `lib/agent/customer/business-hours.ts`
    - Implement `isOutsideBusinessHours(config, timestamp)` — check against timezone-aware schedule
    - Handle DST transitions and edge cases
    - Send auto-reply with next available time when outside hours
    - Continue responding normally if conversation is already active when hours end
    - _Requirements: 6.3, 6.4_

  - [x]* 8.5 Write property test for business hours detection
    - **Property 18: Business hours detection**
    - **Validates: Requirements 6.3**

- [x] 9. Implement the Customer Agent orchestrator
  - [x] 9.1 Implement the Customer Agent core logic
    - Create `lib/agent/customer/customer-agent.ts`
    - Integrate: Channel Router → Flow Engine → Knowledge Base → System Prompt → Orchestrator → DB Tools
    - Implement write confirmation flow (when confirmWrites=true, describe change and wait for confirmation)
    - Reject writes when confirmWrites=false
    - Enforce allowedOperations and blockedCollections restrictions
    - Log all DB operations to conversation.dbOperations
    - Present generic error messages on failure without revealing internal config
    - Offer escalation on DB operation failure
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8_

  - [x]* 9.2 Write property test for multi-tenant filter enforcement
    - **Property 1: Multi-tenant filter enforcement**
    - **Validates: Requirements 1.2, 1.5**

  - [x]* 9.3 Write property test for collection access filtering
    - **Property 2: Collection access filtering**
    - **Validates: Requirements 1.5**

  - [x]* 9.4 Write property test for database operation logging
    - **Property 3: Database operation logging**
    - **Validates: Requirements 1.7**

  - [x] 9.5 Create the customer agent chat API route
    - Create `app/api/v1/customer-chat/route.ts`
    - Accept messages from widget/SDK with API key auth
    - Route through Customer Agent pipeline (persona → flow check → KB search → escalation check → AI response)
    - Handle welcome message on first interaction during business hours
    - Handle auto-reply outside business hours
    - Handle pending_handoff acknowledgment messages
    - _Requirements: 1.1, 6.1, 6.3, 6.6, 5.5_

- [x] 10. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Implement Real-Time layer and Live Inbox
  - [x] 11.1 Set up Pusher Channels integration
    - Create `lib/realtime/pusher-server.ts` — server-side Pusher instance
    - Create `lib/realtime/pusher-client.ts` — client-side PusherClient instance
    - Create `app/api/pusher/auth/route.ts` — private channel authorization (validate JWT, check project access)
    - Define channel naming: `private-project-{projectId}`, `private-conversation-{conversationId}`, `presence-inbox-{projectId}`
    - _Requirements: 7.1, 7.9_

  - [x] 11.2 Implement Live Inbox API routes
    - Create `app/api/v1/inbox/status/route.ts` — POST to set agent status (online/away/offline)
    - Create `app/api/v1/inbox/accept/route.ts` — POST to accept a conversation
    - Create `app/api/v1/inbox/message/route.ts` — POST to send a message as human agent
    - Create `app/api/v1/inbox/resolve/route.ts` — POST to resolve a conversation
    - Create `app/api/v1/inbox/conversations/route.ts` — GET to list pending/assigned conversations
    - Each route updates MongoDB and triggers Pusher events
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8_

  - [x] 11.3 Implement the Live Inbox dashboard page
    - Create `app/dashboard/[projectId]/inbox/page.tsx`
    - Subscribe to `private-project-{projectId}` and `presence-inbox-{projectId}` Pusher channels
    - Display conversations with status, customer ID, channel, time elapsed, and 2-message preview
    - Implement accept, respond, and resolve actions
    - Show audio/visual notification on new escalations
    - Display agent availability status (online/away/offline)
    - Handle WebSocket disconnection with auto-reconnect and state sync via API
    - Show delivery failure indicators with retry option
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9_

- [x] 12. Implement Webhook event extensions
  - [x] 12.1 Extend webhook dispatch with new conversation events
    - Extend `lib/webhooks/dispatch.ts` with new event types: `conversation.created`, `conversation.escalated`, `conversation.resolved`, `conversation.db_operation`
    - Implement payload construction for each event type with required fields
    - Implement HMAC-SHA256 signature header generation using endpoint secret
    - Implement retry logic: 3 attempts with exponential backoff (5s, 25s, 125s)
    - Filter delivery to active endpoints subscribed to the event type
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7_

  - [x]* 12.2 Write property test for webhook payload completeness
    - **Property 26: Webhook payload completeness**
    - **Validates: Requirements 9.1, 9.2, 9.3, 9.4**

  - [x]* 12.3 Write property test for webhook retry backoff calculation
    - **Property 27: Webhook retry backoff calculation**
    - **Validates: Requirements 9.5**

  - [x]* 12.4 Write property test for webhook endpoint filtering
    - **Property 28: Webhook endpoint filtering**
    - **Validates: Requirements 9.6**

  - [x]* 12.5 Write property test for webhook HMAC signature verification
    - **Property 29: Webhook HMAC signature verification (round-trip)**
    - **Validates: Requirements 9.7**

  - [x] 12.6 Wire webhook events into Customer Agent and Handoff Engine
    - Fire `conversation.created` when Channel Router creates a new conversation
    - Fire `conversation.escalated` when Handoff Engine escalates
    - Fire `conversation.resolved` when conversation transitions to resolved
    - Fire `conversation.db_operation` when Customer Agent executes a DB operation
    - _Requirements: 9.1, 9.2, 9.3, 9.4_

- [x] 13. Implement Analytics Engine
  - [x] 13.1 Implement the Analytics Engine service
    - Create `lib/agent/customer/analytics-engine.ts` implementing `IAnalyticsEngine`
    - Implement `getResolutionRate()` — percentage of resolved conversations never in "human_assigned"
    - Implement `getAvgResponseTime()` — mean of (agent_reply_timestamp - customer_message_timestamp)
    - Implement `getSatisfactionScore()` — average of non-null ratings only
    - Implement `getCommonTopics()` — classify and aggregate top 20 topics
    - Implement `getHandoffMetrics()` — total handoffs, avg resolution time, reason distribution
    - Implement `classifyTopic()` — use AI to classify conversation topic on resolution
    - Implement `analyzeSentiment()` — compute sentiment score (-1.0 to 1.0) for messages
    - Implement sentiment threshold flagging and unresolved conversation alerting
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8_

  - [x]* 13.2 Write property test for analytics resolution rate computation
    - **Property 21: Analytics resolution rate computation**
    - **Validates: Requirements 8.1**

  - [x]* 13.3 Write property test for analytics response time computation
    - **Property 22: Analytics response time computation**
    - **Validates: Requirements 8.2**

  - [x]* 13.4 Write property test for satisfaction score filtering
    - **Property 23: Satisfaction score filtering**
    - **Validates: Requirements 8.3, 8.8**

  - [x]* 13.5 Write property test for sentiment threshold flagging
    - **Property 24: Sentiment threshold flagging**
    - **Validates: Requirements 8.5**

  - [x]* 13.6 Write property test for unresolved conversation alerting
    - **Property 25: Unresolved conversation alerting**
    - **Validates: Requirements 8.6**

  - [x] 13.7 Create Analytics API routes and extend dashboard
    - Create `app/api/v1/analytics/customer/route.ts` — GET with period and date range params
    - Extend `app/dashboard/_components/panels/analytics-panel.tsx` with customer agent metrics
    - Display resolution rate, avg response time, satisfaction score, common topics, handoff metrics
    - Add flagged conversations list and unresolved alerts
    - Implement post-conversation satisfaction rating prompt in widget
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8_

- [x] 14. Implement Channel Configuration dashboard
  - [x] 14.1 Create the Channels configuration panel and API routes
    - Create `app/api/v1/channels/config/route.ts` — GET (list channels), POST (add channel), DELETE (disconnect)
    - Create `app/dashboard/_components/panels/channels-panel.tsx`
    - Implement credential input forms for each channel type (WhatsApp, Email, SMS, Slack, Discord)
    - Display connection status (connected/disconnected/error) with real-time updates via Pusher
    - Implement disconnect action with credential removal
    - Show validation errors and credential expiry notifications
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9_

- [x] 15. Implement Customer Agent configuration dashboard
  - [x] 15.1 Create the Customer Agent settings panel
    - Create `app/dashboard/_components/panels/customer-agent-panel.tsx`
    - Implement persona configuration form (name, avatar URL, welcome message, tone, fallback message)
    - Implement business hours configuration (timezone selector, day/time schedule)
    - Implement escalation rules configuration (add/edit/remove rules with type, config, priority)
    - Implement confirmWrites toggle and allowedOperations/blockedCollections configuration
    - Create `app/api/v1/customer-agent/config/route.ts` — GET/PUT for customer agent settings
    - _Requirements: 6.1, 6.2, 6.3, 6.5, 1.3, 1.4, 1.5, 5.1_

- [x] 16. Final integration and wiring
  - [x] 16.1 Wire all components into the main chat flow
    - Update `app/api/v1/chat/route.ts` to detect customer agent mode and route accordingly
    - Ensure widget serves customer agent mode when project has it enabled
    - Wire Channel Router outputs into Customer Agent pipeline
    - Wire Customer Agent outputs back through Channel Router for delivery
    - Wire escalation events into Pusher notifications
    - Wire conversation lifecycle events into webhook dispatch
    - Wire sentiment analysis into Analytics Engine on each message
    - _Requirements: 1.1, 2.7, 5.2, 9.1-9.4_

  - [x] 16.2 Add environment variables and configuration
    - Add Pusher credentials to `.env.example` (PUSHER_APP_ID, NEXT_PUBLIC_PUSHER_KEY, PUSHER_SECRET, NEXT_PUBLIC_PUSHER_CLUSTER)
    - Add OpenAI embedding model configuration
    - Document required channel API credentials
    - _Requirements: All_

- [x] 17. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document using `fast-check`
- Unit tests validate specific examples and edge cases
- The implementation uses TypeScript throughout, targeting the existing Next.js App Router architecture
- Pusher Channels is used for real-time instead of raw WebSockets (Vercel-compatible)
- MongoDB Atlas Vector Search is used for RAG embeddings (no separate vector DB needed)
- All new API routes follow the existing pattern in `app/api/v1/`

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6"] },
    { "id": 1, "tasks": ["2.1", "4.1", "5.1", "7.7", "8.1", "8.4"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4", "4.2", "4.3", "5.2", "5.3", "7.1", "8.2", "8.3", "8.5"] },
    { "id": 3, "tasks": ["2.5", "2.6", "2.7", "4.4", "4.5", "5.4", "5.5", "5.6", "7.2", "7.3", "7.4", "7.5", "7.6", "7.8", "11.1"] },
    { "id": 4, "tasks": ["9.1", "11.2", "12.1"] },
    { "id": 5, "tasks": ["9.2", "9.3", "9.4", "9.5", "11.3", "12.2", "12.3", "12.4", "12.5", "12.6"] },
    { "id": 6, "tasks": ["13.1", "14.1", "15.1"] },
    { "id": 7, "tasks": ["13.2", "13.3", "13.4", "13.5", "13.6", "13.7"] },
    { "id": 8, "tasks": ["16.1", "16.2"] }
  ]
}
```
