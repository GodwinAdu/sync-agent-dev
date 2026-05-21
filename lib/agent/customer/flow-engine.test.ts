import { describe, it, expect } from "vitest";
import {
  matchTrigger,
  startFlow,
  advanceFlow,
  FlowSession,
} from "./flow-engine";
import { IConversationFlow, IFlowNode } from "@/lib/models/conversation-flow";

// Helper to create a minimal flow for testing
function createFlow(overrides: Partial<IConversationFlow> = {}): IConversationFlow {
  return {
    _id: "flow-1",
    id: "flow-1",
    projectId: "project-1" as any,
    name: "Test Flow",
    triggerPhrases: ["cancel subscription", "cancel my plan"],
    priority: 10,
    isActive: true,
    nodes: [
      {
        id: "node-1",
        type: "decision",
        content: "Why do you want to cancel?",
        isEntry: true,
        options: [
          { label: "Too expensive", nextNodeId: "node-2" },
          { label: "Not using it", nextNodeId: "node-3" },
        ],
      },
      {
        id: "node-2",
        type: "decision",
        content: "Would you like to try our cheaper plan?",
        options: [
          { label: "Yes", nextNodeId: "node-4" },
          { label: "No", nextNodeId: "node-5" },
        ],
      },
      {
        id: "node-3",
        type: "terminal",
        content: "We're sorry to see you go. Your subscription has been cancelled.",
        terminalAction: "resolve",
      },
      {
        id: "node-4",
        type: "terminal",
        content: "Great! I'll connect you with our team to set that up.",
        terminalAction: "escalate",
      },
      {
        id: "node-5",
        type: "terminal",
        content: "Your subscription has been cancelled. Thank you for being a customer.",
        terminalAction: "resolve",
      },
    ],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as unknown as IConversationFlow;
}

describe("flow-engine", () => {
  describe("matchTrigger", () => {
    it("should match a message containing a trigger phrase", () => {
      const flows = [createFlow()];
      const result = matchTrigger("I want to cancel subscription please", flows);
      expect(result.matched).toBe(true);
      expect(result.flow).toBeDefined();
      expect(result.flow!.name).toBe("Test Flow");
    });

    it("should match case-insensitively", () => {
      const flows = [createFlow()];
      const result = matchTrigger("CANCEL SUBSCRIPTION", flows);
      expect(result.matched).toBe(true);
    });

    it("should not match when no trigger phrases match", () => {
      const flows = [createFlow()];
      const result = matchTrigger("What is my account balance?", flows);
      expect(result.matched).toBe(false);
      expect(result.flow).toBeUndefined();
    });

    it("should select the highest priority flow when multiple match", () => {
      const lowPriority = createFlow({
        _id: "flow-low" as any,
        name: "Low Priority",
        triggerPhrases: ["cancel"],
        priority: 5,
      });
      const highPriority = createFlow({
        _id: "flow-high" as any,
        name: "High Priority",
        triggerPhrases: ["cancel"],
        priority: 20,
      });
      const flows = [lowPriority, highPriority];
      const result = matchTrigger("I want to cancel", flows);
      expect(result.matched).toBe(true);
      expect(result.flow!.name).toBe("High Priority");
    });

    it("should skip inactive flows", () => {
      const flows = [createFlow({ isActive: false })];
      const result = matchTrigger("cancel subscription", flows);
      expect(result.matched).toBe(false);
    });

    it("should return not matched for empty message", () => {
      const flows = [createFlow()];
      const result = matchTrigger("", flows);
      expect(result.matched).toBe(false);
    });

    it("should return not matched for empty flows array", () => {
      const result = matchTrigger("cancel subscription", []);
      expect(result.matched).toBe(false);
    });
  });

  describe("startFlow", () => {
    it("should return the entry node content and options", () => {
      const flow = createFlow();
      const result = startFlow(flow);
      expect(result.type).toBe("options");
      expect(result.content).toBe("Why do you want to cancel?");
      expect(result.options).toEqual(["Too expensive", "Not using it"]);
      expect(result.session).not.toBeNull();
      expect(result.session!.currentNodeId).toBe("node-1");
    });

    it("should use the first decision node if no explicit entry node", () => {
      const flow = createFlow({
        nodes: [
          {
            id: "d1",
            type: "decision",
            content: "Choose one:",
            options: [{ label: "A", nextNodeId: "t1" }],
          },
          {
            id: "t1",
            type: "terminal",
            content: "Done",
            terminalAction: "resolve",
          },
        ] as IFlowNode[],
      });
      const result = startFlow(flow);
      expect(result.type).toBe("options");
      expect(result.session!.currentNodeId).toBe("d1");
    });

    it("should return fallback if no entry or decision node exists", () => {
      const flow = createFlow({
        nodes: [
          {
            id: "t1",
            type: "terminal",
            content: "Done",
            terminalAction: "resolve",
          },
        ] as IFlowNode[],
      });
      const result = startFlow(flow);
      expect(result.type).toBe("fallback");
      expect(result.session).toBeNull();
    });
  });

  describe("advanceFlow", () => {
    it("should advance to the next node on exact option match", () => {
      const flow = createFlow();
      const session: FlowSession = {
        flowId: "flow-1",
        flowName: "Test Flow",
        currentNodeId: "node-1",
      };
      const result = advanceFlow("Too expensive", session, flow);
      expect(result.type).toBe("options");
      expect(result.content).toBe("Would you like to try our cheaper plan?");
      expect(result.session!.currentNodeId).toBe("node-2");
    });

    it("should advance on case-insensitive match", () => {
      const flow = createFlow();
      const session: FlowSession = {
        flowId: "flow-1",
        flowName: "Test Flow",
        currentNodeId: "node-1",
      };
      const result = advanceFlow("too expensive", session, flow);
      expect(result.type).toBe("options");
      expect(result.session!.currentNodeId).toBe("node-2");
    });

    it("should advance on numeric index selection", () => {
      const flow = createFlow();
      const session: FlowSession = {
        flowId: "flow-1",
        flowName: "Test Flow",
        currentNodeId: "node-1",
      };
      const result = advanceFlow("2", session, flow);
      // node-3 is terminal with resolve action
      expect(result.type).toBe("resolve");
      expect(result.session).toBeNull();
    });

    it("should return fallback when input matches no option", () => {
      const flow = createFlow();
      const session: FlowSession = {
        flowId: "flow-1",
        flowName: "Test Flow",
        currentNodeId: "node-1",
      };
      const result = advanceFlow("something completely unrelated", session, flow);
      expect(result.type).toBe("fallback");
      expect(result.session).toBeNull();
    });

    it("should handle terminal node with resolve action", () => {
      const flow = createFlow();
      const session: FlowSession = {
        flowId: "flow-1",
        flowName: "Test Flow",
        currentNodeId: "node-1",
      };
      // Select "Not using it" which goes to node-3 (terminal/resolve)
      const result = advanceFlow("Not using it", session, flow);
      expect(result.type).toBe("resolve");
      expect(result.content).toBe(
        "We're sorry to see you go. Your subscription has been cancelled."
      );
      expect(result.session).toBeNull();
    });

    it("should handle terminal node with escalate action", () => {
      const flow = createFlow();
      // Start at node-2 and select "Yes" to go to node-4 (terminal/escalate)
      const session: FlowSession = {
        flowId: "flow-1",
        flowName: "Test Flow",
        currentNodeId: "node-2",
      };
      const result = advanceFlow("Yes", session, flow);
      expect(result.type).toBe("escalate");
      expect(result.content).toBe(
        "Great! I'll connect you with our team to set that up."
      );
      expect(result.session).toBeNull();
    });

    it("should return fallback when current node is not found", () => {
      const flow = createFlow();
      const session: FlowSession = {
        flowId: "flow-1",
        flowName: "Test Flow",
        currentNodeId: "nonexistent-node",
      };
      const result = advanceFlow("anything", session, flow);
      expect(result.type).toBe("fallback");
      expect(result.session).toBeNull();
    });

    it("should support partial/substring matching of options", () => {
      const flow = createFlow();
      const session: FlowSession = {
        flowId: "flow-1",
        flowName: "Test Flow",
        currentNodeId: "node-1",
      };
      // "expensive" is a substring of "Too expensive"
      const result = advanceFlow("expensive", session, flow);
      expect(result.type).toBe("options");
      expect(result.session!.currentNodeId).toBe("node-2");
    });
  });

  describe("full flow traversal", () => {
    it("should complete a full flow from trigger to resolution", () => {
      const flow = createFlow();

      // Step 1: Match trigger
      const match = matchTrigger("I want to cancel subscription", [flow]);
      expect(match.matched).toBe(true);

      // Step 2: Start flow
      const start = startFlow(match.flow!);
      expect(start.type).toBe("options");
      expect(start.session).not.toBeNull();

      // Step 3: Select "Not using it" → terminal resolve
      const step = advanceFlow("Not using it", start.session!, flow);
      expect(step.type).toBe("resolve");
      expect(step.session).toBeNull();
    });

    it("should complete a multi-step flow to escalation", () => {
      const flow = createFlow();

      const start = startFlow(flow);
      expect(start.session).not.toBeNull();

      // Select "Too expensive" → node-2
      const step1 = advanceFlow("Too expensive", start.session!, flow);
      expect(step1.type).toBe("options");
      expect(step1.session).not.toBeNull();

      // Select "Yes" → node-4 (escalate)
      const step2 = advanceFlow("Yes", step1.session!, flow);
      expect(step2.type).toBe("escalate");
      expect(step2.session).toBeNull();
    });
  });
});
