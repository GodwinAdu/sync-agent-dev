# Requirements Document

## Introduction

Agent Proactive Suggestions enables the CustomerAgent to surface timely, context-aware suggestions at the start of a conversation. The system evaluates admin-configured rules against stored customer memories and project database records (subscriptions, orders, events) to generate relevant suggestions. These suggestions are injected as static context into the system prompt once at conversation start. The agent then weaves them naturally into the dialogue and exposes metadata for UI suggestion chips.

## Glossary

- **Suggestion_Engine**: The rule-based service that evaluates suggestion rules against data sources and produces a ranked list of suggestions for a given conversation.
- **Suggestion_Rule**: An admin-configured definition stored per project that specifies a trigger condition, suggestion template, priority, and enabled status.
- **Suggestion_Loader**: The async function (following the loadMemoriesForPrompt pattern) that orchestrates data fetching and rule evaluation at conversation start.
- **CustomerAgent**: The AI agent that generates responses to customer messages within a project context.
- **System_Prompt_Builder**: The buildCustomerAgentSystemPrompt() function that assembles the full system prompt from extensible CustomerAgentPromptOptions.
- **Admin**: A project member with owner or admin role who configures suggestion rules.
- **Suggestion_Chip**: A UI metadata object representing a single proactive suggestion with display text and optional action payload.
- **Project_Database**: The customer's connected database (MongoDB, PostgreSQL, MySQL, SQLite, MSSQL, or Supabase) queried through the existing connector infrastructure.

## Requirements

### Requirement 1: Suggestion Rule Configuration

**User Story:** As an admin, I want to define suggestion rules per project, so that the agent proactively surfaces relevant information to customers.

#### Acceptance Criteria

1. THE Suggestion_Rule SHALL contain the fields: name (string), triggerQuery (object with collection and filter), condition (object with field, operator, and value), suggestionTemplate (string with placeholder syntax), priority (integer), and enabled (boolean).
2. WHEN an Admin creates a Suggestion_Rule, THE Suggestion_Engine SHALL validate that the triggerQuery references a collection accessible within the project scope.
3. WHEN an Admin creates a Suggestion_Rule with an invalid condition operator, THE Suggestion_Engine SHALL reject the rule and return a descriptive validation error.
4. THE Suggestion_Rule SHALL support the following condition operators: equals, notEquals, greaterThan, lessThan, greaterThanOrEqual, lessThanOrEqual, exists, notExists, contains, before, and after.
5. THE Suggestion_Rule SHALL scope all data access to the combination of projectId and externalUserId.
6. WHEN an Admin sets the enabled field of a Suggestion_Rule to false, THE Suggestion_Engine SHALL exclude that rule from evaluation.

### Requirement 2: Suggestion Rule Storage

**User Story:** As an admin, I want suggestion rules persisted per project, so that rules survive server restarts and are manageable over time.

#### Acceptance Criteria

1. THE Suggestion_Rule SHALL be stored as a Mongoose model scoped to a projectId.
2. THE Suggestion_Rule model SHALL enforce a unique constraint on the combination of projectId and name.
3. WHEN a Suggestion_Rule is created or updated, THE Suggestion_Rule model SHALL record createdAt and updatedAt timestamps automatically.

### Requirement 3: Data Source Querying

**User Story:** As a system operator, I want the suggestion engine to query both customer memories and the project database, so that suggestions are informed by all available context.

#### Acceptance Criteria

1. WHEN the Suggestion_Loader evaluates a Suggestion_Rule with a triggerQuery targeting the "customerMemories" collection, THE Suggestion_Loader SHALL query the CustomerMemory model filtered by projectId and externalUserId.
2. WHEN the Suggestion_Loader evaluates a Suggestion_Rule with a triggerQuery targeting any other collection, THE Suggestion_Loader SHALL query the Project_Database through the existing connector infrastructure using the rule filter combined with the mandatory multi-tenant scope.
3. IF a data source query fails, THEN THE Suggestion_Loader SHALL skip that rule, log the error, and continue evaluating remaining rules.
4. THE Suggestion_Loader SHALL execute all rule queries concurrently to minimize latency.

### Requirement 4: Rule Evaluation and Condition Matching

**User Story:** As a system operator, I want the engine to deterministically evaluate conditions against queried data, so that suggestions are predictable and testable.

#### Acceptance Criteria

1. WHEN the Suggestion_Loader retrieves query results for a Suggestion_Rule, THE Suggestion_Engine SHALL apply the rule condition against the first matching document.
2. WHEN the condition evaluation produces a truthy result, THE Suggestion_Engine SHALL mark that rule as triggered.
3. WHEN the condition evaluation produces a falsy result, THE Suggestion_Engine SHALL skip that rule without generating a suggestion.
4. IF the query returns zero documents, THEN THE Suggestion_Engine SHALL treat the condition as falsy and skip the rule.
5. WHEN the condition uses a temporal operator (before, after), THE Suggestion_Engine SHALL compare the document field value against the current UTC timestamp.

### Requirement 5: Suggestion Template Rendering

**User Story:** As an admin, I want to use placeholders in suggestion templates, so that suggestions include dynamic customer-specific data.

#### Acceptance Criteria

1. WHEN a rule is triggered, THE Suggestion_Engine SHALL render the suggestionTemplate by replacing placeholders (in the format `{{fieldName}}`) with corresponding values from the matched document.
2. IF a placeholder references a field not present in the matched document, THEN THE Suggestion_Engine SHALL replace that placeholder with an empty string.
3. THE Suggestion_Engine SHALL support nested field placeholders using dot notation (e.g., `{{subscription.planName}}`).

### Requirement 6: Suggestion Prioritization and Limits

**User Story:** As a system operator, I want suggestions ranked by priority with a maximum count, so that the agent prompt remains concise and relevant.

#### Acceptance Criteria

1. THE Suggestion_Engine SHALL sort triggered suggestions in descending order of priority value.
2. WHEN multiple triggered suggestions share the same priority, THE Suggestion_Engine SHALL maintain their original rule-definition order.
3. THE Suggestion_Engine SHALL return a maximum of 5 suggestions per conversation start.

### Requirement 7: Conversation-Start Injection

**User Story:** As a system operator, I want suggestions loaded once at conversation start and injected as static context, so that prompt cost is predictable and there is no mid-conversation re-evaluation.

#### Acceptance Criteria

1. WHEN a conversation starts, THE Suggestion_Loader SHALL execute before the first call to System_Prompt_Builder.
2. THE Suggestion_Loader SHALL pass the generated suggestions to the System_Prompt_Builder through the CustomerAgentPromptOptions interface.
3. THE System_Prompt_Builder SHALL include the suggestions section in the system prompt only when at least one suggestion is present.
4. THE Suggestion_Loader SHALL execute exactly once per conversation and not re-evaluate during subsequent messages in the same conversation.

### Requirement 8: Agent Suggestion Delivery

**User Story:** As a customer, I want the agent to naturally mention relevant suggestions during conversation, so that I receive proactive help without forced interruptions.

#### Acceptance Criteria

1. THE System_Prompt_Builder SHALL instruct the CustomerAgent to weave suggestions naturally into conversation responses when contextually relevant.
2. THE System_Prompt_Builder SHALL instruct the CustomerAgent to avoid presenting all suggestions at once unless the customer asks for a summary.
3. THE CustomerAgent response SHALL include a suggestionChips metadata array containing each suggestion with its rendered text and priority.

### Requirement 9: Anonymous User Handling

**User Story:** As a system operator, I want the engine to gracefully handle conversations without an identified user, so that the system remains stable for anonymous sessions.

#### Acceptance Criteria

1. WHEN externalUserId is null, THE Suggestion_Loader SHALL return an empty suggestions array without executing any rule queries.
2. WHEN externalUserId is null, THE Suggestion_Loader SHALL not inject a suggestions section into the system prompt.

### Requirement 10: Performance Constraints

**User Story:** As a system operator, I want suggestion loading to complete within a bounded time, so that conversation start latency remains acceptable.

#### Acceptance Criteria

1. THE Suggestion_Loader SHALL complete all rule evaluation within 2000 milliseconds.
2. IF a single rule query exceeds 1500 milliseconds, THEN THE Suggestion_Loader SHALL abort that query, skip the rule, and continue processing remaining rules.
