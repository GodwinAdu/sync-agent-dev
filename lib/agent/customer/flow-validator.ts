import { IConversationFlow, IFlowNode } from "@/lib/models/conversation-flow";

/**
 * Result of flow validation. If valid is false, errors contains
 * descriptive messages explaining the structural issues.
 */
export interface FlowValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validates a conversation flow definition for structural correctness.
 *
 * Checks performed:
 * 1. At least one trigger condition (triggerPhrases)
 * 2. At least one decision node
 * 3. At least one terminal node
 * 4. No circular references (DFS cycle detection)
 * 5. No non-terminal nodes with missing outgoing branches
 *
 * @param flow - The conversation flow to validate (partial, only needs triggerPhrases and nodes)
 * @returns Validation result with descriptive error messages
 */
export function validateFlow(
  flow: Pick<IConversationFlow, "triggerPhrases" | "nodes">
): FlowValidationResult {
  const errors: string[] = [];

  // 1. Validate at least one trigger condition
  if (!flow.triggerPhrases || flow.triggerPhrases.length === 0) {
    errors.push(
      "Flow must have at least one trigger condition. Add one or more trigger phrases."
    );
  } else {
    // Check that trigger phrases are non-empty strings
    const nonEmpty = flow.triggerPhrases.filter((p) => p.trim().length > 0);
    if (nonEmpty.length === 0) {
      errors.push(
        "Flow must have at least one non-empty trigger phrase."
      );
    }
  }

  // 2. Validate at least one decision node
  const decisionNodes = (flow.nodes || []).filter((n) => n.type === "decision");
  if (decisionNodes.length === 0) {
    errors.push(
      "Flow must contain at least one decision node. Decision nodes present options for the customer to choose from."
    );
  }

  // 3. Validate at least one terminal node
  const terminalNodes = (flow.nodes || []).filter((n) => n.type === "terminal");
  if (terminalNodes.length === 0) {
    errors.push(
      "Flow must contain at least one terminal node. Terminal nodes end the flow with a resolve or escalate action."
    );
  }

  // Build a node map for graph traversal
  const nodeMap = new Map<string, IFlowNode>();
  for (const node of flow.nodes || []) {
    nodeMap.set(node.id, node);
  }

  // 4. Detect non-terminal nodes with no outgoing branches
  const deadEndErrors = detectDeadEnds(flow.nodes || [], nodeMap);
  errors.push(...deadEndErrors);

  // 5. Detect circular references using DFS
  const cycleErrors = detectCycles(flow.nodes || [], nodeMap);
  errors.push(...cycleErrors);

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Detects non-terminal nodes that have no outgoing branches.
 * A non-terminal node (decision or response) must have at least one option
 * pointing to another node.
 */
function detectDeadEnds(
  nodes: IFlowNode[],
  nodeMap: Map<string, IFlowNode>
): string[] {
  const errors: string[] = [];

  for (const node of nodes) {
    if (node.type === "terminal") {
      continue;
    }

    const hasOptions = node.options && node.options.length > 0;
    if (!hasOptions) {
      errors.push(
        `Node "${node.id}" (type: ${node.type}) has no outgoing branches. ` +
          `Non-terminal nodes must have at least one option leading to another node, or be marked as terminal.`
      );
    }
  }

  return errors;
}

/**
 * Detects circular references in the flow graph using DFS cycle detection.
 * Uses a standard three-color (white/gray/black) DFS approach.
 *
 * White = unvisited, Gray = in current DFS path, Black = fully processed
 */
function detectCycles(
  nodes: IFlowNode[],
  nodeMap: Map<string, IFlowNode>
): string[] {
  const errors: string[] = [];

  const WHITE = 0;
  const GRAY = 1;
  const BLACK = 2;

  const color = new Map<string, number>();
  for (const node of nodes) {
    color.set(node.id, WHITE);
  }

  // Track the path for descriptive error messages
  const path: string[] = [];

  function dfs(nodeId: string): boolean {
    const nodeColor = color.get(nodeId);

    // If node doesn't exist in the graph, skip (dangling reference)
    if (nodeColor === undefined) {
      return false;
    }

    if (nodeColor === GRAY) {
      // Found a cycle — build descriptive path
      const cycleStart = path.indexOf(nodeId);
      const cyclePath = [...path.slice(cycleStart), nodeId];
      errors.push(
        `Circular reference detected: ${cyclePath.join(" → ")}. ` +
          `Flows must not contain cycles as they would trap the customer in an infinite loop.`
      );
      return true;
    }

    if (nodeColor === BLACK) {
      return false;
    }

    // Mark as in-progress
    color.set(nodeId, GRAY);
    path.push(nodeId);

    const node = nodeMap.get(nodeId);
    if (node && node.options) {
      for (const option of node.options) {
        if (dfs(option.nextNodeId)) {
          // Cycle already reported, stop further DFS from this branch
          // but continue checking other branches for additional cycles
        }
      }
    }

    // Mark as fully processed
    path.pop();
    color.set(nodeId, BLACK);
    return false;
  }

  // Run DFS from every node to catch disconnected subgraphs
  for (const node of nodes) {
    if (color.get(node.id) === WHITE) {
      dfs(node.id);
    }
  }

  return errors;
}
