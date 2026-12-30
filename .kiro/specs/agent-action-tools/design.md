# Design Document: Agent Action Tools

## Overview

This design describes the Agent Action Tools feature, which extends the SyncAgent customer agent with four configurable action tools (send_email, trigger_webhook, create_ticket, schedule_callback). These tools allow the agent to perform external HTTP-based actions on behalf of customers, with mandatory confirmation, per-project guardrails, and audit logging.

## Architecture

The Agent Action Tools feature extends the existing Customer Agent with four configurable action tools (send_email, trigger_webhook, create_ticket, schedule_callback) that perform external HTTP-based actions. The architecture follows the established patterns in the codebase:

- **Tool pattern**: Uses `tool()` from the `ai` package with Zod schemas (same as `database.ts` and `advanced.ts`)
- **Configuration layer**: A new Mongoose model (`ActionConfiguration`) stores per-project tool settings
- **Execution layer**: A shared action executor handles HTTP communication, authentication, guardrail enforcement, and audit logging
- **Integration point**: The Customer Agent assembles action tools alongside existing DB tools during conversation initialization

```
┌─────────────────────────────────────────────────────┐
│            Customer Agent (customer-agent.ts)         │
│  ┌──────────┐  ┌──────────┐  ┌───────────────────┐ │
│  │ DB Tools │  │ Advanced │  │   Action Tools    │ │
│  │          │  │  Tools   │  │ (new)             │ │
│  └──────────┘  └──────────┘  └───────────────────┘ │
└─────────────────────────────────────────────────────┘
                                        │
                          ┌─────────────┼──────────────┐
                          │             │              │
                   ┌──────▼──────┐ ┌───▼────┐ ┌──────▼──────┐
                   │  Guardrail  │ │ Action │ │   Audit     │
                   │  Evaluator  │ │Executor│ │   Logger    │
                   └─────────────┘ └───┬────┘ └─────────────┘
                                       │
                              ┌────────▼─────────┐
                              │ Integration      │
                              │ Endpoint (HTTPS) │
                              └──────────────────┘
```

## Components and Interfaces

### 1. ActionConfiguration Model

**File**: `lib/models/action-configuration.ts`

A Mongoose model storing per-project action tool settings. Each project has at most one ActionConfiguration document.

```typescript
import mongoose, { Schema, Document } from "mongoose";

export type ActionToolType = "send_email" | "trigger_webhook" | "create_ticket" | "schedule_callback";
export type AuthMethod = "bearer" | "header";

export interface IGuardrail {
  type: "max_per_conversation" | "approved_domains" | "allowed_events" | "scheduling_window";
  config: Record<string, any>;
}

export interface IActionToolConfig {
  toolType: ActionToolType;
  enabled: boolean;
  endpointUrl: string;
  authMethod: AuthMethod;
  authCredentials: {
    headerName?: string;
    headerValue?: string;
    token?: string;
    secret?: string; // For webhook HMAC signing
  };
  guardrails: IGuardrail[];
}

export interface IActionConfiguration extends Document {
  projectId: mongoose.Types.ObjectId;
  tools: IActionToolConfig[];
  createdAt: Date;
  updatedAt: Date;
}
```

### 2. Action Tools Factory

**File**: `lib/agent/tools/actions.ts`

Creates the four action tools following the same factory pattern as `createAgentTools()` in `database.ts`. Each tool is defined with `tool()` from the `ai` package and a Zod input schema.

```typescript
import { tool } from "ai";
import { z } from "zod";
import { IActionConfiguration, IActionToolConfig } from "@/lib/models/action-configuration";
import { IConversation } from "@/lib/models/conversation";
import { evaluateGuardrails } from "./action-guardrails";
import { executeAction } from "./action-executor";

export interface ActionToolContext {
  projectId: string;
  conversationId: string;
  conversation: IConversation;
  config: IActionConfiguration;
}

export function createActionTools(context: ActionToolContext): Record<string, any> {
  const tools: Record<string, any> = {};
  const { config, projectId, conversationId, conversation } = context;

  for (const toolConfig of config.tools) {
    if (!toolConfig.enabled) continue;

    switch (toolConfig.toolType) {
      case "send_email":
        tools.send_email = createSendEmailTool(toolConfig, context);
        break;
      case "trigger_webhook":
        tools.trigger_webhook = createTriggerWebhookTool(toolConfig, context);
        break;
      case "create_ticket":
        tools.create_ticket = createCreateTicketTool(toolConfig, context);
        break;
      case "schedule_callback":
        tools.schedule_callback = createScheduleCallbackTool(toolConfig, context);
        break;
    }
  }

  return tools;
}
```

### 3. Action Executor

**File**: `lib/agent/tools/action-executor.ts`

Shared HTTP execution logic. Handles authentication header construction, timeout, the `X-SyncAgent-Action` header, and response handling.

```typescript
export interface ActionRequest {
  toolType: ActionToolType;
  endpointUrl: string;
  authMethod: AuthMethod;
  authCredentials: IActionToolConfig["authCredentials"];
  body: Record<string, any>;
  projectId: string;
  conversationId: string;
}

export interface ActionResult {
  success: boolean;
  data?: Record<string, any>;
  error?: string;
}

export async function executeAction(request: ActionRequest): Promise<ActionResult> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-SyncAgent-Action": request.toolType,
  };

  // Apply authentication
  if (request.authMethod === "bearer" && request.authCredentials.token) {
    headers["Authorization"] = `Bearer ${request.authCredentials.token}`;
  } else if (request.authMethod === "header" && request.authCredentials.headerName) {
    headers[request.authCredentials.headerName] = request.authCredentials.headerValue || "";
  }

  // For trigger_webhook: add HMAC signature
  if (request.toolType === "trigger_webhook" && request.authCredentials.secret) {
    const bodyStr = JSON.stringify(request.body);
    const signature = computeHmacSignature(request.authCredentials.secret, bodyStr);
    headers["X-SyncAgent-Signature"] = signature;
  }

  const response = await fetch(request.endpointUrl, {
    method: "POST",
    headers,
    body: JSON.stringify(request.body),
    signal: AbortSignal.timeout(10_000),
  });

  if (response.ok) {
    const data = await response.json().catch(() => ({}));
    return { success: true, data };
  }

  return { success: false, error: "The action could not be completed. Please try again later." };
}

function computeHmacSignature(secret: string, body: string): string {
  return crypto.createHmac("sha256", secret).update(body).digest("hex");
}
```

### 4. Guardrail Evaluator

**File**: `lib/agent/tools/action-guardrails.ts`

Evaluates all applicable guardrails for a tool before execution. Returns a pass/fail result with a user-friendly reason on failure.

```typescript
export interface GuardrailResult {
  passed: boolean;
  reason?: string; // User-friendly reason if blocked
}

export function evaluateGuardrails(
  toolConfig: IActionToolConfig,
  params: Record<string, any>,
  conversation: IConversation,
  toolType: ActionToolType
): GuardrailResult {
  for (const guardrail of toolConfig.guardrails) {
    switch (guardrail.type) {
      case "max_per_conversation": {
        const max = guardrail.config.max as number;
        const currentCount = countActionLogs(conversation, toolType);
        if (currentCount >= max) {
          return { passed: false, reason: `The maximum number of ${toolType} actions for this conversation has been reached.` };
        }
        break;
      }
      case "approved_domains": {
        const domains = guardrail.config.domains as string[];
        const recipient = params.recipient as string;
        const domain = recipient.split("@")[1]?.toLowerCase();
        if (!domain || !domains.includes(domain)) {
          return { passed: false, reason: "The recipient is not in the list of approved contacts." };
        }
        break;
      }
      case "allowed_events": {
        const allowed = guardrail.config.events as string[];
        const eventName = params.eventName as string;
        if (!allowed.includes(eventName)) {
          return { passed: false, reason: "This workflow trigger is not available." };
        }
        break;
      }
      case "scheduling_window": {
        const { startHour, endHour, maxDaysInAdvance, timezone } = guardrail.config;
        const requestedTime = new Date(params.dateTime);
        if (!isWithinWindow(requestedTime, startHour, endHour, maxDaysInAdvance, timezone)) {
          return { passed: false, reason: "The requested time is outside the available scheduling window." };
        }
        break;
      }
    }
  }
  return { passed: true };
}
```

### 5. Audit Logger

**File**: `lib/agent/tools/action-audit.ts`

Logs action executions to the conversation metadata. Records only metadata (tool type, success status, timestamp) — never request/response bodies.

```typescript
export interface IActionLog {
  toolType: ActionToolType;
  success: boolean;
  timestamp: Date;
  guardrailRejected?: boolean;
  rejectionReason?: string;
}

export function logActionExecution(
  conversation: IConversation,
  entry: Omit<IActionLog, "timestamp">
): void {
  if (!conversation.metadata) conversation.metadata = {};
  if (!conversation.metadata.actionLogs) conversation.metadata.actionLogs = [];

  conversation.metadata.actionLogs.push({
    ...entry,
    timestamp: new Date(),
  });
}

export function countActionLogs(
  conversation: IConversation,
  toolType: ActionToolType
): number {
  const logs = conversation.metadata?.actionLogs as IActionLog[] | undefined;
  if (!logs) return 0;
  return logs.filter(l => l.toolType === toolType && l.success).length;
}
```

### 6. System Prompt Extension

**File**: Modified `lib/agent/system-prompt.ts` — `buildCustomerAgentSystemPrompt()`

A new section is appended to the customer agent system prompt when action tools are enabled. This section describes the confirmation requirement for action tools, independent of the `confirmWrites` flag.

```typescript
// Added to CustomerAgentPromptOptions:
export interface CustomerAgentPromptOptions {
  // ... existing fields ...
  actionToolsEnabled?: ActionToolType[];
}

// Appended to the system prompt when action tools are present:
const ACTION_TOOLS_PROMPT = `
ACTION TOOLS
You have access to action tools that perform external operations on behalf of the customer.
CRITICAL RULES FOR ALL ACTION TOOLS:
- Before calling ANY action tool, you MUST describe the action you plan to take in plain language
- Include: the action type, the target/recipient, and key parameters
- Then ask the customer to confirm (e.g., "Would you like me to proceed?")
- Do NOT execute the action tool until the customer explicitly confirms (yes, ok, proceed, confirm, go ahead)
- If the customer says no, cancel, wait, or gives an ambiguous response, cancel the action and inform them
- Execute the confirmed action in the same response turn as their confirmation
- These confirmation rules apply ALWAYS, regardless of other write confirmation settings
`;
```

### 7. Customer Agent Integration

**File**: Modified `lib/agent/customer/customer-agent.ts`

The `generateResponse()` method is extended to:
1. Load the `ActionConfiguration` for the project
2. Create action tools via `createActionTools()`
3. Merge action tools with the existing DB tools
4. Pass the merged tool set to the AI

```typescript
// In generateResponse():
const actionConfig = await ActionConfiguration.findOne({ projectId: this.project._id }).lean();
let actionTools: Record<string, any> = {};
if (actionConfig && actionConfig.tools.length > 0) {
  actionTools = createActionTools({
    projectId: this.project._id.toString(),
    conversationId: conversation._id.toString(),
    conversation,
    config: actionConfig,
  });
}

// Merge all tools
const allTools = { ...instrumentedDbTools, ...actionTools };
```

## Data Models

### ActionConfiguration Schema

| Field | Type | Description |
|-------|------|-------------|
| projectId | ObjectId | Foreign key to Project (unique, indexed) |
| tools | IActionToolConfig[] | Array of tool configurations |
| tools[].toolType | enum | "send_email" \| "trigger_webhook" \| "create_ticket" \| "schedule_callback" |
| tools[].enabled | boolean | Whether this tool is active |
| tools[].endpointUrl | string | HTTPS URL for the integration endpoint |
| tools[].authMethod | enum | "bearer" \| "header" |
| tools[].authCredentials | object | Token or header name/value pair |
| tools[].guardrails | IGuardrail[] | Array of guardrail constraints |

### Action Log Entry (in conversation.metadata.actionLogs)

| Field | Type | Description |
|-------|------|-------------|
| toolType | string | Action tool type |
| success | boolean | Whether the action completed successfully |
| timestamp | Date | When the action was attempted |
| guardrailRejected | boolean? | True if blocked by a guardrail |
| rejectionReason | string? | Non-technical reason for rejection |

## Interfaces

### Tool Input Schemas (Zod)

```typescript
// send_email
const sendEmailSchema = z.object({
  recipient: z.string().email().describe("Recipient email address"),
  subject: z.string().min(1).describe("Email subject line"),
  body: z.string().min(1).describe("Email body content"),
});

// trigger_webhook
const triggerWebhookSchema = z.object({
  eventName: z.string().min(1).describe("Event name to trigger"),
  payload: z.record(z.any()).optional().describe("Optional key-value payload"),
});

// create_ticket
const createTicketSchema = z.object({
  title: z.string().min(1).describe("Ticket title"),
  description: z.string().min(1).describe("Ticket description"),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional().describe("Ticket priority level"),
});

// schedule_callback
const scheduleCallbackSchema = z.object({
  dateTime: z.string().datetime().describe("Preferred date and time in ISO 8601 format"),
  contactMethod: z.string().min(1).describe("Customer phone number or contact method"),
  notes: z.string().optional().describe("Optional notes for the callback"),
});
```

### HTTP Request Format

All action tool requests follow this structure:

```typescript
// Request headers (all tools):
{
  "Content-Type": "application/json",
  "X-SyncAgent-Action": "<tool_type>",
  "Authorization": "Bearer <token>"  // or custom header per authMethod
}

// Additional header for trigger_webhook:
{
  "X-SyncAgent-Signature": "<hmac-sha256-hex>"
}

// Request body includes:
{
  ...toolSpecificParams,
  "projectId": "<project_id>",
  "conversationId": "<conversation_id>"
}
```

## Error Handling

| Scenario | Behavior |
|----------|----------|
| Integration endpoint returns non-2xx | Return generic "action could not be completed" message (no internal details exposed) |
| Network error / timeout (10s) | Return generic failure message; no retry (except trigger_webhook) |
| trigger_webhook failure | Retry up to 2 additional times (3 total) with exponential backoff (1s, 4s) |
| Guardrail violation | Return user-friendly explanation (e.g., "maximum emails reached") |
| Invalid ActionConfiguration | Skip action tools entirely (fail-open for tool assembly) |
| Malformed tool parameters | Zod validation rejects before execution |

## Retry Strategy (trigger_webhook only)

```
Attempt 1: immediate
Attempt 2: wait 1 second
Attempt 3: wait 4 seconds
Total timeout budget: ~15 seconds (10s per attempt + backoff gaps)
```

Other action tools (send_email, create_ticket, schedule_callback) do not retry — a single timeout or non-2xx response results in immediate failure.

## Execution Flow

```
Customer confirms action
        │
        ▼
┌─────────────────┐
│ AI calls action │
│ tool            │
└────────┬────────┘
         │
         ▼
┌─────────────────┐     ┌─────────────────┐
│ Evaluate        │ ──► │ BLOCKED:        │
│ Guardrails      │ fail│ Log + return    │
│                 │     │ user-friendly   │
└────────┬────────┘     │ rejection       │
         │ pass         └─────────────────┘
         ▼
┌─────────────────┐
│ Execute HTTP    │
│ request to      │
│ endpoint        │
└────────┬────────┘
         │
    ┌────┴────┐
    │         │
  2xx      non-2xx / error
    │         │
    ▼         ▼
┌────────┐ ┌───────────┐
│Log +   │ │Log +      │
│return  │ │return     │
│success │ │generic err│
└────────┘ └───────────┘
```

## Testing Strategy

- **Property-based tests** (Vitest + fast-check): Validate universal properties across randomized inputs for guardrail evaluation, URL validation, tool assembly, HMAC computation, error sanitization, audit logging, and request construction.
- **Unit tests** (Vitest): Verify specific examples such as each tool's Zod schema acceptance/rejection, the system prompt containing action instructions, and the retry backoff calculation.
- **Integration tests**: Verify end-to-end behavior with mocked HTTP endpoints — tool execution flow from confirmation through HTTP request and response handling.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: HTTPS URL Validation

For any string provided as an Integration_Endpoint URL when saving an ActionConfiguration, the validation SHALL accept the URL if and only if it matches the HTTPS scheme pattern (`https://...`).

**Validates: Requirements 1.2, 8.1**

### Property 2: Tool Assembly Reflects Enabled State

For any ActionConfiguration with a set of tools having various enabled/disabled states, the assembled tool set returned by `createActionTools()` SHALL contain exactly those tools whose `enabled` flag is `true` and SHALL not contain any tool whose `enabled` flag is `false`.

**Validates: Requirements 1.4, 1.5**

### Property 3: Action Confirmation Always in System Prompt

For any invocation of `buildCustomerAgentSystemPrompt()` where action tools are enabled, the resulting system prompt SHALL contain the action tool confirmation instructions regardless of the `confirmWrites` setting value.

**Validates: Requirements 2.4**

### Property 4: Guardrail Domain Enforcement

For any email recipient address and any approved domains list configured as a guardrail, the `evaluateGuardrails()` function SHALL return `passed: false` if and only if the recipient's domain is not present in the approved domains list.

**Validates: Requirements 3.3, 7.1, 7.5**

### Property 5: Guardrail Rate Limit Enforcement

For any conversation with N successful action executions of a given tool type and a max_per_conversation guardrail set to M, the `evaluateGuardrails()` function SHALL return `passed: false` if and only if N >= M.

**Validates: Requirements 3.4, 5.6, 7.1**

### Property 6: Guardrail Event Name Enforcement

For any event name and an allowed_events guardrail containing a list of permitted event names, the `evaluateGuardrails()` function SHALL return `passed: false` if and only if the event name is not in the permitted list.

**Validates: Requirements 4.3, 7.1**

### Property 7: Guardrail Scheduling Window Enforcement

For any requested ISO 8601 datetime and a scheduling_window guardrail defining allowed hours and max days in advance, the `evaluateGuardrails()` function SHALL return `passed: false` if and only if the requested time falls outside the configured window.

**Validates: Requirements 6.6, 7.1**

### Property 8: HMAC Signature Correctness

For any request body string and any secret string, the HMAC-SHA256 signature computed by `computeHmacSignature(secret, body)` SHALL equal `crypto.createHmac("sha256", secret).update(body).digest("hex")`.

**Validates: Requirements 4.2**

### Property 9: Webhook Retry Behavior

For any trigger_webhook execution where the integration endpoint returns non-2xx responses or network errors, the executor SHALL make exactly 3 total attempts (1 initial + 2 retries). For any other action tool type (send_email, create_ticket, schedule_callback), the executor SHALL make exactly 1 attempt with no retries.

**Validates: Requirements 4.5, 8.4**

### Property 10: Error Sanitization

For any action tool execution that results in a non-2xx HTTP response or network error, the returned error message SHALL NOT contain the integration endpoint URL, HTTP status codes, response body content, or any authentication credentials.

**Validates: Requirements 3.6, 5.5, 6.5**

### Property 11: Audit Logging Completeness

For any action tool execution (whether successful, failed, or guardrail-rejected), exactly one log entry SHALL be appended to `conversation.metadata.actionLogs` containing only the `toolType`, `success` status, and `timestamp` fields (plus `guardrailRejected` and `rejectionReason` if applicable). No request bodies or response bodies SHALL be stored.

**Validates: Requirements 3.7, 4.6, 5.7, 6.7, 7.4, 8.5**

### Property 12: Request Construction Includes Required Headers and Identifiers

For any action tool execution that passes guardrails, the outbound HTTP request SHALL include: (a) the `X-SyncAgent-Action` header set to the tool type, (b) the configured authentication header, and (c) the `projectId` and `conversationId` in the request body.

**Validates: Requirements 5.3, 6.3, 8.2, 8.6, 9.4**

### Property 13: Multi-Tenant Configuration Isolation

For any two distinct project identifiers P1 and P2, loading the ActionConfiguration for P1 SHALL never return the configuration belonging to P2. The query SHALL always include the project identifier as a mandatory filter.

**Validates: Requirements 1.6, 9.1, 9.3**
