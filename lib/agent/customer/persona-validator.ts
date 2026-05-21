/**
 * Agent Persona Validator
 *
 * Validates the persona configuration fields for the Customer Agent mode.
 * Enforces field length constraints and avatar URL format requirements.
 *
 * Requirements: 6.5
 */

export interface PersonaInput {
  name: string;
  avatarUrl: string;
  welcomeMessage: string;
  toneDirective: string;
  fallbackMessage: string;
}

export interface ValidationError {
  field: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

const HTTPS_URL_REGEX = /^https:\/\/[^\s]+$/;

const FIELD_CONSTRAINTS = {
  name: { maxLength: 50, label: "Name" },
  welcomeMessage: { maxLength: 500, label: "Welcome message" },
  toneDirective: { maxLength: 200, label: "Tone directive" },
  fallbackMessage: { maxLength: 500, label: "Fallback message" },
} as const;

/**
 * Validates an Agent Persona configuration input.
 *
 * Rejects configurations where:
 * - name exceeds 50 characters
 * - welcomeMessage exceeds 500 characters
 * - toneDirective exceeds 200 characters
 * - fallbackMessage exceeds 500 characters
 * - avatarUrl is non-empty and not a valid HTTPS URL
 */
export function validatePersona(input: PersonaInput): ValidationResult {
  const errors: ValidationError[] = [];

  // Validate string length constraints
  for (const [field, constraint] of Object.entries(FIELD_CONSTRAINTS)) {
    const value = input[field as keyof typeof FIELD_CONSTRAINTS];
    if (value && value.length > constraint.maxLength) {
      errors.push({
        field,
        message: `${constraint.label} must not exceed ${constraint.maxLength} characters (got ${value.length})`,
      });
    }
  }

  // Validate avatar URL format (must be HTTPS if provided)
  if (input.avatarUrl && !HTTPS_URL_REGEX.test(input.avatarUrl)) {
    errors.push({
      field: "avatarUrl",
      message: "Avatar URL must be a valid HTTPS URL",
    });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
