import { IProjectCustomerAgent } from "@/lib/models/project";

/**
 * Business Hours configuration type extracted from IProjectCustomerAgent
 */
export type BusinessHoursConfig = IProjectCustomerAgent["businessHours"];

/**
 * Schedule entry representing a single day's business hours window.
 * day: 0=Sunday, 1=Monday, ..., 6=Saturday
 * start/end: "HH:MM" in 24-hour format
 */
export interface ScheduleEntry {
  day: number;
  start: string;
  end: string;
}

/**
 * Result from business hours check, including next available time info.
 */
export interface BusinessHoursResult {
  isOutside: boolean;
  nextAvailableTime: Date | null;
  autoReplyMessage: string | null;
}

/**
 * Parses a time string "HH:MM" into total minutes from midnight.
 */
function parseTimeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * Gets the current day-of-week and time-of-day in the specified IANA timezone
 * for a given timestamp. Uses Intl.DateTimeFormat for DST-aware conversion.
 */
function getTimezoneComponents(timestamp: Date, timezone: string): {
  dayOfWeek: number; // 0=Sunday
  hours: number;
  minutes: number;
} {
  // Use Intl.DateTimeFormat to get timezone-aware components
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  });

  const parts = formatter.formatToParts(timestamp);

  const weekdayStr = parts.find((p) => p.type === "weekday")?.value ?? "";
  const hourStr = parts.find((p) => p.type === "hour")?.value ?? "0";
  const minuteStr = parts.find((p) => p.type === "minute")?.value ?? "0";

  const dayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  const dayOfWeek = dayMap[weekdayStr] ?? 0;
  // Intl with hour12:false can return "24" for midnight in some locales
  const hours = parseInt(hourStr, 10) % 24;
  const minutes = parseInt(minuteStr, 10);

  return { dayOfWeek, hours, minutes };
}

/**
 * Determines if a given timestamp falls outside the configured business hours.
 *
 * Returns true if the timestamp is outside ALL configured schedule windows
 * when converted to the configured timezone. Handles DST transitions
 * automatically via Intl.DateTimeFormat.
 *
 * @param config - The business hours configuration from the project
 * @param timestamp - The timestamp to check (defaults to now)
 * @returns true if outside business hours, false if within business hours
 */
export function isOutsideBusinessHours(
  config: BusinessHoursConfig,
  timestamp: Date = new Date()
): boolean {
  // If business hours are not enabled, always consider it "within hours"
  if (!config.enabled) {
    return false;
  }

  // If no schedule entries, treat as always outside hours
  if (!config.schedule || config.schedule.length === 0) {
    return true;
  }

  const { dayOfWeek, hours, minutes } = getTimezoneComponents(
    timestamp,
    config.timezone
  );
  const currentMinutes = hours * 60 + minutes;

  // Check if current time falls within any schedule window for today
  for (const entry of config.schedule) {
    if (entry.day !== dayOfWeek) continue;

    const startMinutes = parseTimeToMinutes(entry.start);
    const endMinutes = parseTimeToMinutes(entry.end);

    // Handle normal case: start < end (e.g., 09:00 - 17:00)
    if (startMinutes <= endMinutes) {
      if (currentMinutes >= startMinutes && currentMinutes < endMinutes) {
        return false; // Within business hours
      }
    } else {
      // Handle overnight case: start > end (e.g., 22:00 - 06:00)
      // This means the window wraps around midnight
      if (currentMinutes >= startMinutes || currentMinutes < endMinutes) {
        return false; // Within business hours
      }
    }
  }

  return true; // Outside all schedule windows
}

/**
 * Finds the next available business hours window from a given timestamp.
 * Searches up to 7 days ahead to find the next open window.
 *
 * @param config - The business hours configuration
 * @param timestamp - The reference timestamp
 * @returns The Date when business hours next begin, or null if no schedule
 */
export function getNextAvailableTime(
  config: BusinessHoursConfig,
  timestamp: Date = new Date()
): Date | null {
  if (!config.schedule || config.schedule.length === 0) {
    return null;
  }

  const { dayOfWeek, hours, minutes } = getTimezoneComponents(
    timestamp,
    config.timezone
  );
  const currentMinutes = hours * 60 + minutes;

  // Search up to 7 days ahead
  for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
    const checkDay = (dayOfWeek + dayOffset) % 7;

    // Get all schedule entries for this day, sorted by start time
    const dayEntries = config.schedule
      .filter((entry) => entry.day === checkDay)
      .sort((a, b) => parseTimeToMinutes(a.start) - parseTimeToMinutes(b.start));

    for (const entry of dayEntries) {
      const startMinutes = parseTimeToMinutes(entry.start);

      // On the same day, only consider windows that haven't started yet
      if (dayOffset === 0 && startMinutes <= currentMinutes) {
        continue;
      }

      // Calculate the target date in the configured timezone
      // We need to construct a Date that represents the start of the next window
      const targetDate = new Date(timestamp.getTime());
      targetDate.setTime(
        targetDate.getTime() + dayOffset * 24 * 60 * 60 * 1000
      );

      // Adjust to the start time of the window
      // Get the difference between current time-of-day and target start time
      const minutesDiff = startMinutes - currentMinutes;
      const msDiff = minutesDiff * 60 * 1000;
      targetDate.setTime(
        timestamp.getTime() + dayOffset * 24 * 60 * 60 * 1000 + msDiff
      );

      return targetDate;
    }
  }

  return null;
}

/**
 * Formats the next available time into a human-readable string
 * in the configured timezone.
 */
export function formatNextAvailableTime(
  nextTime: Date,
  timezone: string
): string {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  return formatter.format(nextTime);
}

/**
 * Checks business hours and returns a complete result including
 * the auto-reply message with next available time if outside hours.
 *
 * @param config - The business hours configuration
 * @param timestamp - The timestamp to check
 * @returns BusinessHoursResult with outside status, next time, and auto-reply
 */
export function checkBusinessHours(
  config: BusinessHoursConfig,
  timestamp: Date = new Date()
): BusinessHoursResult {
  const isOutside = isOutsideBusinessHours(config, timestamp);

  if (!isOutside) {
    return {
      isOutside: false,
      nextAvailableTime: null,
      autoReplyMessage: null,
    };
  }

  const nextTime = getNextAvailableTime(config, timestamp);
  let autoReplyMessage = config.autoReply || null;

  // Append next available time info if we have both an auto-reply and a next time
  if (autoReplyMessage && nextTime) {
    const formattedTime = formatNextAvailableTime(nextTime, config.timezone);
    autoReplyMessage = `${autoReplyMessage} We'll be back on ${formattedTime}.`;
  }

  return {
    isOutside: true,
    nextAvailableTime: nextTime,
    autoReplyMessage,
  };
}

/**
 * Determines whether the agent should send an auto-reply for a new conversation
 * initiated outside business hours, or continue responding for an active conversation.
 *
 * Per requirement 6.4: If a conversation is already active when business hours end,
 * the agent continues responding normally until the conversation is resolved or escalated.
 *
 * @param config - The business hours configuration
 * @param isExistingConversation - Whether this is an existing active conversation
 * @param timestamp - The timestamp to check
 * @returns Object indicating whether to auto-reply and the message to send
 */
export function shouldAutoReply(
  config: BusinessHoursConfig,
  isExistingConversation: boolean,
  timestamp: Date = new Date()
): { shouldReply: boolean; message: string | null } {
  // If business hours are not enabled, never auto-reply
  if (!config.enabled) {
    return { shouldReply: false, message: null };
  }

  // If conversation is already active, continue responding normally (Req 6.4)
  if (isExistingConversation) {
    return { shouldReply: false, message: null };
  }

  // For new conversations, check if we're outside business hours
  const result = checkBusinessHours(config, timestamp);

  if (result.isOutside) {
    return {
      shouldReply: true,
      message: result.autoReplyMessage,
    };
  }

  return { shouldReply: false, message: null };
}
