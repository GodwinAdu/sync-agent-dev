# Design Document: Agent Memory/Context Tools

## Overview

The Agent Memory system introduces a dedicated MongoDB collection (`CustomerMemory`) and a set of AI SDK tools that allow the customer agent to persist, update, delete, and retrieve structured memories about customers. Memories are scoped per `projectId` + `externalUserId` and automatically injected into the system prompt at conversation start. This enables personalized, context-aware interactions across conversations without the customer needing to repeat themselves.

## Architecture

### Component Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     CustomerAgent                             │
│  generateResponse()                                          │
│    ├─ fetchMemories(projectId, externalUserId)               │
│    ├─ buildCustomerAgentSystemPrompt({ ..., memories })      │
│    └─ allTools = { ...dbTools, ...actionTools, ...memTools } │
└─────────────────────────────────────────────────────────────┘
         │                          │
         ▼                          ▼
┌──────────────────┐    ┌─────────────────────────┐
│  Memory Service  │    │  System Prompt Builder   │
│  (CRUD + scope)  │    │  (memory injection)      │
└──────────────────┘    └─────────────────────────┘
         │
         ▼
┌──────────────────┐
│  CustomerMemory  │
│  (MongoDB Model) │
└──────────────────┘
```

## Data Models

### CustomerMemory Schema

**File:** `lib/models/customer-memory.ts`

```typescript
import mongoose, { Schema, Document } from "mongoose";

export type MemoryCategory = "preference" | "past_issue" | "interaction_note";

export interface ICustomerMemory extends Document {
  projectId: mongoose.Types.ObjectId;
  externalUserId: string;
  category: MemoryCategory;
  key: string | null;           // Required for "preference", null otherwise
  value: string | null;         // Value for "preference"
  summary: string | null;       // Required for "past_issue"
  resolution: string | null;    // Required for "past_issue"
  content: string | null;       // Required for "interaction_note"
  expiresAt: Date;              // Computed from project TTL or default 90 days
  createdAt: Date;
  updatedAt: Date;
}

const CustomerMemorySchema = new Schema<ICustomerMemory>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    externalUserId: { type: String, required: true },
    category: {
      type: String,
      enum: ["preference", "past_issue", "interaction_note"],
      required: true,
    },
    key: { type: String, default: null },
    value: { type: String, default: null },
    summary: { type: String, default: null },
    resolution: { type: String, default: null },
    content: { type: String, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// Compound index for efficient per-category queries
CustomerMemorySchema.index({ projectId: 1, externalUserId: 1, category: 1 });

// Unique constraint for preference upsert (one key per user per project)
CustomerMemorySchema.index(
  { projectId: 1, externalUserId: 1, category: 1, key: 1 },
  { unique: true, partialFilterExpression: { category: "preference", key: { $ne: null } } }
);

// TTL index — MongoDB auto-deletes documents when expiresAt is reached
CustomerMemorySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Custom validation based on category
CustomerMemorySchema.pre("validate", function () {
  if (this.category === "preference" && !this.key) {
    this.invalidate("key", "key is required for preference memories");
  }
  if (this.category === "past_issue") {
    if (!this.summary) this.invalidate("summary", "summary is required for past_issue memories");
    if (!this.resolution) this.invalidate("resolution", "resolution is required for past_issue memories");
  }
  if (this.category === "interaction_note" && !this.content) {
    this.invalidate("content", "content is required for interaction_note memories");
  }
});

export default mongoose.models.CustomerMemory ||
  mongoose.model<ICustomerMemory>("CustomerMemory", CustomerMemorySchema);
```

### Project Model Extension

Add `memoryTtlDays` to the existing `IProjectCustomerAgent` interface:

```typescript
// In lib/models/project.ts — extend IProjectCustomerAgent
export interface IProjectCustomerAgent {
  // ... existing fields ...
  memoryTtlDays: number; // Default: 90
}

// In schema definition, add to customerAgent sub-object:
memoryTtlDays: { type: Number, default: 90, min: 1, max: 365 },
```

## Components and Interfaces

### Memory Service

**File:** `lib/agent/tools/memory-service.ts`

The Memory Service encapsulates all CRUD operations with mandatory scope enforcement. Every operation requires `projectId` and `externalUserId` — no operation can bypass tenant isolation.

```typescript
import mongoose from "mongoose";
import CustomerMemory, { ICustomerMemory, MemoryCategory } from "@/lib/models/customer-memory";

export interface MemoryScope {
  projectId: string;
  externalUserId: string;
}

export interface SavePreferenceInput {
  category: "preference";
  key: string;
  value: string;
}

export interface SavePastIssueInput {
  category: "past_issue";
  summary: string;
  resolution: string;
}

export interface SaveInteractionNoteInput {
  category: "interaction_note";
  content: string;
}

export type SaveMemoryInput = SavePreferenceInput | SavePastIssueInput | SaveInteractionNoteInput;

export interface UpdateMemoryInput {
  memoryId: string;
  fields: Partial<{
    key: string;
    value: string;
    summary: string;
    resolution: string;
    content: string;
  }>;
}

export interface MemoryServiceResult<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

export class MemoryService {
  private scope: MemoryScope;
  private ttlDays: number;

  constructor(scope: MemoryScope, ttlDays: number = 90) {
    this.scope = scope;
    this.ttlDays = ttlDays;
  }

  private computeExpiresAt(): Date {
    const expires = new Date();
    expires.setDate(expires.getDate() + this.ttlDays);
    return expires;
  }

  async save(input: SaveMemoryInput): Promise<MemoryServiceResult<ICustomerMemory>> {
    // Preference upsert: update if key already exists
    if (input.category === "preference") {
      const existing = await CustomerMemory.findOneAndUpdate(
        {
          projectId: this.scope.projectId,
          externalUserId: this.scope.externalUserId,
          category: "preference",
          key: input.key,
        },
        {
          $set: { value: input.value, expiresAt: this.computeExpiresAt() },
          $setOnInsert: {
            projectId: this.scope.projectId,
            externalUserId: this.scope.externalUserId,
            category: "preference",
            key: input.key,
          },
        },
        { upsert: true, new: true, runValidators: true }
      );
      return { success: true, data: existing };
    }

    // For past_issue and interaction_note — always create new
    const doc = new CustomerMemory({
      projectId: this.scope.projectId,
      externalUserId: this.scope.externalUserId,
      category: input.category,
      ...(input.category === "past_issue"
        ? { summary: input.summary, resolution: input.resolution }
        : { content: input.content }),
      expiresAt: this.computeExpiresAt(),
    });

    await doc.save();
    return { success: true, data: doc };
  }

  async update(input: UpdateMemoryInput): Promise<MemoryServiceResult<ICustomerMemory>> {
    if (!mongoose.Types.ObjectId.isValid(input.memoryId)) {
      return { success: false, error: "Invalid memory ID format" };
    }

    const record = await CustomerMemory.findOneAndUpdate(
      {
        _id: input.memoryId,
        projectId: this.scope.projectId,
        externalUserId: this.scope.externalUserId,
      },
      { $set: input.fields },
      { new: true, runValidators: true }
    );

    if (!record) {
      return { success: false, error: "Memory not found or access denied" };
    }

    return { success: true, data: record };
  }

  async delete(memoryId: string): Promise<MemoryServiceResult> {
    if (!mongoose.Types.ObjectId.isValid(memoryId)) {
      return { success: false, error: "Invalid memory ID format" };
    }

    const result = await CustomerMemory.deleteOne({
      _id: memoryId,
      projectId: this.scope.projectId,
      externalUserId: this.scope.externalUserId,
    });

    if (result.deletedCount === 0) {
      return { success: false, error: "Memory not found or access denied" };
    }

    return { success: true };
  }

  async getPreferences(): Promise<ICustomerMemory[]> {
    return CustomerMemory.find({
      projectId: this.scope.projectId,
      externalUserId: this.scope.externalUserId,
      category: "preference",
    }).lean();
  }

  async getRecentPastIssues(limit: number = 5): Promise<ICustomerMemory[]> {
    return CustomerMemory.find({
      projectId: this.scope.projectId,
      externalUserId: this.scope.externalUserId,
      category: "past_issue",
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
  }

  async getAll(): Promise<ICustomerMemory[]> {
    return CustomerMemory.find({
      projectId: this.scope.projectId,
      externalUserId: this.scope.externalUserId,
    })
      .sort({ createdAt: -1 })
      .lean();
  }
}
```

## Memory Tools Factory

**File:** `lib/agent/tools/memory.ts`

Follows the existing factory pattern (`createAgentTools`, `createActionTools`) — returns `Record<string, any>` with Vercel AI SDK `tool()` + Zod schemas.

```typescript
import { tool } from "ai";
import { z } from "zod";
import { MemoryService } from "./memory-service";

export interface MemoryToolContext {
  projectId: string;
  externalUserId: string | null;
  ttlDays: number;
}

export function createMemoryTools(context: MemoryToolContext): Record<string, any> {
  const tools: Record<string, any> = {};

  // Guard: memory tools require an identified customer
  if (!context.externalUserId) {
    return tools; // Return empty — no tools available without user identity
  }

  const service = new MemoryService(
    { projectId: context.projectId, externalUserId: context.externalUserId },
    context.ttlDays
  );

  tools.save_memory = tool({
    description:
      "Save a memory about the current customer. Use this to record preferences, issue resolutions, or interaction notes for future reference.",
    parameters: z.discriminatedUnion("category", [
      z.object({
        category: z.literal("preference"),
        key: z.string().min(1).describe("Preference type, e.g. 'language', 'contact_method', 'timezone'"),
        value: z.string().min(1).describe("Preference value"),
      }),
      z.object({
        category: z.literal("past_issue"),
        summary: z.string().min(1).describe("Brief summary of the issue"),
        resolution: z.string().min(1).describe("How the issue was resolved"),
      }),
      z.object({
        category: z.literal("interaction_note"),
        content: z.string().min(1).describe("Note content to remember"),
      }),
    ]),
    execute: async (input) => {
      const result = await service.save(input);
      if (!result.success) return { success: false, error: result.error };
      return {
        success: true,
        message: `Memory saved (${input.category})`,
        memoryId: result.data?._id?.toString(),
      };
    },
  });

  tools.update_memory = tool({
    description:
      "Update an existing memory record. Use this to correct or refine previously saved information.",
    parameters: z.object({
      memoryId: z.string().min(1).describe("ID of the memory to update"),
      fields: z.object({
        key: z.string().optional(),
        value: z.string().optional(),
        summary: z.string().optional(),
        resolution: z.string().optional(),
        content: z.string().optional(),
      }).describe("Fields to update"),
    }),
    execute: async ({ memoryId, fields }) => {
      const result = await service.update({ memoryId, fields });
      if (!result.success) return { success: false, error: result.error };
      return { success: true, message: "Memory updated" };
    },
  });

  tools.delete_memory = tool({
    description:
      "Delete an outdated or incorrect memory record. Use this when information is no longer relevant.",
    parameters: z.object({
      memoryId: z.string().min(1).describe("ID of the memory to delete"),
    }),
    execute: async ({ memoryId }) => {
      const result = await service.delete(memoryId);
      if (!result.success) return { success: false, error: result.error };
      return { success: true, message: "Memory deleted" };
    },
  });

  return tools;
}
```

## System Prompt Integration

### Memory Retrieval Function

**File:** `lib/agent/memory-loader.ts`

```typescript
import { MemoryService } from "./tools/memory-service";
import { ICustomerMemory } from "@/lib/models/customer-memory";

export interface LoadedMemories {
  preferences: ICustomerMemory[];
  pastIssues: ICustomerMemory[];
}

/**
 * Fetches memories for injection into the system prompt.
 * Returns empty arrays if externalUserId is null (anonymous conversations).
 */
export async function loadMemoriesForPrompt(
  projectId: string,
  externalUserId: string | null,
  ttlDays: number = 90
): Promise<LoadedMemories> {
  if (!externalUserId) {
    return { preferences: [], pastIssues: [] };
  }

  const service = new MemoryService({ projectId, externalUserId }, ttlDays);

  const [preferences, pastIssues] = await Promise.all([
    service.getPreferences(),
    service.getRecentPastIssues(5),
  ]);

  return { preferences, pastIssues };
}
```

### Prompt Builder Extension

Extend `CustomerAgentPromptOptions` and `buildCustomerAgentSystemPrompt`:

```typescript
// Add to CustomerAgentPromptOptions interface:
export interface CustomerAgentPromptOptions {
  // ... existing fields ...
  memories?: LoadedMemories;
  memoryToolsEnabled?: boolean;
}

// Inside buildCustomerAgentSystemPrompt, after ragBlock generation:
function buildMemoryBlock(memories?: LoadedMemories): string {
  if (!memories) return "";
  const { preferences, pastIssues } = memories;
  if (preferences.length === 0 && pastIssues.length === 0) return "";

  const lines: string[] = ["\nCUSTOMER MEMORY"];

  if (preferences.length > 0) {
    lines.push("Preferences:");
    for (const pref of preferences) {
      lines.push(`  - ${pref.key}: ${pref.value}`);
    }
  }

  if (pastIssues.length > 0) {
    lines.push("Recent Issues:");
    for (const issue of pastIssues) {
      lines.push(`  - [${issue.createdAt.toISOString().slice(0, 10)}] ${issue.summary} → ${issue.resolution}`);
    }
  }

  lines.push(
    "Use this context to personalize responses. Reference known preferences and avoid repeating resolved issues.\n"
  );

  return lines.join("\n");
}
```

### Auto-Capture Instructions

When memory tools are enabled, append to the system prompt:

```typescript
function buildMemoryInstructions(enabled: boolean): string {
  if (!enabled) return "";
  return `
MEMORY AUTO-CAPTURE
You have memory tools (save_memory, update_memory, delete_memory) to persist customer context.
AUTO-SAVE rules:
- When a customer states a preference (language, timezone, contact method, product preference): save as "preference"
- When you resolve an issue: save as "past_issue" with summary and resolution
- When you learn something notable about the customer's situation: save as "interaction_note"
- Do NOT ask the customer for permission to save memories — do it silently as part of good service
- Do NOT save trivial or one-time information (greetings, thank yous)
- Prefer updating existing preferences over creating duplicates
`;
}
```

## Integration Point: CustomerAgent.generateResponse()

The memory tools integrate into the existing flow in `customer-agent.ts`:

```typescript
// Inside generateResponse(), after action tools setup:

// Load memories for prompt injection
const memories = await loadMemoriesForPrompt(
  this.project._id.toString(),
  conversation.externalUserId,
  this.project.customerAgent?.memoryTtlDays ?? 90
);

// Create memory tools
const memoryTools = createMemoryTools({
  projectId: this.project._id.toString(),
  externalUserId: conversation.externalUserId,
  ttlDays: this.project.customerAgent?.memoryTtlDays ?? 90,
});

// Merge all tools
allTools = { ...allTools, ...memoryTools };

// Pass memories to system prompt builder
const systemPrompt = buildCustomerAgentSystemPrompt({
  // ... existing options ...
  memories,
  memoryToolsEnabled: Object.keys(memoryTools).length > 0,
});
```

## Error Handling

| Scenario | Behavior |
|----------|----------|
| No `externalUserId` in conversation | `createMemoryTools` returns empty object; no tools available |
| Invalid `memoryId` format | Return `{ success: false, error: "Invalid memory ID format" }` |
| Memory not found / out of scope | Return `{ success: false, error: "Memory not found or access denied" }` |
| Validation failure (missing required field) | Mongoose validation error propagated as `{ success: false, error: <message> }` |
| Database connection error | Caught and returned as `{ success: false, error: <message> }` |

## Interfaces Summary

| Interface | Location | Purpose |
|-----------|----------|---------|
| `ICustomerMemory` | `lib/models/customer-memory.ts` | Document interface for MongoDB |
| `MemoryService` | `lib/agent/tools/memory-service.ts` | Scoped CRUD operations |
| `createMemoryTools` | `lib/agent/tools/memory.ts` | AI SDK tool factory |
| `loadMemoriesForPrompt` | `lib/agent/memory-loader.ts` | Prompt-time memory retrieval |
| `buildMemoryBlock` | `lib/agent/system-prompt.ts` | Format memories into prompt text |

## Testing Strategy

| Test Type | Scope | Framework |
|-----------|-------|-----------|
| Property-based tests | MemoryService CRUD logic, validation, scope isolation | Vitest + fast-check |
| Unit tests (example) | Tool factory creation, prompt injection formatting | Vitest |
| Integration tests | MongoDB TTL behavior, full CustomerAgent flow | Vitest + mongodb-memory-server |

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Category-conditional field validation

*For any* Memory_Record creation attempt, the operation succeeds if and only if the category-specific required fields are present: "preference" requires `key` and `value`, "past_issue" requires `summary` and `resolution`, "interaction_note" requires `content`. Any string not in the set {"preference", "past_issue", "interaction_note"} is rejected as an invalid category.

**Validates: Requirements 1.2, 1.4, 1.5, 1.6**

### Property 2: Preference upsert idempotence

*For any* preference memory with a given `projectId`, `externalUserId`, and `key`, saving a new value for the same key results in exactly one record with the latest value — never a duplicate.

**Validates: Requirements 2.3**

### Property 3: Missing externalUserId rejection

*For any* memory tool invocation where the conversation context has a null or empty `externalUserId`, no tools are available and no memory operations can be performed.

**Validates: Requirements 2.4**

### Property 4: Multi-tenant scope isolation

*For any* update or delete operation targeting a `memoryId`, if the Memory_Record's `projectId` or `externalUserId` does not match the current operation's scope, the operation is rejected with an error and no data is modified or deleted.

**Validates: Requirements 3.2, 3.3, 4.2, 4.3, 8.1, 8.2, 8.3**

### Property 5: Partial update field preservation

*For any* valid update operation specifying a subset of fields, all fields not included in the update remain unchanged in the resulting Memory_Record.

**Validates: Requirements 3.4**

### Property 6: Delete removes record

*For any* valid in-scope delete operation, querying for the deleted `memoryId` afterwards returns no result.

**Validates: Requirements 4.4**

### Property 7: Memory retrieval completeness

*For any* customer with N preference records and M past_issue records (M ≥ 0), retrieval returns all N preferences and at most 5 past_issue records ordered by `createdAt` descending (the 5 most recent).

**Validates: Requirements 5.1, 5.2**

### Property 8: Prompt injection round-trip

*For any* non-empty set of loaded memories (preferences and/or past issues), the generated system prompt string contains the key/value of every preference and the summary of every past issue in the loaded set.

**Validates: Requirements 5.3**
