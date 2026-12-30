# Requirements Document

## Introduction

This feature enables admins to configure external API integrations that the customer-facing agent can invoke at runtime. Each integration becomes a dynamically-generated tool with a Zod-validated schema derived from admin-defined request templates. The agent calls external services (shipping trackers, payment providers, inventory systems, etc.) using clean placeholder-based templates, and only receives pre-extracted response fields — never raw API payloads. Rate limiting and short-lived caching protect external services and keep conversations fast.

## Glossary

- **ExternalApiService**: The runtime service responsible for executing HTTP requests to external APIs, applying authentication, caching, and rate limiting.
- **ExternalApiConfiguration**: The Mongoose model storing per-project external API integration definitions.
- **Integration**: A single external API configuration entry containing endpoint, method, auth, templates, and mappings.
- **RequestTemplate**: An admin-defined template with mustache-style placeholders (e.g., `{{trackingNumber}}`) that the agent fills at runtime.
- **ResponseMapping**: An admin-defined set of dot-notation field extraction rules (e.g., `data.shipment.status → status`) applied to raw API responses.
- **ToolFactory**: The function that converts enabled integrations into Vercel AI SDK `tool()` instances with Zod parameter schemas.
- **Project**: The multi-tenant entity that scopes all configurations and data.
- **Conversation**: A single chat session between an end-user and the agent, scoped to a project.

## Requirements

### Requirement 1: Integration Configuration Model

**User Story:** As an admin, I want to define external API integrations with full request/response configuration, so that the agent can call third-party services on behalf of customers.

#### Acceptance Criteria

1. THE ExternalApiConfiguration SHALL store the following fields for each integration: name, description, endpointUrlTemplate, httpMethod, authMethod, authCredentials, requestTemplate, responseMappings, rateLimit, cacheTtl, and enabled status.
2. THE ExternalApiConfiguration SHALL scope each document to a single project via a projectId reference.
3. THE ExternalApiConfiguration SHALL support multiple integrations per project as an array of integration entries within a single document.
4. WHEN an integration name is provided, THE ExternalApiConfiguration SHALL validate that the name contains only lowercase alphanumeric characters and underscores and is between 1 and 64 characters.
5. THE ExternalApiConfiguration SHALL support httpMethod values of "GET" and "POST" for each integration.
6. THE ExternalApiConfiguration SHALL support authMethod values of "bearer", "header", and "apiKey" for each integration.
7. WHEN authMethod is "bearer", THE ExternalApiConfiguration SHALL require a token field in authCredentials.
8. WHEN authMethod is "header", THE ExternalApiConfiguration SHALL require headerName and headerValue fields in authCredentials.
9. WHEN authMethod is "apiKey", THE ExternalApiConfiguration SHALL require paramName and paramValue fields in authCredentials.
10. THE ExternalApiConfiguration SHALL validate that endpointUrlTemplate starts with "https://".

### Requirement 2: Request Template Processing

**User Story:** As an admin, I want to define request templates with placeholders, so that the agent can fill them dynamically based on customer input.

#### Acceptance Criteria

1. WHEN httpMethod is "GET", THE ExternalApiService SHALL interpolate placeholders in the endpointUrlTemplate path and query parameters using values provided by the agent.
2. WHEN httpMethod is "POST", THE ExternalApiService SHALL interpolate placeholders in a JSON body template using values provided by the agent.
3. THE ExternalApiService SHALL identify placeholders using the `{{placeholderName}}` syntax within templates.
4. IF a required placeholder value is missing at runtime, THEN THE ExternalApiService SHALL return an error indicating the missing parameter name.
5. THE ExternalApiService SHALL URL-encode interpolated values in GET request URL paths and query parameters.

### Requirement 3: Response Field Extraction

**User Story:** As an admin, I want to define response field mappings, so that the agent only sees clean, relevant data without exposure to raw API internals.

#### Acceptance Criteria

1. WHEN a successful response is received, THE ExternalApiService SHALL extract fields from the JSON response body using dot-notation paths defined in the responseMappings configuration.
2. THE ExternalApiService SHALL map each extracted field to the alias defined in the responseMapping entry (e.g., `data.shipment.status` mapped to `status`).
3. THE ExternalApiService SHALL return only the mapped fields to the agent tool result.
4. IF a dot-notation path does not resolve to a value in the response, THEN THE ExternalApiService SHALL set the mapped field value to null.
5. THE ExternalApiService SHALL discard all response data not referenced by a responseMapping entry.

### Requirement 4: HTTP Execution and Authentication

**User Story:** As an admin, I want the system to securely authenticate and execute API calls, so that external services receive valid requests.

#### Acceptance Criteria

1. WHEN authMethod is "bearer", THE ExternalApiService SHALL include an Authorization header with the value "Bearer {token}".
2. WHEN authMethod is "header", THE ExternalApiService SHALL include a custom header using the configured headerName and headerValue.
3. WHEN authMethod is "apiKey", THE ExternalApiService SHALL append the configured paramName and paramValue as a query parameter on the request URL.
4. THE ExternalApiService SHALL set a request timeout of 10 seconds for each external API call.
5. IF the external API returns a non-2xx status code, THEN THE ExternalApiService SHALL return a generic error message without exposing the response body or endpoint URL.
6. IF the external API request times out or encounters a network error, THEN THE ExternalApiService SHALL return a generic error message without exposing endpoint details.
7. THE ExternalApiService SHALL include an "X-SyncAgent-ExternalApi" header with the integration name in each outbound request.

### Requirement 5: Rate Limiting

**User Story:** As an admin, I want to set a maximum number of API calls per conversation for each integration, so that external services are protected from excessive usage.

#### Acceptance Criteria

1. THE ExternalApiService SHALL track the number of calls made to each integration within a single conversation.
2. WHEN the call count for an integration within a conversation reaches the configured rateLimit value, THE ExternalApiService SHALL reject subsequent calls and return a rate limit exceeded message.
3. THE ExternalApiConfiguration SHALL default the rateLimit value to 10 calls per conversation when not explicitly configured.
4. IF rateLimit is set to 0, THEN THE ExternalApiService SHALL treat the integration as having no rate limit.

### Requirement 6: Response Caching

**User Story:** As an admin, I want repeated identical API calls within a conversation to be served from cache, so that external services are not hit unnecessarily and responses are faster.

#### Acceptance Criteria

1. WHEN the ExternalApiService receives a request with identical integration name and interpolated parameters within the same conversation, THE ExternalApiService SHALL return the cached response instead of making a new HTTP request.
2. THE ExternalApiService SHALL expire cached responses after the configured cacheTtl duration in seconds.
3. THE ExternalApiConfiguration SHALL default the cacheTtl value to 60 seconds when not explicitly configured.
4. WHEN a cached response is returned, THE ExternalApiService SHALL not increment the rate limit counter.
5. IF cacheTtl is set to 0, THEN THE ExternalApiService SHALL disable caching for that integration.

### Requirement 7: Dynamic Tool Generation

**User Story:** As an admin, I want each enabled API integration to appear as a named tool available to the agent, so that the agent can invoke them naturally during conversations.

#### Acceptance Criteria

1. THE ToolFactory SHALL generate one Vercel AI SDK `tool()` instance for each enabled integration in the project's ExternalApiConfiguration.
2. THE ToolFactory SHALL use the integration name as the tool name (e.g., an integration named "check_shipping_status" produces a tool named "check_shipping_status").
3. THE ToolFactory SHALL use the integration description as the tool description.
4. THE ToolFactory SHALL generate a Zod schema for the tool parameters based on the placeholder names extracted from the integration's request template.
5. WHEN an integration is disabled (enabled is false), THE ToolFactory SHALL exclude that integration from the generated tools.
6. THE ToolFactory SHALL return the generated tools as a `Record<string, any>` compatible with the existing action tools pattern.

### Requirement 8: Integration Isolation

**User Story:** As an admin, I want external API configurations to be isolated per project, so that one project's integrations do not affect another.

#### Acceptance Criteria

1. THE ExternalApiConfiguration SHALL enforce a unique constraint on projectId so that each project has at most one configuration document.
2. THE ExternalApiService SHALL load only the ExternalApiConfiguration belonging to the requesting project's projectId.
3. THE ExternalApiService SHALL scope rate limit counters and cache entries to the combination of projectId and conversationId.
