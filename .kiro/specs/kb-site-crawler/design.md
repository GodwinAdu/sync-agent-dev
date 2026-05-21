# Design Document: KB Site Crawler

## Overview

This feature extends the Knowledge Base with automatic multi-page website crawling. Users provide a root URL and the system discovers and crawls all pages within that site/path using breadth-first traversal, ingesting each page as a separate KB document. The crawler runs as an async background job, respects robots.txt, enforces configurable rate limiting, tracks progress in real-time via Pusher, and supports incremental re-crawls using content fingerprinting.

The design integrates with the existing `KnowledgeBaseService` for document ingestion (chunking, embedding, storage) and extends the current KB panel UI with crawl configuration and progress views.

### Key Design Decisions

1. **Background processing via async job loop** — Crawling is long-running (minutes to hours). We use a server-side async function triggered by the API route, with progress persisted to MongoDB. No external job queue (BullMQ, etc.) is needed since the Next.js server process handles the crawl directly with `waitUntil` or a detached promise.
2. **Polling + Pusher hybrid for progress** — The dashboard polls every 5 seconds as a baseline, with Pusher events for immediate status transitions (started, completed, failed, cancelled).
3. **Content fingerprinting via SHA-256** — Each page's extracted text is hashed for change detection during re-crawls. This is more reliable than ETags (not all servers support them).
4. **Separate CrawlJob model** — Crawl state is complex (queue, visited set, per-page results) and warrants its own collection rather than embedding in the KnowledgeBase document.

---

## Architecture

```mermaid
flowchart TD
    subgraph Dashboard["Dashboard (Client)"]
        UI[KnowledgeBasePanel]
        CrawlForm[CrawlConfigForm]
        CrawlProgress[CrawlProgressView]
    end

    subgraph API["API Routes"]
        CrawlAPI["/api/v1/crawl-jobs"]
        CrawlDetailAPI["/api/v1/crawl-jobs/[jobId]"]
        CrawlCancelAPI["/api/v1/crawl-jobs/[jobId]/cancel"]
    end

    subgraph Services["Server Services"]
        CrawlerService[CrawlerService]
        RobotsParser[RobotsTxtParser]
        RateLimiter[RateLimiter]
        URLNormalizer[URLNormalizer]
        ScopeFilter[ScopeFilter]
        KBService[KnowledgeBaseService]
    end

    subgraph Data["Data Layer"]
        CrawlJobModel[(CrawlJob Collection)]
        KBModel[(KnowledgeBase Collection)]
        KBChunkModel[(KBChunk Collection)]
    end

    subgraph Realtime["Realtime"]
        Pusher[Pusher Server]
    end

    UI --> CrawlForm
    UI --> CrawlProgress
    CrawlForm -->|POST| CrawlAPI
    CrawlProgress -->|GET poll| CrawlDetailAPI
    CrawlProgress -->|POST| CrawlCancelAPI
    CrawlProgress -.->|subscribe| Pusher

    CrawlAPI -->|create job| CrawlJobModel
    CrawlAPI -->|start| CrawlerService
    CrawlDetailAPI -->|read| CrawlJobModel
    CrawlCancelAPI -->|update| CrawlJobModel

    CrawlerService --> RobotsParser
    CrawlerService --> RateLimiter
    CrawlerService --> URLNormalizer
    CrawlerService --> ScopeFilter
    CrawlerService -->|ingest pages| KBService
    CrawlerService -->|update progress| CrawlJobModel
    CrawlerService -->|emit events| Pusher

    KBService --> KBModel
    KBService --> KBChunkModel
```

---

## Components and Interfaces

### 1. CrawlJob Model (`lib/models/crawl-job.ts`)

```typescript
import mongoose, { Schema, Document } from "mongoose";

export type CrawlJobStatus =
  | "queued"
  | "crawling"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled"
  | "cancelling"
  | "limit-reached";

export interface ICrawlPageResult {
  url: string;
  status: "success" | "failed" | "skipped";
  documentId?: string;
  error?: string;
  errorType?: string;
  fingerprint?: string;
  fetchedAt?: Date;
  depth: number;
}

export interface ICrawlJob extends Document {
  projectId: mongoose.Types.ObjectId;
  rootUrl: string;
  maxPages: number;
  maxDepth: number;
  status: CrawlJobStatus;
  // Progress counters
  pagesDiscovered: number;
  pagesProcessed: number;
  pagesFailed: number;
  totalChunksCreated: number;
  // Crawl state
  currentDepth: number;
  // Results
  pageResults: ICrawlPageResult[];
  // Rate limiting
  crawlDelay: number; // resolved delay in ms
  // Error info
  error?: string;
  errorType?: string;
  // Timing
  startedAt?: Date;
  completedAt?: Date;
  // Re-crawl reference
  previousJobId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}
```

### 2. CrawlerService (`lib/services/crawler.ts`)

The main orchestrator for crawl operations.

```typescript
export interface ICrawlerService {
  startCrawl(jobId: string): Promise<void>;
  cancelCrawl(jobId: string): Promise<void>;
}

export interface CrawlerServiceDeps {
  knowledgeBaseService: IKnowledgeBaseService;
  pusherService: IPusherService;
  robotsParser: IRobotsTxtParser;
  rateLimiter: IRateLimiter;
  urlNormalizer: IURLNormalizer;
  scopeFilter: IScopeFilter;
  fetchFn?: typeof fetch;
}
```

### 3. RobotsTxtParser (`lib/services/crawler/robots-parser.ts`)

```typescript
export interface IRobotsTxtParser {
  /** Fetch and parse robots.txt for a domain. Returns parsed rules. */
  fetchAndParse(domain: string): Promise<RobotsRules>;
}

export interface RobotsRules {
  isAllowed(url: string, userAgent: string): boolean;
  getCrawlDelay(userAgent: string): number | null;
}
```

### 4. RateLimiter (`lib/services/crawler/rate-limiter.ts`)

```typescript
export interface IRateLimiter {
  /** Wait until it's safe to make the next request to the given domain */
  waitForSlot(domain: string): Promise<void>;
  /** Set the delay for a specific domain (from robots.txt or 429 response) */
  setDelay(domain: string, delayMs: number): void;
  /** Get the current resolved delay for a domain */
  getDelay(domain: string): number;
}
```

### 5. URLNormalizer (`lib/services/crawler/url-normalizer.ts`)

```typescript
export interface IURLNormalizer {
  /** Normalize a URL to its canonical form */
  normalize(url: string, baseUrl?: string): string;
  /** Check if two URLs are equivalent after normalization */
  areEquivalent(url1: string, url2: string): boolean;
}
```

### 6. ScopeFilter (`lib/services/crawler/scope-filter.ts`)

```typescript
export interface IScopeFilter {
  /** Determine if a URL is within the crawl scope of the root URL */
  isInScope(url: string, rootUrl: string): boolean;
}
```

### 7. API Routes

#### `POST /api/v1/crawl-jobs` — Create and start a crawl job

```typescript
// Request body (JSON)
interface CreateCrawlJobRequest {
  projectId: string;
  rootUrl: string;
  maxPages?: number;  // default: 50, max: 200
  maxDepth?: number;  // default: 3, max: 5
  previousJobId?: string; // for re-crawl
}

// Response 201
interface CreateCrawlJobResponse {
  success: true;
  job: {
    id: string;
    status: CrawlJobStatus;
    rootUrl: string;
    maxPages: number;
    maxDepth: number;
    createdAt: string;
  };
}
```

#### `GET /api/v1/crawl-jobs/[jobId]` — Get crawl job status and progress

```typescript
// Response 200
interface GetCrawlJobResponse {
  success: true;
  job: {
    id: string;
    projectId: string;
    rootUrl: string;
    maxPages: number;
    maxDepth: number;
    status: CrawlJobStatus;
    pagesDiscovered: number;
    pagesProcessed: number;
    pagesFailed: number;
    totalChunksCreated: number;
    error?: string;
    startedAt?: string;
    completedAt?: string;
    pageResults: ICrawlPageResult[]; // limited to 50 entries
  };
}
```

#### `POST /api/v1/crawl-jobs/[jobId]/cancel` — Cancel a crawl job

```typescript
// Response 200
interface CancelCrawlJobResponse {
  success: true;
  status: "cancelling";
}
```

#### `GET /api/v1/crawl-jobs?projectId=xxx` — List crawl jobs for a project

```typescript
// Response 200
interface ListCrawlJobsResponse {
  success: true;
  jobs: Array<{
    id: string;
    rootUrl: string;
    status: CrawlJobStatus;
    pagesProcessed: number;
    pagesFailed: number;
    createdAt: string;
    completedAt?: string;
  }>;
}
```

### 8. Pusher Events

Channel: `private-project-{projectId}`

| Event | Payload | Trigger |
|-------|---------|---------|
| `crawl:started` | `{ jobId, rootUrl }` | Crawl begins fetching |
| `crawl:progress` | `{ jobId, pagesDiscovered, pagesProcessed, pagesFailed, currentDepth }` | After each page processed |
| `crawl:completed` | `{ jobId, status, pagesProcessed, totalChunksCreated }` | Crawl finishes |
| `crawl:failed` | `{ jobId, error, errorType }` | Crawl fails |
| `crawl:cancelled` | `{ jobId }` | Crawl cancelled |

### 9. Dashboard Components

#### CrawlConfigForm

- Renders when user selects "Site Crawl" upload type
- Fields: Root URL (text input, max 2048 chars), Max Pages (number, default 50), Max Depth (number, default 3)
- Client-side validation with inline error messages
- Submit button disabled while any field is invalid

#### CrawlProgressView

- Shown after job creation or when viewing an existing crawl job
- Displays: status badge, progress counters (discovered/processed/failed), progress bar
- Poll every 5 seconds + Pusher subscription for instant updates
- Cancel button visible when status is "queued" or "crawling"
- Completion summary with failed URLs list (max 50 shown)

---

## Data Models

### CrawlJob Schema

```typescript
const CrawlPageResultSchema = new Schema({
  url: { type: String, required: true },
  status: { type: String, enum: ["success", "failed", "skipped"], required: true },
  documentId: { type: String },
  error: { type: String },
  errorType: { type: String },
  fingerprint: { type: String },
  fetchedAt: { type: Date },
  depth: { type: Number, required: true },
}, { _id: false });

const CrawlJobSchema = new Schema({
  projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
  rootUrl: { type: String, required: true },
  maxPages: { type: Number, required: true, default: 50 },
  maxDepth: { type: Number, required: true, default: 3 },
  status: {
    type: String,
    enum: ["queued", "crawling", "processing", "completed", "failed", "cancelled", "cancelling", "limit-reached"],
    default: "queued",
  },
  pagesDiscovered: { type: Number, default: 0 },
  pagesProcessed: { type: Number, default: 0 },
  pagesFailed: { type: Number, default: 0 },
  totalChunksCreated: { type: Number, default: 0 },
  currentDepth: { type: Number, default: 0 },
  pageResults: { type: [CrawlPageResultSchema], default: [] },
  crawlDelay: { type: Number, default: 1000 },
  error: { type: String },
  errorType: { type: String },
  startedAt: { type: Date },
  completedAt: { type: Date },
  previousJobId: { type: Schema.Types.ObjectId, ref: "CrawlJob" },
}, { timestamps: true });

CrawlJobSchema.index({ projectId: 1, status: 1 });
CrawlJobSchema.index({ projectId: 1, createdAt: -1 });
```

### Extended KBDocument Interface

The existing `IKBDocument` interface gains an optional `crawlJobId` field:

```typescript
export interface IKBDocument {
  id: string;
  title: string;
  type: "pdf" | "url" | "markdown";
  sourceUrl?: string;
  sizeBytes: number;
  chunkCount: number;
  status: "processing" | "ready" | "error";
  error?: string;
  uploadedAt: Date;
  crawlJobId?: string; // NEW: links document to its crawl job
}
```

### Extended KBChunk Metadata

The `metadata` field on KBChunk gains a `contentHash` field (already partially present in the existing code):

```typescript
metadata: {
  documentTitle: string;
  chunkIndex: number;
  pageNumber?: number;
  contentHash?: string; // page fingerprint for re-crawl detection
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Link Extraction Completeness

*For any* valid HTML document containing anchor elements with `href` attributes, the link extraction function SHALL return all `href` values from those anchor elements and no values from non-anchor elements.

**Validates: Requirements 2.1**

### Property 2: URL Scope Filtering

*For any* discovered URL and root URL, the scope filter SHALL return `true` if and only if the discovered URL shares the exact same hostname (case-insensitive) and its path starts with the root URL's path prefix.

**Validates: Requirements 2.2**

### Property 3: BFS Traversal Order

*For any* link graph rooted at a root URL, the crawler SHALL visit all pages at depth N before visiting any page at depth N+1.

**Validates: Requirements 2.3**

### Property 4: URL Normalization Idempotence

*For any* valid URL string, normalizing it twice SHALL produce the same result as normalizing it once (idempotence), and two URLs that differ only by fragment, trailing slash, scheme/hostname casing, or relative path resolution SHALL normalize to the same canonical string.

**Validates: Requirements 2.4**

### Property 5: Crawl Limits Enforcement

*For any* crawl job with configured `maxPages` and `maxDepth`, the total number of successfully fetched pages SHALL never exceed `maxPages`, and no fetched page SHALL have a depth greater than `maxDepth`.

**Validates: Requirements 3.1, 3.2**

### Property 6: Configuration Value Clamping

*For any* integer value provided for `maxPages`, the resolved value SHALL be `min(value, 200)` clamped to the range [1, 200]. *For any* integer value provided for `maxDepth`, the resolved value SHALL be `min(value, 5)` clamped to the range [1, 5].

**Validates: Requirements 3.4, 3.5**

### Property 7: Robots.txt Rule Matching

*For any* set of robots.txt rules and any URL, the `isAllowed` function SHALL return `false` if and only if the URL matches a Disallow pattern for the "SyncAgent-KnowledgeBase/1.0" user-agent (or the wildcard agent as fallback) and is not overridden by a more specific Allow pattern.

**Validates: Requirements 4.3**

### Property 8: Rate Limiting Delay Resolution

*For any* crawl-delay value D specified in robots.txt: if D ≤ 1, the resolved delay SHALL be 1000ms (minimum); if 1 < D ≤ 60, the resolved delay SHALL be D × 1000ms; if D > 60, the resolved delay SHALL be 60000ms (maximum).

**Validates: Requirements 5.1, 5.2, 5.3**

### Property 9: HTML Title Extraction

*For any* HTML document, the title extraction function SHALL return the text content of the first `<title>` element truncated to 200 characters. If no `<title>` element exists or it is empty, the function SHALL return the page URL.

**Validates: Requirements 6.2, 6.3**

### Property 10: Fingerprint-Based Change Detection

*For any* page content, computing the fingerprint and comparing it to a stored fingerprint SHALL correctly identify unchanged pages (same hash → skip) and changed pages (different hash → re-ingest). Computing the fingerprint of the same content twice SHALL produce the same hash.

**Validates: Requirements 8.1, 8.2, 8.3, 8.5**

### Property 11: Failure Rate Abort Threshold

*For any* crawl job where at least 5 pages have been attempted, if the ratio of failed pages to total attempted pages exceeds 50%, the crawler SHALL abort the job with a "failed" status.

**Validates: Requirements 9.3**

### Property 12: Input Validation Correctness

*For any* string input for Root URL, the validator SHALL accept it if and only if it is a well-formed URL with HTTPS scheme and a valid hostname. *For any* numeric input for Max Pages, the validator SHALL accept it if and only if it is a whole number in [1, 200]. *For any* numeric input for Max Depth, the validator SHALL accept it if and only if it is a whole number in [1, 5].

**Validates: Requirements 10.1, 10.2, 10.3**

---

## Error Handling

### Crawl-Level Errors (Job Fails Immediately)

| Condition | Error Type | Behavior |
|-----------|-----------|----------|
| Root URL unreachable / non-2xx | `ROOT_URL_FAILED` | Job status → "failed", error message includes URL and reason |
| robots.txt returns 403 | `ACCESS_DENIED` | Job status → "failed", error indicates access denied |
| >50% page failure rate (≥5 attempts) | `SITE_CONNECTIVITY` | Job status → "failed", error indicates site-wide issue |

### Page-Level Errors (Crawl Continues)

| Condition | Error Type | Behavior |
|-----------|-----------|----------|
| Page fetch timeout (30s) | `TIMEOUT` | Retry once after 5s, then mark failed |
| Page returns 4xx/5xx | `HTTP_ERROR` | Retry once for 5xx, mark failed for 4xx |
| Page parse error | `PARSE_ERROR` | Mark failed, continue |
| 3× consecutive 429 | `RATE_LIMITED` | Mark failed, continue |
| Content-Type not HTML | — | Skip silently (not counted as failure) |

### Retry Strategy

- **Page fetch**: 1 retry after 5-second delay for network errors and 5xx responses
- **429 responses**: Pause for Retry-After duration (max 300s), retry up to 3 times
- **robots.txt fetch**: No retry; treat as unrestricted on failure (except 403)

### Cancellation Flow

1. User clicks cancel → API sets job status to "cancelling"
2. Crawler checks status before each new page fetch
3. In-flight page fetch is allowed to complete (up to 30s timeout)
4. After in-flight completes, job status → "cancelled"
5. Documents already ingested during the crawl are retained

---

## Testing Strategy

### Property-Based Tests (fast-check + Vitest)

Each correctness property maps to a property-based test with minimum 100 iterations:

| Property | Module Under Test | Generator Strategy |
|----------|------------------|-------------------|
| 1: Link Extraction | `extractLinks()` | Random HTML with varied anchor structures |
| 2: Scope Filtering | `ScopeFilter.isInScope()` | Random URLs with varied hostnames/paths |
| 3: BFS Order | `CrawlerService` (with mocked fetch) | Random link graphs |
| 4: URL Normalization | `URLNormalizer.normalize()` | Random URLs with fragments, trailing slashes, mixed case |
| 5: Crawl Limits | `CrawlerService` (with mocked fetch) | Random graphs with varied maxPages/maxDepth |
| 6: Config Clamping | `clampConfig()` | Random integers |
| 7: Robots.txt Matching | `RobotsRules.isAllowed()` | Random rule sets and URLs |
| 8: Delay Resolution | `resolveDelay()` | Random crawl-delay values |
| 9: Title Extraction | `extractTitle()` | Random HTML with varied title elements |
| 10: Fingerprinting | `computeFingerprint()` | Random page content strings |
| 11: Failure Abort | `shouldAbort()` | Random success/failure sequences |
| 12: Input Validation | `validateCrawlConfig()` | Random strings and numbers |

**Configuration:**
- Library: `fast-check` (already in devDependencies)
- Runner: `vitest`
- Minimum iterations: 100 per property
- Tag format: `Feature: kb-site-crawler, Property {N}: {title}`

### Unit Tests (Example-Based)

- UI component rendering (CrawlConfigForm, CrawlProgressView)
- API route request/response handling
- Specific error scenarios (robots.txt 403, root URL failure)
- Cancellation flow
- Re-crawl with 404 pages

### Integration Tests

- Full crawl flow with mocked HTTP (start → discover → ingest → complete)
- Pusher event emission during crawl lifecycle
- Polling behavior with timer mocks
- Database state after crawl completion

### Test File Structure

```
__tests__/
  crawler/
    url-normalizer.property.test.ts
    scope-filter.property.test.ts
    robots-parser.property.test.ts
    rate-limiter.property.test.ts
    link-extractor.property.test.ts
    title-extractor.property.test.ts
    config-validation.property.test.ts
    fingerprint.property.test.ts
    crawler-service.property.test.ts
    crawler-service.test.ts
    crawl-job-api.test.ts
  components/
    crawl-config-form.test.tsx
    crawl-progress-view.test.tsx
```
