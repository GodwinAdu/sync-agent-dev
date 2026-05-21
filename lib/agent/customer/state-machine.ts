import { IConversation } from "@/lib/models/conversation";

/**
 * Conversation status type matching the Conversation model.
 */
export type ConversationStatus =
  | "open"
  | "pending_handoff"
  | "human_assigned"
  | "resolved"
  | "closed";

/**
 * Valid state transitions for the conversation state machine.
 *
 * State diagram:
 *   open → pending_handoff (escalation rule triggered)
 *   open → resolved (AI resolves)
 *   pending_handoff → human_assigned (agent accepts)
 *   pending_handoff → open (timeout fallback)
 *   human_assigned → resolved (agent resolves)
 *   resolved → open (new customer message)
 *   resolved → closed (TTL expires or manual close)
 */
const VALID_TRANSITIONS: Record<ConversationStatus, ConversationStatus[]> = {
  open: ["pending_handoff", "resolved"],
  pending_handoff: ["human_assigned", "open"],
  human_assigned: ["resolved"],
  resolved: ["open", "closed"],
  closed: [],
};

/**
 * Error thrown when an invalid state transition is attempted.
 */
export class InvalidTransitionError extends Error {
  public readonly from: ConversationStatus;
  public readonly to: ConversationStatus;

  constructor(from: ConversationStatus, to: ConversationStatus) {
    super(
      `Invalid transition: cannot move from "${from}" to "${to}". ` +
        `Valid transitions from "${from}" are: [${VALID_TRANSITIONS[from].join(", ") || "none"}].`
    );
    this.name = "InvalidTransitionError";
    this.from = from;
    this.to = to;
  }
}

/**
 * Validates whether a transition from the current status to the target status is allowed.
 *
 * @param currentStatus - The current conversation status
 * @param targetStatus - The desired target status
 * @returns true if the transition is valid
 */
export function isValidTransition(
  currentStatus: ConversationStatus,
  targetStatus: ConversationStatus
): boolean {
  const allowed = VALID_TRANSITIONS[currentStatus];
  return allowed.includes(targetStatus);
}

/**
 * Returns the list of valid target statuses from a given status.
 *
 * @param status - The current conversation status
 * @returns Array of valid target statuses
 */
export function getValidTransitions(status: ConversationStatus): ConversationStatus[] {
  return [...VALID_TRANSITIONS[status]];
}

/**
 * Validates and applies a state transition to a conversation.
 * Mutates the conversation's status field if the transition is valid.
 * Throws InvalidTransitionError if the transition is not allowed.
 *
 * @param conversation - The conversation document to transition
 * @param targetStatus - The desired target status
 * @returns The conversation with updated status
 * @throws InvalidTransitionError if the transition is invalid
 */
export function transition(
  conversation: IConversation,
  targetStatus: ConversationStatus
): IConversation {
  const currentStatus = conversation.status;

  if (!isValidTransition(currentStatus, targetStatus)) {
    throw new InvalidTransitionError(currentStatus, targetStatus);
  }

  conversation.status = targetStatus;
  return conversation;
}

/**
 * Determines whether the AI agent should generate automatic responses
 * for the given conversation.
 *
 * Returns false when:
 * - Status is "human_assigned" (human agent is handling the conversation)
 * - Status is "pending_handoff" (waiting for human agent to accept)
 *
 * Returns true for all other statuses (open, resolved, closed).
 *
 * @param conversation - The conversation to check
 * @returns true if the AI should respond, false otherwise
 */
export function shouldAIRespond(conversation: IConversation): boolean {
  return conversation.status !== "human_assigned" && conversation.status !== "pending_handoff";
}
