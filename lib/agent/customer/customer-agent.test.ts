import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getEffectiveOperations,
  filterSchema,
  isOperationAllowed,
  logDbOperation,
  CustomerAgent,
  CustomerAgentResponse,
} from "./customer-agent";
import mongoose from "mongoose";
import type { IProject } from "@/lib/models/project";
import type { IConversation, IDbOperationLog } from "@/lib/models/conversation";
import type { CollectionSchema } from "@/lib/agent/connectors";

// There is no database here: fail lookups at once instead of waiting for a connection
mongoose.set("bufferCommands", false);

// ─── Test Helpers ────────────────────────────────────────────────────────────

function createMockProject(overrides: Partial<IProject> = {}): IProject {
  return {
    _id: "65f000000000000000000001",
    name: "Test Project",
    dbType: "mongodb",
    allowedOperations: ["read", "create", "update", "delete"],
    allowedCollections: [],
    blockedCollections: [],
    customerAgent: {
      enabled: true,
      confirmWrites: true,
      persona: {
        name: "TestBot",
        avatarUrl: "https://example.com/avatar.png",
        welcomeMessage: "Hello!",
        toneDirective: "Be friendly",
        fallbackMessage: "Sorry, I can't help with that.",
      },
      businessHours: {
        enabled: false,
        timezone: "UTC",
        schedule: [],
        autoReply: "",
      },
      escalation: { rules: [], timeoutMinutes: 5 },
      channels: [],
      knowledgeBaseId: null,
    },
    ...overrides,
  } as any;
}

function createMockConversation(overrides: Partial<IConversation> = {}): IConversation {
  return {
    _id: "conv-123",
    projectId: "65f000000000000000000001",
    externalUserId: "user-456",
    title: "Test conversation",
    messages: [],
    metadata: {},
    status: "open",
    channel: "widget",
    assignedTo: null,
    escalationReason: null,
    sentimentScore: null,
    satisfactionRating: null,
    resolvedAt: null,
    resolvedBy: null,
    dbOperations: [],
    deliveryStatus: null,
    deliveryError: null,
    ...overrides,
  } as any;
}

const mockSchema: CollectionSchema[] = [
  { name: "orders", fields: [{ name: "status", type: "string" }], documentCount: 100 },
  { name: "users", fields: [{ name: "email", type: "string" }], documentCount: 50 },
  { name: "internal_logs", fields: [{ name: "level", type: "string" }], documentCount: 1000 },
  { name: "products", fields: [{ name: "name", type: "string" }], documentCount: 200 },
];

// ─── getEffectiveOperations Tests ────────────────────────────────────────────

describe("getEffectiveOperations", () => {
  it("returns all project operations when confirmWrites is true", () => {
    const project = createMockProject({
      allowedOperations: ["read", "create", "update", "delete"],
    } as any);
    project.customerAgent.confirmWrites = true;

    const ops = getEffectiveOperations(project);
    expect(ops).toEqual(["read", "create", "update", "delete"]);
  });

  it("returns only read when confirmWrites is false", () => {
    const project = createMockProject({
      allowedOperations: ["read", "create", "update", "delete"],
    } as any);
    project.customerAgent.confirmWrites = false;

    const ops = getEffectiveOperations(project);
    expect(ops).toEqual(["read"]);
  });

  it("returns empty array when project has no read and confirmWrites is false", () => {
    const project = createMockProject({
      allowedOperations: ["create", "update"],
    } as any);
    project.customerAgent.confirmWrites = false;

    const ops = getEffectiveOperations(project);
    expect(ops).toEqual([]);
  });

  it("defaults confirmWrites to true when customerAgent is undefined", () => {
    const project = createMockProject();
    (project as any).customerAgent = undefined;

    const ops = getEffectiveOperations(project);
    expect(ops).toEqual(["read", "create", "update", "delete"]);
  });
});

// ─── filterSchema Tests ──────────────────────────────────────────────────────

describe("filterSchema", () => {
  it("returns all collections when no restrictions are set", () => {
    const result = filterSchema(mockSchema, [], []);
    expect(result).toHaveLength(4);
  });

  it("filters to only allowed collections", () => {
    const result = filterSchema(mockSchema, ["orders", "products"], []);
    expect(result).toHaveLength(2);
    expect(result.map((s) => s.name)).toEqual(["orders", "products"]);
  });

  it("excludes blocked collections", () => {
    const result = filterSchema(mockSchema, [], ["internal_logs"]);
    expect(result).toHaveLength(3);
    expect(result.map((s) => s.name)).not.toContain("internal_logs");
  });

  it("applies both allowed and blocked filters", () => {
    const result = filterSchema(mockSchema, ["orders", "users", "internal_logs"], ["internal_logs"]);
    expect(result).toHaveLength(2);
    expect(result.map((s) => s.name)).toEqual(["orders", "users"]);
  });

  it("is case-insensitive for collection names", () => {
    const result = filterSchema(mockSchema, ["ORDERS"], ["INTERNAL_LOGS"]);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("orders");
  });
});

// ─── isOperationAllowed Tests ────────────────────────────────────────────────

describe("isOperationAllowed", () => {
  it("allows read operations on unrestricted collections", () => {
    const project = createMockProject();
    const result = isOperationAllowed("read", "orders", project);
    expect(result.allowed).toBe(true);
  });

  it("rejects write operations when confirmWrites is false", () => {
    const project = createMockProject();
    project.customerAgent.confirmWrites = false;

    const result = isOperationAllowed("create", "orders", project);
    expect(result.allowed).toBe(false);
    expect(result.reason).not.toContain("confirmWrites");
    expect(result.reason).not.toContain("config");
  });

  it("rejects operations on blocked collections without revealing config", () => {
    const project = createMockProject({ blockedCollections: ["secret_data"] } as any);

    const result = isOperationAllowed("read", "secret_data", project);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe("The requested action cannot be performed through this agent.");
  });

  it("rejects operations on collections not in allowedCollections", () => {
    const project = createMockProject({ allowedCollections: ["orders", "products"] } as any);

    const result = isOperationAllowed("read", "users", project);
    expect(result.allowed).toBe(false);
  });

  it("allows operations on collections in allowedCollections", () => {
    const project = createMockProject({ allowedCollections: ["orders", "products"] } as any);

    const result = isOperationAllowed("read", "orders", project);
    expect(result.allowed).toBe(true);
  });

  it("does not reveal internal configuration in error messages", () => {
    const project = createMockProject({ blockedCollections: ["admin_settings"] } as any);
    project.customerAgent.confirmWrites = false;

    const result1 = isOperationAllowed("update", "orders", project);
    const result2 = isOperationAllowed("read", "admin_settings", project);

    // Error messages should be generic
    expect(result1.reason).not.toContain("allowedOperations");
    expect(result1.reason).not.toContain("blockedCollections");
    expect(result2.reason).not.toContain("blocked");
  });
});

// ─── logDbOperation Tests ────────────────────────────────────────────────────

describe("logDbOperation", () => {
  it("appends an operation log entry to the conversation", () => {
    const conversation = createMockConversation({ dbOperations: [] });

    const log = logDbOperation(conversation, {
      type: "read",
      collection: "orders",
      success: true,
    });

    expect(conversation.dbOperations).toHaveLength(1);
    expect(log.type).toBe("read");
    expect(log.collection).toBe("orders");
    expect(log.success).toBe(true);
    expect(log.timestamp).toBeInstanceOf(Date);
  });

  it("grows the dbOperations array by exactly one entry per call", () => {
    const conversation = createMockConversation({ dbOperations: [] });

    logDbOperation(conversation, { type: "read", collection: "orders", success: true });
    logDbOperation(conversation, { type: "create", collection: "users", success: false });
    logDbOperation(conversation, { type: "update", collection: "products", success: true });

    expect(conversation.dbOperations).toHaveLength(3);
    expect(conversation.dbOperations[0].type).toBe("read");
    expect(conversation.dbOperations[1].type).toBe("create");
    expect(conversation.dbOperations[1].success).toBe(false);
    expect(conversation.dbOperations[2].type).toBe("update");
  });

  it("initializes dbOperations array if undefined", () => {
    const conversation = createMockConversation();
    (conversation as any).dbOperations = undefined;

    logDbOperation(conversation, { type: "delete", collection: "temp", success: true });

    expect(conversation.dbOperations).toHaveLength(1);
  });

  it("records all operation types correctly", () => {
    const conversation = createMockConversation({ dbOperations: [] });
    const types: IDbOperationLog["type"][] = ["read", "create", "update", "delete"];

    for (const type of types) {
      logDbOperation(conversation, { type, collection: "test", success: true });
    }

    expect(conversation.dbOperations.map((op) => op.type)).toEqual(types);
  });
});

// ─── CustomerAgent Integration Tests ─────────────────────────────────────────

describe("CustomerAgent", () => {
  const mockConnector = {
    connect: vi.fn(),
    disconnect: vi.fn(),
    discoverSchema: vi.fn().mockResolvedValue([]),
    query: vi.fn().mockResolvedValue({ success: true, data: [] }),
    aggregate: vi.fn().mockResolvedValue({ success: true, data: [] }),
    count: vi.fn().mockResolvedValue(0),
    insertOne: vi.fn().mockResolvedValue({ success: true, insertedId: "new-1" }),
    updateOne: vi.fn().mockResolvedValue({ success: true, modifiedCount: 1 }),
    deleteOne: vi.fn().mockResolvedValue({ success: true, deletedCount: 1 }),
  };

  const mockKBService = {
    ingestDocument: vi.fn(),
    deleteDocument: vi.fn(),
    search: vi.fn().mockResolvedValue([]),
  };

  const mockHandoffEngine = {
    evaluate: vi.fn().mockResolvedValue({ shouldEscalate: false }),
    escalate: vi.fn(),
    assign: vi.fn(),
    resolve: vi.fn(),
    handleTimeout: vi.fn(),
  };

  const mockAIGenerator = vi.fn().mockResolvedValue({
    text: "Here is your order status: shipped.",
  });

  function createAgent(projectOverrides: Partial<IProject> = {}) {
    const project = createMockProject(projectOverrides);
    return new CustomerAgent({
      project,
      connector: mockConnector as any,
      schema: mockSchema,
      knowledgeBaseService: mockKBService,
      handoffEngine: mockHandoffEngine,
      flows: [],
      generateAIResponse: mockAIGenerator,
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns pending handoff message when conversation is pending_handoff", async () => {
    const agent = createAgent();
    const conversation = createMockConversation({ status: "pending_handoff" });

    const result = await agent.processMessage(conversation, "Hello?");

    expect(result.content).toContain("human agent");
    expect(result.escalated).toBe(false);
    expect(mockAIGenerator).not.toHaveBeenCalled();
  });

  it("returns empty content when conversation is human_assigned", async () => {
    const agent = createAgent();
    const conversation = createMockConversation({ status: "human_assigned" });

    const result = await agent.processMessage(conversation, "Hello?");

    expect(result.content).toBe("");
    expect(mockAIGenerator).not.toHaveBeenCalled();
  });

  it("generates AI response for open conversations", async () => {
    const agent = createAgent();
    const conversation = createMockConversation({ status: "open" });

    const result = await agent.processMessage(conversation, "Where is my order?");

    expect(result.content).toBe("Here is your order status: shipped.");
    expect(result.escalated).toBe(false);
    expect(result.autoReply).toBe(false);
    expect(mockAIGenerator).toHaveBeenCalled();
  });

  it("escalates when handoff engine triggers", async () => {
    mockHandoffEngine.evaluate.mockResolvedValueOnce({
      shouldEscalate: true,
      reason: "Negative sentiment",
      ruleId: "rule-1",
    });

    const agent = createAgent();
    const conversation = createMockConversation({ status: "open" });

    const result = await agent.processMessage(conversation, "This is terrible!");

    expect(result.escalated).toBe(true);
    expect(result.content).toContain("human agent");
    expect(mockHandoffEngine.escalate).toHaveBeenCalledWith(
      conversation,
      "Negative sentiment",
      "rule-1"
    );
  });

  it("searches knowledge base when configured", async () => {
    const project = createMockProject();
    project.customerAgent.knowledgeBaseId = "65f000000000000000000002" as any;

    mockKBService.search.mockResolvedValueOnce([
      { content: "Order tracking info", documentTitle: "FAQ", documentId: "doc-1", score: 0.9 },
    ]);

    const agent = new CustomerAgent({
      project,
      connector: mockConnector as any,
      schema: mockSchema,
      knowledgeBaseService: mockKBService,
      handoffEngine: mockHandoffEngine,
      flows: [],
      generateAIResponse: mockAIGenerator,
    });

    const conversation = createMockConversation({ status: "open" });
    await agent.processMessage(conversation, "How do I track my order?");

    expect(mockKBService.search).toHaveBeenCalledWith("65f000000000000000000001", "How do I track my order?", 5);
    expect(mockAIGenerator).toHaveBeenCalled();
  });

  it("returns auto-reply for new conversations outside business hours", async () => {
    const project = createMockProject();
    project.customerAgent.businessHours = {
      enabled: true,
      timezone: "UTC",
      schedule: [{ day: 1, start: "09:00", end: "17:00" }], // Monday only
      autoReply: "We are currently closed.",
    };

    const agent = new CustomerAgent({
      project,
      connector: mockConnector as any,
      schema: mockSchema,
      knowledgeBaseService: mockKBService,
      handoffEngine: mockHandoffEngine,
      flows: [],
      generateAIResponse: mockAIGenerator,
    });

    // Use a Sunday timestamp to ensure outside hours
    const sunday = new Date("2024-01-07T12:00:00Z"); // Sunday
    vi.useFakeTimers();
    vi.setSystemTime(sunday);

    const conversation = createMockConversation({ status: "open" });
    const result = await agent.processMessage(conversation, "Hello", true);

    expect(result.autoReply).toBe(true);
    expect(result.content).toContain("closed");
    expect(mockAIGenerator).not.toHaveBeenCalled();

    vi.useRealTimers();
  });

  it("returns error response and offers escalation on AI failure", async () => {
    mockAIGenerator.mockRejectedValueOnce(new Error("AI service unavailable"));

    const agent = createAgent();
    const conversation = createMockConversation({ status: "open" });

    const result = await agent.processMessage(conversation, "What is my balance?");

    expect(result.content).toContain("issue processing your request");
    expect(result.content).toContain("human agent");
    expect(result.escalated).toBe(false);
  });

  it("provides welcome message from persona config", () => {
    const agent = createAgent();
    expect(agent.getWelcomeMessage()).toBe("Hello!");
  });

  it("provides fallback message from persona config", () => {
    const agent = createAgent();
    expect(agent.getFallbackMessage()).toBe("Sorry, I can't help with that.");
  });

  it("handles conversation flows when triggered", async () => {
    const mockFlow = {
      _id: "flow-1",
      projectId: "65f000000000000000000001",
      name: "Refund Flow",
      triggerPhrases: ["refund", "return"],
      priority: 10,
      isActive: true,
      nodes: [
        {
          id: "node-1",
          type: "decision" as const,
          content: "What would you like to do?",
          options: [
            { label: "Request refund", nextNodeId: "node-2" },
            { label: "Track return", nextNodeId: "node-3" },
          ],
          isEntry: true,
        },
        {
          id: "node-2",
          type: "terminal" as const,
          content: "Your refund has been initiated.",
          terminalAction: "resolve" as const,
        },
        {
          id: "node-3",
          type: "terminal" as const,
          content: "Connecting you to an agent for return tracking.",
          terminalAction: "escalate" as const,
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const project = createMockProject();
    const agent = new CustomerAgent({
      project,
      connector: mockConnector as any,
      schema: mockSchema,
      knowledgeBaseService: mockKBService,
      handoffEngine: mockHandoffEngine,
      flows: [mockFlow as any],
      generateAIResponse: mockAIGenerator,
    });

    const conversation = createMockConversation({ status: "open" });
    const result = await agent.processMessage(conversation, "I want a refund");

    expect(result.flowActive).toBe(true);
    expect(result.content).toContain("What would you like to do?");
    expect(result.content).toContain("Request refund");
    expect(mockAIGenerator).not.toHaveBeenCalled();
  });
});
