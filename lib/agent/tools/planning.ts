import { tool } from "ai";
import { z } from "zod";
import { randomUUID } from "crypto";

// ─── Types ──────────────────────────────────────────────────────────────────

export interface PlanStep {
  description: string;
  status: "pending" | "in_progress" | "completed";
  result?: string;
  completedAt?: string;
}

export interface Plan {
  planId: string;
  title: string;
  createdAt: string;
  steps: PlanStep[];
}

export interface PlanningToolContext {
  conversation: {
    metadata?: Record<string, any>;
    markModified: (path: string) => void;
    save: () => Promise<unknown>;
  };
}

// ─── Factory ────────────────────────────────────────────────────────────────

export function createPlanningTools(context: PlanningToolContext): Record<string, any> {
  const { conversation } = context;

  const tools: Record<string, any> = {};

  tools.create_plan = tool({
    description:
      "Declare a multi-step plan before executing a complex request (3+ tool calls). " +
      "Creates a structured plan so the customer sees progress and the business owner can audit reasoning.",
    inputSchema: z.object({
      title: z.string().min(1).describe("Short title summarizing the plan"),
      steps: z
        .array(z.string().min(1))
        .min(1, "A plan requires at least one step")
        .describe("Ordered list of step descriptions"),
    }),
    execute: async ({ title, steps }: { title: string; steps: string[] }) => {
      const plan: Plan = {
        planId: randomUUID(),
        title,
        createdAt: new Date().toISOString(),
        steps: steps.map((description) => ({
          description,
          status: "pending" as const,
        })),
      };

      // Initialize conversation.metadata and plans array if absent
      if (!conversation.metadata) {
        conversation.metadata = {};
      }
      if (!Array.isArray(conversation.metadata.plans)) {
        conversation.metadata.plans = [];
      }
      conversation.metadata.plans.push(plan);
      conversation.markModified("metadata");
      await conversation.save();

      return {
        success: true,
        planId: plan.planId,
        stepCount: plan.steps.length,
        message: `Plan created: "${title}" with ${plan.steps.length} steps`,
      };
    },
  });

  tools.update_plan_step = tool({
    description:
      "Update a plan step's status to in_progress or completed. " +
      "Returns a progress indicator for the customer. Call this before and after each step's work.",
    inputSchema: z.object({
      planId: z.string().min(1).describe("The plan identifier returned by create_plan"),
      stepIndex: z
        .number()
        .int()
        .min(0)
        .describe("Zero-based index of the step to update"),
      status: z
        .enum(["in_progress", "completed"])
        .describe("New status for the step"),
      result: z
        .string()
        .optional()
        .describe("Summary of the step result (required for completed status)"),
    }),
    execute: async ({
      planId,
      stepIndex,
      status,
      result,
    }: {
      planId: string;
      stepIndex: number;
      status: "in_progress" | "completed";
      result?: string;
    }) => {
      const plans: Plan[] = conversation.metadata?.plans || [];
      const plan = plans.find((p) => p.planId === planId);

      if (!plan) {
        return { success: false, error: `Plan not found: ${planId}` };
      }

      if (stepIndex < 0 || stepIndex >= plan.steps.length) {
        return {
          success: false,
          error: `Invalid step index: ${stepIndex}. Plan has ${plan.steps.length} steps (0-${plan.steps.length - 1}).`,
        };
      }

      const step = plan.steps[stepIndex];
      step.status = status;

      if (status === "completed") {
        step.result = result;
        step.completedAt = new Date().toISOString();
      }

      conversation.markModified("metadata");
      await conversation.save();

      // Build progress indicator
      const oneIndexed = stepIndex + 1;
      const total = plan.steps.length;

      if (status === "in_progress") {
        const progressIndicator = `Step ${oneIndexed}/${total}: ${step.description}...`;
        return { success: true, progressIndicator };
      }

      // status === "completed"
      const allCompleted = plan.steps.every((s) => s.status === "completed");
      if (allCompleted) {
        return {
          success: true,
          progressIndicator: `All ${total} steps completed.`,
          planComplete: true,
        };
      }

      return {
        success: true,
        progressIndicator: `Step ${oneIndexed}/${total} completed.`,
      };
    },
  });

  return tools;
}
