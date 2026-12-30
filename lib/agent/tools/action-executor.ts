import { safeFetch } from "@/lib/net/safe-fetch";
import crypto from "crypto";
import { ActionToolType, AuthMethod } from "@/lib/models/action-configuration";

export interface ActionRequest {
  toolType: ActionToolType;
  endpointUrl: string;
  authMethod: AuthMethod;
  authCredentials: {
    headerName?: string;
    headerValue?: string;
    token?: string;
    secret?: string;
  };
  body: Record<string, any>;
  projectId: string;
  conversationId: string;
}

export interface ActionResult {
  success: boolean;
  data?: Record<string, any>;
  error?: string;
}

/**
 * Computes an HMAC-SHA256 signature for webhook payload verification.
 */
export function computeHmacSignature(secret: string, body: string): string {
  return crypto.createHmac("sha256", secret).update(body).digest("hex");
}

/**
 * Executes an action tool HTTP request to the configured integration endpoint.
 *
 * - Applies authentication headers based on authMethod (bearer or custom header)
 * - Includes X-SyncAgent-Action header, projectId, and conversationId in all requests
 * - Sets a 10-second timeout via AbortSignal.timeout(10_000)
 * - For trigger_webhook: computes HMAC-SHA256 signature and adds X-SyncAgent-Signature header
 * - For trigger_webhook: retries up to 2 additional times on failure (exponential backoff: 1s, 4s)
 * - Returns generic error messages on failure without exposing endpoint details
 */
export async function executeAction(request: ActionRequest): Promise<ActionResult> {
  // Build headers
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-SyncAgent-Action": request.toolType,
  };

  // Apply authentication
  if (request.authMethod === "bearer" && request.authCredentials.token) {
    headers["Authorization"] = `Bearer ${request.authCredentials.token}`;
  } else if (request.authMethod === "header" && request.authCredentials.headerName) {
    headers[request.authCredentials.headerName] = request.authCredentials.headerValue || "";
  }

  // Build payload with projectId and conversationId
  const payload = {
    ...request.body,
    projectId: request.projectId,
    conversationId: request.conversationId,
  };
  const bodyStr = JSON.stringify(payload);

  // HMAC signature for webhooks
  if (request.toolType === "trigger_webhook" && request.authCredentials.secret) {
    headers["X-SyncAgent-Signature"] = computeHmacSignature(request.authCredentials.secret, bodyStr);
  }

  // Retry logic: trigger_webhook gets 3 attempts, others get 1
  const maxAttempts = request.toolType === "trigger_webhook" ? 3 : 1;
  const backoffMs = [0, 1000, 4000];

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (attempt > 0) {
      await sleep(backoffMs[attempt]);
    }

    try {
      const response = await safeFetch(request.endpointUrl, {
        method: "POST",
        headers,
        body: bodyStr,
        signal: AbortSignal.timeout(10_000),
      });

      if (response.ok) {
        const data = await response.json().catch(() => ({}));
        return { success: true, data };
      }

      // Non-2xx: retry for webhooks, fail immediately for others
      if (attempt === maxAttempts - 1) {
        return { success: false, error: "The action could not be completed. Please try again later." };
      }
    } catch (err: any) {
      // Network error or timeout: retry for webhooks, fail immediately for others
      if (attempt === maxAttempts - 1) {
        return { success: false, error: "The action could not be completed. Please try again later." };
      }
    }
  }

  return { success: false, error: "The action could not be completed. Please try again later." };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
