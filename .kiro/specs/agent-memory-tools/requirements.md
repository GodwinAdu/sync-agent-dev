# Requirements Document

## Introduction

Agent Memory/Context Tools enable the customer agent to persist and recall structured information about customers across conversations. The system stores memories in three categories — preferences, past issues, and interaction notes — scoped per customer (`externalUserId`) and project (`projectId`). Memories are automatically surfaced at conversation start and manageable via dedicated agent tools, with configurable TTL-based retention to prevent stale data accumulation.

## Glossary

- **Memory_Service**: The backend service responsible for storing, retrieving, updating, and deleting customer memory records in MongoDB.
- **Memory_Record**: A single persisted unit of customer context, belonging to one of three categories: preference, past_issue, or interaction_note.
- **Customer_Agent**: The AI agent that handles customer conversations, built on Vercel AI SDK, which uses tools to interact with the Memory_Service.
- **System_Prompt_Builder**: The `buildCustomerAgentSystemPrompt` function that assembles the system prompt for the Customer_Agent.
- **TTL_Index**: A MongoDB time-to-live index that automatically removes documents after a configured expiration period.
- **externalUserId**: The unique identifier for a customer within a project, used to scope memory records.
- **projectId**: The unique identifier for a project, used for multi-tenant isolation of memory records.

## Requirements

### Requirement 1: Memory Data Model

**User Story:** As a platform operator, I want customer memories stored in structured categories so that the agent can query specific types of context independently.

#### Acceptance Criteria

1. THE Memory_Service SHALL store each Memory_Record with the following fields: projectId, externalUserId, category, key, value, and createdAt.
2. THE Memory_Service SHALL support exactly three category values for Memory_Record: "preference", "past_issue", and "interaction_note".
3. THE Memory_Service SHALL enforce a compound index on projectId, externalUserId, and category to enable efficient per-category queries.
4. WHEN a Memory_Record with category "preference" is stored, THE Memory_Service SHALL require a key field identifying the preference type (e.g., "language", "contact_method", "timezone").
5. WHEN a Memory_Record with category "past_issue" is stored, THE Memory_Service SHALL require a summary field and a resolution field describing the resolved problem and its resolution.
6. WHEN a Memory_Record with category "interaction_note" is stored, THE Memory_Service SHALL require a content field containing the note text.

### Requirement 2: Save Memory Tool

**User Story:** As a customer agent, I want to save memories during a conversation so that important customer context is persisted for future interactions.

#### Acceptance Criteria

1. THE Customer_Agent SHALL have access to a `save_memory` tool that accepts category, key (for preferences), and value/content parameters.
2. WHEN the `save_memory` tool is invoked, THE Memory_Service SHALL create a new Memory_Record scoped to the current conversation's projectId and externalUserId.
3. WHEN the `save_memory` tool is invoked with a category of "preference" and a key that already exists for the same externalUserId and projectId, THE Memory_Service SHALL update the existing Memory_Record value instead of creating a duplicate.
4. WHEN the `save_memory` tool is invoked without a valid externalUserId in the conversation context, THE Memory_Service SHALL return an error indicating that memories require an identified customer.
5. THE `save_memory` tool SHALL follow the existing tool factory pattern using Vercel AI SDK `tool()` function with Zod parameter schemas.

### Requirement 3: Update Memory Tool

**User Story:** As a customer agent, I want to update existing memories so that customer context stays accurate over time.

#### Acceptance Criteria

1. THE Customer_Agent SHALL have access to an `update_memory` tool that accepts a memoryId and updated fields.
2. WHEN the `update_memory` tool is invoked, THE Memory_Service SHALL verify the target Memory_Record belongs to the same projectId and externalUserId as the current conversation.
3. IF the target Memory_Record does not exist or does not belong to the current scope, THEN THE Memory_Service SHALL return an error without modifying any data.
4. WHEN the `update_memory` tool is invoked with valid parameters, THE Memory_Service SHALL update only the specified fields and preserve all other fields of the Memory_Record.

### Requirement 4: Delete Memory Tool

**User Story:** As a customer agent, I want to delete outdated memories so that the agent does not act on stale or incorrect information.

#### Acceptance Criteria

1. THE Customer_Agent SHALL have access to a `delete_memory` tool that accepts a memoryId parameter.
2. WHEN the `delete_memory` tool is invoked, THE Memory_Service SHALL verify the target Memory_Record belongs to the same projectId and externalUserId as the current conversation.
3. IF the target Memory_Record does not exist or does not belong to the current scope, THEN THE Memory_Service SHALL return an error without deleting any data.
4. WHEN the `delete_memory` tool is invoked with a valid memoryId within scope, THE Memory_Service SHALL permanently remove the Memory_Record from the database.

### Requirement 5: Memory Retrieval for Prompt Injection

**User Story:** As a customer agent, I want relevant memories automatically loaded at conversation start so that I always have full customer context without making extra tool calls.

#### Acceptance Criteria

1. WHEN a conversation starts with an identified externalUserId, THE System_Prompt_Builder SHALL query all preference Memory_Records for that customer and project.
2. WHEN a conversation starts with an identified externalUserId, THE System_Prompt_Builder SHALL query the 5 most recent past_issue Memory_Records for that customer and project, ordered by createdAt descending.
3. WHEN a conversation starts with an identified externalUserId, THE System_Prompt_Builder SHALL inject the retrieved memories into the system prompt in a structured format the Customer_Agent can reference.
4. IF no memories exist for the identified customer, THEN THE System_Prompt_Builder SHALL proceed without injecting a memory section into the system prompt.
5. WHEN a conversation starts without an identified externalUserId, THE System_Prompt_Builder SHALL skip memory retrieval entirely.

### Requirement 6: TTL-Based Retention Policy

**User Story:** As a platform operator, I want memories to expire automatically after a configurable period so that stale data does not accumulate in the database.

#### Acceptance Criteria

1. THE Memory_Service SHALL apply a MongoDB TTL_Index on the createdAt field of Memory_Records with a default expiration of 90 days.
2. WHERE a project configures a custom TTL value, THE Memory_Service SHALL use the project-specific TTL instead of the default 90-day expiration.
3. WHEN a Memory_Record reaches its TTL expiration, THE TTL_Index SHALL automatically remove the Memory_Record from the database without requiring application-level cleanup.
4. THE Memory_Service SHALL store the TTL configuration at the project level, allowing each project to independently control its retention period.

### Requirement 7: Auto-Capture Behavior

**User Story:** As a platform operator, I want the agent to automatically identify and save relevant memories during conversations so that important context is captured without explicit commands.

#### Acceptance Criteria

1. THE System_Prompt_Builder SHALL include instructions in the system prompt directing the Customer_Agent to identify and save preferences, issue resolutions, and notable interaction context during conversations.
2. WHEN the Customer_Agent resolves a customer issue, THE Customer_Agent SHALL use the `save_memory` tool to store a past_issue Memory_Record with a summary and resolution.
3. WHEN a customer explicitly states a preference (language, contact method, timezone, or similar), THE Customer_Agent SHALL use the `save_memory` tool to store a preference Memory_Record.
4. THE Customer_Agent SHALL use the system prompt instructions to determine when to auto-capture memories, guided by conversational context rather than requiring explicit user commands.

### Requirement 8: Multi-Tenant Isolation

**User Story:** As a platform operator, I want memory records strictly isolated per customer and project so that no data leaks between tenants.

#### Acceptance Criteria

1. THE Memory_Service SHALL scope every Memory_Record query by both projectId and externalUserId.
2. THE Memory_Service SHALL scope every Memory_Record mutation (create, update, delete) by both projectId and externalUserId.
3. IF a tool invocation attempts to access a Memory_Record outside the current projectId and externalUserId scope, THEN THE Memory_Service SHALL reject the operation and return an access error.
