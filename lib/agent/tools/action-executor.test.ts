import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import crypto from "crypto";
import {
  executeAction,
  computeHmacSignature,
  ActionRequest,
  ActionResult,
} from "./action-executor";

describe("action-executor", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function makeRequest(overrides: Partial<ActionRequest> = {}): ActionRequest {
    return {
      toolType: "send_email",
      endpointUrl: "https://api.example.com/actions",
      authMethod: "bearer",
      authCredentials: { token: "test-token-123" },
      body: { recipient: "user@example.com", subject: "Hello" },
      projectId: "proj-abc",
      conversationId: "conv-xyz",
      ...overrides,
    };
  }

  function mockResponse(status: number, body: Record<string, any> = {}): Response {
    return {
      ok: status >= 200 && status < 300,
      status,
      json: () => Promise.resolve(body),
    } as unknown as Response;
  }

  describe("computeHmacSignature", () => {
    it("computes a valid HMAC-SHA256 hex signature", () => {
      const secret = "my-secret";
      const body = '{"event":"test"}';
      const expected = crypto.createHmac("sha256", secret).update(body).digest("hex");

      expect(computeHmacSignature(secret, body)).toBe(expected);
    });

    it("produces different signatures for different secrets", () => {
      const body = '{"event":"test"}';
      const sig1 = computeHmacSignature("secret-1", body);
      const sig2 = computeHmacSignature("secret-2", body);

      expect(sig1).not.toBe(sig2);
    });

    it("produces different signatures for different bodies", () => {
      const secret = "my-secret";
      const sig1 = computeHmacSignature(secret, '{"a":1}');
      const sig2 = computeHmacSignature(secret, '{"b":2}');

      expect(sig1).not.toBe(sig2);
    });
  });

  describe("executeAction - headers and authentication", () => {
    it("includes X-SyncAgent-Action header with the tool type", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(200, { id: "1" }));

      await executeAction(makeRequest({ toolType: "create_ticket" }));

      const [, options] = fetchMock.mock.calls[0];
      const headers = options.headers;
      expect(headers["X-SyncAgent-Action"]).toBe("create_ticket");
    });

    it("applies bearer token authentication", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(200, {}));

      await executeAction(makeRequest({
        authMethod: "bearer",
        authCredentials: { token: "my-bearer-token" },
      }));

      const [, options] = fetchMock.mock.calls[0];
      expect(options.headers["Authorization"]).toBe("Bearer my-bearer-token");
    });

    it("applies custom header authentication", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(200, {}));

      await executeAction(makeRequest({
        authMethod: "header",
        authCredentials: { headerName: "X-API-Key", headerValue: "key-123" },
      }));

      const [, options] = fetchMock.mock.calls[0];
      expect(options.headers["X-API-Key"]).toBe("key-123");
    });

    it("sets empty string for custom header value when headerValue is undefined", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(200, {}));

      await executeAction(makeRequest({
        authMethod: "header",
        authCredentials: { headerName: "X-API-Key" },
      }));

      const [, options] = fetchMock.mock.calls[0];
      expect(options.headers["X-API-Key"]).toBe("");
    });
  });

  describe("executeAction - request body", () => {
    it("includes projectId and conversationId in the payload", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(200, {}));

      await executeAction(makeRequest({
        body: { subject: "Test" },
        projectId: "proj-123",
        conversationId: "conv-456",
      }));

      const [, options] = fetchMock.mock.calls[0];
      const sentBody = JSON.parse(options.body);
      expect(sentBody.projectId).toBe("proj-123");
      expect(sentBody.conversationId).toBe("conv-456");
      expect(sentBody.subject).toBe("Test");
    });

    it("sends as HTTP POST", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(200, {}));

      await executeAction(makeRequest());

      const [, options] = fetchMock.mock.calls[0];
      expect(options.method).toBe("POST");
    });

    it("sets Content-Type to application/json", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(200, {}));

      await executeAction(makeRequest());

      const [, options] = fetchMock.mock.calls[0];
      expect(options.headers["Content-Type"]).toBe("application/json");
    });
  });

  describe("executeAction - timeout", () => {
    it("passes an AbortSignal for timeout", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(200, {}));

      await executeAction(makeRequest());

      const [, options] = fetchMock.mock.calls[0];
      expect(options.signal).toBeDefined();
    });
  });

  describe("executeAction - webhook HMAC signature", () => {
    it("adds X-SyncAgent-Signature header for trigger_webhook with secret", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(200, {}));

      const request = makeRequest({
        toolType: "trigger_webhook",
        authCredentials: { secret: "webhook-secret", token: "tok" },
        body: { eventName: "order.created" },
      });

      await executeAction(request);

      const [, options] = fetchMock.mock.calls[0];
      const sentBody = options.body;
      const expectedSig = computeHmacSignature("webhook-secret", sentBody);
      expect(options.headers["X-SyncAgent-Signature"]).toBe(expectedSig);
    });

    it("does not add X-SyncAgent-Signature for non-webhook tools", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(200, {}));

      await executeAction(makeRequest({
        toolType: "send_email",
        authCredentials: { secret: "some-secret", token: "tok" },
      }));

      const [, options] = fetchMock.mock.calls[0];
      expect(options.headers["X-SyncAgent-Signature"]).toBeUndefined();
    });

    it("does not add X-SyncAgent-Signature for trigger_webhook without secret", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(200, {}));

      await executeAction(makeRequest({
        toolType: "trigger_webhook",
        authCredentials: { token: "tok" },
      }));

      const [, options] = fetchMock.mock.calls[0];
      expect(options.headers["X-SyncAgent-Signature"]).toBeUndefined();
    });
  });

  describe("executeAction - success response", () => {
    it("returns success with parsed JSON data on 200", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(200, { ticketId: "T-123" }));

      const result = await executeAction(makeRequest());

      expect(result.success).toBe(true);
      expect(result.data).toEqual({ ticketId: "T-123" });
    });

    it("returns success with empty object if response body is not valid JSON", async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.reject(new Error("not json")),
      } as unknown as Response);

      const result = await executeAction(makeRequest());

      expect(result.success).toBe(true);
      expect(result.data).toEqual({});
    });
  });

  describe("executeAction - error handling", () => {
    it("returns generic error on non-2xx response for non-webhook tools", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(500, { detail: "Internal error" }));

      const result = await executeAction(makeRequest({ toolType: "send_email" }));

      expect(result.success).toBe(false);
      expect(result.error).toBe("The action could not be completed. Please try again later.");
    });

    it("returns generic error on network error for non-webhook tools", async () => {
      fetchMock.mockRejectedValueOnce(new Error("ECONNREFUSED"));

      const result = await executeAction(makeRequest({ toolType: "create_ticket" }));

      expect(result.success).toBe(false);
      expect(result.error).toBe("The action could not be completed. Please try again later.");
    });

    it("error message does not contain endpoint URL", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(403));

      const result = await executeAction(makeRequest({
        endpointUrl: "https://secret-api.internal.com/webhook",
      }));

      expect(result.error).not.toContain("secret-api.internal.com");
      expect(result.error).not.toContain("https://");
    });

    it("error message does not contain status codes", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(503));

      const result = await executeAction(makeRequest());

      expect(result.error).not.toContain("503");
    });
  });

  describe("executeAction - webhook retry logic (Task 4.2)", () => {
    it("retries trigger_webhook up to 3 total attempts on non-2xx", async () => {
      fetchMock
        .mockResolvedValueOnce(mockResponse(500))
        .mockResolvedValueOnce(mockResponse(502))
        .mockResolvedValueOnce(mockResponse(503));

      vi.useFakeTimers();
      const resultPromise = executeAction(makeRequest({ toolType: "trigger_webhook" }));

      // First attempt is immediate
      await vi.advanceTimersByTimeAsync(0);
      // Second attempt after 1s backoff
      await vi.advanceTimersByTimeAsync(1000);
      // Third attempt after 4s backoff
      await vi.advanceTimersByTimeAsync(4000);

      const result = await resultPromise;

      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(result.success).toBe(false);
      vi.useRealTimers();
    });

    it("retries trigger_webhook on network errors", async () => {
      fetchMock
        .mockRejectedValueOnce(new Error("timeout"))
        .mockRejectedValueOnce(new Error("network error"))
        .mockRejectedValueOnce(new Error("ECONNRESET"));

      vi.useFakeTimers();
      const resultPromise = executeAction(makeRequest({ toolType: "trigger_webhook" }));

      await vi.advanceTimersByTimeAsync(0);
      await vi.advanceTimersByTimeAsync(1000);
      await vi.advanceTimersByTimeAsync(4000);

      const result = await resultPromise;

      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(result.success).toBe(false);
      vi.useRealTimers();
    });

    it("succeeds on second attempt for trigger_webhook", async () => {
      fetchMock
        .mockResolvedValueOnce(mockResponse(500))
        .mockResolvedValueOnce(mockResponse(200, { ok: true }));

      vi.useFakeTimers();
      const resultPromise = executeAction(makeRequest({ toolType: "trigger_webhook" }));

      await vi.advanceTimersByTimeAsync(0);
      await vi.advanceTimersByTimeAsync(1000);

      const result = await resultPromise;

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(result.success).toBe(true);
      expect(result.data).toEqual({ ok: true });
      vi.useRealTimers();
    });

    it("does NOT retry non-webhook tools on failure", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(500));

      const result = await executeAction(makeRequest({ toolType: "send_email" }));

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(result.success).toBe(false);
    });

    it("does NOT retry create_ticket on failure", async () => {
      fetchMock.mockRejectedValueOnce(new Error("network error"));

      const result = await executeAction(makeRequest({ toolType: "create_ticket" }));

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(result.success).toBe(false);
    });

    it("does NOT retry schedule_callback on failure", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(503));

      const result = await executeAction(makeRequest({ toolType: "schedule_callback" }));

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(result.success).toBe(false);
    });
  });
});

import * as fc from "fast-check";
import { ActionToolType } from "@/lib/models/action-configuration";

describe("Property 8: HMAC Signature Correctness", () => {
  /**
   * **Validates: Requirements 4.2**
   *
   * For any request body string and any secret string, the HMAC-SHA256 signature
   * computed by computeHmacSignature(secret, body) SHALL equal
   * crypto.createHmac("sha256", secret).update(body).digest("hex").
   */
  it("computed signature matches crypto.createHmac for arbitrary inputs", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1 }),
        fc.string({ minLength: 1 }),
        (body, secret) => {
          const result = computeHmacSignature(secret, body);
          const expected = crypto
            .createHmac("sha256", secret)
            .update(body)
            .digest("hex");
          return result === expected;
        }
      ),
      { numRuns: 200 }
    );
  });

  it("signature is always a 64-character hex string", () => {
    fc.assert(
      fc.property(
        fc.string(),
        fc.string(),
        (body, secret) => {
          const sig = computeHmacSignature(secret, body);
          return sig.length === 64 && /^[0-9a-f]{64}$/.test(sig);
        }
      ),
      { numRuns: 200 }
    );
  });
});

describe("Property 9: Webhook Retry Behavior", () => {
  /**
   * **Validates: Requirements 4.5, 8.4**
   *
   * For any trigger_webhook execution where the integration endpoint fails,
   * the executor SHALL make exactly 3 total attempts.
   * For any other action tool type, the executor SHALL make exactly 1 attempt.
   */
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const nonWebhookTools: ActionToolType[] = ["send_email", "create_ticket", "schedule_callback"];

  it("trigger_webhook makes exactly 3 attempts when fetch always fails", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          body: fc.dictionary(fc.string({ minLength: 1, maxLength: 10 }), fc.string({ maxLength: 20 })),
          projectId: fc.string({ minLength: 1, maxLength: 20 }),
          conversationId: fc.string({ minLength: 1, maxLength: 20 }),
        }),
        async ({ body, projectId, conversationId }) => {
          fetchMock.mockReset();
          fetchMock.mockRejectedValue(new Error("network error"));

          const request: ActionRequest = {
            toolType: "trigger_webhook",
            endpointUrl: "https://hooks.example.com/wh",
            authMethod: "bearer",
            authCredentials: { token: "tok" },
            body,
            projectId,
            conversationId,
          };

          const resultPromise = executeAction(request);
          await vi.advanceTimersByTimeAsync(0);
          await vi.advanceTimersByTimeAsync(1000);
          await vi.advanceTimersByTimeAsync(4000);
          const result = await resultPromise;

          expect(fetchMock).toHaveBeenCalledTimes(3);
          expect(result.success).toBe(false);
        }
      ),
      { numRuns: 20 }
    );
  });

  it("non-webhook tools make exactly 1 attempt when fetch always fails", async () => {
    for (const toolType of nonWebhookTools) {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            body: fc.dictionary(fc.string({ minLength: 1, maxLength: 10 }), fc.string({ maxLength: 20 })),
            projectId: fc.string({ minLength: 1, maxLength: 20 }),
            conversationId: fc.string({ minLength: 1, maxLength: 20 }),
          }),
          async ({ body, projectId, conversationId }) => {
            fetchMock.mockReset();
            fetchMock.mockRejectedValue(new Error("network error"));

            const request: ActionRequest = {
              toolType,
              endpointUrl: "https://api.example.com/action",
              authMethod: "bearer",
              authCredentials: { token: "tok" },
              body,
              projectId,
              conversationId,
            };

            const result = await executeAction(request);

            expect(fetchMock).toHaveBeenCalledTimes(1);
            expect(result.success).toBe(false);
          }
        ),
        { numRuns: 20 }
      );
    }
  });
});

describe("Property 10: Error Sanitization", () => {
  /**
   * **Validates: Requirements 3.6, 5.5, 6.5**
   *
   * For any action tool execution that results in a non-2xx HTTP response or network error,
   * the returned error message SHALL NOT contain the integration endpoint URL, HTTP status codes,
   * response body content, or any authentication credentials.
   */
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const nonWebhookTools: ActionToolType[] = ["send_email", "create_ticket", "schedule_callback"];

  // Use a custom arbitrary that generates strings unlikely to be substrings of the generic error message
  const credentialArb = fc.stringMatching(/^[A-Z][a-z0-9]{7,20}$/);
  const responseBodyArb = fc.stringMatching(/^[A-Z][a-z0-9_]{5,50}$/);

  it("error response never contains endpoint URL, status code, response body, or credentials (non-webhook)", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...nonWebhookTools),
        fc.domain(),
        fc.integer({ min: 400, max: 599 }),
        responseBodyArb,
        credentialArb,
        async (toolType, domain, statusCode, responseBody, token) => {
          const endpointUrl = `https://${domain}/webhook`;
          fetchMock.mockReset();

          fetchMock.mockResolvedValue({
            ok: false,
            status: statusCode,
            json: () => Promise.resolve({ error: responseBody }),
          } as unknown as Response);

          const request: ActionRequest = {
            toolType,
            endpointUrl,
            authMethod: "bearer",
            authCredentials: { token, secret: "xK9mSecret42" },
            body: { test: "data" },
            projectId: "proj-1",
            conversationId: "conv-1",
          };

          const result = await executeAction(request);
          const error = result.error || "";

          expect(result.success).toBe(false);
          expect(error).not.toContain(endpointUrl);
          expect(error).not.toContain(domain);
          expect(error).not.toContain(String(statusCode));
          expect(error).not.toContain(responseBody);
          expect(error).not.toContain(token);
          expect(error).not.toContain("xK9mSecret42");
        }
      ),
      { numRuns: 30 }
    );
  });

  it("error response never contains endpoint URL, status code, or credentials (trigger_webhook)", async () => {
    vi.useFakeTimers();

    await fc.assert(
      fc.asyncProperty(
        fc.domain(),
        fc.integer({ min: 400, max: 599 }),
        responseBodyArb,
        credentialArb,
        async (domain, statusCode, responseBody, token) => {
          const endpointUrl = `https://${domain}/webhook`;
          fetchMock.mockReset();

          fetchMock.mockResolvedValue({
            ok: false,
            status: statusCode,
            json: () => Promise.resolve({ error: responseBody }),
          } as unknown as Response);

          const request: ActionRequest = {
            toolType: "trigger_webhook",
            endpointUrl,
            authMethod: "bearer",
            authCredentials: { token, secret: "whSecret99x" },
            body: { test: "data" },
            projectId: "proj-1",
            conversationId: "conv-1",
          };

          const resultPromise = executeAction(request);
          await vi.advanceTimersByTimeAsync(0);
          await vi.advanceTimersByTimeAsync(1000);
          await vi.advanceTimersByTimeAsync(4000);
          const result = await resultPromise;

          const error = result.error || "";

          expect(result.success).toBe(false);
          expect(error).not.toContain(endpointUrl);
          expect(error).not.toContain(domain);
          expect(error).not.toContain(String(statusCode));
          expect(error).not.toContain(responseBody);
          expect(error).not.toContain(token);
          expect(error).not.toContain("whSecret99x");
        }
      ),
      { numRuns: 20 }
    );
  });

  it("error response never contains credentials on network error", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...nonWebhookTools),
        fc.domain(),
        credentialArb,
        async (toolType, domain, headerValue) => {
          const endpointUrl = `https://${domain}/action`;
          fetchMock.mockReset();
          fetchMock.mockRejectedValue(new Error("ECONNREFUSED"));

          const request: ActionRequest = {
            toolType,
            endpointUrl,
            authMethod: "header",
            authCredentials: { headerName: "X-API-Key", headerValue },
            body: { action: "test" },
            projectId: "proj-2",
            conversationId: "conv-2",
          };

          const result = await executeAction(request);
          const error = result.error || "";

          expect(result.success).toBe(false);
          expect(error).not.toContain(endpointUrl);
          expect(error).not.toContain(domain);
          expect(error).not.toContain(headerValue);
          expect(error).not.toContain("ECONNREFUSED");
        }
      ),
      { numRuns: 30 }
    );
  });
});

describe("Property 12: Request Construction Includes Required Headers and Identifiers", () => {
  /**
   * **Validates: Requirements 5.3, 6.3, 8.2, 8.6, 9.4**
   *
   * For any action tool execution that passes guardrails, the outbound HTTP request SHALL include:
   * (a) the X-SyncAgent-Action header set to the tool type,
   * (b) the configured authentication header, and
   * (c) the projectId and conversationId in the request body.
   */
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const toolTypes: ActionToolType[] = ["send_email", "trigger_webhook", "create_ticket", "schedule_callback"];

  it("all requests include X-SyncAgent-Action header with correct tool type", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...toolTypes),
        fc.string({ minLength: 1, maxLength: 30 }),
        fc.string({ minLength: 1, maxLength: 30 }),
        async (toolType, projectId, conversationId) => {
          fetchMock.mockReset();
          fetchMock.mockResolvedValue({
            ok: true,
            status: 200,
            json: () => Promise.resolve({}),
          } as unknown as Response);

          const request: ActionRequest = {
            toolType,
            endpointUrl: "https://api.example.com/endpoint",
            authMethod: "bearer",
            authCredentials: { token: "test-token" },
            body: { key: "value" },
            projectId,
            conversationId,
          };

          await executeAction(request);

          const [, options] = fetchMock.mock.calls[0];
          const headers = options.headers;
          const sentBody = JSON.parse(options.body);

          expect(headers["X-SyncAgent-Action"]).toBe(toolType);
          expect(sentBody.projectId).toBe(projectId);
          expect(sentBody.conversationId).toBe(conversationId);
        }
      ),
      { numRuns: 50 }
    );
  });

  it("bearer token authentication is included in request headers", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...toolTypes),
        fc.string({ minLength: 1, maxLength: 50 }),
        async (toolType, token) => {
          fetchMock.mockReset();
          fetchMock.mockResolvedValue({
            ok: true,
            status: 200,
            json: () => Promise.resolve({}),
          } as unknown as Response);

          const request: ActionRequest = {
            toolType,
            endpointUrl: "https://api.example.com/endpoint",
            authMethod: "bearer",
            authCredentials: { token },
            body: {},
            projectId: "proj-1",
            conversationId: "conv-1",
          };

          await executeAction(request);

          const [, options] = fetchMock.mock.calls[0];
          expect(options.headers["Authorization"]).toBe(`Bearer ${token}`);
        }
      ),
      { numRuns: 50 }
    );
  });

  it("custom header authentication is included in request headers", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...toolTypes),
        fc.stringMatching(/^X-[A-Za-z0-9-]{1,28}$/),
        fc.string({ minLength: 1, maxLength: 50 }),
        async (toolType, headerName, headerValue) => {
          fetchMock.mockReset();
          fetchMock.mockResolvedValue({
            ok: true,
            status: 200,
            json: () => Promise.resolve({}),
          } as unknown as Response);

          const request: ActionRequest = {
            toolType,
            endpointUrl: "https://api.example.com/endpoint",
            authMethod: "header",
            authCredentials: { headerName, headerValue },
            body: {},
            projectId: "proj-1",
            conversationId: "conv-1",
          };

          await executeAction(request);

          const [, options] = fetchMock.mock.calls[0];
          expect(options.headers[headerName]).toBe(headerValue);
        }
      ),
      { numRuns: 50 }
    );
  });
});
