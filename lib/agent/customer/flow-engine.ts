import { IConversationFlow, IFlowNode } from "@/lib/models/conversation-flow";

/**
 * Represents the current state of a flow execution session.
 * This is stored in the conversation metadata to track progress through a flow.
 */
export interface FlowSession {
  flowId: string;
  flowName: string;
  currentNodeId: string;
}

/**
 * Result of attempting to match a customer message against available flow triggers.
 */
export interface FlowMatchResult {
  matched: boolean;
  flow?: IConversationFlow;
}

/**
 * Result of advancing through a flow after user input.
 */
export interface FlowStepResult {
  type: "options" | "response" | "resolve" | "escalate" | "fallback";
  /** Message content to present to the customer */
  content: string;
  /** Available options at a decision node */
  options?: string[];
  /** Updated session state (null if flow has ended) */
  session: FlowSession | null;
}

/**
 * Matches a customer message against the trigger phrases of active flows.
 * Uses case-insensitive substring matching — a flow matches if any of its
 * trigger phrases appear within the customer message.
 *
 * When multiple flows match, the one with the highest priority value is selected.
 *
 * @param message - The customer's message text
 * @param flows - Array of active conversation flows to match against
 * @returns FlowMatchResult indicating whether a flow was matched and which one
 */
export function matchTrigger(
  message: string,
  flows: IConversationFlow[]
): FlowMatchResult {
  if (!message || !flows || flows.length === 0) {
    return { matched: false };
  }

  const normalizedMessage = message.toLowerCase().trim();

  // Find all flows whose trigger phrases match the message
  const matchingFlows = flows.filter((flow) => {
    if (!flow.isActive || !flow.triggerPhrases || flow.triggerPhrases.length === 0) {
      return false;
    }
    return flow.triggerPhrases.some((phrase) => {
      const normalizedPhrase = phrase.toLowerCase().trim();
      return normalizedPhrase.length > 0 && normalizedMessage.includes(normalizedPhrase);
    });
  });

  if (matchingFlows.length === 0) {
    return { matched: false };
  }

  // Select the flow with the highest priority
  const selectedFlow = matchingFlows.reduce((best, current) =>
    current.priority > best.priority ? current : best
  );

  return { matched: true, flow: selectedFlow };
}

/**
 * Starts a flow execution by finding the entry node and returning the initial step.
 *
 * @param flow - The conversation flow to start
 * @returns The initial FlowStepResult with the entry node's content and options
 */
export function startFlow(flow: IConversationFlow): FlowStepResult {
  const entryNode = findEntryNode(flow.nodes);

  if (!entryNode) {
    // No entry node found — cannot start the flow, fallback
    return {
      type: "fallback",
      content: "",
      session: null,
    };
  }

  const flowId = flow._id ? flow._id.toString() : flow.id?.toString() ?? "";

  const session: FlowSession = {
    flowId,
    flowName: flow.name,
    currentNodeId: entryNode.id,
  };

  return buildStepResult(entryNode, session);
}

/**
 * Advances the flow based on the user's selection/input.
 *
 * If the user's input matches one of the available options at the current decision node,
 * the flow advances to the next node. If no match is found, a fallback result is returned
 * indicating the flow should be exited.
 *
 * @param userInput - The customer's response/selection
 * @param session - The current flow session state
 * @param flow - The conversation flow definition
 * @returns FlowStepResult with the next step or fallback signal
 */
export function advanceFlow(
  userInput: string,
  session: FlowSession,
  flow: IConversationFlow
): FlowStepResult {
  const nodeMap = buildNodeMap(flow.nodes);
  const currentNode = nodeMap.get(session.currentNodeId);

  if (!currentNode) {
    // Current node not found — flow is corrupted, fallback
    return {
      type: "fallback",
      content: "",
      session: null,
    };
  }

  // If the current node is a terminal, it should have been handled already
  if (currentNode.type === "terminal") {
    return buildTerminalResult(currentNode);
  }

  // Try to match user input against available options
  const matchedOption = matchOption(userInput, currentNode.options || []);

  if (!matchedOption) {
    // No matching branch — exit flow and return to free-form AI
    return {
      type: "fallback",
      content: "",
      session: null,
    };
  }

  // Advance to the next node
  const nextNode = nodeMap.get(matchedOption.nextNodeId);

  if (!nextNode) {
    // Next node doesn't exist — flow is corrupted, fallback
    return {
      type: "fallback",
      content: "",
      session: null,
    };
  }

  const updatedSession: FlowSession = {
    ...session,
    currentNodeId: nextNode.id,
  };

  return buildStepResult(nextNode, updatedSession);
}

/**
 * Finds the entry node in a flow's node list.
 * The entry node is either explicitly marked with isEntry=true,
 * or defaults to the first decision node.
 */
function findEntryNode(nodes: IFlowNode[]): IFlowNode | null {
  // First, look for an explicitly marked entry node
  const explicitEntry = nodes.find((n) => n.isEntry === true);
  if (explicitEntry) {
    return explicitEntry;
  }

  // Fallback: use the first decision node
  const firstDecision = nodes.find((n) => n.type === "decision");
  return firstDecision || null;
}

/**
 * Builds a map of node ID to node for quick lookups.
 */
function buildNodeMap(nodes: IFlowNode[]): Map<string, IFlowNode> {
  const map = new Map<string, IFlowNode>();
  for (const node of nodes) {
    map.set(node.id, node);
  }
  return map;
}

/**
 * Matches user input against available options at a decision node.
 * Uses case-insensitive matching. Supports:
 * 1. Exact label match (case-insensitive)
 * 2. Numeric index match (e.g., "1", "2")
 * 3. Substring/partial match of the label
 */
function matchOption(
  userInput: string,
  options: { label: string; nextNodeId: string }[]
): { label: string; nextNodeId: string } | null {
  if (!options || options.length === 0) {
    return null;
  }

  const normalizedInput = userInput.toLowerCase().trim();

  if (!normalizedInput) {
    return null;
  }

  // 1. Try exact match (case-insensitive)
  const exactMatch = options.find(
    (opt) => opt.label.toLowerCase().trim() === normalizedInput
  );
  if (exactMatch) {
    return exactMatch;
  }

  // 2. Try numeric index (1-based)
  const numericIndex = parseInt(normalizedInput, 10);
  if (!isNaN(numericIndex) && numericIndex >= 1 && numericIndex <= options.length) {
    return options[numericIndex - 1];
  }

  // 3. Try substring match — input is contained in label or label is contained in input
  const substringMatch = options.find(
    (opt) => {
      const normalizedLabel = opt.label.toLowerCase().trim();
      return normalizedLabel.includes(normalizedInput) || normalizedInput.includes(normalizedLabel);
    }
  );
  if (substringMatch) {
    return substringMatch;
  }

  return null;
}

/**
 * Builds the appropriate FlowStepResult based on the node type.
 */
function buildStepResult(node: IFlowNode, session: FlowSession): FlowStepResult {
  switch (node.type) {
    case "terminal":
      return buildTerminalResult(node);

    case "decision":
      return {
        type: "options",
        content: node.content,
        options: (node.options || []).map((opt) => opt.label),
        session,
      };

    case "response":
      // Response nodes display content and then auto-advance if they have options
      if (node.options && node.options.length > 0) {
        return {
          type: "options",
          content: node.content,
          options: node.options.map((opt) => opt.label),
          session,
        };
      }
      // Response node with no options — treat as a dead end, fallback
      return {
        type: "response",
        content: node.content,
        session: null,
      };

    default:
      return {
        type: "fallback",
        content: "",
        session: null,
      };
  }
}

/**
 * Builds a terminal result based on the terminal action.
 */
function buildTerminalResult(node: IFlowNode): FlowStepResult {
  if (node.terminalAction === "escalate") {
    return {
      type: "escalate",
      content: node.content,
      session: null,
    };
  }

  // Default terminal action is "resolve"
  return {
    type: "resolve",
    content: node.content,
    session: null,
  };
}
