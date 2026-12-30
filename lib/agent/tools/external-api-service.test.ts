import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { ExternalApiService, ExternalApiServiceContext } from "./external-api-service";
import { IExternalApiIntegration } from "@/lib/models/external-api-configuration";

describe("ExternalApiService", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let service: ExternalApiService;
  const context: ExternalApiServiceContext = {
    projectId: "proj-123",
    conversationId: "conv-456",
  };

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    service = new ExternalApiService(context);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function makeIntegration(
    overrides: Partial<IExternalApiIntegration> = {}
  ): IExternalApiIntegration {
    return {
      name: "check_shipping",
      description: "Check shipping status",
      endpointUrlTemplate: "https://api.shipping.com/track/{{trackingNumber}}",
      httpMethod: "GET",
      authMethod: "bearer",
      authCredentials: { token: "test-token-abc" },
      responseMappings: [
        { sourcePath: "data.status", alias: "status" },
        { sourcePath: "data.eta", alias: "eta" },
      ],
      rateLimit: 10,
      cacheTtl: 60,
      enabled: true,
      ...overrides,
    };
  }

  function mockResponse(
    status: number,
    body: Record<string, any> = {}
  ): Response {
    return {
      ok: status >= 200 && status < 300,
      status,
      json: () => Promise.resolve(body),
    } as unknown as Response;
  }

  describe("Authentication headers", () => {
    it("applies bearer token authentication", async () => {
      fetchMock.mockResolvedValueOnce(
        mockResponse(200, { data: { status: "delivered", eta: null } })
      );

      await service.execute(
        makeIntegration({
          authMethod: "bearer",
          authCredentials: { token: "my-bearer-token" },
        }),
        { trackingNumber: "ABC123" }
      );

      const [, options] = fetchMock.mock.calls[0];
      expect(options.headers["Authorization"]).toBe("Bearer my-bearer-token");
    });

    it("applies custom header authentication", async () => {
      fetchMock.mockResolvedValueOnce(
        mockResponse(200, { data: { status: "in_transit", eta: "2024-01-15" } })
      );

      await service.execute(
        makeIntegration({
          authMethod: "header",
          authCredentials: { headerName: "X-API-Key", headerValue: "key-999" },
        }),
        { trackingNumber: "XYZ" }
      );

      const [, options] = fetchMock.mock.calls[0];
      expect(options.headers["X-API-Key"]).toBe("key-999");
    });

    it("appends apiKey as query parameter when URL has no existing params", async () => {
      fetchMock.mockResolvedValueOnce(
        mockResponse(200, { data: { status: "shipped", eta: "tomorrow" } })
      );

      await service.execute(
        makeIntegration({
          authMethod: "apiKey",
          authCredentials: { paramName: "api_key", paramValue: "k123" },
        }),
        { trackingNumber: "TRACK1" }
      );

      const [url] = fetchMock.mock.calls[0];
      expect(url).toContain("?api_key=k123");
    });

    it("appends apiKey with & when URL already has query params", async () => {
      fetchMock.mockResolvedValueOnce(
        mockResponse(200, { data: { status: "shipped", eta: "tomorrow" } })
      );

      await service.execute(
        makeIntegration({
          endpointUrlTemplate:
            "https://api.shipping.com/track?id={{trackingNumber}}",
          authMethod: "apiKey",
          authCredentials: { paramName: "api_key", paramValue: "k123" },
        }),
        { trackingNumber: "TRACK1" }
      );

      const [url] = fetchMock.mock.calls[0];
      expect(url).toContain("&api_key=k123");
    });

    it("includes X-SyncAgent-ExternalApi header with integration name", async () => {
      fetchMock.mockResolvedValueOnce(
        mockResponse(200, { data: { status: "ok", eta: null } })
      );

      await service.execute(makeIntegration({ name: "my_api" }), {
        trackingNumber: "T1",
      });

      const [, options] = fetchMock.mock.calls[0];
      expect(options.headers["X-SyncAgent-ExternalApi"]).toBe("my_api");
    });
  });

  describe("HTTP method handling", () => {
    it("uses GET method for GET integrations", async () => {
      fetchMock.mockResolvedValueOnce(
        mockResponse(200, { data: { status: "delivered", eta: null } })
      );

      await service.execute(makeIntegration({ httpMethod: "GET" }), {
        trackingNumber: "T1",
      });

      const [, options] = fetchMock.mock.calls[0];
      expect(options.method).toBe("GET");
    });

    it("uses POST method with Content-Type and body for POST integrations", async () => {
      fetchMock.mockResolvedValueOnce(
        mockResponse(200, { result: { id: "123" } })
      );

      const integration = makeIntegration({
        httpMethod: "POST",
        endpointUrlTemplate: "https://api.example.com/orders",
        requestTemplate: '{"orderId": "{{orderId}}"}',
        responseMappings: [{ sourcePath: "result.id", alias: "id" }],
      });

      await service.execute(integration, { orderId: "ORD-55" });

      const [, options] = fetchMock.mock.calls[0];
      expect(options.method).toBe("POST");
      expect(options.headers["Content-Type"]).toBe("application/json");
      expect(options.body).toBe('{"orderId": "ORD-55"}');
    });

    it("URL-encodes placeholder values for GET requests", async () => {
      fetchMock.mockResolvedValueOnce(
        mockResponse(200, { data: { status: "ok", eta: null } })
      );

      await service.execute(makeIntegration(), {
        trackingNumber: "hello world&foo=bar",
      });

      const [url] = fetchMock.mock.calls[0];
      expect(url).toContain("hello%20world%26foo%3Dbar");
      expect(url).not.toContain("hello world");
    });

    it("does not URL-encode placeholder values for POST requests", async () => {
      fetchMock.mockResolvedValueOnce(
        mockResponse(200, { result: { ok: true } })
      );

      const integration = makeIntegration({
        httpMethod: "POST",
        endpointUrlTemplate: "https://api.example.com/search",
        requestTemplate: '{"query": "{{query}}"}',
        responseMappings: [{ sourcePath: "result.ok", alias: "ok" }],
      });

      await service.execute(integration, { query: "hello world&foo=bar" });

      const [, options] = fetchMock.mock.calls[0];
      expect(options.body).toBe('{"query": "hello world&foo=bar"}');
    });
  });

  describe("Response mapping", () => {
    it("extracts fields using dot-notation paths", async () => {
      fetchMock.mockResolvedValueOnce(
        mockResponse(200, {
          data: { shipment: { status: "delivered", eta: "2024-03-01" } },
        })
      );

      const result = await service.execute(
        makeIntegration({
          responseMappings: [
            { sourcePath: "data.shipment.status", alias: "status" },
            { sourcePath: "data.shipment.eta", alias: "arrival" },
          ],
        }),
        { trackingNumber: "T1" }
      );

      expect(result.success).toBe(true);
      expect(result.data).toEqual({ status: "delivered", arrival: "2024-03-01" });
    });

    it("returns null for missing paths", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(200, { data: {} }));

      const result = await service.execute(
        makeIntegration({
          responseMappings: [{ sourcePath: "data.nonexistent", alias: "val" }],
        }),
        { trackingNumber: "T1" }
      );

      expect(result.success).toBe(true);
      expect(result.data).toEqual({ val: null });
    });
  });

  describe("Error handling", () => {
    it("returns generic error on non-2xx response without leaking URL", async () => {
      fetchMock.mockResolvedValueOnce(
        mockResponse(500, { error: "Internal Server Error", details: "DB down" })
      );

      const result = await service.execute(makeIntegration(), {
        trackingNumber: "T1",
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe(
        "The information could not be retrieved. Please try again later."
      );
      expect(result.error).not.toContain("api.shipping.com");
      expect(result.error).not.toContain("500");
      expect(result.error).not.toContain("DB down");
    });

    it("returns generic error on network failure without leaking details", async () => {
      fetchMock.mockRejectedValueOnce(new Error("ECONNREFUSED"));

      const result = await service.execute(makeIntegration(), {
        trackingNumber: "T1",
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe(
        "The information could not be retrieved. Please try again later."
      );
      expect(result.error).not.toContain("ECONNREFUSED");
    });

    it("returns error for missing placeholders", async () => {
      const result = await service.execute(makeIntegration(), {});

      expect(result.success).toBe(false);
      expect(result.error).toContain("Missing required parameter");
      expect(result.error).toContain("trackingNumber");
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("does not leak credentials in error messages", async () => {
      fetchMock.mockResolvedValueOnce(mockResponse(403));

      const result = await service.execute(
        makeIntegration({
          authCredentials: { token: "super-secret-token-xyz" },
        }),
        { trackingNumber: "T1" }
      );

      expect(result.success).toBe(false);
      expect(result.error).not.toContain("super-secret-token-xyz");
    });
  });

  describe("Rate limiting", () => {
    it("allows calls up to the rate limit", async () => {
      const integration = makeIntegration({ rateLimit: 3, cacheTtl: 0 });

      for (let i = 0; i < 3; i++) {
        fetchMock.mockResolvedValueOnce(
          mockResponse(200, { data: { status: "ok", eta: null } })
        );
      }

      for (let i = 0; i < 3; i++) {
        const result = await service.execute(integration, {
          trackingNumber: `T${i}`,
        });
        expect(result.success).toBe(true);
      }

      expect(service.getRateCount("check_shipping")).toBe(3);
    });

    it("rejects calls that exceed the rate limit", async () => {
      const integration = makeIntegration({ rateLimit: 2, cacheTtl: 0 });

      fetchMock.mockResolvedValue(
        mockResponse(200, { data: { status: "ok", eta: null } })
      );

      await service.execute(integration, { trackingNumber: "T1" });
      await service.execute(integration, { trackingNumber: "T2" });

      const result = await service.execute(integration, {
        trackingNumber: "T3",
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain("usage limit");
    });

    it("does not enforce rate limit when rateLimit is 0", async () => {
      const integration = makeIntegration({ rateLimit: 0, cacheTtl: 0 });

      fetchMock.mockResolvedValue(
        mockResponse(200, { data: { status: "ok", eta: null } })
      );

      for (let i = 0; i < 20; i++) {
        const result = await service.execute(integration, {
          trackingNumber: `T${i}`,
        });
        expect(result.success).toBe(true);
      }
    });

    it("getRateCount returns 0 for unknown integrations", () => {
      expect(service.getRateCount("nonexistent")).toBe(0);
    });
  });

  describe("Caching", () => {
    it("returns cached result for identical params within TTL", async () => {
      const integration = makeIntegration({ cacheTtl: 60 });

      fetchMock.mockResolvedValueOnce(
        mockResponse(200, { data: { status: "delivered", eta: null } })
      );

      const result1 = await service.execute(integration, {
        trackingNumber: "T1",
      });
      const result2 = await service.execute(integration, {
        trackingNumber: "T1",
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(result1.success).toBe(true);
      expect(result2.success).toBe(true);
      expect(result2.cached).toBe(true);
      expect(result2.data).toEqual(result1.data);
    });

    it("does not increment rate counter on cache hit", async () => {
      const integration = makeIntegration({ cacheTtl: 60 });

      fetchMock.mockResolvedValueOnce(
        mockResponse(200, { data: { status: "ok", eta: null } })
      );

      await service.execute(integration, { trackingNumber: "T1" });
      await service.execute(integration, { trackingNumber: "T1" });
      await service.execute(integration, { trackingNumber: "T1" });

      expect(service.getRateCount("check_shipping")).toBe(1);
    });

    it("makes a new request when cache has expired", async () => {
      vi.useFakeTimers();

      const integration = makeIntegration({ cacheTtl: 5 });

      fetchMock
        .mockResolvedValueOnce(
          mockResponse(200, { data: { status: "in_transit", eta: "soon" } })
        )
        .mockResolvedValueOnce(
          mockResponse(200, { data: { status: "delivered", eta: null } })
        );

      await service.execute(integration, { trackingNumber: "T1" });

      // Advance time past TTL
      vi.advanceTimersByTime(6000);

      const result2 = await service.execute(integration, {
        trackingNumber: "T1",
      });

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(result2.data).toEqual({ status: "delivered", eta: null });

      vi.useRealTimers();
    });

    it("does not cache when cacheTtl is 0", async () => {
      const integration = makeIntegration({ cacheTtl: 0 });

      fetchMock.mockResolvedValue(
        mockResponse(200, { data: { status: "ok", eta: null } })
      );

      await service.execute(integration, { trackingNumber: "T1" });
      await service.execute(integration, { trackingNumber: "T1" });

      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("uses different cache keys for different params", async () => {
      const integration = makeIntegration({ cacheTtl: 60 });

      fetchMock
        .mockResolvedValueOnce(
          mockResponse(200, { data: { status: "shipped", eta: "Jan" } })
        )
        .mockResolvedValueOnce(
          mockResponse(200, { data: { status: "delivered", eta: "Feb" } })
        );

      const result1 = await service.execute(integration, {
        trackingNumber: "T1",
      });
      const result2 = await service.execute(integration, {
        trackingNumber: "T2",
      });

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(result1.data).toEqual({ status: "shipped", eta: "Jan" });
      expect(result2.data).toEqual({ status: "delivered", eta: "Feb" });
    });

    it("clearCache removes all cached entries", async () => {
      const integration = makeIntegration({ cacheTtl: 60 });

      fetchMock.mockResolvedValue(
        mockResponse(200, { data: { status: "ok", eta: null } })
      );

      await service.execute(integration, { trackingNumber: "T1" });
      service.clearCache();
      await service.execute(integration, { trackingNumber: "T1" });

      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  describe("Timeout", () => {
    it("passes an AbortSignal for 10-second timeout", async () => {
      fetchMock.mockResolvedValueOnce(
        mockResponse(200, { data: { status: "ok", eta: null } })
      );

      await service.execute(makeIntegration(), { trackingNumber: "T1" });

      const [, options] = fetchMock.mock.calls[0];
      expect(options.signal).toBeDefined();
    });
  });

  describe("POST requests with URL and body placeholders", () => {
    it("extracts placeholders from both URL and requestTemplate for POST", async () => {
      fetchMock.mockResolvedValueOnce(
        mockResponse(200, { result: { confirmed: true } })
      );

      const integration = makeIntegration({
        httpMethod: "POST",
        endpointUrlTemplate: "https://api.example.com/orders/{{orderId}}",
        requestTemplate: '{"quantity": "{{qty}}", "note": "{{note}}"}',
        responseMappings: [
          { sourcePath: "result.confirmed", alias: "confirmed" },
        ],
      });

      // Missing params should be detected from both templates
      const result = await service.execute(integration, { orderId: "O1" });

      expect(result.success).toBe(false);
      expect(result.error).toContain("qty");
      expect(result.error).toContain("note");
    });

    it("succeeds when all placeholders from URL and body are provided", async () => {
      fetchMock.mockResolvedValueOnce(
        mockResponse(200, { result: { confirmed: true } })
      );

      const integration = makeIntegration({
        httpMethod: "POST",
        endpointUrlTemplate: "https://api.example.com/orders/{{orderId}}",
        requestTemplate: '{"quantity": "{{qty}}"}',
        responseMappings: [
          { sourcePath: "result.confirmed", alias: "confirmed" },
        ],
      });

      const result = await service.execute(integration, {
        orderId: "O1",
        qty: "5",
      });

      expect(result.success).toBe(true);
      expect(result.data).toEqual({ confirmed: true });
    });
  });
});
