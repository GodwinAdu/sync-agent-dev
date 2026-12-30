import { describe, it, expect, vi, beforeEach } from "vitest";
import { createExternalApiTools } from "@/lib/agent/tools/external-api";

// Mock the ExternalApiConfiguration model
vi.mock("@/lib/models/external-api-configuration", () => {
  const mockFindOne = vi.fn();
  return {
    default: {
      findOne: mockFindOne,
    },
    // Re-export types won't be needed since we use inline data
  };
});

// Mock the ExternalApiService
vi.mock("@/lib/agent/tools/external-api-service", () => {
  const mockExecute = vi.fn().mockResolvedValue({ success: true, data: { status: "delivered" } });
  return {
    ExternalApiService: class MockExternalApiService {
      execute = mockExecute;
      constructor() {}
    },
  };
});

import ExternalApiConfiguration from "@/lib/models/external-api-configuration";

const mockFindOne = ExternalApiConfiguration.findOne as ReturnType<typeof vi.fn>;

describe("createExternalApiTools", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns empty object when no configuration exists", async () => {
    mockFindOne.mockReturnValue({ lean: () => Promise.resolve(null) });

    const tools = await createExternalApiTools({
      projectId: "project-1",
      conversationId: "conv-1",
    });

    expect(tools).toEqual({});
  });

  it("returns empty object when config has no integrations", async () => {
    mockFindOne.mockReturnValue({
      lean: () => Promise.resolve({ integrations: [] }),
    });

    const tools = await createExternalApiTools({
      projectId: "project-1",
      conversationId: "conv-1",
    });

    expect(tools).toEqual({});
  });

  it("returns empty object when all integrations are disabled", async () => {
    mockFindOne.mockReturnValue({
      lean: () =>
        Promise.resolve({
          integrations: [
            {
              name: "check_shipping",
              description: "Check shipping status",
              endpointUrlTemplate: "https://api.example.com/track/{{trackingNumber}}",
              httpMethod: "GET",
              authMethod: "bearer",
              authCredentials: { token: "abc123" },
              responseMappings: [],
              rateLimit: 10,
              cacheTtl: 60,
              enabled: false,
            },
          ],
        }),
    });

    const tools = await createExternalApiTools({
      projectId: "project-1",
      conversationId: "conv-1",
    });

    expect(tools).toEqual({});
  });

  it("creates tools only for enabled integrations", async () => {
    mockFindOne.mockReturnValue({
      lean: () =>
        Promise.resolve({
          integrations: [
            {
              name: "check_shipping",
              description: "Check shipping status",
              endpointUrlTemplate: "https://api.example.com/track/{{trackingNumber}}",
              httpMethod: "GET",
              authMethod: "bearer",
              authCredentials: { token: "abc123" },
              responseMappings: [{ sourcePath: "data.status", alias: "status" }],
              rateLimit: 10,
              cacheTtl: 60,
              enabled: true,
            },
            {
              name: "disabled_tool",
              description: "Disabled tool",
              endpointUrlTemplate: "https://api.example.com/disabled",
              httpMethod: "GET",
              authMethod: "bearer",
              authCredentials: { token: "xyz" },
              responseMappings: [],
              rateLimit: 10,
              cacheTtl: 60,
              enabled: false,
            },
          ],
        }),
    });

    const tools = await createExternalApiTools({
      projectId: "project-1",
      conversationId: "conv-1",
    });

    expect(Object.keys(tools)).toEqual(["check_shipping"]);
    expect(tools.check_shipping).toBeDefined();
    expect(tools.disabled_tool).toBeUndefined();
  });

  it("uses integration name as tool name", async () => {
    mockFindOne.mockReturnValue({
      lean: () =>
        Promise.resolve({
          integrations: [
            {
              name: "get_inventory",
              description: "Get inventory levels",
              endpointUrlTemplate: "https://api.example.com/inventory/{{sku}}",
              httpMethod: "GET",
              authMethod: "apiKey",
              authCredentials: { paramName: "key", paramValue: "abc" },
              responseMappings: [],
              rateLimit: 10,
              cacheTtl: 60,
              enabled: true,
            },
          ],
        }),
    });

    const tools = await createExternalApiTools({
      projectId: "project-1",
      conversationId: "conv-1",
    });

    expect(tools.get_inventory).toBeDefined();
  });

  it("uses integration description as tool description", async () => {
    mockFindOne.mockReturnValue({
      lean: () =>
        Promise.resolve({
          integrations: [
            {
              name: "check_shipping",
              description: "Check the shipping status of a package using tracking number",
              endpointUrlTemplate: "https://api.example.com/track/{{trackingNumber}}",
              httpMethod: "GET",
              authMethod: "bearer",
              authCredentials: { token: "abc123" },
              responseMappings: [],
              rateLimit: 10,
              cacheTtl: 60,
              enabled: true,
            },
          ],
        }),
    });

    const tools = await createExternalApiTools({
      projectId: "project-1",
      conversationId: "conv-1",
    });

    // The tool description is stored inside the tool object
    expect(tools.check_shipping.description).toBe(
      "Check the shipping status of a package using tracking number"
    );
  });

  it("extracts placeholders from URL template for GET methods", async () => {
    mockFindOne.mockReturnValue({
      lean: () =>
        Promise.resolve({
          integrations: [
            {
              name: "track_order",
              description: "Track an order",
              endpointUrlTemplate: "https://api.example.com/orders/{{orderId}}/status",
              httpMethod: "GET",
              authMethod: "bearer",
              authCredentials: { token: "abc123" },
              responseMappings: [],
              rateLimit: 10,
              cacheTtl: 60,
              enabled: true,
            },
          ],
        }),
    });

    const tools = await createExternalApiTools({
      projectId: "project-1",
      conversationId: "conv-1",
    });

    // The tool parameters schema should have 'orderId' as a required field
    const schema = (tools.track_order as any).inputSchema;
    // Validate that the schema requires orderId
    const parseResult = schema.safeParse({ orderId: "12345" });
    expect(parseResult.success).toBe(true);

    const invalidResult = schema.safeParse({});
    expect(invalidResult.success).toBe(false);
  });

  it("extracts placeholders from both URL and body templates for POST", async () => {
    mockFindOne.mockReturnValue({
      lean: () =>
        Promise.resolve({
          integrations: [
            {
              name: "create_shipment",
              description: "Create a shipment",
              endpointUrlTemplate: "https://api.example.com/v1/{{accountId}}/shipments",
              httpMethod: "POST",
              authMethod: "bearer",
              authCredentials: { token: "abc123" },
              requestTemplate: '{"origin": "{{origin}}", "destination": "{{destination}}"}',
              responseMappings: [],
              rateLimit: 10,
              cacheTtl: 60,
              enabled: true,
            },
          ],
        }),
    });

    const tools = await createExternalApiTools({
      projectId: "project-1",
      conversationId: "conv-1",
    });

    const schema = (tools.create_shipment as any).inputSchema;

    // Should require accountId (from URL), origin, and destination (from body)
    const validResult = schema.safeParse({
      accountId: "acc-1",
      origin: "NYC",
      destination: "LA",
    });
    expect(validResult.success).toBe(true);

    // Missing any one should fail
    const missingResult = schema.safeParse({
      accountId: "acc-1",
      origin: "NYC",
    });
    expect(missingResult.success).toBe(false);
  });

  it("deduplicates placeholders appearing in both URL and body", async () => {
    mockFindOne.mockReturnValue({
      lean: () =>
        Promise.resolve({
          integrations: [
            {
              name: "lookup",
              description: "Lookup",
              endpointUrlTemplate: "https://api.example.com/{{userId}}/data",
              httpMethod: "POST",
              authMethod: "bearer",
              authCredentials: { token: "abc" },
              requestTemplate: '{"userId": "{{userId}}", "query": "{{query}}"}',
              responseMappings: [],
              rateLimit: 10,
              cacheTtl: 60,
              enabled: true,
            },
          ],
        }),
    });

    const tools = await createExternalApiTools({
      projectId: "project-1",
      conversationId: "conv-1",
    });

    const schema = (tools.lookup as any).inputSchema;
    // Should have exactly 2 fields: userId and query (userId deduplicated)
    const validResult = schema.safeParse({ userId: "u1", query: "test" });
    expect(validResult.success).toBe(true);
  });

  it("tool execute calls service.execute with integration and params", async () => {
    const mockIntegration = {
      name: "check_shipping",
      description: "Check shipping status",
      endpointUrlTemplate: "https://api.example.com/track/{{trackingNumber}}",
      httpMethod: "GET" as const,
      authMethod: "bearer" as const,
      authCredentials: { token: "abc123" },
      responseMappings: [{ sourcePath: "data.status", alias: "status" }],
      rateLimit: 10,
      cacheTtl: 60,
      enabled: true,
    };

    mockFindOne.mockReturnValue({
      lean: () => Promise.resolve({ integrations: [mockIntegration] }),
    });

    const tools = await createExternalApiTools({
      projectId: "project-1",
      conversationId: "conv-1",
    });

    // Execute the tool
    const result = await tools.check_shipping.execute({ trackingNumber: "PKG123" });

    expect(result).toEqual({ success: true, data: { status: "delivered" } });
  });

  it("creates tool with empty parameters when no placeholders exist", async () => {
    mockFindOne.mockReturnValue({
      lean: () =>
        Promise.resolve({
          integrations: [
            {
              name: "health_check",
              description: "Check API health",
              endpointUrlTemplate: "https://api.example.com/health",
              httpMethod: "GET",
              authMethod: "bearer",
              authCredentials: { token: "abc123" },
              responseMappings: [],
              rateLimit: 10,
              cacheTtl: 60,
              enabled: true,
            },
          ],
        }),
    });

    const tools = await createExternalApiTools({
      projectId: "project-1",
      conversationId: "conv-1",
    });

    const schema = (tools.health_check as any).inputSchema;
    // Empty schema should accept empty object
    const validResult = schema.safeParse({});
    expect(validResult.success).toBe(true);
  });

  it("loads config only for the given projectId", async () => {
    mockFindOne.mockReturnValue({
      lean: () => Promise.resolve(null),
    });

    await createExternalApiTools({
      projectId: "specific-project-id",
      conversationId: "conv-1",
    });

    expect(mockFindOne).toHaveBeenCalledWith({ projectId: "specific-project-id" });
  });

  it("creates multiple tools for multiple enabled integrations", async () => {
    mockFindOne.mockReturnValue({
      lean: () =>
        Promise.resolve({
          integrations: [
            {
              name: "tool_a",
              description: "Tool A",
              endpointUrlTemplate: "https://api.example.com/a/{{id}}",
              httpMethod: "GET",
              authMethod: "bearer",
              authCredentials: { token: "abc" },
              responseMappings: [],
              rateLimit: 10,
              cacheTtl: 60,
              enabled: true,
            },
            {
              name: "tool_b",
              description: "Tool B",
              endpointUrlTemplate: "https://api.example.com/b",
              httpMethod: "POST",
              authMethod: "header",
              authCredentials: { headerName: "X-Key", headerValue: "val" },
              requestTemplate: '{"data": "{{input}}"}',
              responseMappings: [],
              rateLimit: 5,
              cacheTtl: 30,
              enabled: true,
            },
          ],
        }),
    });

    const tools = await createExternalApiTools({
      projectId: "project-1",
      conversationId: "conv-1",
    });

    expect(Object.keys(tools)).toHaveLength(2);
    expect(tools.tool_a).toBeDefined();
    expect(tools.tool_b).toBeDefined();
  });
});
