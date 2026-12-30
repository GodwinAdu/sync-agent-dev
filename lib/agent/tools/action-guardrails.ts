import { IActionToolConfig } from "@/lib/models/action-configuration";
import { ActionToolType, countActionLogs } from "./action-audit";

export interface GuardrailResult {
  passed: boolean;
  reason?: string;
}

/**
 * Evaluates all applicable guardrails for a tool before execution.
 * Returns a pass/fail result with a user-friendly reason on failure.
 */
export function evaluateGuardrails(
  toolConfig: IActionToolConfig,
  params: Record<string, any>,
  conversation: { metadata?: Record<string, any> },
  toolType: ActionToolType
): GuardrailResult {
  for (const guardrail of toolConfig.guardrails) {
    switch (guardrail.type) {
      case "max_per_conversation": {
        const max = guardrail.config.max as number;
        const currentCount = countActionLogs(conversation, toolType);
        if (currentCount >= max) {
          return {
            passed: false,
            reason: `The maximum number of ${toolType.replace(/_/g, " ")} actions for this conversation has been reached.`,
          };
        }
        break;
      }
      case "approved_domains": {
        const domains = (guardrail.config.domains as string[]).map((d) =>
          d.toLowerCase()
        );
        const recipient = params.recipient as string;
        const domain = recipient?.split("@")[1]?.toLowerCase();
        if (!domain || !domains.includes(domain)) {
          return {
            passed: false,
            reason: "The recipient is not in the list of approved contacts.",
          };
        }
        break;
      }
      case "allowed_events": {
        const allowed = guardrail.config.events as string[];
        const eventName = params.eventName as string;
        if (!allowed.includes(eventName)) {
          return {
            passed: false,
            reason: "This workflow trigger is not available.",
          };
        }
        break;
      }
      case "scheduling_window": {
        const { startHour, endHour, maxDaysInAdvance, timezone } =
          guardrail.config;
        const requestedTime = new Date(params.dateTime);
        if (
          !isWithinSchedulingWindow(
            requestedTime,
            startHour as number,
            endHour as number,
            maxDaysInAdvance as number,
            timezone as string
          )
        ) {
          return {
            passed: false,
            reason:
              "The requested time is outside the available scheduling window.",
          };
        }
        break;
      }
    }
  }
  return { passed: true };
}

/**
 * Checks whether a requested time falls within the allowed scheduling window.
 * - The hour of day (in the configured timezone) must be between startHour and endHour.
 * - The date must be within maxDaysInAdvance from now.
 */
export function isWithinSchedulingWindow(
  requestedTime: Date,
  startHour: number,
  endHour: number,
  maxDaysInAdvance: number,
  timezone: string
): boolean {
  // Check if the requested time is a valid date
  if (isNaN(requestedTime.getTime())) {
    return false;
  }

  // Get the hour in the configured timezone
  const hourInTimezone = getHourInTimezone(requestedTime, timezone);

  // Check hour bounds
  if (hourInTimezone < startHour || hourInTimezone >= endHour) {
    return false;
  }

  // Check max days in advance
  const now = new Date();
  const maxDate = new Date(now.getTime() + maxDaysInAdvance * 24 * 60 * 60 * 1000);

  if (requestedTime > maxDate) {
    return false;
  }

  // Also reject times in the past
  if (requestedTime < now) {
    return false;
  }

  return true;
}

/**
 * Gets the hour of a date in a given IANA timezone.
 */
function getHourInTimezone(date: Date, timezone: string): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "numeric",
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const hourPart = parts.find((p) => p.type === "hour");
  return parseInt(hourPart?.value ?? "0", 10);
}
