# Requirements Document

## Introduction

Agent Action Tools extends the SyncAgent customer agent with four action tools that allow the agent to perform external actions on behalf of the customer: sending emails, triggering webhooks (workflow triggers), creating tickets, and scheduling callbacks. Each action tool is configured per-project by admins who define integration endpoints, authentication credentials, and guardrails. All actions require explicit customer confirmation before execution. The tools integrate with third-party services via configurable HTTP endpoints — no internal storage of email content, tickets, or schedules.

## Glossary

- **Action_Tool**: An AI agent tool (using the Vercel AI SDK `tool()` pattern with Zod schemas) that performs an external side-effect action such as sending an email, triggering a webhook, creating a ticket, or scheduling a callback.
- **Customer_Agent**: The AI-powered customer-facing support agent assembled in `lib/agent/customer/customer-agent.ts` that processes customer messages and executes tools.
- **Action_Configuration**: A per-project document stored in the platform database that defines which action tools are enabled, their integration endpoints, authentication details, and constraints.
- **Integration_Endpoint**: A configurable HTTP URL that an action tool calls to perform the action via a third-party API (e.g., Jira, Zendesk, Calendly, SMTP relay).
- **Guardrail**: A constraint applied to an action tool that limits its usage (e.g., max emails per conversation, approved recipient domains, max ticket creation rate).
- **Customer_Confirmation**: An explicit affirmative response from the customer (e.g., "yes", "go ahead", "confirm", "proceed") given after the agent describes a proposed action and before the agent executes the action.
- **Project_Admin**: The user who configures the project settings, including which action tools are enabled and their integration parameters.
- **Conversation**: A session between a customer and the Customer_Agent, scoped to a single project and tenant.
- **Mandatory_Filter**: The multi-tenant scoping filter applied to all operations to ensure data isolation between tenants.

## Requirements

### Requirement 1: Action Tool Configuration

**User Story:** As a Project_Admin, I want to configure which action tools my agent can use and define their integration settings, so that the agent can only perform approved actions through verified external services.

#### Acceptance Criteria

1. THE Action_Configuration SHALL store the following per action tool: enabled status, Integration_Endpoint URL, authentication method (header-based or bearer token), authentication credentials, and an array of Guardrail constraints.
2. WHEN a Project_Admin saves an Action_Configuration, THE Action_Configuration SHALL validate that the Integration_Endpoint URL is a valid HTTPS URL.
3. THE Action_Configuration SHALL support four action tool types: send_email, trigger_webhook, create_ticket, and schedule_callback.
4. WHEN the Customer_Agent assembles tools for a conversation, THE Customer_Agent SHALL include only action tools that are enabled in the project's Action_Configuration.
5. IF an Action_Configuration does not exist for a project, THEN THE Customer_Agent SHALL not include any action tools in the tool set.
6. THE Action_Configuration SHALL be scoped per project using the project identifier as a foreign key.

### Requirement 2: Customer Confirmation Before Execution

**User Story:** As a customer, I want the agent to describe any action it plans to take and wait for my explicit approval, so that I maintain control over actions performed on my behalf.

#### Acceptance Criteria

1. WHEN the Customer_Agent determines that an action tool should be invoked, THE Customer_Agent SHALL describe the action in plain language including the tool type, recipient or target, and key parameters before executing the action.
2. THE Customer_Agent SHALL wait for a Customer_Confirmation message before invoking the action tool's execute function.
3. IF the customer responds with a negative or ambiguous response (e.g., "no", "cancel", "wait"), THEN THE Customer_Agent SHALL cancel the pending action and inform the customer that the action was not performed.
4. THE Customer_Agent SHALL include the confirmation requirement in the system prompt instructions for all action tools regardless of the project's `confirmWrites` setting.
5. WHEN the customer provides a Customer_Confirmation, THE Customer_Agent SHALL execute the pending action within the same conversation turn.

### Requirement 3: Send Email Action Tool

**User Story:** As a customer, I want the agent to send an email on my behalf when I confirm, so that I can trigger notifications or communications through the support chat.

#### Acceptance Criteria

1. THE send_email Action_Tool SHALL accept the following parameters: recipient email address, subject line, and body content.
2. WHEN invoked, THE send_email Action_Tool SHALL send an HTTP POST request to the configured Integration_Endpoint with the email parameters and authentication credentials from the Action_Configuration.
3. IF the Action_Configuration defines an approved recipient domains Guardrail, THEN THE send_email Action_Tool SHALL reject execution when the recipient domain is not in the approved list.
4. IF the Action_Configuration defines a max emails per conversation Guardrail, THEN THE send_email Action_Tool SHALL reject execution when the conversation has already reached the maximum email count.
5. WHEN the send_email Action_Tool executes successfully, THE send_email Action_Tool SHALL return a success result containing the recipient address and a confirmation message.
6. IF the Integration_Endpoint returns a non-2xx HTTP status, THEN THE send_email Action_Tool SHALL return a failure result with a generic error message without exposing internal endpoint details to the customer.
7. THE send_email Action_Tool SHALL log each execution attempt (success or failure) to the conversation metadata for audit purposes.

### Requirement 4: Trigger Webhook Action Tool

**User Story:** As a customer, I want the agent to trigger a workflow on my behalf when I confirm, so that I can initiate automated business processes through the support chat.

#### Acceptance Criteria

1. THE trigger_webhook Action_Tool SHALL accept the following parameters: event name and an optional payload object containing key-value pairs.
2. WHEN invoked, THE trigger_webhook Action_Tool SHALL send an HTTP POST request to the configured Integration_Endpoint with an HMAC-SHA256 signature header computed from the request body using the endpoint's configured secret.
3. IF the Action_Configuration defines an allowed event names Guardrail, THEN THE trigger_webhook Action_Tool SHALL reject execution when the event name is not in the allowed list.
4. WHEN the trigger_webhook Action_Tool executes successfully, THE trigger_webhook Action_Tool SHALL return a success result containing the event name and a confirmation message.
5. IF the Integration_Endpoint returns a non-2xx HTTP status or times out after 10 seconds, THEN THE trigger_webhook Action_Tool SHALL retry delivery up to 2 additional times with exponential backoff before returning a failure result.
6. THE trigger_webhook Action_Tool SHALL log each execution attempt to the conversation metadata for audit purposes.

### Requirement 5: Create Ticket Action Tool

**User Story:** As a customer, I want the agent to create a support ticket on my behalf when I confirm, so that I can escalate issues to a ticketing system through the support chat.

#### Acceptance Criteria

1. THE create_ticket Action_Tool SHALL accept the following parameters: ticket title, description, and an optional priority level (low, medium, high, urgent).
2. WHEN invoked, THE create_ticket Action_Tool SHALL send an HTTP POST request to the configured Integration_Endpoint with the ticket parameters and authentication credentials from the Action_Configuration.
3. THE create_ticket Action_Tool SHALL include the project identifier and conversation identifier in the request payload for traceability.
4. WHEN the create_ticket Action_Tool executes successfully, THE create_ticket Action_Tool SHALL return a success result containing the external ticket identifier returned by the Integration_Endpoint.
5. IF the Integration_Endpoint returns a non-2xx HTTP status, THEN THE create_ticket Action_Tool SHALL return a failure result with a generic error message without exposing internal endpoint details.
6. IF the Action_Configuration defines a max tickets per conversation Guardrail, THEN THE create_ticket Action_Tool SHALL reject execution when the conversation has already reached the maximum ticket count.
7. THE create_ticket Action_Tool SHALL log each execution attempt to the conversation metadata for audit purposes.

### Requirement 6: Schedule Callback Action Tool

**User Story:** As a customer, I want the agent to schedule a callback for me when I confirm, so that I can arrange a follow-up call through the support chat.

#### Acceptance Criteria

1. THE schedule_callback Action_Tool SHALL accept the following parameters: preferred date and time (ISO 8601 format), customer phone number or contact method, and an optional notes field.
2. WHEN invoked, THE schedule_callback Action_Tool SHALL send an HTTP POST request to the configured Integration_Endpoint with the scheduling parameters and authentication credentials from the Action_Configuration.
3. THE schedule_callback Action_Tool SHALL include the project identifier and conversation identifier in the request payload for traceability.
4. WHEN the schedule_callback Action_Tool executes successfully, THE schedule_callback Action_Tool SHALL return a success result containing the scheduled date/time and a confirmation identifier from the Integration_Endpoint.
5. IF the Integration_Endpoint returns a non-2xx HTTP status, THEN THE schedule_callback Action_Tool SHALL return a failure result with a generic error message without exposing internal endpoint details.
6. IF the Action_Configuration defines an allowed scheduling window Guardrail (e.g., business hours only, max days in advance), THEN THE schedule_callback Action_Tool SHALL reject execution when the requested time falls outside the allowed window.
7. THE schedule_callback Action_Tool SHALL log each execution attempt to the conversation metadata for audit purposes.

### Requirement 7: Guardrail Enforcement

**User Story:** As a Project_Admin, I want to define constraints on how action tools are used, so that I can prevent misuse and control costs.

#### Acceptance Criteria

1. THE Customer_Agent SHALL evaluate all applicable Guardrail constraints before invoking an Action_Tool's execute function.
2. IF a Guardrail constraint is violated, THEN THE Customer_Agent SHALL inform the customer that the requested action cannot be performed and provide a non-technical reason.
3. THE Action_Configuration SHALL support the following Guardrail types: max invocations per conversation, approved recipient domains (send_email), allowed event names (trigger_webhook), max tickets per conversation (create_ticket), and allowed scheduling window (schedule_callback).
4. WHEN a Guardrail rejects an action, THE Customer_Agent SHALL log the rejection reason to the conversation metadata for audit purposes.
5. THE Guardrail evaluation SHALL occur after Customer_Confirmation and before the HTTP request to the Integration_Endpoint.

### Requirement 8: Integration Endpoint Communication

**User Story:** As a Project_Admin, I want action tools to communicate with my external services securely, so that actions are performed reliably through my configured integrations.

#### Acceptance Criteria

1. THE Action_Tool SHALL send HTTP requests only to HTTPS endpoints configured in the Action_Configuration.
2. WHEN sending a request to an Integration_Endpoint, THE Action_Tool SHALL include the configured authentication credentials in the request headers.
3. THE Action_Tool SHALL set a request timeout of 10 seconds for all outbound HTTP requests to Integration_Endpoints.
4. IF an Integration_Endpoint request fails due to a network error or timeout, THEN THE Action_Tool SHALL return a failure result without retrying (except for trigger_webhook which has its own retry policy).
5. THE Action_Tool SHALL not store request bodies or response bodies in the platform database beyond the metadata log entry (tool type, success status, timestamp).
6. WHEN constructing the request payload, THE Action_Tool SHALL include a `X-SyncAgent-Action` header with the action tool type for endpoint routing purposes.

### Requirement 9: Multi-Tenant Isolation

**User Story:** As a Project_Admin, I want action tool configurations and execution logs to be isolated per project, so that one tenant's configuration cannot affect another tenant's agent behavior.

#### Acceptance Criteria

1. THE Action_Configuration SHALL be queried using the project identifier as a mandatory filter.
2. THE Action_Tool execution logs SHALL be stored within the conversation document which is already scoped by the Mandatory_Filter.
3. WHEN the Customer_Agent loads action tools, THE Customer_Agent SHALL retrieve the Action_Configuration only for the current project and ignore configurations from other projects.
4. THE Action_Tool SHALL include the project identifier in all outbound requests to Integration_Endpoints for downstream audit correlation.
