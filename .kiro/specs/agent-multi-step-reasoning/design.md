# Technical Design Document

## Overview

This design adds multi-step planning tools (`create_plan` and `update_plan_step`) to the customer agent, enabling structured reasoning for complex requests. The tools follow the existing factory pattern, persist plans to `conversation.metadata.plans[]`, and surface progress indicators to customers. The system prompt is extended with planning guidelines that distinguish simple self-narration (1-2 tool calls) from structured plans (3+ tool calls), all within the existing `maxSteps: 10` budget.

## Architecture

### Component Diagram

```
┌─────────────────────────────────────────────────────────┐
│                   CustomerAgent                          │
│  generateResponse()                                      │
│    ├── buildCustomerAgentSystemPrompt()  ← +planning     │
│    │     section                                         │
│    ├── createAgentTools()       → dbTools                │
│    ├── createActionTools()      → actionTools            │
│    ├── createMemoryTools()      → memoryTools            │
│    ├── createPlanningTools()    → planningTools  [NEW]   │
│    │                                                     │
│    └── allTools = { ...dbTools, ...actionTools,          │
│                     ...memoryTools, ...planningTools }    │
│                                                          │
│  generateText({ tools: allTools, maxSteps: 10 })         │
└─────────────────────────────────────────────────────────┘
           │                          │
           ▼                          ▼
  ┌─────────────────┐      ┌─────────────────────┐
  │  create_plan    │      │  update_plan_step   │
  │  (Plan_Tool)    │      │  (Step_Tool)        │
  └────────┬────────┘      └──────────┬──────────┘
           │                          │
           ▼                          ▼
  ┌───────────────────────────────────────────────┐
  │    conversation.metadata.plans[]               │
  │    (MongoDB Schema.Types.Mixed)                │
  └───────────────────────────────────────────────┘
```

### Data Flow

1. Customer sends a complex message requiring multiple tool calls.
2. The AI SDK invokes `create_plan` as the first step, consuming 1 of 10 maxSteps.
3. `create_plan` persists a new plan to `conversation.metadata.plans[]` and returns `planId` + `stepCount`.
4. For each logical step, the AI calls `update_plan_step` with `"in_progress"`, receives a progress indicator, performs the actual work tool call, then calls `update_plan_step` with `"completed"`.
5. After the last step is completed, `update_plan_step` returns a completion indicator.
6. The AI composes its final response incorporating the progress indicators.

## Components and Interfaces

### 1. Planning Tools Factory — `lib/agent/tools/planning.ts`

A new factory function `createPlanningTools(context)` that returns `Record<string, any>` containing `create_plan` and `update_plan_step` tools.

```typescript
import { tool } from "ai";
import { z } from "zod";
import { IConversation } from "@/lib/models/conversation";
import { randomUUID } from "crypto";

// ─── Types ──────────────────────────────────────────────────────────────────

export interface PlanStep {
  description: string;
  status: "pending" | "in_progress" | "completed";
  result?: string;
  completedAt?: string;
}

export interface Plan {
  planId: string;
  title: string;
  createdAt: string;
  steps: PlanStep[];
}

export interface PlanningToolContext {
  conversation: IConversation;
}

// ─── Factory ────────────────────────────────────────────────────────────────

export function createPlanningTools(context: PlanningToolContext): Record<string, any> {
  const { conversation } = context;

  const tools: Record<string, any> = {};

  tools.create_plan = tool({
    description:
      "Declare a multi-step plan before executing a complex request (3+ tool calls). " +
      "Creates a structured plan so the customer sees progress and the business owner can audit reasoning.",
    parameters: z.object({
      title: z.string().min(1).describe("Short title summarizing the plan"),
      steps: z
        .array(z.string().min(1))
        .min(1, "A plan requires at least one step")
        .describe("Ordered list of step descriptions"),
    }),
    execute: async ({ title, steps }: { title: string; steps: string[] }) => {
      const plan: Plan = {
        planId: randomUUID(),
        title,
        createdAt: new Date().toISOString(),
        steps: steps.map((description) => ({
          description,
          status: "pending" as const,
        })),
      };

      // Persist to conversation.metadata.plans[]
      if (!conversation.metadata) {
        conversation.metadata = {};
      }
      if (!Array.isArray(conversation.metadata.plans)) {
        conversation.metadata.plans = [];
      }
      conversation.metadata.plans.push(plan);
      conversation.markModified("metadata");
      await conversation.save();

      return {
        success: true,
        planId: plan.planId,
        stepCount: plan.steps.length,
        message: `Plan created: "${title}" with ${plan.steps.length} steps`,
      };
    },
  });

  tools.update_plan_step = tool({
    description:
      "Update a plan step's status to in_progress or completed. " +
      "Returns a progress indicator for the customer. Call this before and after each step's work.",
    parameters: z.object({
      planId: z.string().min(1).describe("The plan identifier returned by create_plan"),
      stepIndex: z
        .number()
        .int()
        .min(0)
        .describe("Zero-based index of the step to update"),
      status: z
        .enum(["in_progress", "completed"])
        .describe("New status for the step"),
      result: z
        .string()
        .optional()
        .describe("Summary of the step result (required for completed status)"),
    }),
    execute: async ({
      planId,
      stepIndex,
      status,
      result,
    }: {
      planId: string;
      stepIndex: number;
      status: "in_progress" | "completed";
      result?: string;
    }) => {
      const plans: Plan[] = conversation.metadata?.plans || [];
      const plan = plans.find((p) => p.planId === planId);

      if (!plan) {
        return { success: false, error: `Plan not found: ${planId}` };
      }

      if (stepIndex < 0 || stepIndex >= plan.steps.length) {
        return {
          success: false,
          error: `Invalid step index: ${stepIndex}. Plan has ${plan.steps.length} steps (0-${plan.steps.length - 1}).`,
        };
      }

      const step = plan.steps[stepIndex];
      step.status = status;

      if (status === "completed") {
        step.result = result;
        step.completedAt = new Date().toISOString();
      }

      conversation.markModified("metadata");
      await conversation.save();

      // Build progress indicator
      const oneIndexed = stepIndex + 1;
      const total = plan.steps.length;

      if (status === "in_progress") {
        const progressIndicator = `Step ${oneIndexed}/${total}: ${step.description}...`;
        return { success: true, progressIndicator };
      }

      // status === "completed"
      const allCompleted = plan.steps.every((s) => s.status === "completed");
      if (allCompleted) {
        return {
          success: true,
          progressIndicator: `All ${total} steps completed.`,
          planComplete: true,
        };
      }

      return {
        success: true,
        progressIndicator: `Step ${oneIndexed}/${total} completed.`,
      };
    },
  });

  return tools;
}
```

### 2. System Prompt Extension — `lib/agent/system-prompt.ts`

A new helper function `buildPlanningInstructions()` that is appended to the customer agent system prompt when planning tools are available.

```typescript
function buildPlanningInstructions(): string {
  return `
MULTI-STEP PLANNING
You have planning tools (create_plan, update_plan_step) for structured reasoning.

WHEN TO USE PLANNING:
- For complex requests requiring 3 or more sequential tool calls: use create_plan first
- For simple requests (1-2 tool calls): self-narrate briefly WITHOUT using plan tools
  Examples of self-narration: "Let me look up your order...", "Checking your account details...", "Pulling up that information..."

HOW TO USE PLANNING:
1. Call create_plan with a title and ordered step descriptions
2. For each step: call update_plan_step(status: "in_progress") → do the actual work → call update_plan_step(status: "completed", result: "summary")
3. Include the progress indicators in your response so the customer sees real-time updates

STEP BUDGET AWARENESS:
- You have 10 total steps (tool calls) per response
- A 3-step plan costs at minimum: 1 (create_plan) + 3×2 (in_progress + completed per step) = 7 steps
- Keep plans to 3 steps maximum to stay within budget
- If a task seems too complex for 10 steps, break it into phases and inform the customer

NEVER use create_plan for simple lookups or single-tool operations.
`;
}
```

### 3. Integration in `CustomerAgentPromptOptions`

Add a new optional field to the prompt options interface:

```typescript
export interface CustomerAgentPromptOptions {
  // ... existing fields
  planningToolsEnabled?: boolean;
}
```

### 4. Integration in `customer-agent.ts` — `generateResponse()`

The planning tools are created and merged into `allTools` following the same pattern as memory tools:

```typescript
// Create planning tools
const planningTools = createPlanningTools({
  conversation,
});

// Merge planning tools into allTools
allTools = { ...allTools, ...planningTools };
```

The system prompt builder call gains the new option:

```typescript
const systemPrompt = buildCustomerAgentSystemPrompt({
  // ... existing options
  planningToolsEnabled: true,
});
```

### 5. Interfaces

#### Planning Tool Context

```typescript
export interface PlanningToolContext {
  conversation: IConversation;
}
```

#### Plan Data Model (persisted on `conversation.metadata.plans[]`)

```typescript
export interface PlanStep {
  description: string;
  status: "pending" | "in_progress" | "completed";
  result?: string;       // Present when status === "completed"
  completedAt?: string;  // ISO timestamp, present when status === "completed"
}

export interface Plan {
  planId: string;       // UUID v4
  title: string;        // Short summary of the plan
  createdAt: string;    // ISO timestamp
  steps: PlanStep[];    // Ordered array of steps
}
```

#### Tool Return Types

```typescript
// create_plan return
interface CreatePlanResult {
  success: true;
  planId: string;
  stepCount: number;
  message: string;
}

// create_plan error
interface CreatePlanError {
  success: false;
  error: string;  // Zod validation error for empty steps
}

// update_plan_step return (in_progress)
interface UpdateStepInProgressResult {
  success: true;
  progressIndicator: string;  // "Step 1/3: Finding your orders..."
}

// update_plan_step return (completed, not all done)
interface UpdateStepCompletedResult {
  success: true;
  progressIndicator: string;  // "Step 1/3 completed."
}

// update_plan_step return (all completed)
interface UpdateStepAllCompleteResult {
  success: true;
  progressIndicator: string;  // "All 3 steps completed."
  planComplete: true;
}

// update_plan_step error
interface UpdateStepError {
  success: false;
  error: string;  // "Plan not found" or "Invalid step index"
}
```

## Data Models

### Conversation Metadata Extension

No schema migration is needed. The existing `metadata` field is `Schema.Types.Mixed`, which accepts any structure. Plans are stored at:

```
conversation.metadata.plans = Plan[]
```

Example persisted document:

```json
{
  "metadata": {
    "plans": [
      {
        "planId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
        "title": "Look up order and process refund",
        "createdAt": "2025-01-15T10:30:00.000Z",
        "steps": [
          {
            "description": "Find the customer's recent order",
            "status": "completed",
            "result": "Found order #12345 placed on Jan 10",
            "completedAt": "2025-01-15T10:30:02.000Z"
          },
          {
            "description": "Check refund eligibility",
            "status": "completed",
            "result": "Order is within 30-day refund window",
            "completedAt": "2025-01-15T10:30:04.000Z"
          },
          {
            "description": "Process the refund",
            "status": "in_progress"
          }
        ]
      }
    ]
  }
}
```

## Error Handling

| Scenario | Behavior |
|----------|----------|
| Empty steps array in `create_plan` | Zod validation rejects with `.min(1)` — returns validation error via AI SDK |
| Non-existent `planId` in `update_plan_step` | Returns `{ success: false, error: "Plan not found: {id}" }` |
| Out-of-bounds `stepIndex` | Returns `{ success: false, error: "Invalid step index: {n}. Plan has {total} steps (0-{max})." }` |
| `conversation.metadata` is null/undefined | Initialized to `{}` before first plan creation |
| `conversation.metadata.plans` is not an array | Initialized to `[]` before first plan creation |
| MongoDB save failure | Propagates as an unhandled error — the AI SDK returns a generic tool failure to the model, which can retry or inform the customer |
| Marking step "completed" without result | Allowed (result is optional) — `step.result` remains undefined |

## File Structure

```
lib/agent/tools/planning.ts         — Factory function + types (NEW)
lib/agent/system-prompt.ts           — Add buildPlanningInstructions() + planningToolsEnabled option
lib/agent/customer/customer-agent.ts — Import + wire createPlanningTools into generateResponse()
```

## Testing Strategy

### Unit Tests
- Verify `createPlanningTools()` returns a record with `create_plan` and `update_plan_step` keys
- Verify Zod schema rejects invalid inputs (empty title, empty steps array, negative stepIndex)
- Verify `buildPlanningInstructions()` output contains threshold, narration examples, and budget instructions
- Verify integration: planning tools appear in `allTools` when feature is enabled

### Property-Based Tests (fast-check, 100+ iterations)
- Property 1: Plan creation round-trip — random titles and step arrays produce correct persisted structure
- Property 2: Step update persistence — random step updates correctly reflect in metadata
- Property 3: Progress indicator format — random plans/indices produce correctly formatted strings
- Property 4: Invalid input rejection — random non-existent IDs and out-of-bounds indices return errors
- Property 5: Completion detection — random plans with all steps completed trigger planComplete flag

### Integration Tests
- End-to-end: create a plan, update all steps, verify final conversation metadata structure
- System prompt includes planning section when `planningToolsEnabled: true`

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Plan creation produces a well-formed persisted plan

*For any* valid plan title (non-empty string) and non-empty array of step descriptions, invoking `create_plan` SHALL produce a Plan object persisted in `conversation.metadata.plans[]` with: a non-empty `planId`, the exact input `title`, a valid ISO timestamp `createdAt`, and a `steps` array of the same length as the input where every step has `status: "pending"`, the matching `description`, and no `result` or `completedAt` fields.

**Validates: Requirements 1.1, 1.2, 1.3, 1.4, 5.1, 5.4**

### Property 2: Step update persistence and timestamp recording

*For any* existing plan and valid step index, invoking `update_plan_step` with status `"in_progress"` SHALL set the step's status to `"in_progress"` in the persisted metadata without adding a `completedAt` timestamp; invoking it with status `"completed"` and a result string SHALL set the step's status to `"completed"`, store the exact result string, and record a valid ISO `completedAt` timestamp.

**Validates: Requirements 2.2, 2.3, 5.2, 5.3**

### Property 3: Progress indicator formatting

*For any* plan with N steps, when `update_plan_step` is called with status `"in_progress"` for step at zero-based index I, the returned `progressIndicator` SHALL match the format `"Step {I+1}/{N}: {description}..."` where `{I+1}` is the one-indexed step number, `{N}` is the total step count, and `{description}` is the step's description text.

**Validates: Requirements 3.1, 3.3**

### Property 4: Invalid input rejection

*For any* plan identifier that does not exist in `conversation.metadata.plans[]`, invoking `update_plan_step` SHALL return `{ success: false }` with an error mentioning "not found"; and *for any* existing plan with N steps and any step index outside the range [0, N-1], invoking `update_plan_step` SHALL return `{ success: false }` with an error mentioning "invalid step index".

**Validates: Requirements 2.4, 2.5**

### Property 5: Plan completion detection

*For any* plan where all steps have been marked `"completed"`, the final `update_plan_step` call that completes the last remaining step SHALL return `{ planComplete: true }` along with a progress indicator containing the total step count.

**Validates: Requirements 3.2**
