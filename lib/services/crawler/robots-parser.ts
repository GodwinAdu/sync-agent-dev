/**
 * Robots.txt parser for the KB Site Crawler.
 *
 * Fetches and parses robots.txt rules, checking URL allowance
 * for the "SyncAgent-KnowledgeBase/1.0" user-agent with wildcard fallback.
 *
 * Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6
 */

import { safeFetch } from "@/lib/net/safe-fetch";

const USER_AGENT = "SyncAgent-KnowledgeBase/1.0";
const FETCH_TIMEOUT_MS = 10_000;

export interface IRobotsTxtParser {
  /** Fetch and parse robots.txt for a domain. Returns parsed rules. */
  fetchAndParse(domain: string): Promise<RobotsRules>;
}

interface RobotsRule {
  type: "allow" | "disallow";
  pattern: string;
}

interface UserAgentBlock {
  userAgents: string[];
  rules: RobotsRule[];
  crawlDelay: number | null;
}

/**
 * Represents parsed robots.txt rules and provides methods
 * to check URL allowance and retrieve crawl-delay.
 */
export class RobotsRules {
  private blocks: UserAgentBlock[];
  private noRestrictions: boolean;

  constructor(blocks: UserAgentBlock[], noRestrictions = false) {
    this.blocks = blocks;
    this.noRestrictions = noRestrictions;
  }

  /**
   * Check if a URL is allowed for the given user-agent.
   * Matches against agent-specific rules first, then falls back to wildcard (*).
   * Uses longest-match precedence: the rule with the longest matching pattern wins.
   */
  isAllowed(url: string, userAgent: string = USER_AGENT): boolean {
    if (this.noRestrictions) {
      return true;
    }

    const path = this.extractPath(url);
    const rules = this.getRulesForAgent(userAgent);

    if (rules.length === 0) {
      return true;
    }

    // Find the most specific matching rule (longest pattern match wins)
    let bestMatch: RobotsRule | null = null;
    let bestMatchLength = -1;

    for (const rule of rules) {
      if (this.matchesPattern(path, rule.pattern)) {
        const patternLength = rule.pattern.replace(/\*/g, "").length;
        if (patternLength > bestMatchLength) {
          bestMatchLength = patternLength;
          bestMatch = rule;
        } else if (patternLength === bestMatchLength && rule.type === "allow") {
          // On tie, Allow wins
          bestMatch = rule;
        }
      }
    }

    if (bestMatch === null) {
      return true;
    }

    return bestMatch.type === "allow";
  }

  /**
   * Get the crawl-delay for the given user-agent.
   * Returns the delay in seconds, or null if not specified.
   */
  getCrawlDelay(userAgent: string = USER_AGENT): number | null {
    if (this.noRestrictions) {
      return null;
    }

    // Try agent-specific block first
    const agentBlock = this.findBlockForAgent(userAgent);
    if (agentBlock && agentBlock.crawlDelay !== null) {
      return agentBlock.crawlDelay;
    }

    // Fall back to wildcard
    if (userAgent !== "*") {
      const wildcardBlock = this.findBlockForAgent("*");
      if (wildcardBlock && wildcardBlock.crawlDelay !== null) {
        return wildcardBlock.crawlDelay;
      }
    }

    return null;
  }

  /**
   * Create a RobotsRules instance that allows everything (no restrictions).
   */
  static allowAll(): RobotsRules {
    return new RobotsRules([], true);
  }

  private extractPath(url: string): string {
    try {
      const parsed = new URL(url);
      return parsed.pathname + parsed.search;
    } catch {
      return url;
    }
  }

  private getRulesForAgent(userAgent: string): RobotsRule[] {
    // Try agent-specific block first
    const agentBlock = this.findBlockForAgent(userAgent);
    if (agentBlock) {
      return agentBlock.rules;
    }

    // Fall back to wildcard
    if (userAgent !== "*") {
      const wildcardBlock = this.findBlockForAgent("*");
      if (wildcardBlock) {
        return wildcardBlock.rules;
      }
    }

    return [];
  }

  private findBlockForAgent(userAgent: string): UserAgentBlock | undefined {
    const lowerAgent = userAgent.toLowerCase();
    return this.blocks.find((block) =>
      block.userAgents.some((ua) => ua.toLowerCase() === lowerAgent)
    );
  }

  /**
   * Match a URL path against a robots.txt pattern.
   * Supports * (wildcard) and $ (end-of-string anchor).
   */
  private matchesPattern(path: string, pattern: string): boolean {
    if (pattern === "") {
      // Empty Disallow means allow all
      return false;
    }

    // Convert robots.txt pattern to regex
    let regexStr = "^";
    for (let i = 0; i < pattern.length; i++) {
      const char = pattern[i];
      if (char === "*") {
        regexStr += ".*";
      } else if (char === "$" && i === pattern.length - 1) {
        regexStr += "$";
      } else {
        // Escape regex special characters
        regexStr += char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      }
    }

    // If pattern doesn't end with $, it's a prefix match
    if (!pattern.endsWith("$")) {
      // Pattern is already a prefix match (implicit .* at end)
    } else {
      // $ was already added as end anchor
    }

    try {
      const regex = new RegExp(regexStr);
      return regex.test(path);
    } catch {
      // If pattern is invalid, treat as non-matching
      return false;
    }
  }
}

/**
 * Parse robots.txt content into structured blocks.
 */
export function parseRobotsTxt(content: string): UserAgentBlock[] {
  const lines = content.split(/\r?\n/);
  const blocks: UserAgentBlock[] = [];
  let currentBlock: UserAgentBlock | null = null;
  let collectingAgents = false;

  for (const rawLine of lines) {
    // Remove comments and trim
    const line = rawLine.split("#")[0].trim();
    if (line === "") {
      // Empty line can signal end of user-agent collection
      if (currentBlock && collectingAgents) {
        collectingAgents = false;
      }
      continue;
    }

    const colonIndex = line.indexOf(":");
    if (colonIndex === -1) continue;

    const directive = line.substring(0, colonIndex).trim().toLowerCase();
    const value = line.substring(colonIndex + 1).trim();

    if (directive === "user-agent") {
      if (currentBlock && !collectingAgents) {
        // Start a new block
        blocks.push(currentBlock);
        currentBlock = { userAgents: [value], rules: [], crawlDelay: null };
        collectingAgents = true;
      } else if (currentBlock && collectingAgents) {
        // Add another user-agent to current block
        currentBlock.userAgents.push(value);
      } else {
        // First block
        currentBlock = { userAgents: [value], rules: [], crawlDelay: null };
        collectingAgents = true;
      }
    } else if (currentBlock) {
      collectingAgents = false;

      if (directive === "disallow") {
        currentBlock.rules.push({ type: "disallow", pattern: value });
      } else if (directive === "allow") {
        currentBlock.rules.push({ type: "allow", pattern: value });
      } else if (directive === "crawl-delay") {
        const delay = parseFloat(value);
        if (!isNaN(delay) && delay >= 0) {
          currentBlock.crawlDelay = delay;
        }
      }
    }
  }

  // Push the last block
  if (currentBlock) {
    blocks.push(currentBlock);
  }

  return blocks;
}

/**
 * Error thrown when robots.txt returns 403 (access denied).
 */
export class RobotsAccessDeniedError extends Error {
  constructor(domain: string) {
    super(`Access denied by robots.txt at ${domain} (HTTP 403)`);
    this.name = "RobotsAccessDeniedError";
  }
}

/**
 * Concrete implementation of IRobotsTxtParser.
 * Fetches robots.txt from a domain and parses it into RobotsRules.
 */
export class RobotsTxtParser implements IRobotsTxtParser {
  private fetchFn: typeof fetch;

  constructor(fetchFn: typeof fetch = safeFetch) {
    this.fetchFn = fetchFn;
  }

  /**
   * Fetch and parse robots.txt for a domain.
   *
   * - 200: Parse rules normally
   * - 404: No restrictions (Req 4.6)
   * - 403: Throw RobotsAccessDeniedError to abort crawl (Req 4.5)
   * - 5xx/network error: No restrictions + warning logged (Req 4.4)
   */
  async fetchAndParse(domain: string): Promise<RobotsRules> {
    const robotsUrl = this.buildRobotsUrl(domain);

    try {
      const response = await this.fetchFn(robotsUrl, {
        headers: {
          "User-Agent": USER_AGENT,
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });

      if (response.status === 404) {
        // Req 4.6: No restrictions
        return RobotsRules.allowAll();
      }

      if (response.status === 403) {
        // Req 4.5: Abort crawl
        throw new RobotsAccessDeniedError(domain);
      }

      if (response.status >= 500) {
        // Req 4.4: No restrictions + warning
        console.warn(
          `[RobotsTxtParser] Server error (${response.status}) fetching robots.txt for ${domain}. Proceeding with no restrictions.`
        );
        return RobotsRules.allowAll();
      }

      if (!response.ok) {
        // Other non-2xx: treat as no restrictions with warning
        console.warn(
          `[RobotsTxtParser] Unexpected status (${response.status}) fetching robots.txt for ${domain}. Proceeding with no restrictions.`
        );
        return RobotsRules.allowAll();
      }

      const content = await response.text();
      const blocks = parseRobotsTxt(content);
      return new RobotsRules(blocks);
    } catch (error) {
      if (error instanceof RobotsAccessDeniedError) {
        throw error;
      }

      // Req 4.4: Network error or timeout — no restrictions + warning
      console.warn(
        `[RobotsTxtParser] Failed to fetch robots.txt for ${domain}: ${error instanceof Error ? error.message : String(error)}. Proceeding with no restrictions.`
      );
      return RobotsRules.allowAll();
    }
  }

  private buildRobotsUrl(domain: string): string {
    // If domain already includes protocol, use it; otherwise default to https
    if (domain.startsWith("http://") || domain.startsWith("https://")) {
      const url = new URL("/robots.txt", domain);
      return url.toString();
    }
    return `https://${domain}/robots.txt`;
  }
}
