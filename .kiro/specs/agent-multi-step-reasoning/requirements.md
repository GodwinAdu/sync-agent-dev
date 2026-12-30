# Requirements Document

## Introduction

This feature adds multi-step reasoning and planning capabilities to the customer agent. For complex requests requiring 3 or more tool calls, the agent declares a plan upfront using a dedicated `create_plan` tool, then marks each step as in-progress or completed via an `update_plan_step` tool. For simpler tasks (1-2 tool calls), the agent self-narrates its reasoning through prompt-driven guidance. Plans and step results are persisted on `conversation.metadata.plans[]` for business owner auditability. Progress indicators are surfaced in the chat response so customers see real-time status like "Step 1/3: Finding your orders..." as the agent works.

## Glossary

- **Customer_Agent**: The AI-powered customer support agent defined in `lib/agent/customer/customer-agent.ts` that processes customer requests using the Vercel AI SDK `generateText()` with `maxSteps: 10`.
- **Plan**: A structured object representing a sequence of steps the Customer_Agent intends to execute to fulfill a complex customer request.
- **Plan_Step**: An individual step within a Plan, containing a description, status, and optional result summary.
- **Progress_Indicator**: A textual status message embedded in the agent's response stream showing the current step and its label (e.g., "Step 1/3: Finding your orders...").
- **Conversation_Metadata**: The `metadata` field on the IConversation document (MongoDB `Schema.Types.Mixed`), used to store plans at `conversation.metadata.plans[]`.
- **System_Prompt**: The system prompt built by `buildCustomerAgentSystemPrompt()` in `lib/agent/system-prompt.ts` that guides agent behavior.
- **Plan_Tool**: The `create_plan` tool that the Customer_Agent uses to declare a multi-step plan before executing it.
- **Step_Tool**: The `update_plan_step` tool that the Customer_Agent uses to mark individual plan steps as in-progress or completed.

## Requirements

### Requirement 1: Plan Creation Tool

**User Story:** As a customer agent, I want to declare a plan for complex requests, so that the customer and business owner can see the structured approach before execution begins.

#### Acceptance Criteria

1. THE Plan_Tool SHALL accept a plan title and an ordered array of step descriptions as input parameters.
2. WHEN the Customer_Agent invokes the Plan_Tool, THE Plan_Tool SHALL create a Plan object with a unique identifier, the provided title, a timestamp, and all steps initialized to "pending" status.
3. WHEN the Plan_Tool creates a Plan, THE Plan_Tool SHALL append the Plan object to `conversation.metadata.plans[]` on the Conversation_Metadata.
4. WHEN the Plan_Tool creates a Plan, THE Plan_Tool SHALL return the plan identifier and the total step count to the Customer_Agent.
5. IF the Plan_Tool receives an empty steps array, THEN THE Plan_Tool SHALL return an error indicating that a plan requires at least one step.

### Requirement 2: Plan Step Update Tool

**User Story:** As a customer agent, I want to mark plan steps as in-progress or completed with result summaries, so that customers see real-time progress and business owners can audit reasoning.

#### Acceptance Criteria

1. THE Step_Tool SHALL accept a plan identifier, a step index, a status value ("in_progress" or "completed"), and an optional result summary as input parameters.
2. WHEN the Customer_Agent invokes the Step_Tool with status "in_progress", THE Step_Tool SHALL update the corresponding Plan_Step status to "in_progress" in the Conversation_Metadata.
3. WHEN the Customer_Agent invokes the Step_Tool with status "completed", THE Step_Tool SHALL update the corresponding Plan_Step status to "completed" and store the result summary in the Conversation_Metadata.
4. IF the Step_Tool receives a plan identifier that does not exist in `conversation.metadata.plans[]`, THEN THE Step_Tool SHALL return an error indicating the plan was not found.
5. IF the Step_Tool receives a step index that is out of bounds for the specified Plan, THEN THE Step_Tool SHALL return an error indicating the step index is invalid.

### Requirement 3: Customer-Facing Progress Indicators

**User Story:** As a customer, I want to see real-time progress updates while the agent works through complex requests, so that I know the agent is actively helping me.

#### Acceptance Criteria

1. WHEN the Customer_Agent invokes the Step_Tool with status "in_progress", THE Step_Tool SHALL return a formatted Progress_Indicator string in the pattern "Step {currentIndex}/{totalSteps}: {stepDescription}..." for the Customer_Agent to include in its response.
2. WHEN all steps in a Plan are marked as "completed", THE Step_Tool SHALL return a completion indicator to the Customer_Agent.
3. THE Progress_Indicator SHALL include the one-indexed step number, the total step count, and the step description text.

### Requirement 4: Prompt-Driven Self-Narration for Simple Tasks

**User Story:** As a customer, I want the agent to briefly explain what it is doing for simple tasks (1-2 tool calls), so that I understand the agent's actions without unnecessary overhead.

#### Acceptance Criteria

1. THE System_Prompt SHALL include instructions directing the Customer_Agent to briefly narrate its reasoning for simple tasks that require 1-2 tool calls without using the Plan_Tool.
2. THE System_Prompt SHALL instruct the Customer_Agent to use the Plan_Tool only for complex requests requiring 3 or more sequential tool calls.
3. THE System_Prompt SHALL provide examples of self-narration format (e.g., "Let me look up your order..." or "Checking your account details...").

### Requirement 5: Plan Persistence and Auditability

**User Story:** As a business owner, I want plans and step results stored on the conversation, so that I can audit how the agent reasoned through complex customer requests.

#### Acceptance Criteria

1. THE Plan_Tool SHALL persist the Plan object in `conversation.metadata.plans[]` as a MongoDB-compatible document with fields: `planId`, `title`, `createdAt`, and `steps[]`.
2. THE Step_Tool SHALL persist each step update (status change and result summary) to the corresponding Plan_Step within `conversation.metadata.plans[]`.
3. WHEN the Step_Tool updates a Plan_Step, THE Step_Tool SHALL record a `completedAt` timestamp on the Plan_Step if the status is "completed".
4. THE Plan object SHALL store each Plan_Step with fields: `description`, `status` ("pending", "in_progress", or "completed"), `result` (optional string), and `completedAt` (optional timestamp).

### Requirement 6: Tool Factory Integration

**User Story:** As a developer, I want the planning tools to follow the existing tool factory pattern, so that integration is consistent with the current codebase architecture.

#### Acceptance Criteria

1. THE Plan_Tool and Step_Tool SHALL be implemented as a factory function returning `Record<string, any>` following the same pattern as `createActionTools` and `createMemoryTools`.
2. THE factory function SHALL accept a context object containing the conversation reference for metadata persistence.
3. THE Plan_Tool SHALL use Zod schemas for input validation consistent with existing tool definitions.
4. THE Step_Tool SHALL use Zod schemas for input validation consistent with existing tool definitions.
5. WHEN the Customer_Agent session includes planning tools, THE Customer_Agent SHALL merge the planning tools into the `allTools` record alongside database, action, and memory tools.

### Requirement 7: Step Limit Compatibility

**User Story:** As a developer, I want the planning feature to operate within the existing `maxSteps: 10` constraint, so that no additional configuration is needed.

#### Acceptance Criteria

1. THE Customer_Agent SHALL continue to use the existing `maxSteps: 10` configuration in the `generateText()` call without modification.
2. THE Plan_Tool and Step_Tool invocations SHALL count toward the existing maxSteps budget alongside all other tool calls.
3. THE System_Prompt SHALL instruct the Customer_Agent to account for planning tool overhead when deciding step count (e.g., a 3-step plan consumes at minimum 5 of 10 steps: 1 create_plan + 3 update_plan_step + 1 final response tool call budget).
