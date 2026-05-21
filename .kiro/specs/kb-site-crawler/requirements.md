# Requirements Document

## Introduction

This feature adds automatic multi-page website crawling to the Knowledge Base. Currently, adding a URL to the knowledge base fetches and indexes only that single page. With this feature, users can provide a root URL and have the system automatically discover and crawl all pages within that site or path, ingesting each discovered page as a separate document in the knowledge base. The crawler respects robots.txt, enforces rate limiting, and supports configurable limits for depth and page count.

## Glossary

- **Crawler**: The background service responsible for discovering and fetching pages starting from a root URL using breadth-first traversal
- **Crawl_Job**: A persistent record representing a site crawl operation, tracking its configuration, progress, and status
- **Root_URL**: The starting URL provided by the user from which the Crawler begins page discovery
- **Crawl_Scope**: The domain and path prefix that constrains which discovered links the Crawler will follow
- **Max_Pages**: The configurable upper limit on the number of pages the Crawler will fetch in a single crawl job
- **Max_Depth**: The configurable upper limit on how many link-hops from the Root_URL the Crawler will traverse
- **Knowledge_Base_Service**: The existing service that chunks, embeds, and stores documents in MongoDB with Atlas Vector Search
- **Dashboard**: The Next.js frontend panel where users manage knowledge base documents and monitor crawl progress
- **Robots_Txt_Parser**: The component that fetches and interprets a site's robots.txt file to determine crawl permissions
- **Page_Fingerprint**: A hash of a page's content or ETag/Last-Modified header used to detect whether a page has changed since the last crawl

## Requirements

### Requirement 1: Crawl Upload Type

**User Story:** As a dashboard user, I want to select a "Site Crawl" upload type in the knowledge base panel, so that I can ingest an entire website section instead of a single page.

#### Acceptance Criteria

1. THE Dashboard SHALL display a "Site Crawl" option in the upload type selector alongside the existing PDF, Markdown, and URL options
2. WHEN the user selects the "Site Crawl" upload type, THE Dashboard SHALL display an input field for the Root_URL that accepts a maximum of 2048 characters
3. WHEN the user selects the "Site Crawl" upload type, THE Dashboard SHALL display configuration fields for Max_Pages and Max_Depth with default values of 50 pages and 3 levels respectively
4. WHEN the user submits a crawl request with a valid Root_URL, THE Dashboard SHALL create a Crawl_Job and navigate the user to the crawl progress view displaying the job status as "queued"
5. IF the Crawl_Job creation request fails due to a server error, THEN THE Dashboard SHALL display an error message indicating the submission failed and preserve the user's entered configuration

### Requirement 2: Page Discovery

**User Story:** As a dashboard user, I want the system to automatically discover all linked pages within my specified site path, so that I don't have to manually add each page URL.

#### Acceptance Criteria

1. WHEN a Crawl_Job is started, THE Crawler SHALL fetch the Root_URL and extract all hyperlinks from anchor elements (`<a href>`) in the page content
2. THE Crawler SHALL only follow links that share the exact same hostname (excluding subdomains) and path prefix as the Root_URL (Crawl_Scope)
3. THE Crawler SHALL traverse discovered links using breadth-first search, processing pages level by level from the Root_URL
4. THE Crawler SHALL normalize discovered URLs by removing fragments, removing trailing slashes, lowercasing the scheme and hostname, resolving relative paths, and deduplicating before adding them to the crawl queue
5. WHEN a discovered URL points to a non-HTML resource as determined by a Content-Type response header that does not start with "text/html", THE Crawler SHALL skip that URL without counting it toward Max_Pages
6. IF the Crawler cannot determine the Content-Type of a discovered URL via a HEAD request within 10 seconds, THEN THE Crawler SHALL skip that URL and continue with the next page in the queue

### Requirement 3: Crawl Limits

**User Story:** As a dashboard user, I want to configure maximum page count and depth limits, so that I can control resource usage and avoid crawling excessively large sites.

#### Acceptance Criteria

1. WHEN the number of successfully fetched pages reaches the configured Max_Pages limit, THE Crawler SHALL stop fetching additional pages and discard any remaining URLs in the crawl queue
2. THE Crawler SHALL treat the Root_URL as depth 0 and SHALL stop following links discovered at or beyond the configured Max_Depth level from the Root_URL
3. WHEN the Max_Pages limit is reached before all discovered pages are fetched, THE Crawl_Job SHALL complete with a status of "limit-reached" indicating which limit was hit
4. IF a Crawl_Job is created with a Max_Pages value exceeding 200, THEN THE Knowledge_Base_Service SHALL cap the value to 200 and proceed with the capped limit
5. IF a Crawl_Job is created with a Max_Depth value exceeding 5, THEN THE Knowledge_Base_Service SHALL cap the value to 5 and proceed with the capped limit

### Requirement 4: Robots.txt Compliance

**User Story:** As a system operator, I want the crawler to respect robots.txt rules, so that the system complies with website crawling policies.

#### Acceptance Criteria

1. WHEN a Crawl_Job is started, THE Crawler SHALL fetch and parse the robots.txt file from the target domain within 10 seconds before crawling any pages
2. THE Crawler SHALL identify itself with the user-agent string "SyncAgent-KnowledgeBase/1.0" when fetching robots.txt and all pages
3. WHILE crawling, THE Crawler SHALL skip any URL that is disallowed by the robots.txt rules matching the SyncAgent-KnowledgeBase user-agent, falling back to wildcard (*) rules if no agent-specific rules exist
4. IF the robots.txt file cannot be fetched (network error, 5xx response, or unparseable content), THEN THE Crawler SHALL treat the site as having no crawl restrictions and proceed while logging a warning
5. IF the robots.txt file returns a 403 status, THEN THE Crawler SHALL abort the Crawl_Job and report an access-denied error
6. IF the robots.txt file returns a 404 status, THEN THE Crawler SHALL treat the site as having no crawl restrictions and proceed normally

### Requirement 5: Rate Limiting

**User Story:** As a system operator, I want the crawler to enforce rate limiting between requests, so that target websites are not overwhelmed by rapid successive requests.

#### Acceptance Criteria

1. THE Crawler SHALL wait a minimum of 1 second between consecutive HTTP requests to the same domain
2. WHEN a robots.txt file specifies a Crawl-delay directive with a value greater than 1 second and less than or equal to 60 seconds, THE Crawler SHALL use that Crawl-delay value as the minimum wait between requests to that domain
3. IF a robots.txt file specifies a Crawl-delay directive greater than 60 seconds, THEN THE Crawler SHALL use 60 seconds as the maximum inter-request delay for that domain
4. IF a target server responds with HTTP 429 (Too Many Requests), THEN THE Crawler SHALL pause for the duration specified in the Retry-After header (up to a maximum of 300 seconds), or 60 seconds if no Retry-After header is present, before retrying the request
5. IF a target server responds with HTTP 429 three consecutive times for the same URL, THEN THE Crawler SHALL skip that URL, record it as a failed page, and continue with the next page in the queue

### Requirement 6: Document Ingestion

**User Story:** As a dashboard user, I want each crawled page to become a separate searchable document in my knowledge base, so that I can find information from any page on the crawled site.

#### Acceptance Criteria

1. WHEN the Crawler successfully fetches a page, THE Knowledge_Base_Service SHALL create a separate KBDocumentEntry for that page with type "url" and the page URL as sourceUrl
2. WHEN the Knowledge_Base_Service processes a fetched page, THE Knowledge_Base_Service SHALL extract the page title from the HTML title element, truncated to a maximum of 200 characters, and use it as the document title
3. IF the HTML page has no title element or the title element is empty, THEN THE Knowledge_Base_Service SHALL use the page URL as the document title
4. THE Knowledge_Base_Service SHALL chunk, embed, and store each crawled page using the same pipeline as single-URL ingestion
5. WHEN a page fails to be fetched or parsed, THE Knowledge_Base_Service SHALL mark that page's KBDocumentEntry with a failed status, store the error type and description, and continue processing remaining pages
6. THE Knowledge_Base_Service SHALL associate all documents from a single Crawl_Job with a shared crawlJobId field for grouping

### Requirement 7: Crawl Progress Tracking

**User Story:** As a dashboard user, I want to see real-time progress of my site crawl, so that I know how many pages have been discovered and processed.

#### Acceptance Criteria

1. WHILE a Crawl_Job is in progress, THE Dashboard SHALL display the number of pages discovered, pages successfully processed, and pages failed, updating these counters on each poll cycle
2. WHILE a Crawl_Job is in progress, THE Dashboard SHALL display the current crawl status (queued, crawling, processing, completed, failed, limit-reached)
3. WHILE a Crawl_Job is in progress, THE Dashboard SHALL poll the server every 5 seconds and update all displayed progress information within 1 second of receiving the response
4. WHEN a Crawl_Job completes, THE Dashboard SHALL display a summary showing total pages crawled, total chunks created, and a list of failed page URLs with their failure reason (maximum 50 entries displayed)
5. WHILE a Crawl_Job has status "queued" or "crawling", THE Dashboard SHALL display a cancel button that, when clicked, prompts the user for confirmation before sending the cancellation request
6. WHEN the user confirms cancellation of a Crawl_Job, THE Dashboard SHALL send the cancel request and display the job status as "cancelling" until the server confirms the job has reached "cancelled" status

### Requirement 8: Incremental Re-crawl

**User Story:** As a dashboard user, I want to re-crawl a previously crawled site and only update pages that have changed, so that I can keep my knowledge base current without redundant processing.

#### Acceptance Criteria

1. WHEN a user initiates a re-crawl for an existing Crawl_Job, THE Crawler SHALL compare each fetched page's content hash (Page_Fingerprint) against the stored fingerprint from the previous crawl
2. WHEN a page's Page_Fingerprint matches the stored value, THE Crawler SHALL skip re-processing that page and retain the existing document chunks unchanged
3. WHEN a page's Page_Fingerprint differs from the stored value, THE Knowledge_Base_Service SHALL delete the old document chunks and re-ingest the updated content
4. WHEN a previously crawled page returns HTTP 404 on re-crawl, THE Knowledge_Base_Service SHALL delete that page's document entry and all associated chunks from the knowledge base
5. THE Crawler SHALL store the Page_Fingerprint (content hash or ETag) for each successfully crawled page to enable future change detection
6. WHEN a re-crawl discovers a new page URL that was not present in the previous crawl, THE Knowledge_Base_Service SHALL ingest it as a new document following the standard document ingestion pipeline
7. IF the stored Page_Fingerprint for a page is unavailable or corrupted, THEN THE Crawler SHALL treat that page as changed and re-ingest its content

### Requirement 9: Error Handling

**User Story:** As a dashboard user, I want clear error reporting when crawl issues occur, so that I can understand and resolve problems with my site crawl.

#### Acceptance Criteria

1. IF the Root_URL is unreachable or returns a non-2xx status, THEN THE Crawler SHALL fail the Crawl_Job immediately and record an error message indicating the URL that failed and the reason for failure (connection refused, DNS resolution failure, or the HTTP status code received)
2. IF a single page within a crawl fails (timeout, parse error, non-2xx response), THEN THE Crawler SHALL record the failure against that page's URL including the failure reason and timestamp, and continue crawling remaining pages
3. IF more than 50% of discovered pages fail to be fetched and at least 5 pages have been attempted, THEN THE Crawler SHALL abort the Crawl_Job and set its status to "failed" with an indication of a site-wide connectivity issue
4. THE Crawler SHALL apply a 30-second timeout to each individual page fetch request
5. IF the Crawl_Job is cancelled by the user, THEN THE Crawler SHALL stop fetching new pages, allow up to 30 seconds for any in-flight page to complete processing, and mark the job status as "cancelled"
6. IF a single page fetch fails due to a network error or 5xx response, THEN THE Crawler SHALL retry that page once after a 5-second delay before recording it as failed

### Requirement 10: Input Validation

**User Story:** As a dashboard user, I want the system to validate my crawl configuration before starting, so that I don't waste time on invalid requests.

#### Acceptance Criteria

1. WHEN a user submits a crawl request, THE Dashboard SHALL validate that the Root_URL uses HTTPS protocol and is a well-formed URL containing a valid hostname
2. WHEN a user submits a crawl request, THE Dashboard SHALL validate that Max_Pages is a whole number between 1 and 200 inclusive
3. WHEN a user submits a crawl request, THE Dashboard SHALL validate that Max_Depth is a whole number between 1 and 5 inclusive
4. IF any field fails validation, THEN THE Dashboard SHALL display an error message adjacent to the invalid field indicating the reason for failure (e.g., protocol not HTTPS, value out of range, URL malformed)
5. WHILE any required field (Root_URL, Max_Pages, or Max_Depth) is empty or fails validation, THE Dashboard SHALL keep the submit button disabled
