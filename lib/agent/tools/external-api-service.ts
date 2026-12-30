/**
 * ExternalApiService — runtime service for executing external API calls
 * with authentication, rate limiting, caching, and response mapping.
 *
 * Scoped per conversation: rate counters and cache entries live for the
 * duration of a single agent response generation.
 */

import { safeFetch } from "@/lib/net/safe-fetch";
import {
  IExternalApiIntegration,
} from "@/lib/models/external-api-configuration";
import {
  extractPlaceholders,
  interpolateTemplate,
  validatePlaceholderValues,
} from "./external-api-template";
import { extractResponseFields } from "./external-api-response";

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
  private rateCounts: Map<string, number>;
  private cache: Map<string, { data: Record<string, any>; expiresAt: number }>;

  constructor(context: ExternalApiServiceContext) {
    this.context = context;
    this.rateCounts = new Map();
    this.cache = new Map();
  }

  /**
   * Execute an external API call with rate limiting, caching, auth, and response mapping.
   */
  async execute(
    integration: IExternalApiIntegration,
    params: Record<string, string>
  ): Promise<ExternalApiCallResult> {
    const { name: integrationName } = integration;

    // 1. Check rate limit
    if (integration.rateLimit > 0) {
      const currentCount = this.rateCounts.get(integrationName) ?? 0;
      if (currentCount >= integration.rateLimit) {
        return {
          success: false,
          error:
            "This service has reached its usage limit for this conversation.",
        };
      }
    }

    // 2. Build cache key from integration name + sorted params
    const sortedParams = Object.keys(params)
      .sort()
      .reduce<Record<string, string>>((acc, key) => {
        acc[key] = params[key];
        return acc;
      }, {});
    const cacheKey = `${integrationName}:${JSON.stringify(sortedParams)}`;

    // 3. Check cache → return cached if valid (skip rate counter increment)
    if (integration.cacheTtl > 0) {
      const cached = this.cache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return { success: true, data: cached.data, cached: true };
      }
    }

    // 4. Validate placeholders
    const urlPlaceholders = extractPlaceholders(integration.endpointUrlTemplate);
    let bodyPlaceholders: string[] = [];
    if (
      integration.httpMethod === "POST" &&
      integration.requestTemplate
    ) {
      bodyPlaceholders = extractPlaceholders(integration.requestTemplate);
    }

    // For GET: only URL placeholders; for POST: URL + body placeholders
    const allPlaceholders = Array.from(
      new Set([...urlPlaceholders, ...bodyPlaceholders])
    );

    const validation = validatePlaceholderValues(allPlaceholders, params);
    if (!validation.valid) {
      return {
        success: false,
        error: `Missing required parameter: ${validation.missing.join(", ")}`,
      };
    }

    // 5. Interpolate template
    // URL is always interpolated with urlEncode=true for GET
    const urlEncodeForUrl = integration.httpMethod === "GET";
    let url = interpolateTemplate(
      integration.endpointUrlTemplate,
      params,
      urlEncodeForUrl
    );

    let body: string | undefined;
    if (
      integration.httpMethod === "POST" &&
      integration.requestTemplate
    ) {
      body = interpolateTemplate(integration.requestTemplate, params, false);
    }

    // 6. Build headers with authentication
    const headers: Record<string, string> = {};

    // Apply authentication
    switch (integration.authMethod) {
      case "bearer":
        if (integration.authCredentials.token) {
          headers["Authorization"] = `Bearer ${integration.authCredentials.token}`;
        }
        break;
      case "header":
        if (
          integration.authCredentials.headerName &&
          integration.authCredentials.headerValue
        ) {
          headers[integration.authCredentials.headerName] =
            integration.authCredentials.headerValue;
        }
        break;
      case "apiKey":
        if (
          integration.authCredentials.paramName &&
          integration.authCredentials.paramValue
        ) {
          const separator = url.includes("?") ? "&" : "?";
          url = `${url}${separator}${encodeURIComponent(integration.authCredentials.paramName)}=${encodeURIComponent(integration.authCredentials.paramValue)}`;
        }
        break;
    }

    // 7. Add X-SyncAgent-ExternalApi header
    headers["X-SyncAgent-ExternalApi"] = integrationName;

    // For POST requests, include Content-Type
    if (integration.httpMethod === "POST") {
      headers["Content-Type"] = "application/json";
    }

    // 8. Execute HTTP request
    try {
      const fetchOptions: RequestInit = {
        method: integration.httpMethod,
        headers,
        signal: AbortSignal.timeout(10_000),
      };

      if (integration.httpMethod === "POST" && body) {
        fetchOptions.body = body;
      }

      const response = await safeFetch(url, fetchOptions);

      // 9. On success (2xx): extract response fields → store cache → increment rate counter → return
      if (response.ok) {
        const responseBody = await response.json();
        const mappedData = extractResponseFields(
          responseBody,
          integration.responseMappings
        );

        // Store in cache if cacheTtl > 0
        if (integration.cacheTtl > 0) {
          this.cache.set(cacheKey, {
            data: mappedData,
            expiresAt: Date.now() + integration.cacheTtl * 1000,
          });
        }

        // Increment rate counter
        const currentCount = this.rateCounts.get(integrationName) ?? 0;
        this.rateCounts.set(integrationName, currentCount + 1);

        return { success: true, data: mappedData };
      }

      // 10. On failure: return generic error (no URL/body/credential leakage)
      return {
        success: false,
        error:
          "The information could not be retrieved. Please try again later.",
      };
    } catch {
      // Network error or timeout — generic error
      return {
        success: false,
        error:
          "The information could not be retrieved. Please try again later.",
      };
    }
  }

  /**
   * Returns the current rate-limit call count for a given integration name.
   * Used for testing purposes.
   */
  getRateCount(name: string): number {
    return this.rateCounts.get(name) ?? 0;
  }

  /**
   * Clears the entire response cache. Used for testing purposes.
   */
  clearCache(): void {
    this.cache.clear();
  }
}
