/**
 * Property-Based Tests for Guardrail Evaluator and Audit Logger
 *
 * Properties 4–7: Guardrail enforcement (domain, rate limit, event name, scheduling window)
 * Property 11: Audit logging completeness
 *
 * Uses Vitest + fast-check
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { evaluateGuardrails, isWithinSchedulingWindow } from "./action-guardrails";
import { logActionExecution, countActionLogs } from "./action-audit";
import type { IActionToolConfig } from "@/lib/models/action-configuration";
import type { ActionToolType } from "./action-audit";

// ─── Helpers ────────────────────────────────────────────────────────────────

const TOOL_TYPES: ActionToolType[] = [
  "send_email",
  "trigger_webhook",
  "create_ticket",
  "schedule_callback",
];

function makeToolConfig(overrides: Partial<IActionToolConfig>): IActionToolConfig {
  return {
    toolType: "send_email",
    enabled: true,
    endpointUrl: "https://example.com/api",
    authMethod: "bearer",
    authCredentials: { token: "test" },
    guardrails: [],
    ...overrides,
  };
}

// ─── Property 4: Guardrail Domain Enforcement ───────────────────────────────

describe("Feature: agent-action-tools, Property 4: Guardrail Domain Enforcement", () => {
  /**
   * **Validates: Requirements 3.3, 7.1, 7.5**
   *
   * For any email recipient address and any approved domains list configured
   * as a guardrail, evaluateGuardrails() SHALL return passed: false if and
   * only if the recipient's domain is not present in the approved domains list.
   */

  /** Arbitrary for a valid domain (lowercase alphanumeric + dots) */
  const domainArb = fc
    .tuple(
      fc.stringMatching(/^[a-z][a-z0-9]{1,10}$/),
      fc.stringMatching(/^[a-z]{2,5}$/)
    )
    .map(([name, tld]) => `${name}.${tld}`);

  /** Arbitrary for a local part of an email */
  const localPartArb = fc.stringMatching(/^[a-z][a-z0-9._%+\-]{0,15}$/);

  it("passes when recipient domain is in the approved list", () => {
    fc.assert(
      fc.property(
        localPartArb,
        domainArb,
        fc.array(domainArb, { minLength: 0, maxLength: 5 }),
        (local, domain, extraDomains) => {
          const approvedDomains = [domain, ...extraDomains];
          const recipient = `${local}@${domain}`;

          const config = makeToolConfig({
            toolType: "send_email",
            guardrails: [
              { type: "approved_domains", config: { domains: approvedDomains } },
            ],
          });

          const result = evaluateGuardrails(
            config,
            { recipient },
            { metadata: {} },
            "send_email"
          );

          expect(result.passed).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("rejects when recipient domain is NOT in the approved list", () => {
    fc.assert(
      fc.property(
        localPartArb,
        domainArb,
        fc.array(domainArb, { minLength: 1, maxLength: 5 }),
        (local, recipientDomain, approvedDomains) => {
          // Ensure the recipient domain is NOT in the approved list
          const filtered = approvedDomains.filter((d) => d !== recipientDomain);
          // Need at least one approved domain that's different
          fc.pre(filtered.length > 0);

          const recipient = `${local}@${recipientDomain}`;

          const config = makeToolConfig({
            toolType: "send_email",
            guardrails: [
              { type: "approved_domains", config: { domains: filtered } },
            ],
          });

          const result = evaluateGuardrails(
            config,
            { recipient },
            { metadata: {} },
            "send_email"
          );

          expect(result.passed).toBe(false);
          expect(result.reason).toBeDefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  it("domain matching is case-insensitive", () => {
    fc.assert(
      fc.property(
        localPartArb,
        domainArb,
        fc.constantFrom("upper", "lower", "mixed") as fc.Arbitrary<string>,
        (local, domain, caseStyle) => {
          let recipientDomain: string;
          if (caseStyle === "upper") {
            recipientDomain = domain.toUpperCase();
          } else if (caseStyle === "mixed") {
            recipientDomain = domain
              .split("")
              .map((c, i) => (i % 2 === 0 ? c.toUpperCase() : c))
              .join("");
          } else {
            recipientDomain = domain;
          }

          const recipient = `${local}@${recipientDomain}`;
          const config = makeToolConfig({
            toolType: "send_email",
            guardrails: [
              { type: "approved_domains", config: { domains: [domain] } },
            ],
          });

          const result = evaluateGuardrails(
            config,
            { recipient },
            { metadata: {} },
            "send_email"
          );

          expect(result.passed).toBe(true);
        }
      ),
      { numRuns: 50 }
    );
  });
});

// ─── Property 5: Guardrail Rate Limit Enforcement ───────────────────────────

describe("Feature: agent-action-tools, Property 5: Guardrail Rate Limit Enforcement", () => {
  /**
   * **Validates: Requirements 3.4, 5.6, 7.1**
   *
   * For any conversation with N successful action executions of a given tool
   * type and a max_per_conversation guardrail set to M, evaluateGuardrails()
   * SHALL return passed: false if and only if N >= M.
   */

  const toolTypeArb = fc.constantFrom(...TOOL_TYPES);

  /** Create a conversation with N successful logs for the given tool type */
  function makeConversationWithLogs(
    toolType: ActionToolType,
    successCount: number
  ): { metadata: Record<string, any> } {
    const conversation: { metadata: Record<string, any> } = { metadata: {} };
    for (let i = 0; i < successCount; i++) {
      logActionExecution(conversation, { toolType, success: true });
    }
    return conversation;
  }

  it("passes when successful count is below the max", () => {
    fc.assert(
      fc.property(
        toolTypeArb,
        fc.integer({ min: 1, max: 50 }),
        fc.integer({ min: 0, max: 49 }),
        (toolType, max, successCount) => {
          fc.pre(successCount < max);

          const conversation = makeConversationWithLogs(toolType, successCount);
          const config = makeToolConfig({
            toolType,
            guardrails: [
              { type: "max_per_conversation", config: { max } },
            ],
          });

          const result = evaluateGuardrails(
            config,
            {},
            conversation,
            toolType
          );

          expect(result.passed).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("rejects when successful count equals or exceeds the max", () => {
    fc.assert(
      fc.property(
        toolTypeArb,
        fc.integer({ min: 1, max: 20 }),
        fc.integer({ min: 0, max: 10 }),
        (toolType, max, extra) => {
          const successCount = max + extra; // N >= M

          const conversation = makeConversationWithLogs(toolType, successCount);
          const config = makeToolConfig({
            toolType,
            guardrails: [
              { type: "max_per_conversation", config: { max } },
            ],
          });

          const result = evaluateGuardrails(
            config,
            {},
            conversation,
            toolType
          );

          expect(result.passed).toBe(false);
          expect(result.reason).toBeDefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  it("only counts successful logs (failed logs do not count toward the limit)", () => {
    fc.assert(
      fc.property(
        toolTypeArb,
        fc.integer({ min: 2, max: 20 }),
        fc.integer({ min: 1, max: 10 }),
        (toolType, max, failedCount) => {
          // Create conversation with 0 successful and some failed logs
          const conversation: { metadata: Record<string, any> } = { metadata: {} };
          for (let i = 0; i < failedCount; i++) {
            logActionExecution(conversation, { toolType, success: false });
          }

          const config = makeToolConfig({
            toolType,
            guardrails: [
              { type: "max_per_conversation", config: { max } },
            ],
          });

          const result = evaluateGuardrails(
            config,
            {},
            conversation,
            toolType
          );

          // Since successful count is 0 (less than max >= 2), should pass
          expect(result.passed).toBe(true);
        }
      ),
      { numRuns: 50 }
    );
  });
});

// ─── Property 6: Guardrail Event Name Enforcement ───────────────────────────

describe("Feature: agent-action-tools, Property 6: Guardrail Event Name Enforcement", () => {
  /**
   * **Validates: Requirements 4.3, 7.1**
   *
   * For any event name and an allowed_events guardrail containing a list of
   * permitted event names, evaluateGuardrails() SHALL return passed: false
   * if and only if the event name is not in the permitted list.
   */

  const eventNameArb = fc.stringMatching(/^[a-z][a-z0-9_.\-]{1,30}$/);

  it("passes when the event name is in the allowed list", () => {
    fc.assert(
      fc.property(
        eventNameArb,
        fc.array(eventNameArb, { minLength: 0, maxLength: 5 }),
        (eventName, extraEvents) => {
          const allowedEvents = [eventName, ...extraEvents];

          const config = makeToolConfig({
            toolType: "trigger_webhook",
            guardrails: [
              { type: "allowed_events", config: { events: allowedEvents } },
            ],
          });

          const result = evaluateGuardrails(
            config,
            { eventName },
            { metadata: {} },
            "trigger_webhook"
          );

          expect(result.passed).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("rejects when the event name is NOT in the allowed list", () => {
    fc.assert(
      fc.property(
        eventNameArb,
        fc.array(eventNameArb, { minLength: 1, maxLength: 5 }),
        (eventName, allowedEvents) => {
          // Ensure the event name is not in the allowed list
          const filtered = allowedEvents.filter((e) => e !== eventName);
          fc.pre(filtered.length > 0);

          const config = makeToolConfig({
            toolType: "trigger_webhook",
            guardrails: [
              { type: "allowed_events", config: { events: filtered } },
            ],
          });

          const result = evaluateGuardrails(
            config,
            { eventName },
            { metadata: {} },
            "trigger_webhook"
          );

          expect(result.passed).toBe(false);
          expect(result.reason).toBeDefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  it("event name matching is exact (case-sensitive)", () => {
    fc.assert(
      fc.property(eventNameArb, (eventName) => {
        const upperEvent = eventName.toUpperCase();
        // Only test when case change produces a different string
        fc.pre(upperEvent !== eventName);

        const config = makeToolConfig({
          toolType: "trigger_webhook",
          guardrails: [
            { type: "allowed_events", config: { events: [eventName] } },
          ],
        });

        const result = evaluateGuardrails(
          config,
          { eventName: upperEvent },
          { metadata: {} },
          "trigger_webhook"
        );

        expect(result.passed).toBe(false);
      }),
      { numRuns: 50 }
    );
  });
});

// ─── Property 7: Guardrail Scheduling Window Enforcement ────────────────────

describe("Feature: agent-action-tools, Property 7: Guardrail Scheduling Window Enforcement", () => {
  /**
   * **Validates: Requirements 6.6, 7.1**
   *
   * For any requested ISO 8601 datetime and a scheduling_window guardrail
   * defining allowed hours and max days in advance, evaluateGuardrails()
   * SHALL return passed: false if and only if the requested time falls outside
   * the configured window.
   */

  it("accepts times within the scheduling window (correct hour, within max days)", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 12 }), // startHour
        fc.integer({ min: 13, max: 23 }), // endHour (always > startHour)
        fc.integer({ min: 1, max: 30 }), // maxDaysInAdvance
        fc.integer({ min: 0, max: 11 }), // hourOffset within the window
        fc.integer({ min: 0, max: 28 }), // dayOffset
        (startHour, endHour, maxDaysInAdvance, hourOffset, dayOffset) => {
          fc.pre(startHour < endHour);
          const targetHour = startHour + hourOffset;
          fc.pre(targetHour < endHour);
          fc.pre(dayOffset < maxDaysInAdvance);
          // dayOffset must be > 0 to avoid "in the past" rejection
          fc.pre(dayOffset >= 1);

          // Create a future date at the target hour in UTC
          const now = new Date();
          const futureDate = new Date(now.getTime() + dayOffset * 24 * 60 * 60 * 1000);
          futureDate.setUTCHours(targetHour, 30, 0, 0);

          const result = isWithinSchedulingWindow(
            futureDate,
            startHour,
            endHour,
            maxDaysInAdvance,
            "UTC"
          );

          expect(result).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("rejects times outside the hour window", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 8, max: 12 }), // startHour
        fc.integer({ min: 13, max: 18 }), // endHour
        fc.integer({ min: 7, max: 30 }), // maxDaysInAdvance
        fc.constantFrom("before", "after") as fc.Arbitrary<string>,
        (startHour, endHour, maxDaysInAdvance, position) => {
          fc.pre(startHour < endHour);

          // Pick an hour outside the window
          let targetHour: number;
          if (position === "before") {
            targetHour = startHour - 1;
            fc.pre(targetHour >= 0);
          } else {
            targetHour = endHour; // endHour itself is excluded (>= endHour fails)
            fc.pre(targetHour <= 23);
          }

          // Create a future date at the out-of-window hour
          const now = new Date();
          const futureDate = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
          futureDate.setUTCHours(targetHour, 30, 0, 0);

          const result = isWithinSchedulingWindow(
            futureDate,
            startHour,
            endHour,
            maxDaysInAdvance,
            "UTC"
          );

          expect(result).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("rejects times too far in the future (beyond maxDaysInAdvance)", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 8, max: 12 }), // startHour
        fc.integer({ min: 13, max: 20 }), // endHour
        fc.integer({ min: 1, max: 14 }), // maxDaysInAdvance
        fc.integer({ min: 1, max: 30 }), // extraDays beyond max
        (startHour, endHour, maxDaysInAdvance, extraDays) => {
          fc.pre(startHour < endHour);

          const targetHour = startHour + 1;
          fc.pre(targetHour < endHour);

          // Create a date beyond maxDaysInAdvance
          const now = new Date();
          const tooFar = new Date(
            now.getTime() + (maxDaysInAdvance + extraDays) * 24 * 60 * 60 * 1000
          );
          tooFar.setUTCHours(targetHour, 0, 0, 0);

          const result = isWithinSchedulingWindow(
            tooFar,
            startHour,
            endHour,
            maxDaysInAdvance,
            "UTC"
          );

          expect(result).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("rejects times in the past", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 12 }),
        fc.integer({ min: 13, max: 23 }),
        fc.integer({ min: 7, max: 30 }),
        fc.integer({ min: 1, max: 30 }),
        (startHour, endHour, maxDaysInAdvance, daysAgo) => {
          fc.pre(startHour < endHour);

          const now = new Date();
          const pastDate = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
          // Set hour inside the window so only the "past" check rejects
          pastDate.setUTCHours(startHour + 1, 0, 0, 0);
          fc.pre(startHour + 1 < endHour);

          const result = isWithinSchedulingWindow(
            pastDate,
            startHour,
            endHour,
            maxDaysInAdvance,
            "UTC"
          );

          expect(result).toBe(false);
        }
      ),
      { numRuns: 50 }
    );
  });

  it("evaluateGuardrails rejects when scheduling_window guardrail fails", () => {
    // A simple integration check: use a clearly out-of-window time
    const now = new Date();
    const pastDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const config = makeToolConfig({
      toolType: "schedule_callback",
      guardrails: [
        {
          type: "scheduling_window",
          config: {
            startHour: 9,
            endHour: 17,
            maxDaysInAdvance: 14,
            timezone: "UTC",
          },
        },
      ],
    });

    const result = evaluateGuardrails(
      config,
      { dateTime: pastDate.toISOString() },
      { metadata: {} },
      "schedule_callback"
    );

    expect(result.passed).toBe(false);
    expect(result.reason).toBeDefined();
  });
});

// ─── Property 11: Audit Logging Completeness ────────────────────────────────

describe("Feature: agent-action-tools, Property 11: Audit Logging Completeness", () => {
  /**
   * **Validates: Requirements 3.7, 4.6, 5.7, 6.7, 7.4, 8.5**
   *
   * For any action tool execution (whether successful, failed, or
   * guardrail-rejected), exactly one log entry SHALL be appended to
   * conversation.metadata.actionLogs containing only the toolType, success
   * status, and timestamp fields (plus guardrailRejected and rejectionReason
   * if applicable). No request bodies or response bodies SHALL be stored.
   */

  const ALLOWED_FIELDS = new Set([
    "toolType",
    "success",
    "timestamp",
    "guardrailRejected",
    "rejectionReason",
  ]);

  const toolTypeArb = fc.constantFrom(...TOOL_TYPES);
  const boolArb = fc.boolean();

  it("logActionExecution appends exactly one entry per call", () => {
    fc.assert(
      fc.property(
        toolTypeArb,
        boolArb,
        fc.integer({ min: 1, max: 10 }),
        (toolType, success, callCount) => {
          const conversation: { metadata: Record<string, any> } = { metadata: {} };

          for (let i = 0; i < callCount; i++) {
            logActionExecution(conversation, { toolType, success });
          }

          const logs = conversation.metadata.actionLogs;
          expect(logs).toHaveLength(callCount);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("each log entry contains only allowed fields", () => {
    fc.assert(
      fc.property(
        toolTypeArb,
        boolArb,
        fc.boolean(), // guardrailRejected
        fc.option(fc.string({ minLength: 1, maxLength: 50 })), // rejectionReason
        (toolType, success, guardrailRejected, rejectionReason) => {
          const conversation: { metadata: Record<string, any> } = { metadata: {} };

          const entry: any = { toolType, success };
          if (guardrailRejected) {
            entry.guardrailRejected = true;
          }
          if (rejectionReason !== null) {
            entry.rejectionReason = rejectionReason;
          }

          logActionExecution(conversation, entry);

          const logs = conversation.metadata.actionLogs;
          expect(logs).toHaveLength(1);

          const logEntry = logs[0];
          const fields = Object.keys(logEntry);

          for (const field of fields) {
            expect(ALLOWED_FIELDS.has(field)).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("log entry always includes toolType, success, and timestamp", () => {
    fc.assert(
      fc.property(toolTypeArb, boolArb, (toolType, success) => {
        const conversation: { metadata: Record<string, any> } = { metadata: {} };

        logActionExecution(conversation, { toolType, success });

        const logEntry = conversation.metadata.actionLogs[0];
        expect(logEntry.toolType).toBe(toolType);
        expect(logEntry.success).toBe(success);
        expect(logEntry.timestamp).toBeInstanceOf(Date);
      }),
      { numRuns: 100 }
    );
  });

  it("guardrail-rejected scenario logs correctly with rejection info", () => {
    fc.assert(
      fc.property(
        toolTypeArb,
        fc.string({ minLength: 1, maxLength: 80 }),
        (toolType, rejectionReason) => {
          const conversation: { metadata: Record<string, any> } = { metadata: {} };

          logActionExecution(conversation, {
            toolType,
            success: false,
            guardrailRejected: true,
            rejectionReason,
          });

          const logs = conversation.metadata.actionLogs;
          expect(logs).toHaveLength(1);

          const logEntry = logs[0];
          expect(logEntry.toolType).toBe(toolType);
          expect(logEntry.success).toBe(false);
          expect(logEntry.guardrailRejected).toBe(true);
          expect(logEntry.rejectionReason).toBe(rejectionReason);
          expect(logEntry.timestamp).toBeInstanceOf(Date);

          // Verify no extra fields
          const fields = Object.keys(logEntry);
          for (const field of fields) {
            expect(ALLOWED_FIELDS.has(field)).toBe(true);
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  it("successful scenario does not include guardrailRejected or rejectionReason", () => {
    fc.assert(
      fc.property(toolTypeArb, (toolType) => {
        const conversation: { metadata: Record<string, any> } = { metadata: {} };

        logActionExecution(conversation, { toolType, success: true });

        const logEntry = conversation.metadata.actionLogs[0];
        expect(logEntry.toolType).toBe(toolType);
        expect(logEntry.success).toBe(true);
        expect(logEntry.timestamp).toBeInstanceOf(Date);
        expect(logEntry.guardrailRejected).toBeUndefined();
        expect(logEntry.rejectionReason).toBeUndefined();
      }),
      { numRuns: 50 }
    );
  });
});
