# Technical Design: Agent External API Calling

## Overview

This feature extends the customer-facing agent with the ability to call external APIs at runtime. Admins define integrations (endpoint, auth, request templates, response mappings) via a Mongoose model. At agent invocation time, a tool factory converts enabled integrations into Vercel AI SDK `tool()` instances with Zod-validated parameters derived from request template placeholders. The runtime service handles template interpolation, HTTP execution with auth, response field extraction, per-conversation rate limiting, and short-lived caching.

The design follows the existing `createActionTools` pattern — a factory function receives context, loads config, and returns `Record<string, any>` for merging into the agent's tool set.

## Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                        Customer Agent                                 │
│  (lib/agent/customer/customer-agent.ts)                              │
│                                                                      │
│  allTools = { ...dbTools, ...actionTools, ...externalApiTools, ... } │
└────────────────────────────────────────┬─────────────────────────────┘
                                         │
                    ┌────────────────────▼────────────────────┐
                    │     createExternalApiTools(context)       │
                    │  (lib/agent/tools/external-api.ts)        │
                    │                                          │
                    │  1. Load ExternalApiConfiguration        │
                    │  2. Filter enabled integrations          │
                    │  3. For each: extract placeholders →     │
                    │     build Zod schema → create tool()     │
                    └────────────────────┬─────────────────────┘
                                         │ tool execute()
                    ┌────────────────────▼────────────────────┐
                    │        ExternalApiService                 │
                    │  (lib/agent/tools/external-api-service.ts)│
                    │                                          │
                    │  • Check rate limit                      │
                    │  • Check cache                           │
                    │  • Interpolate template                  │
                    │  • Apply authentication                  │
                    │  • Execute HTTP (10s timeout)            │
                    │  • Extract response fields               │
                    │  • Update cache + rate counter           │
                    │  • Return mapped result                  │
                    └──────────────────────────────────────────┘
```

## Components and Interfaces

### 1. ExternalApiConfiguration Model

**File:** `lib/models/external-api-configuration.ts`

Stores per-project external API integrations as an array within a single document (mirrors the `ActionConfiguration` model pattern).

```typescript
import mongoose, { Schema, Document } from "mongoose";

export type ExternalApiHttpMethod = "GET" | "POST";
export type ExternalApiAuthMethod = "bearer" | "header" | "apiKey";

export interface IResponseMapping {
  /** Dot-notation path into the JSON response (e.g. "data.shipment.status") */
  sourcePath: string;
  /** Output alias (e.g. "status") */
  alias: string;
}

export interface IExternalApiIntegration {
  name: string;
  description: string;
  endpointUrlTemplate: string;
  httpMethod: ExternalApiHttpMethod;
  authMethod: ExternalApiAuthMethod;
  authCredentials: {
    token?: string;
    headerName?: string;
    headerValue?: string;
    paramName?: string;
    paramValue?: string;
  };
  requestTemplate?: string; // JSON string with {{placeholders}} for POST
  responseMappings: IResponseMapping[];
  rateLimit: number; // 0 = unlimited, default 10
  cacheTtl: number; // seconds, 0 = disabled, default 60
  enabled: boolean;
}

export interface IExternalApiConfiguration extends Document {
  projectId: mongoose.Types.ObjectId;
  integrations: IExternalApiIntegration[];
  createdAt: Date;
  updatedAt: Date;
}
```

**Validation rules:**
- `name`: regex `/^[a-z0-9_]{1,64}$/`
- `endpointUrlTemplate`: must start with `https://`
- `httpMethod`: enum `["GET", "POST"]`
- `authMethod`: enum `["bearer", "header", "apiKey"]`
- `rateLimit`: default `10`, min `0`
- `cacheTtl`: default `60`, min `0`
- `projectId`: unique index

### 2. Template Interpolation Module

**File:** `lib/agent/tools/external-api-template.ts`

Pure functions for placeholder extraction and interpolation.

```typescript
/** Extracts placeholder names from a template string */
export function extractPlaceholders(template: string): string[];

/** Interpolates a template with values, URL-encoding for GET paths */
export function interpolateTemplate(
  template: string,
  values: Record<string, string>,
  urlEncode: boolean
): string;

/** Validates that all required placeholders have values */
export function validatePlaceholderValues(
  placeholders: string[],
  values: Record<string, string>
): { valid: boolean; missing: string[] };
```

**Placeholder regex:** `/\{\{(\w+)\}\}/g`

**Interpolation rules:**
- For GET: `encodeURIComponent(value)` applied to each substitution
- For POST: raw string substitution (values go into JSON body)
- Missing values produce a descriptive error naming the missing parameter

### 3. Response Mapping Module

**File:** `lib/agent/tools/external-api-response.ts`

Pure function for dot-notation field extraction.

```typescript
/**
 * Extracts fields from a JSON response using dot-notation paths.
 * Returns a flat object with alias keys.
 * Missing paths resolve to null.
 */
export function extractResponseFields(
  responseBody: Record<string, any>,
  mappings: IResponseMapping[]
): Record<string, any>;

/**
 * Resolves a dot-notation path against a nested object.
 * Returns undefined if any segment is missing.
 */
export function resolveDotPath(
  obj: Record<string, any>,
  path: string
): any;
```

### 4. ExternalApiService

**File:** `lib/agent/tools/external-api-service.ts`

Stateful service managing HTTP execution, caching, and rate limiting for a single conversation.

```typescript
export interface ExternalApiServiceContext {
  projectId: string;
  conversationId: string;
}

export interface ExternalApiCallResult {
  success: boolean;
  data?: Record<string, any>;
  error?: string;
  cached?: boolean;
}

export class ExternalApiService {
  private context: ExternalApiServiceContext;
  private rateCounts: Map<string, number>; // integration name → call count
  private cache: Map<string, { data: Record<string, any>; expiresAt: number }>;

  constructor(context: ExternalApiServiceContext);

  /**
   * Execute an external API call with rate limiting, caching, auth, and response mapping.
   */
  async execute(
    integration: IExternalApiIntegration,
    params: Record<string, string>
  ): Promise<ExternalApiCallResult>;
}
```

**Execution flow:**
1. Check rate limit → reject if exceeded
2. Build cache key from `integrationName + JSON.stringify(sortedParams)`
3. Check cache → return cached result if valid (do not increment rate counter)
4. Validate placeholder values → error if missing
5. Interpolate template (URL for GET, body for POST)
6. Build request headers with authentication
7. Execute HTTP request with `AbortSignal.timeout(10_000)`
8. On success: extract response fields via mappings → store in cache → increment rate counter → return
9. On failure: return generic error (no URL/body leakage)

**Authentication application:**
- `bearer`: `Authorization: Bearer {token}`
- `header`: `{headerName}: {headerValue}`
- `apiKey`: append `?{paramName}={paramValue}` to URL (or `&` if query params exist)

**Headers included on all requests:**
- `Content-Type: application/json` (for POST)
- `X-SyncAgent-ExternalApi: {integrationName}`

### 5. Tool Factory

**File:** `lib/agent/tools/external-api.ts`

Factory function following the `createActionTools` pattern.

```typescript
import { tool } from "ai";
import { z } from "zod";

export interface ExternalApiToolContext {
  projectId: string;
  conversationId: string;
}

/**
 * Creates external API tools from the project's ExternalApiConfiguration.
 * Returns Record<string, any> compatible with the existing tool merge pattern.
 */
export async function createExternalApiTools(
  context: ExternalApiToolContext
): Promise<Record<string, any>>;
```

**Tool generation logic:**
1. Load `ExternalApiConfiguration` for `context.projectId`
2. If not found or no integrations, return `{}`
3. Create a single `ExternalApiService` instance (shared cache/rate state for the conversation)
4. For each enabled integration:
   a. Extract placeholders from `endpointUrlTemplate` + `requestTemplate`
   b. Build Zod schema: each placeholder → `z.string().describe(placeholderName)`
   c. Create `tool({ description, parameters, execute })` where execute calls `service.execute(integration, params)`
5. Return the tools record

### 6. Integration with Customer Agent

**File:** `lib/agent/customer/customer-agent.ts` (modification)

In the `generateResponse` method, after loading action tools:

```typescript
// Load external API tools for this project
const externalApiTools = await createExternalApiTools({
  projectId: this.project._id.toString(),
  conversationId: conversation._id.toString(),
});
allTools = { ...allTools, ...externalApiTools };
```

### 7. System Prompt Extension

**File:** `lib/agent/system-prompt.ts` (modification)

Add an `externalApiToolsEnabled` option to `CustomerAgentPromptOptions`. When external API tools are present, inject an instruction block:

```
EXTERNAL API TOOLS
You have access to external API tools that fetch data from third-party services.
Available integrations: {list of enabled integration names}

RULES FOR EXTERNAL API TOOLS:
- Use these tools when the customer asks about information that comes from external systems
- Parameters are derived from the customer's input — ask for clarification if ambiguous
- If a tool returns an error, inform the customer that the information is temporarily unavailable
- Do NOT retry external API tools more than once in the same response
```

## Data Models

### ExternalApiConfiguration Schema

| Field | Type | Required | Default | Validation |
|-------|------|----------|---------|------------|
| projectId | ObjectId (ref: Project) | yes | — | unique index |
| integrations | IExternalApiIntegration[] | yes | [] | — |
| createdAt | Date | auto | — | timestamps |
| updatedAt | Date | auto | — | timestamps |

### IExternalApiIntegration (subdocument)

| Field | Type | Required | Default | Validation |
|-------|------|----------|---------|------------|
| name | string | yes | — | `/^[a-z0-9_]{1,64}$/` |
| description | string | yes | — | min 1 char |
| endpointUrlTemplate | string | yes | — | starts with `https://` |
| httpMethod | string | yes | — | enum: GET, POST |
| authMethod | string | yes | — | enum: bearer, header, apiKey |
| authCredentials | object | yes | {} | conditional per authMethod |
| requestTemplate | string | no | — | valid JSON with placeholders (POST only) |
| responseMappings | IResponseMapping[] | yes | [] | — |
| rateLimit | number | no | 10 | min 0 |
| cacheTtl | number | no | 60 | min 0 |
| enabled | boolean | no | false | — |

### IResponseMapping (subdocument)

| Field | Type | Required |
|-------|------|----------|
| sourcePath | string | yes |
| alias | string | yes |

### 8. Interfaces

#### ExternalApiService Public API

```typescript
interface ExternalApiServiceContext {
  projectId: string;
  conversationId: string;
}

interface ExternalApiCallResult {
  success: boolean;
  data?: Record<string, any>;
  error?: string;
  cached?: boolean;
}

class ExternalApiService {
  constructor(context: ExternalApiServiceContext);
  execute(integration: IExternalApiIntegration, params: Record<string, string>): Promise<ExternalApiCallResult>;
  getRateCount(integrationName: string): number;
  clearCache(): void;
}
```

#### Template Module Public API

```typescript
function extractPlaceholders(template: string): string[];
function interpolateTemplate(template: string, values: Record<string, string>, urlEncode: boolean): string;
function validatePlaceholderValues(placeholders: string[], values: Record<string, string>): { valid: boolean; missing: string[] };
```

#### Response Module Public API

```typescript
function extractResponseFields(responseBody: Record<string, any>, mappings: IResponseMapping[]): Record<string, any>;
function resolveDotPath(obj: Record<string, any>, path: string): any;
```

## Error Handling

| Scenario | Behavior | User-Facing Message |
|----------|----------|---------------------|
| Missing placeholder value | Return error with parameter name | "Missing required parameter: {name}" |
| Rate limit exceeded | Reject call | "This service has reached its usage limit for this conversation." |
| Non-2xx HTTP response | Return generic error | "The information could not be retrieved. Please try again later." |
| Network timeout (10s) | Return generic error | "The information could not be retrieved. Please try again later." |
| Invalid JSON response | Return generic error | "The information could not be retrieved. Please try again later." |
| Dot-path not found | Set field to null | — (no error, null value) |
| Config not found | Return empty tools | — (agent has no external API tools) |

**Security:** Error messages never expose endpoint URLs, response bodies, auth credentials, or internal configuration details.

## Caching Strategy

- **Scope:** Per-conversation, per-integration, per-parameter-set
- **Key format:** `${integrationName}:${JSON.stringify(sortedParams)}`
- **Storage:** In-memory `Map` on the `ExternalApiService` instance (lives for the duration of the agent call)
- **TTL:** Configurable per integration (`cacheTtl` seconds), default 60s
- **Eviction:** Expired entries are checked on read; no background cleanup needed
- **Rate limit interaction:** Cache hits do NOT increment the rate counter

## Rate Limiting Strategy

- **Scope:** Per-conversation, per-integration
- **Storage:** In-memory `Map` on the `ExternalApiService` instance
- **Counter:** Incremented only on actual HTTP calls (not cache hits)
- **Default:** 10 calls per conversation per integration
- **Unlimited:** `rateLimit: 0` disables the limit
- **Reset:** Naturally resets per conversation (new conversation = new service instance)

## Testing Strategy

### Unit Tests (Vitest)
- Model validation: name format, URL prefix, authMethod-credential pairing, defaults
- Template extraction: various placeholder patterns, empty templates
- Template interpolation: GET URL encoding, POST body substitution, missing values
- Response mapping: dot-notation resolution, missing paths → null, alias renaming
- Rate limiting: counter increments, boundary enforcement, zero-means-unlimited
- Cache: hit/miss behavior, TTL expiry, cache-key construction, zero-means-disabled

### Property Tests (Vitest + fast-check)
- Template interpolation round-trip (Property 3)
- Missing placeholder detection (Property 4)
- URL encoding correctness (Property 5)
- Response mapping extraction (Property 6)
- Rate limiting enforcement (Property 9)
- Cache hit avoids HTTP (Property 10)
- Cache hit doesn't increment rate counter (Property 11)
- Tool generation from integrations (Property 12)
- Name validation (Property 1)

### Integration Tests
- Full flow: tool factory → execute → HTTP mock → response mapping → result
- Customer agent integration: external API tools appear in merged tool set
- Auth method application against a mock HTTP server
- Error sanitization with mocked failure responses

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Integration name validation

*For any* string, the name validator accepts it if and only if the string matches `/^[a-z0-9_]{1,64}$/` (lowercase alphanumeric + underscore, 1-64 characters).

**Validates: Requirements 1.4**

### Property 2: Endpoint URL validation

*For any* string, the endpoint URL validator accepts it if and only if the string starts with `https://`.

**Validates: Requirements 1.10**

### Property 3: Template interpolation round-trip

*For any* template containing `{{placeholder}}` patterns and a complete set of string values for those placeholders, interpolating the template produces a string where no `{{...}}` patterns remain and each placeholder position contains the corresponding value (URL-encoded for GET, raw for POST).

**Validates: Requirements 2.1, 2.2, 2.3**

### Property 4: Missing placeholder detection

*For any* template with N placeholders and a values object missing at least one placeholder key, the validation function returns `valid: false` and the `missing` array contains exactly the names of the absent keys.

**Validates: Requirements 2.4**

### Property 5: URL encoding of interpolated GET values

*For any* value containing URL-unsafe characters (spaces, &, =, ?, #, etc.), when interpolated into a GET URL template, the result contains the `encodeURIComponent` encoding of that value and not the raw character.

**Validates: Requirements 2.5**

### Property 6: Response mapping extraction

*For any* JSON response object and a set of response mappings, the extracted result contains exactly the alias keys defined in the mappings, where each alias value equals the value at the corresponding dot-notation path (or null if the path doesn't resolve).

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**

### Property 7: Authentication header application

*For any* integration with authMethod "bearer" and a token, the outbound request includes `Authorization: Bearer {token}`. *For any* integration with authMethod "header" and headerName/headerValue, the request includes that custom header. *For any* integration with authMethod "apiKey" and paramName/paramValue, the request URL contains the query parameter.

**Validates: Requirements 4.1, 4.2, 4.3**

### Property 8: Error sanitization

*For any* failed external API call (non-2xx status, timeout, or network error), the returned error message does not contain the endpoint URL, response body, status code, or auth credentials.

**Validates: Requirements 4.5, 4.6**

### Property 9: Rate limiting enforcement

*For any* integration with rateLimit N > 0, after exactly N successful (non-cached) calls within a conversation, the (N+1)th call is rejected with a rate limit error.

**Validates: Requirements 5.1, 5.2**

### Property 10: Cache hit avoids HTTP request

*For any* integration with cacheTtl > 0, when the same parameters are used within the TTL window, the second call returns the cached result without making an HTTP request.

**Validates: Requirements 6.1**

### Property 11: Cache hit does not increment rate counter

*For any* sequence of identical calls served from cache, the rate limit counter remains unchanged after the initial (cache-miss) call.

**Validates: Requirements 6.4**

### Property 12: Tool generation from integrations

*For any* ExternalApiConfiguration with a mix of enabled and disabled integrations, the tool factory produces exactly one tool per enabled integration where: the tool name equals the integration name, the tool description equals the integration description, and the tool's Zod parameter schema has a required string field for each placeholder in the integration's templates.

**Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5**

### Property 13: Project-scoped configuration loading

*For any* projectId, the service loads only the ExternalApiConfiguration document where `projectId` matches, and never returns integrations belonging to a different project.

**Validates: Requirements 8.2**

### Property 14: Project and conversation isolation

*For any* two distinct (projectId, conversationId) pairs, rate limit counters and cache entries for one pair do not affect the other pair.

**Validates: Requirements 8.3**
