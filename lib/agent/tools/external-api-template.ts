/**
 * Template interpolation utilities for external API integrations.
 * Pure functions for placeholder extraction, interpolation, and validation.
 */

const PLACEHOLDER_REGEX = /\{\{(\w+)\}\}/g;

/**
 * Extracts unique placeholder names from a template string.
 * Placeholders use the {{name}} syntax.
 */
export function extractPlaceholders(template: string): string[] {
  const names = new Set<string>();
  let match: RegExpExecArray | null;

  // Reset regex state for each call
  const regex = new RegExp(PLACEHOLDER_REGEX.source, PLACEHOLDER_REGEX.flags);
  while ((match = regex.exec(template)) !== null) {
    names.add(match[1]);
  }

  return Array.from(names);
}

/**
 * Interpolates a template string by replacing {{name}} placeholders with values.
 * When urlEncode is true (for GET URLs), values are passed through encodeURIComponent.
 * When urlEncode is false (for POST bodies), values are substituted raw.
 */
export function interpolateTemplate(
  template: string,
  values: Record<string, string>,
  urlEncode: boolean
): string {
  return template.replace(PLACEHOLDER_REGEX, (_match, name: string) => {
    const value = values[name];
    if (value === undefined) {
      return `{{${name}}}`;
    }
    return urlEncode ? encodeURIComponent(value) : value;
  });
}

/**
 * Validates that all required placeholders have corresponding values.
 * Returns an object indicating validity and any missing placeholder names.
 */
export function validatePlaceholderValues(
  placeholders: string[],
  values: Record<string, string>
): { valid: boolean; missing: string[] } {
  const missing = placeholders.filter((name) => !(name in values));
  return {
    valid: missing.length === 0,
    missing,
  };
}
