import { describe, it, expect, vi, beforeEach } from "vitest";
import { createPlanningTools, PlanningToolContext, Plan } from "./planning";

function makeConversation(metadata?: Record<string, any>) {
  return {
    metadata: metadata ?? undefined,
    markModified: vi.fn(),
    save: vi.fn().mockResolvedValue(undefined),
  };
}

function makeContext(conversation = makeConversation()): PlanningToolContext {
  return { conversation };
}

describe("createPlanningTools", () => {
  describe("factory function", () => {
    it("returns an object with create_plan and update_plan_step tools", () => {
      const tools = createPlanningTools(makeContext());
      expect(tools.create_plan).toBeDefined();
      expect(tools.update_plan_step).toBeDefined();
      expect(Object.keys(tools)).toHaveLength(2);
    });

    it("each tool has an execute function", () => {
      const tools = createPlanningTools(makeContext());
      expect(typeof tools.create_plan.execute).toBe("function");
      expect(typeof tools.update_plan_step.execute).toBe("function");
    });
  });

  describe("create_plan tool", () => {
    let conversation: ReturnType<typeof makeConversation>;
    let tools: Record<string, any>;

    beforeEach(() => {
      conversation = makeConversation();
      tools = createPlanningTools({ conversation });
    });

    it("creates a plan with correct structure and returns success", async () => {
      const result = await tools.create_plan.execute({
        title: "Look up order and refund",
        steps: ["Find order", "Check eligibility", "Process refund"],
      });

      expect(result.success).toBe(true);
      expect(result.planId).toBeDefined();
      expect(result.planId.length).toBeGreaterThan(0);
      expect(result.stepCount).toBe(3);
      expect(result.message).toBe('Plan created: "Look up order and refund" with 3 steps');
    });

    it("persists the plan to conversation.metadata.plans[]", async () => {
      await tools.create_plan.execute({
        title: "Test plan",
        steps: ["Step A", "Step B"],
      });

      expect(conversation.metadata).toBeDefined();
      expect(conversation.metadata!.plans).toHaveLength(1);

      const plan: Plan = conversation.metadata!.plans[0];
      expect(plan.planId).toBeDefined();
      expect(plan.title).toBe("Test plan");
      expect(plan.createdAt).toBeDefined();
      expect(new Date(plan.createdAt).toISOString()).toBe(plan.createdAt);
      expect(plan.steps).toHaveLength(2);
      expect(plan.steps[0]).toEqual({ description: "Step A", status: "pending" });
      expect(plan.steps[1]).toEqual({ description: "Step B", status: "pending" });
    });

    it("initializes conversation.metadata if absent", async () => {
      const conv = makeConversation(undefined);
      const t = createPlanningTools({ conversation: conv });

      await t.create_plan.execute({ title: "New", steps: ["Do something"] });

      expect(conv.metadata).toBeDefined();
      expect(conv.metadata!.plans).toHaveLength(1);
    });

    it("initializes conversation.metadata.plans if not an array", async () => {
      const conv = makeConversation({ someOtherField: "value" });
      const t = createPlanningTools({ conversation: conv });

      await t.create_plan.execute({ title: "Plan", steps: ["Step 1"] });

      expect(Array.isArray(conv.metadata!.plans)).toBe(true);
      expect(conv.metadata!.plans).toHaveLength(1);
      expect(conv.metadata!.someOtherField).toBe("value");
    });

    it("appends multiple plans to the array", async () => {
      await tools.create_plan.execute({ title: "Plan 1", steps: ["A"] });
      await tools.create_plan.execute({ title: "Plan 2", steps: ["B", "C"] });

      expect(conversation.metadata!.plans).toHaveLength(2);
      expect(conversation.metadata!.plans[0].title).toBe("Plan 1");
      expect(conversation.metadata!.plans[1].title).toBe("Plan 2");
    });

    it("calls markModified and save", async () => {
      await tools.create_plan.execute({ title: "Test", steps: ["Do it"] });

      expect(conversation.markModified).toHaveBeenCalledWith("metadata");
      expect(conversation.save).toHaveBeenCalled();
    });

    it("generates unique planIds for each plan", async () => {
      const r1 = await tools.create_plan.execute({ title: "Plan 1", steps: ["A"] });
      const r2 = await tools.create_plan.execute({ title: "Plan 2", steps: ["B"] });

      expect(r1.planId).not.toBe(r2.planId);
    });

    it("all steps are initialized to pending with no result or completedAt", async () => {
      await tools.create_plan.execute({
        title: "Test",
        steps: ["Step 1", "Step 2", "Step 3"],
      });

      const plan: Plan = conversation.metadata!.plans[0];
      for (const step of plan.steps) {
        expect(step.status).toBe("pending");
        expect(step.result).toBeUndefined();
        expect(step.completedAt).toBeUndefined();
      }
    });
  });

  describe("update_plan_step tool", () => {
    let conversation: ReturnType<typeof makeConversation>;
    let tools: Record<string, any>;
    let planId: string;

    beforeEach(async () => {
      conversation = makeConversation();
      tools = createPlanningTools({ conversation });

      const result = await tools.create_plan.execute({
        title: "Test plan",
        steps: ["Find order", "Check eligibility", "Process refund"],
      });
      planId = result.planId;
    });

    it("returns error when plan is not found", async () => {
      const result = await tools.update_plan_step.execute({
        planId: "non-existent-id",
        stepIndex: 0,
        status: "in_progress",
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain("not found");
    });

    it("returns error when step index is out of bounds", async () => {
      const result = await tools.update_plan_step.execute({
        planId,
        stepIndex: 5,
        status: "in_progress",
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain("Invalid step index");
    });

    it("sets step to in_progress and returns progress indicator", async () => {
      const result = await tools.update_plan_step.execute({
        planId,
        stepIndex: 0,
        status: "in_progress",
      });

      expect(result.success).toBe(true);
      expect(result.progressIndicator).toBe("Step 1/3: Find order...");

      const plan: Plan = conversation.metadata!.plans[0];
      expect(plan.steps[0].status).toBe("in_progress");
      expect(plan.steps[0].completedAt).toBeUndefined();
    });

    it("sets step to completed with result and completedAt", async () => {
      const result = await tools.update_plan_step.execute({
        planId,
        stepIndex: 1,
        status: "completed",
        result: "Order #12345 found",
      });

      expect(result.success).toBe(true);
      expect(result.progressIndicator).toBe("Step 2/3 completed.");

      const plan: Plan = conversation.metadata!.plans[0];
      expect(plan.steps[1].status).toBe("completed");
      expect(plan.steps[1].result).toBe("Order #12345 found");
      expect(plan.steps[1].completedAt).toBeDefined();
      expect(new Date(plan.steps[1].completedAt!).toISOString()).toBe(plan.steps[1].completedAt);
    });

    it("returns planComplete: true when all steps are completed", async () => {
      // Complete all three steps
      await tools.update_plan_step.execute({
        planId,
        stepIndex: 0,
        status: "completed",
        result: "Done 1",
      });
      await tools.update_plan_step.execute({
        planId,
        stepIndex: 1,
        status: "completed",
        result: "Done 2",
      });
      const result = await tools.update_plan_step.execute({
        planId,
        stepIndex: 2,
        status: "completed",
        result: "Done 3",
      });

      expect(result.success).toBe(true);
      expect(result.planComplete).toBe(true);
      expect(result.progressIndicator).toBe("All 3 steps completed.");
    });

    it("does not return planComplete when not all steps are completed", async () => {
      await tools.update_plan_step.execute({
        planId,
        stepIndex: 0,
        status: "completed",
        result: "Done",
      });

      const result = await tools.update_plan_step.execute({
        planId,
        stepIndex: 1,
        status: "completed",
        result: "Done too",
      });

      expect(result.planComplete).toBeUndefined();
      expect(result.progressIndicator).toBe("Step 2/3 completed.");
    });

    it("calls markModified and save on update", async () => {
      conversation.markModified.mockClear();
      conversation.save.mockClear();

      await tools.update_plan_step.execute({
        planId,
        stepIndex: 0,
        status: "in_progress",
      });

      expect(conversation.markModified).toHaveBeenCalledWith("metadata");
      expect(conversation.save).toHaveBeenCalled();
    });

    it("allows completing a step without a result (result is optional)", async () => {
      const result = await tools.update_plan_step.execute({
        planId,
        stepIndex: 0,
        status: "completed",
      });

      expect(result.success).toBe(true);
      const plan: Plan = conversation.metadata!.plans[0];
      expect(plan.steps[0].status).toBe("completed");
      expect(plan.steps[0].result).toBeUndefined();
      expect(plan.steps[0].completedAt).toBeDefined();
    });

    it("progress indicator for in_progress uses correct 1-indexed format", async () => {
      const result = await tools.update_plan_step.execute({
        planId,
        stepIndex: 2,
        status: "in_progress",
      });

      expect(result.progressIndicator).toBe("Step 3/3: Process refund...");
    });
  });
});
