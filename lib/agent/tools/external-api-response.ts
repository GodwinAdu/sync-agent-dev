/**
 * Response mapping module for external API integrations.
 * Extracts fields from JSON responses using dot-notation paths.
 */

export interface IResponseMapping {
  /** Dot-notation path into the JSON response (e.g. "data.shipment.status") */
  sourcePath: string;
  /** Output alias (e.g. "status") */
  alias: string;
}

/**
 * Resolves a dot-notation path against a nested object.
 * Returns undefined if any segment is missing.
 */
export function resolveDotPath(
  obj: Record<string, any>,
  path: string
): any {
  const segments = path.split(".");
  let current: any = obj;

  for (const segment of segments) {
    if (current == null || typeof current !== "object") {
      return undefined;
    }
    current = current[segment];
  }

  return current;
}

/**
 * Extracts fields from a JSON response using dot-notation paths.
 * Returns a flat object with alias keys.
 * Missing paths resolve to null.
 */
export function extractResponseFields(
  responseBody: Record<string, any>,
  mappings: IResponseMapping[]
): Record<string, any> {
  const result: Record<string, any> = {};

  for (const mapping of mappings) {
    const value = resolveDotPath(responseBody, mapping.sourcePath);
    result[mapping.alias] = value !== undefined ? value : null;
  }

  return result;
}
