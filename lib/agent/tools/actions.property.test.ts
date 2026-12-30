import { describe, it, expect, vi } from "vitest";
import fc from "fast-check";
import { createActionTools, ActionToolContext } from "./actions";
import { IActionConfiguration, IActionToolConfig, ActionToolType } from "@/lib/models/action-configuration";

// Mock dependencies since we're only testing assembly behavior
vi.mock("./action-executor", () => ({
  executeAction: vi.fn().mockResolvedValue({ success: true, data: {} }),
}));

vi.mock("./action-guardrails", () => ({
  evaluateGuardrails: vi.fn().mockReturnValue({ passed: true }),
}));

vi.mock("./action-audit", () => ({
  logActionExecution: vi.fn(),
  countActionLogs: vi.fn().mockReturnValue(0),
}));

const ALL_TOOL_TYPES: ActionToolType[] = [
  "send_email",
  "trigger_webhook",
  "create_ticket",
  "schedule_callback",
];

function makeToolConfig(toolType: ActionToolType, enabled: boolean): IActionToolConfig {
  return {
    toolType,
    enabled,
    endpointUrl: "https://api.example.com/actions",
    authMethod: "bearer",
    authCredentials: { token: "test-token" },
    guardrails: [],
  };
}

function makeContext(tools: IActionToolConfig[]): ActionToolContext {
  return {
    projectId: "proj-test",
    conversationId: "conv-test",
    conversation: { metadata: {} },
    config: { tools } as unknown as IActionConfiguration,
  };
}

/**
 * Property 2: Tool Assembly Reflects Enabled State
 *
 * For any ActionConfiguration with a set of tools having various enabled/disabled states,
 * the assembled tool set returned by createActionTools() SHALL contain exactly those tools
 * whose enabled flag is true and SHALL not contain any tool whose enabled flag is false.
 *
 * **Validates: Requirements 1.4, 1.5**
 */
describe("Property 2: Tool Assembly Reflects Enabled State", () => {
  it("returned tool set contains exactly the enabled tools and no disabled tools", () => {
    fc.assert(
      fc.property(
        fc.subarray(ALL_TOOL_TYPES, { minLength: 0, maxLength: 4 }),
        (enabledTools) => {
          // Build config with all tool types — enabled ones from the generated subarray
          const tools: IActionToolConfig[] = ALL_TOOL_TYPES.map((toolType) =>
            makeToolConfig(toolType, enabledTools.includes(toolType))
          );

          const context = makeContext(tools);
          const result = createActionTools(context);
          const resultKeys = Object.keys(result);

          // The returned keys must match exactly the enabled tool types
          const expectedKeys = enabledTools.slice().sort();
          const actualKeys = resultKeys.slice().sort();
          expect(actualKeys).toEqual(expectedKeys);

          // Every enabled tool must be present and defined
          for (const toolType of enabledTools) {
            expect(result[toolType]).toBeDefined();
          }

          // Every disabled tool must NOT be present
          const disabledTools = ALL_TOOL_TYPES.filter((t) => !enabledTools.includes(t));
          for (const toolType of disabledTools) {
            expect(result[toolType]).toBeUndefined();
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("empty configuration produces empty tool set", () => {
    fc.assert(
      fc.property(fc.constant<ActionToolType[]>([]), (_enabledTools) => {
        const context = makeContext([]);
        const result = createActionTools(context);
        expect(Object.keys(result)).toHaveLength(0);
      }),
      { numRuns: 1 }
    );
  });

  it("all tools enabled produces a tool set with exactly 4 entries", () => {
    fc.assert(
      fc.property(fc.constant(ALL_TOOL_TYPES), (enabledTools) => {
        const tools: IActionToolConfig[] = enabledTools.map((toolType) =>
          makeToolConfig(toolType, true)
        );

        const context = makeContext(tools);
        const result = createActionTools(context);

        expect(Object.keys(result)).toHaveLength(4);
        for (const toolType of ALL_TOOL_TYPES) {
          expect(result[toolType]).toBeDefined();
        }
      }),
      { numRuns: 1 }
    );
  });
});
