# Implementation Plan: KB Site Crawler

## Overview

This plan implements automatic multi-page website crawling for the Knowledge Base. The implementation adds a CrawlJob model, a CrawlerService with BFS traversal, robots.txt compliance, rate limiting, URL normalization, scope filtering, and content fingerprinting for incremental re-crawls. The dashboard gains a "Site Crawl" upload type with real-time progress tracking via polling + Pusher. All code is TypeScript targeting the existing Next.js App Router architecture with MongoDB/Mongoose.

## Tasks

- [x] 1. Create CrawlJob model and extend KB models
  - [x] 1.1 Create the CrawlJob Mongoose model
    - Create `lib/models/crawl-job.ts` with `ICrawlJob`, `ICrawlPageResult`, and `CrawlJobStatus` type
    - Define schema with `projectId`, `rootUrl`, `maxPages`, `maxDepth`, `status`, progress counters, `pageResults`, `crawlDelay`, error fields, timing fields, and `previousJobId`
    - Add indexes on `{ projectId: 1, status: 1 }` and `{ projectId: 1, createdAt: -1 }`
    - _Requirements: 1.4, 7.2, 8.1_

  - [x] 1.2 Extend the KBDocument interface with crawlJobId field
    - Add optional `crawlJobId` field to `IKBDocument` interface in `lib/models/knowledge-base.ts`
    - Add `crawlJobId` to the `KBDocumentSchema` subdocument
    - _Requirements: 6.6_

- [x] 2. Implement crawler utility modules
  - [x] 2.1 Implement the URL normalizer
    - Create `lib/services/crawler/url-normalizer.ts` implementing `IURLNormalizer`
    - Implement `normalize()` — remove fragments, remove trailing slashes, lowercase scheme and hostname, resolve relative paths
    - Implement `areEquivalent()` — compare two URLs after normalization
    - _Requirements: 2.4_

  - [x] 2.2 Write property test for URL normalization idempotence
    - **Property 4: URL Normalization Idempotence**
    - **Validates: Requirements 2.4**

  - [x] 2.3 Implement the scope filter
    - Create `lib/services/crawler/scope-filter.ts` implementing `IScopeFilter`
    - Implement `isInScope()` — return true only if URL shares exact same hostname (case-insensitive) and path starts with root URL's path prefix
    - _Requirements: 2.2_

  - [x] 2.4 Write property test for URL scope filtering
    - **Property 2: URL Scope Filtering**
    - **Validates: Requirements 2.2**

  - [x] 2.5 Implement the robots.txt parser
    - Create `lib/services/crawler/robots-parser.ts` implementing `IRobotsTxtParser`
    - Implement `fetchAndParse()` — fetch robots.txt with 10-second timeout, parse rules for user-agent "SyncAgent-KnowledgeBase/1.0" with wildcard fallback
    - Implement `RobotsRules.isAllowed()` — check URL against Disallow/Allow patterns
    - Implement `RobotsRules.getCrawlDelay()` — extract Crawl-delay directive
    - Handle 404 (no restrictions), 403 (abort), 5xx/network error (no restrictions + warning)
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

  - [x] 2.6 Write property test for robots.txt rule matching
    - **Property 7: Robots.txt Rule Matching**
    - **Validates: Requirements 4.3**

  - [x] 2.7 Implement the rate limiter
    - Create `lib/services/crawler/rate-limiter.ts` implementing `IRateLimiter`
    - Implement `waitForSlot()` — enforce minimum delay between requests to same domain
    - Implement `setDelay()` — configure per-domain delay from robots.txt or 429 response
    - Implement `getDelay()` — return current resolved delay
    - Default minimum 1000ms, max 60000ms, respect Crawl-delay between 1-60s
    - _Requirements: 5.1, 5.2, 5.3_

  - [x] 2.8 Write property test for rate limiting delay resolution
    - **Property 8: Rate Limiting Delay Resolution**
    - **Validates: Requirements 5.1, 5.2, 5.3**

  - [x] 2.9 Implement the link extractor
    - Create `lib/services/crawler/link-extractor.ts`
    - Implement `extractLinks()` — parse HTML and return all `href` values from anchor elements
    - Filter out javascript:, mailto:, tel: schemes
    - Resolve relative URLs against the page's base URL
    - _Requirements: 2.1_

  - [x] 2.10 Write property test for link extraction completeness
    - **Property 1: Link Extraction Completeness**
    - **Validates: Requirements 2.1**

  - [x] 2.11 Implement the title extractor
    - Create `lib/services/crawler/title-extractor.ts`
    - Implement `extractTitle()` — return text content of first `<title>` element, truncated to 200 characters
    - If no title element or empty, return the page URL
    - _Requirements: 6.2, 6.3_

  - [x] 2.12 Write property test for HTML title extraction
    - **Property 9: HTML Title Extraction**
    - **Validates: Requirements 6.2, 6.3**

  - [x] 2.13 Implement the content fingerprinter
    - Create `lib/services/crawler/fingerprint.ts`
    - Implement `computeFingerprint()` — SHA-256 hash of extracted text content
    - Implement `hasChanged()` — compare new fingerprint against stored value
    - _Requirements: 8.1, 8.5_

  - [x] 2.14 Write property test for fingerprint-based change detection
    - **Property 10: Fingerprint-Based Change Detection**
    - **Validates: Requirements 8.1, 8.2, 8.3, 8.5**

  - [x] 2.15 Implement input validation for crawl configuration
    - Create `lib/services/crawler/validate-config.ts`
    - Implement `validateCrawlConfig()` — validate Root URL (HTTPS, well-formed, valid hostname, max 2048 chars), Max Pages (integer 1-200), Max Depth (integer 1-5)
    - Implement `clampConfig()` — cap maxPages to 200, maxDepth to 5
    - _Requirements: 10.1, 10.2, 10.3, 3.4, 3.5_

  - [x] 2.16 Write property test for input validation correctness
    - **Property 12: Input Validation Correctness**
    - **Validates: Requirements 10.1, 10.2, 10.3**

  - [x] 2.17 Write property test for configuration value clamping
    - **Property 6: Configuration Value Clamping**
    - **Validates: Requirements 3.4, 3.5**

- [x] 3. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Implement the CrawlerService
  - [x] 4.1 Implement the core CrawlerService with BFS traversal
    - Create `lib/services/crawler/crawler-service.ts` implementing `ICrawlerService`
    - Implement `startCrawl()` — load job config, fetch robots.txt, resolve crawl delay, run BFS loop
    - BFS loop: maintain queue with depth tracking, fetch pages level by level, extract links, filter by scope, normalize and deduplicate, check robots.txt allowance
    - Set user-agent to "SyncAgent-KnowledgeBase/1.0" on all requests
    - Apply 30-second timeout per page fetch
    - Skip non-HTML resources (check Content-Type via HEAD request with 10s timeout)
    - Update job progress counters after each page
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 4.2, 4.3, 5.1, 9.4_

  - [x] 4.2 Write property test for BFS traversal order
    - **Property 3: BFS Traversal Order**
    - **Validates: Requirements 2.3**

  - [x] 4.3 Write property test for crawl limits enforcement
    - **Property 5: Crawl Limits Enforcement**
    - **Validates: Requirements 3.1, 3.2**

  - [x] 4.4 Implement crawl limits enforcement
    - Stop fetching when `pagesProcessed` reaches `maxPages`, discard remaining queue
    - Stop following links at or beyond `maxDepth`
    - Set status to "limit-reached" when max pages hit before queue exhausted
    - _Requirements: 3.1, 3.2, 3.3_

  - [x] 4.5 Implement error handling and retry logic
    - Retry page fetch once after 5-second delay for network errors and 5xx responses
    - Handle 429 responses: pause for Retry-After (max 300s) or 60s default, retry up to 3 times
    - After 3 consecutive 429s, skip URL and record as failed
    - Abort job if root URL is unreachable or returns non-2xx
    - Abort job if >50% of pages fail (minimum 5 attempted)
    - Record per-page errors with type, description, and timestamp
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 5.4, 5.5_

  - [x] 4.6 Write property test for failure rate abort threshold
    - **Property 11: Failure Rate Abort Threshold**
    - **Validates: Requirements 9.3**

  - [x] 4.7 Implement cancellation support
    - Check job status before each new page fetch
    - Allow in-flight page fetch to complete (up to 30s)
    - Transition status from "cancelling" to "cancelled" after in-flight completes
    - Retain documents already ingested during the crawl
    - _Requirements: 9.5_

  - [x] 4.8 Implement document ingestion integration
    - After successful page fetch, create KBDocumentEntry with type "url", sourceUrl, extracted title, and crawlJobId
    - Use existing KnowledgeBaseService pipeline for chunking, embedding, and storage
    - Mark failed pages with error status and continue
    - Track totalChunksCreated on the CrawlJob
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

  - [x] 4.9 Implement incremental re-crawl logic
    - When `previousJobId` is set, load previous job's page results
    - Compare fetched page fingerprint against stored fingerprint
    - Skip unchanged pages (retain existing chunks)
    - Delete old chunks and re-ingest for changed pages
    - Delete document entry and chunks for pages returning 404
    - Ingest new pages not present in previous crawl
    - Treat missing/corrupted fingerprints as changed
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7_

  - [x] 4.10 Implement Pusher event emission
    - Emit `crawl:started` when crawl begins fetching
    - Emit `crawl:progress` after each page processed (with counters and currentDepth)
    - Emit `crawl:completed` when crawl finishes (with final stats)
    - Emit `crawl:failed` when crawl fails (with error info)
    - Emit `crawl:cancelled` when crawl is cancelled
    - Use channel `private-project-{projectId}`
    - _Requirements: 7.1, 7.2_

- [x] 5. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Implement API routes
  - [x] 6.1 Create POST /api/v1/crawl-jobs route
    - Create `app/api/v1/crawl-jobs/route.ts`
    - Validate auth (JWT session), validate project access
    - Validate and clamp input (rootUrl, maxPages, maxDepth)
    - Create CrawlJob document with status "queued"
    - Start crawl asynchronously (detached promise / waitUntil)
    - Return 201 with job details
    - _Requirements: 1.4, 10.1, 10.2, 10.3, 3.4, 3.5_

  - [x] 6.2 Create GET /api/v1/crawl-jobs route (list)
    - Add GET handler to `app/api/v1/crawl-jobs/route.ts`
    - Accept `projectId` query parameter
    - Return list of crawl jobs for the project (id, rootUrl, status, pagesProcessed, pagesFailed, createdAt, completedAt)
    - _Requirements: 7.2_

  - [x] 6.3 Create GET /api/v1/crawl-jobs/[jobId] route
    - Create `app/api/v1/crawl-jobs/[jobId]/route.ts`
    - Return full job details including progress counters and pageResults (limited to 50 entries)
    - _Requirements: 7.1, 7.4_

  - [x] 6.4 Create POST /api/v1/crawl-jobs/[jobId]/cancel route
    - Create `app/api/v1/crawl-jobs/[jobId]/cancel/route.ts`
    - Validate job is in "queued" or "crawling" status
    - Set status to "cancelling"
    - Return 200 with status "cancelling"
    - _Requirements: 7.5, 7.6_

- [x] 7. Implement dashboard UI components
  - [x] 7.1 Create the CrawlConfigForm component
    - Create `app/dashboard/_components/panels/crawl-config-form.tsx`
    - Render "Site Crawl" option in upload type selector alongside PDF, Markdown, URL
    - Input fields: Root URL (text, max 2048 chars), Max Pages (number, default 50), Max Depth (number, default 3)
    - Client-side validation with inline error messages (HTTPS required, value ranges)
    - Submit button disabled while any field is invalid or empty
    - On submit, POST to /api/v1/crawl-jobs and navigate to progress view
    - Display error message on submission failure, preserve user input
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 10.1, 10.2, 10.3, 10.4, 10.5_

  - [x] 7.2 Create the CrawlProgressView component
    - Create `app/dashboard/_components/panels/crawl-progress-view.tsx`
    - Display status badge (queued, crawling, processing, completed, failed, limit-reached, cancelled, cancelling)
    - Display progress counters: pages discovered, pages processed, pages failed
    - Poll GET /api/v1/crawl-jobs/[jobId] every 5 seconds
    - Subscribe to Pusher channel `private-project-{projectId}` for instant status updates
    - Update displayed info within 1 second of receiving response
    - Cancel button visible when status is "queued" or "crawling", with confirmation prompt
    - On cancel confirm, POST to cancel endpoint and show "cancelling" status
    - _Requirements: 7.1, 7.2, 7.3, 7.5, 7.6_

  - [x] 7.3 Create the CrawlCompletionSummary component
    - Create `app/dashboard/_components/panels/crawl-completion-summary.tsx`
    - Display total pages crawled, total chunks created
    - Display list of failed page URLs with failure reason (max 50 entries)
    - Show "limit-reached" indicator when applicable
    - Add "Re-crawl" button that initiates a new crawl with previousJobId set
    - _Requirements: 7.4, 8.1_

  - [x] 7.4 Integrate crawl components into the Knowledge Base panel
    - Update `app/dashboard/_components/panels/knowledge-base-panel.tsx`
    - Add "Site Crawl" to the upload type selector
    - Show CrawlConfigForm when "Site Crawl" is selected
    - Show CrawlProgressView for active/recent crawl jobs
    - Show CrawlCompletionSummary for completed jobs
    - Group documents by crawlJobId in the document list
    - _Requirements: 1.1, 7.1, 7.2_

- [x] 8. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document using `fast-check` + `vitest`
- Unit tests validate specific examples and edge cases
- The implementation uses TypeScript throughout, targeting the existing Next.js App Router architecture
- Pusher is used for real-time progress updates (already configured in `lib/realtime/`)
- The existing `KnowledgeBaseService` handles chunking, embedding, and storage — the crawler integrates with it
- All new API routes follow the existing pattern in `app/api/v1/`
- The crawler runs as an async background task within the Next.js server process (no external job queue)

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1", "2.3", "2.5", "2.7", "2.9", "2.11", "2.13", "2.15"] },
    { "id": 2, "tasks": ["2.2", "2.4", "2.6", "2.8", "2.10", "2.12", "2.14", "2.16", "2.17"] },
    { "id": 3, "tasks": ["4.1", "4.4", "4.5", "4.7"] },
    { "id": 4, "tasks": ["4.2", "4.3", "4.6", "4.8", "4.9", "4.10"] },
    { "id": 5, "tasks": ["6.1", "6.2", "6.3", "6.4"] },
    { "id": 6, "tasks": ["7.1", "7.2", "7.3"] },
    { "id": 7, "tasks": ["7.4"] }
  ]
}
```
