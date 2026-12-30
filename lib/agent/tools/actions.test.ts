import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createActionTools, ActionToolContext } from "./actions";
import { IActionConfiguration, IActionToolConfig } from "@/lib/models/action-configuration";

// Mock dependencies
vi.mock("./action-executor", () => ({
  executeAction: vi.fn(),
}));

vi.mock("./action-guardrails", () => ({
  evaluateGuardrails: vi.fn(),
}));

vi.mock("./action-audit", () => ({
  logActionExecution: vi.fn(),
  countActionLogs: vi.fn(),
}));

import { executeAction } from "./action-executor";
import { evaluateGuardrails } from "./action-guardrails";
import { logActionExecution } from "./action-audit";

const mockedExecuteAction = vi.mocked(executeAction);
const mockedEvaluateGuardrails = vi.mocked(evaluateGuardrails);
const mockedLogActionExecution = vi.mocked(logActionExecution);

function makeToolConfig(overrides: Partial<IActionToolConfig> = {}): IActionToolConfig {
  return {
    toolType: "send_email",
    enabled: true,
    endpointUrl: "https://api.example.com/actions",
    authMethod: "bearer",
    authCredentials: { token: "test-token" },
    guardrails: [],
    ...overrides,
  };
}

function makeContext(tools: IActionToolConfig[]): ActionToolContext {
  return {
    projectId: "proj-123",
    conversationId: "conv-456",
    conversation: { metadata: {} },
    config: { tools } as unknown as IActionConfiguration,
  };
}

describe("createActionTools", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedEvaluateGuardrails.mockReturnValue({ passed: true });
    mockedExecuteAction.mockResolvedValue({ success: true, data: {} });
  });

  describe("tool assembly", () => {
    it("returns empty object when no tools are enabled", () => {
      const context = makeContext([
        makeToolConfig({ toolType: "send_email", enabled: false }),
        makeToolConfig({ toolType: "trigger_webhook", enabled: false }),
      ]);
      const tools = createActionTools(context);
      expect(Object.keys(tools)).toHaveLength(0);
    });

    it("includes only enabled tools", () => {
      const context = makeContext([
        makeToolConfig({ toolType: "send_email", enabled: true }),
        makeToolConfig({ toolType: "trigger_webhook", enabled: false }),
        makeToolConfig({ toolType: "create_ticket", enabled: true }),
        makeToolConfig({ toolType: "schedule_callback", enabled: false }),
      ]);
      const tools = createActionTools(context);
      expect(tools.send_email).toBeDefined();
      expect(tools.trigger_webhook).toBeUndefined();
      expect(tools.create_ticket).toBeDefined();
      expect(tools.schedule_callback).toBeUndefined();
    });

    it("includes all tools when all are enabled", () => {
      const context = makeContext([
        makeToolConfig({ toolType: "send_email", enabled: true }),
        makeToolConfig({ toolType: "trigger_webhook", enabled: true }),
        makeToolConfig({ toolType: "create_ticket", enabled: true }),
        makeToolConfig({ toolType: "schedule_callback", enabled: true }),
      ]);
      const tools = createActionTools(context);
      expect(tools.send_email).toBeDefined();
      expect(tools.trigger_webhook).toBeDefined();
      expect(tools.create_ticket).toBeDefined();
      expect(tools.schedule_callback).toBeDefined();
    });

    it("returns empty object when tools array is empty", () => {
      const context = makeContext([]);
      const tools = createActionTools(context);
      expect(Object.keys(tools)).toHaveLength(0);
    });
  });

  describe("send_email tool", () => {
    it("evaluates guardrails before execution", async () => {
      const context = makeContext([makeToolConfig({ toolType: "send_email" })]);
      const tools = createActionTools(context);

      await tools.send_email.execute({ recipient: "user@example.com", subject: "Hi", body: "Hello" });

      expect(mockedEvaluateGuardrails).toHaveBeenCalledWith(
        expect.objectContaining({ toolType: "send_email" }),
        { recipient: "user@example.com" },
        context.conversation,
        "send_email"
      );
    });

    it("returns error and logs rejection when guardrail fails", async () => {
      mockedEvaluateGuardrails.mockReturnValue({
        passed: false,
        reason: "The recipient is not in the list of approved contacts.",
      });

      const context = makeContext([makeToolConfig({ toolType: "send_email" })]);
      const tools = createActionTools(context);
      const result = await tools.send_email.execute({ recipient: "bad@evil.com", subject: "Hi", body: "Hello" });

      expect(result.success).toBe(false);
      expect(result.error).toBe("The recipient is not in the list of approved contacts.");
      expect(mockedLogActionExecution).toHaveBeenCalledWith(context.conversation, {
        toolType: "send_email",
        success: false,
        guardrailRejected: true,
        rejectionReason: "The recipient is not in the list of approved contacts.",
      });
      expect(mockedExecuteAction).not.toHaveBeenCalled();
    });

    it("executes action and logs success when guardrails pass", async () => {
      mockedExecuteAction.mockResolvedValue({ success: true, data: {} });

      const toolConfig = makeToolConfig({ toolType: "send_email" });
      const context = makeContext([toolConfig]);
      const tools = createActionTools(context);
      const result = await tools.send_email.execute({ recipient: "user@acme.com", subject: "Test", body: "Content" });

      expect(result.success).toBe(true);
      expect(result.message).toBe("Email sent to user@acme.com");
      expect(mockedExecuteAction).toHaveBeenCalledWith({
        toolType: "send_email",
        endpointUrl: toolConfig.endpointUrl,
        authMethod: toolConfig.authMethod,
        authCredentials: toolConfig.authCredentials,
        body: { recipient: "user@acme.com", subject: "Test", body: "Content" },
        projectId: "proj-123",
        conversationId: "conv-456",
      });
      expect(mockedLogActionExecution).toHaveBeenCalledWith(context.conversation, {
        toolType: "send_email",
        success: true,
      });
    });

    it("returns failure and logs when execution fails", async () => {
      mockedExecuteAction.mockResolvedValue({
        success: false,
        error: "The action could not be completed. Please try again later.",
      });

      const context = makeContext([makeToolConfig({ toolType: "send_email" })]);
      const tools = createActionTools(context);
      const result = await tools.send_email.execute({ recipient: "user@acme.com", subject: "Hi", body: "Hey" });

      expect(result.success).toBe(false);
      expect(result.error).toBe("The action could not be completed. Please try again later.");
      expect(mockedLogActionExecution).toHaveBeenCalledWith(context.conversation, {
        toolType: "send_email",
        success: false,
      });
    });
  });

  describe("trigger_webhook tool", () => {
    it("evaluates guardrails with eventName", async () => {
      const context = makeContext([makeToolConfig({ toolType: "trigger_webhook" })]);
      const tools = createActionTools(context);

      await tools.trigger_webhook.execute({ eventName: "order.created" });

      expect(mockedEvaluateGuardrails).toHaveBeenCalledWith(
        expect.objectContaining({ toolType: "trigger_webhook" }),
        { eventName: "order.created" },
        context.conversation,
        "trigger_webhook"
      );
    });

    it("returns error when guardrail rejects event name", async () => {
      mockedEvaluateGuardrails.mockReturnValue({
        passed: false,
        reason: "This workflow trigger is not available.",
      });

      const context = makeContext([makeToolConfig({ toolType: "trigger_webhook" })]);
      const tools = createActionTools(context);
      const result = await tools.trigger_webhook.execute({ eventName: "unauthorized.event" });

      expect(result.success).toBe(false);
      expect(result.error).toBe("This workflow trigger is not available.");
      expect(mockedExecuteAction).not.toHaveBeenCalled();
    });

    it("passes eventName and payload to executeAction", async () => {
      const toolConfig = makeToolConfig({ toolType: "trigger_webhook" });
      const context = makeContext([toolConfig]);
      const tools = createActionTools(context);

      await tools.trigger_webhook.execute({ eventName: "order.created", payload: { orderId: "123" } });

      expect(mockedExecuteAction).toHaveBeenCalledWith({
        toolType: "trigger_webhook",
        endpointUrl: toolConfig.endpointUrl,
        authMethod: toolConfig.authMethod,
        authCredentials: toolConfig.authCredentials,
        body: { eventName: "order.created", orderId: "123" },
        projectId: "proj-123",
        conversationId: "conv-456",
      });
    });

    it("handles undefined payload gracefully", async () => {
      const toolConfig = makeToolConfig({ toolType: "trigger_webhook" });
      const context = makeContext([toolConfig]);
      const tools = createActionTools(context);

      await tools.trigger_webhook.execute({ eventName: "test.event" });

      expect(mockedExecuteAction).toHaveBeenCalledWith(
        expect.objectContaining({
          body: { eventName: "test.event" },
        })
      );
    });

    it("returns success message with event name", async () => {
      mockedExecuteAction.mockResolvedValue({ success: true, data: {} });

      const context = makeContext([makeToolConfig({ toolType: "trigger_webhook" })]);
      const tools = createActionTools(context);
      const result = await tools.trigger_webhook.execute({ eventName: "deploy.started" });

      expect(result.success).toBe(true);
      expect(result.message).toBe('Workflow "deploy.started" triggered successfully');
    });
  });

  describe("create_ticket tool", () => {
    it("includes projectId and conversationId in the body payload", async () => {
      const toolConfig = makeToolConfig({ toolType: "create_ticket" });
      const context = makeContext([toolConfig]);
      const tools = createActionTools(context);

      await tools.create_ticket.execute({ title: "Bug report", description: "Something broke" });

      expect(mockedExecuteAction).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({
            title: "Bug report",
            description: "Something broke",
            projectId: "proj-123",
            conversationId: "conv-456",
          }),
        })
      );
    });

    it("includes priority when provided", async () => {
      const toolConfig = makeToolConfig({ toolType: "create_ticket" });
      const context = makeContext([toolConfig]);
      const tools = createActionTools(context);

      await tools.create_ticket.execute({ title: "Urgent bug", description: "Critical issue", priority: "urgent" });

      expect(mockedExecuteAction).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({
            title: "Urgent bug",
            description: "Critical issue",
            priority: "urgent",
          }),
        })
      );
    });

    it("omits priority from body when not provided", async () => {
      const toolConfig = makeToolConfig({ toolType: "create_ticket" });
      const context = makeContext([toolConfig]);
      const tools = createActionTools(context);

      await tools.create_ticket.execute({ title: "Minor issue", description: "Typo" });

      const callBody = mockedExecuteAction.mock.calls[0][0].body;
      expect(callBody).not.toHaveProperty("priority");
    });

    it("returns success message with ticket ID when available", async () => {
      mockedExecuteAction.mockResolvedValue({ success: true, data: { ticketId: "T-789" } });

      const context = makeContext([makeToolConfig({ toolType: "create_ticket" })]);
      const tools = createActionTools(context);
      const result = await tools.create_ticket.execute({ title: "Bug", description: "Details" });

      expect(result.success).toBe(true);
      expect(result.message).toBe("Ticket created successfully (ID: T-789)");
    });

    it("returns generic success message when no ticket ID in response", async () => {
      mockedExecuteAction.mockResolvedValue({ success: true, data: {} });

      const context = makeContext([makeToolConfig({ toolType: "create_ticket" })]);
      const tools = createActionTools(context);
      const result = await tools.create_ticket.execute({ title: "Bug", description: "Details" });

      expect(result.success).toBe(true);
      expect(result.message).toBe("Ticket created successfully");
    });

    it("evaluates guardrails for max_per_conversation", async () => {
      mockedEvaluateGuardrails.mockReturnValue({
        passed: false,
        reason: "The maximum number of create ticket actions for this conversation has been reached.",
      });

      const context = makeContext([makeToolConfig({ toolType: "create_ticket" })]);
      const tools = createActionTools(context);
      const result = await tools.create_ticket.execute({ title: "Test", description: "Desc" });

      expect(result.success).toBe(false);
      expect(mockedLogActionExecution).toHaveBeenCalledWith(context.conversation, {
        toolType: "create_ticket",
        success: false,
        guardrailRejected: true,
        rejectionReason: "The maximum number of create ticket actions for this conversation has been reached.",
      });
    });
  });

  describe("schedule_callback tool", () => {
    it("evaluates guardrails with dateTime parameter", async () => {
      const context = makeContext([makeToolConfig({ toolType: "schedule_callback" })]);
      const tools = createActionTools(context);

      await tools.schedule_callback.execute({
        dateTime: "2025-01-15T10:00:00Z",
        contactMethod: "+1234567890",
      });

      expect(mockedEvaluateGuardrails).toHaveBeenCalledWith(
        expect.objectContaining({ toolType: "schedule_callback" }),
        { dateTime: "2025-01-15T10:00:00Z" },
        context.conversation,
        "schedule_callback"
      );
    });

    it("returns error when scheduling window guardrail rejects", async () => {
      mockedEvaluateGuardrails.mockReturnValue({
        passed: false,
        reason: "The requested time is outside the available scheduling window.",
      });

      const context = makeContext([makeToolConfig({ toolType: "schedule_callback" })]);
      const tools = createActionTools(context);
      const result = await tools.schedule_callback.execute({
        dateTime: "2025-01-15T23:00:00Z",
        contactMethod: "+1234567890",
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe("The requested time is outside the available scheduling window.");
      expect(mockedExecuteAction).not.toHaveBeenCalled();
    });

    it("includes projectId, conversationId, dateTime, and contactMethod in body", async () => {
      const toolConfig = makeToolConfig({ toolType: "schedule_callback" });
      const context = makeContext([toolConfig]);
      const tools = createActionTools(context);

      await tools.schedule_callback.execute({
        dateTime: "2025-01-15T10:00:00Z",
        contactMethod: "+1234567890",
        notes: "Follow up on billing",
      });

      expect(mockedExecuteAction).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({
            dateTime: "2025-01-15T10:00:00Z",
            contactMethod: "+1234567890",
            notes: "Follow up on billing",
            projectId: "proj-123",
            conversationId: "conv-456",
          }),
        })
      );
    });

    it("omits notes from body when not provided", async () => {
      const toolConfig = makeToolConfig({ toolType: "schedule_callback" });
      const context = makeContext([toolConfig]);
      const tools = createActionTools(context);

      await tools.schedule_callback.execute({
        dateTime: "2025-01-15T10:00:00Z",
        contactMethod: "+1234567890",
      });

      const callBody = mockedExecuteAction.mock.calls[0][0].body;
      expect(callBody).not.toHaveProperty("notes");
    });

    it("returns success message with confirmation ID when available", async () => {
      mockedExecuteAction.mockResolvedValue({ success: true, data: { confirmationId: "CB-001" } });

      const context = makeContext([makeToolConfig({ toolType: "schedule_callback" })]);
      const tools = createActionTools(context);
      const result = await tools.schedule_callback.execute({
        dateTime: "2025-01-15T10:00:00Z",
        contactMethod: "+1234567890",
      });

      expect(result.success).toBe(true);
      expect(result.message).toBe("Callback scheduled for 2025-01-15T10:00:00Z (Confirmation: CB-001)");
    });

    it("returns success message without confirmation ID when not in response", async () => {
      mockedExecuteAction.mockResolvedValue({ success: true, data: {} });

      const context = makeContext([makeToolConfig({ toolType: "schedule_callback" })]);
      const tools = createActionTools(context);
      const result = await tools.schedule_callback.execute({
        dateTime: "2025-01-15T10:00:00Z",
        contactMethod: "+1234567890",
      });

      expect(result.success).toBe(true);
      expect(result.message).toBe("Callback scheduled for 2025-01-15T10:00:00Z");
    });
  });

  describe("full flow integration", () => {
    it("follows guardrail → execute → log flow for successful execution", async () => {
      const callOrder: string[] = [];
      mockedEvaluateGuardrails.mockImplementation(() => {
        callOrder.push("guardrails");
        return { passed: true };
      });
      mockedExecuteAction.mockImplementation(async () => {
        callOrder.push("execute");
        return { success: true, data: {} };
      });
      mockedLogActionExecution.mockImplementation(() => {
        callOrder.push("log");
      });

      const context = makeContext([makeToolConfig({ toolType: "send_email" })]);
      const tools = createActionTools(context);
      await tools.send_email.execute({ recipient: "a@b.com", subject: "S", body: "B" });

      expect(callOrder).toEqual(["guardrails", "execute", "log"]);
    });

    it("follows guardrail → log flow for rejected execution (no execute)", async () => {
      const callOrder: string[] = [];
      mockedEvaluateGuardrails.mockImplementation(() => {
        callOrder.push("guardrails");
        return { passed: false, reason: "blocked" };
      });
      mockedExecuteAction.mockImplementation(async () => {
        callOrder.push("execute");
        return { success: true, data: {} };
      });
      mockedLogActionExecution.mockImplementation(() => {
        callOrder.push("log");
      });

      const context = makeContext([makeToolConfig({ toolType: "send_email" })]);
      const tools = createActionTools(context);
      await tools.send_email.execute({ recipient: "a@b.com", subject: "S", body: "B" });

      expect(callOrder).toEqual(["guardrails", "log"]);
    });
  });
});

import fc from "fast-check";

/**
 * Property 2: Tool Assembly Reflects Enabled State
 *
 * For any ActionConfiguration with a set of tools having various enabled/disabled states,
 * the assembled tool set returned by createActionTools() SHALL contain exactly those tools
 * whose enabled flag is true and SHALL not contain any tool whose enabled flag is false.
 *
 * Validates: Requirements 1.4, 1.5
 */
describe("Property 2: Tool Assembly Reflects Enabled State", () => {
  const ALL_TOOL_TYPES = ["send_email", "trigger_webhook", "create_ticket", "schedule_callback"] as const;

  const arbToolConfig = fc.record({
    send_email: fc.boolean(),
    trigger_webhook: fc.boolean(),
    create_ticket: fc.boolean(),
    schedule_callback: fc.boolean(),
  });

  it("returned tool set contains exactly the tools whose enabled flag is true", () => {
    fc.assert(
      fc.property(arbToolConfig, (enabledMap) => {
        const tools: IActionToolConfig[] = ALL_TOOL_TYPES.map((toolType) => ({
          toolType,
          enabled: enabledMap[toolType],
          endpointUrl: "https://api.example.com/actions",
          authMethod: "bearer" as const,
          authCredentials: { token: "test-token" },
          guardrails: [],
        }));

        const context: ActionToolContext = {
          projectId: "proj-test",
          conversationId: "conv-test",
          conversation: { metadata: {} },
          config: { tools } as unknown as IActionConfiguration,
        };

        const result = createActionTools(context);
        const resultKeys = Object.keys(result);

        // Every enabled tool must be present
        for (const toolType of ALL_TOOL_TYPES) {
          if (enabledMap[toolType]) {
            expect(result[toolType]).toBeDefined();
          } else {
            expect(result[toolType]).toBeUndefined();
          }
        }

        // The number of tools returned must equal the number of enabled tools
        const expectedCount = ALL_TOOL_TYPES.filter((t) => enabledMap[t]).length;
        expect(resultKeys.length).toBe(expectedCount);
      })
    );
  });
});
