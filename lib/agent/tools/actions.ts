import { tool } from "ai";
import { z } from "zod";
import { IActionConfiguration, IActionToolConfig, ActionToolType } from "@/lib/models/action-configuration";
import { evaluateGuardrails } from "./action-guardrails";
import { executeAction } from "./action-executor";
import { logActionExecution } from "./action-audit";

export interface ActionToolContext {
  projectId: string;
  conversationId: string;
  conversation: { metadata?: Record<string, any> };
  config: IActionConfiguration;
}

/**
 * Creates action tools based on the project's ActionConfiguration.
 * Only enabled tools are included in the returned record.
 * Each tool follows the flow: evaluate guardrails → execute HTTP request → log audit entry → return result.
 */
export function createActionTools(context: ActionToolContext): Record<string, any> {
  const tools: Record<string, any> = {};
  const { config } = context;

  for (const toolConfig of config.tools) {
    if (!toolConfig.enabled) continue;

    switch (toolConfig.toolType) {
      case "send_email":
        tools.send_email = createSendEmailTool(toolConfig, context);
        break;
      case "trigger_webhook":
        tools.trigger_webhook = createTriggerWebhookTool(toolConfig, context);
        break;
      case "create_ticket":
        tools.create_ticket = createCreateTicketTool(toolConfig, context);
        break;
      case "schedule_callback":
        tools.schedule_callback = createScheduleCallbackTool(toolConfig, context);
        break;
    }
  }

  return tools;
}

function createSendEmailTool(toolConfig: IActionToolConfig, context: ActionToolContext) {
  const { projectId, conversationId, conversation } = context;

  return tool({
    description: "Send an email on behalf of the customer. Always confirm with the customer first.",
    inputSchema: z.object({
      recipient: z.string().email().describe("Recipient email address"),
      subject: z.string().min(1).describe("Email subject line"),
      body: z.string().min(1).describe("Email body content"),
    }),
    execute: async ({ recipient, subject, body }) => {
      // Evaluate guardrails
      const guardrailResult = evaluateGuardrails(
        toolConfig,
        { recipient },
        conversation,
        "send_email"
      );
      if (!guardrailResult.passed) {
        logActionExecution(conversation, {
          toolType: "send_email",
          success: false,
          guardrailRejected: true,
          rejectionReason: guardrailResult.reason,
        });
        return { success: false, error: guardrailResult.reason };
      }

      // Execute HTTP request
      const result = await executeAction({
        toolType: "send_email",
        endpointUrl: toolConfig.endpointUrl,
        authMethod: toolConfig.authMethod,
        authCredentials: toolConfig.authCredentials,
        body: { recipient, subject, body },
        projectId,
        conversationId,
      });

      // Log audit entry
      logActionExecution(conversation, {
        toolType: "send_email",
        success: result.success,
      });

      if (result.success) {
        return { success: true, message: `Email sent to ${recipient}` };
      }
      return { success: false, error: result.error };
    },
  });
}

function createTriggerWebhookTool(toolConfig: IActionToolConfig, context: ActionToolContext) {
  const { projectId, conversationId, conversation } = context;

  return tool({
    description: "Trigger a workflow event on behalf of the customer. Always confirm with the customer first.",
    inputSchema: z.object({
      eventName: z.string().min(1).describe("Event name to trigger"),
      payload: z.record(z.any()).optional().describe("Optional key-value payload"),
    }),
    execute: async ({ eventName, payload }) => {
      // Evaluate guardrails
      const guardrailResult = evaluateGuardrails(
        toolConfig,
        { eventName },
        conversation,
        "trigger_webhook"
      );
      if (!guardrailResult.passed) {
        logActionExecution(conversation, {
          toolType: "trigger_webhook",
          success: false,
          guardrailRejected: true,
          rejectionReason: guardrailResult.reason,
        });
        return { success: false, error: guardrailResult.reason };
      }

      // Execute HTTP request (retry logic is handled by executeAction for webhooks)
      const result = await executeAction({
        toolType: "trigger_webhook",
        endpointUrl: toolConfig.endpointUrl,
        authMethod: toolConfig.authMethod,
        authCredentials: toolConfig.authCredentials,
        body: { eventName, ...(payload || {}) },
        projectId,
        conversationId,
      });

      // Log audit entry
      logActionExecution(conversation, {
        toolType: "trigger_webhook",
        success: result.success,
      });

      if (result.success) {
        return { success: true, message: `Workflow "${eventName}" triggered successfully` };
      }
      return { success: false, error: result.error };
    },
  });
}

function createCreateTicketTool(toolConfig: IActionToolConfig, context: ActionToolContext) {
  const { projectId, conversationId, conversation } = context;

  return tool({
    description: "Create a support ticket on behalf of the customer. Always confirm with the customer first.",
    inputSchema: z.object({
      title: z.string().min(1).describe("Ticket title"),
      description: z.string().min(1).describe("Ticket description"),
      priority: z.enum(["low", "medium", "high", "urgent"]).optional().describe("Ticket priority level"),
    }),
    execute: async ({ title, description, priority }) => {
      // Evaluate guardrails
      const guardrailResult = evaluateGuardrails(
        toolConfig,
        {},
        conversation,
        "create_ticket"
      );
      if (!guardrailResult.passed) {
        logActionExecution(conversation, {
          toolType: "create_ticket",
          success: false,
          guardrailRejected: true,
          rejectionReason: guardrailResult.reason,
        });
        return { success: false, error: guardrailResult.reason };
      }

      // Execute HTTP request — includes projectId and conversationId for traceability
      const result = await executeAction({
        toolType: "create_ticket",
        endpointUrl: toolConfig.endpointUrl,
        authMethod: toolConfig.authMethod,
        authCredentials: toolConfig.authCredentials,
        body: { title, description, ...(priority ? { priority } : {}), projectId, conversationId },
        projectId,
        conversationId,
      });

      // Log audit entry
      logActionExecution(conversation, {
        toolType: "create_ticket",
        success: result.success,
      });

      if (result.success) {
        const ticketId = result.data?.ticketId || result.data?.id;
        return {
          success: true,
          message: ticketId
            ? `Ticket created successfully (ID: ${ticketId})`
            : "Ticket created successfully",
        };
      }
      return { success: false, error: result.error };
    },
  });
}

function createScheduleCallbackTool(toolConfig: IActionToolConfig, context: ActionToolContext) {
  const { projectId, conversationId, conversation } = context;

  return tool({
    description: "Schedule a callback for the customer. Always confirm with the customer first.",
    inputSchema: z.object({
      dateTime: z.string().datetime().describe("Preferred date and time in ISO 8601 format"),
      contactMethod: z.string().min(1).describe("Customer phone number or contact method"),
      notes: z.string().optional().describe("Optional notes for the callback"),
    }),
    execute: async ({ dateTime, contactMethod, notes }) => {
      // Evaluate guardrails
      const guardrailResult = evaluateGuardrails(
        toolConfig,
        { dateTime },
        conversation,
        "schedule_callback"
      );
      if (!guardrailResult.passed) {
        logActionExecution(conversation, {
          toolType: "schedule_callback",
          success: false,
          guardrailRejected: true,
          rejectionReason: guardrailResult.reason,
        });
        return { success: false, error: guardrailResult.reason };
      }

      // Execute HTTP request — includes projectId and conversationId for traceability
      const result = await executeAction({
        toolType: "schedule_callback",
        endpointUrl: toolConfig.endpointUrl,
        authMethod: toolConfig.authMethod,
        authCredentials: toolConfig.authCredentials,
        body: { dateTime, contactMethod, ...(notes ? { notes } : {}), projectId, conversationId },
        projectId,
        conversationId,
      });

      // Log audit entry
      logActionExecution(conversation, {
        toolType: "schedule_callback",
        success: result.success,
      });

      if (result.success) {
        const confirmationId = result.data?.confirmationId || result.data?.id;
        return {
          success: true,
          message: confirmationId
            ? `Callback scheduled for ${dateTime} (Confirmation: ${confirmationId})`
            : `Callback scheduled for ${dateTime}`,
        };
      }
      return { success: false, error: result.error };
    },
  });
}
