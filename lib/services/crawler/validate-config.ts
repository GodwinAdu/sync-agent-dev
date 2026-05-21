/**
 * Input validation for crawl configuration.
 *
 * Validates Root URL, Max Pages, and Max Depth before a crawl job is created.
 * Also provides clamping to enforce hard upper limits on configuration values.
 */

export interface CrawlConfigInput {
  rootUrl: string;
  maxPages: number;
  maxDepth: number;
}

export interface ValidationError {
  field: "rootUrl" | "maxPages" | "maxDepth";
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

/**
 * Validate a crawl configuration input.
 *
 * Rules:
 * - Root URL must use HTTPS protocol, be well-formed, have a valid hostname, and be max 2048 chars
 * - Max Pages must be a whole number between 1 and 200 inclusive
 * - Max Depth must be a whole number between 1 and 5 inclusive
 *
 * @param config - The crawl configuration to validate
 * @returns A ValidationResult indicating whether the config is valid and any errors
 */
export function validateCrawlConfig(config: CrawlConfigInput): ValidationResult {
  const errors: ValidationError[] = [];

  // Validate Root URL
  const urlErrors = validateRootUrl(config.rootUrl);
  errors.push(...urlErrors);

  // Validate Max Pages
  const maxPagesErrors = validateMaxPages(config.maxPages);
  errors.push(...maxPagesErrors);

  // Validate Max Depth
  const maxDepthErrors = validateMaxDepth(config.maxDepth);
  errors.push(...maxDepthErrors);

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Clamp configuration values to their allowed maximums.
 *
 * - maxPages is capped to the range [1, 200]
 * - maxDepth is capped to the range [1, 5]
 *
 * @param config - The crawl configuration to clamp
 * @returns A new config object with clamped values
 */
export function clampConfig(config: CrawlConfigInput): CrawlConfigInput {
  return {
    rootUrl: config.rootUrl,
    maxPages: Math.max(1, Math.min(200, config.maxPages)),
    maxDepth: Math.max(1, Math.min(5, config.maxDepth)),
  };
}

/**
 * Validate the Root URL field.
 */
function validateRootUrl(rootUrl: string): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!rootUrl || rootUrl.trim().length === 0) {
    errors.push({ field: "rootUrl", message: "Root URL is required" });
    return errors;
  }

  if (rootUrl.length > 2048) {
    errors.push({
      field: "rootUrl",
      message: "Root URL must not exceed 2048 characters",
    });
    return errors;
  }

  let parsed: URL;
  try {
    parsed = new URL(rootUrl);
  } catch {
    errors.push({ field: "rootUrl", message: "URL is malformed" });
    return errors;
  }

  if (parsed.protocol !== "https:") {
    errors.push({
      field: "rootUrl",
      message: "Root URL must use HTTPS protocol",
    });
    return errors;
  }

  if (!isValidHostname(parsed.hostname)) {
    errors.push({
      field: "rootUrl",
      message: "Root URL must contain a valid hostname",
    });
  }

  return errors;
}

/**
 * Validate the Max Pages field.
 */
function validateMaxPages(maxPages: number): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!Number.isInteger(maxPages)) {
    errors.push({
      field: "maxPages",
      message: "Max Pages must be a whole number",
    });
    return errors;
  }

  if (maxPages < 1 || maxPages > 200) {
    errors.push({
      field: "maxPages",
      message: "Max Pages must be between 1 and 200",
    });
  }

  return errors;
}

/**
 * Validate the Max Depth field.
 */
function validateMaxDepth(maxDepth: number): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!Number.isInteger(maxDepth)) {
    errors.push({
      field: "maxDepth",
      message: "Max Depth must be a whole number",
    });
    return errors;
  }

  if (maxDepth < 1 || maxDepth > 5) {
    errors.push({
      field: "maxDepth",
      message: "Max Depth must be between 1 and 5",
    });
  }

  return errors;
}

/**
 * Check if a hostname is valid.
 * A valid hostname must have at least one dot (TLD), contain only valid characters,
 * and each label must be 1-63 characters long.
 */
function isValidHostname(hostname: string): boolean {
  if (!hostname || hostname.length === 0) {
    return false;
  }

  // Must contain at least one dot (e.g., "example.com")
  const labels = hostname.split(".");
  if (labels.length < 2) {
    return false;
  }

  // Each label must be 1-63 chars and contain only alphanumeric or hyphens
  // Labels cannot start or end with a hyphen
  for (const label of labels) {
    if (label.length === 0 || label.length > 63) {
      return false;
    }
    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/i.test(label)) {
      return false;
    }
  }

  // The TLD (last label) must not be all numeric
  const tld = labels[labels.length - 1];
  if (/^\d+$/.test(tld)) {
    return false;
  }

  return true;
}
