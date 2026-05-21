import type { FieldValidationResult } from "./types";

/**
 * Validate name: must contain at least one non-whitespace character.
 */
export function validateName(name: string): FieldValidationResult {
  if (!name || name.trim().length === 0) {
    return { valid: false, error: "Name is required" };
  }
  return { valid: true };
}

/**
 * Validate email: must match local@domain.tld pattern.
 * Requires non-empty local part, @ symbol, non-empty domain, dot, and non-empty TLD.
 */
export function validateEmail(email: string): FieldValidationResult {
  if (!email) {
    return { valid: false, error: "Email is required" };
  }

  // Pattern: non-empty local part, @, non-empty domain, dot, non-empty TLD
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailPattern.test(email)) {
    return { valid: false, error: "Please enter a valid email address" };
  }

  return { valid: true };
}

/**
 * Validate the complete guest form submission.
 * Returns an object with `valid` boolean and `errors` record mapping field names to error messages.
 */
export function validateGuestForm(data: {
  name: string;
  email: string;
  phone?: string;
}): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  const nameResult = validateName(data.name);
  if (!nameResult.valid && nameResult.error) {
    errors.name = nameResult.error;
  }

  const emailResult = validateEmail(data.email);
  if (!emailResult.valid && emailResult.error) {
    errors.email = emailResult.error;
  }

  // Phone is optional — no validation required per Requirement 2.5

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
