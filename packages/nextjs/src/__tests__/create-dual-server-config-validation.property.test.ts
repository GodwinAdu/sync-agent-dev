/**
 * Property 6: createDualServerConfig validation
 *
 * For any input to createDualServerConfig() where apiKey is empty/missing OR
 * externalUserId is empty/missing, the function SHALL throw an error whose
 * message identifies the missing parameter.
 *
 * **Validates: Requirements 6.4**
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { createDualServerConfig } from "../server";

describe("Feature: dual-mode-sdk-simplification, Property 6: createDualServerConfig validation", () => {
  /**
   * Generator for missing/empty apiKey values.
   */
  const missingApiKey = fc.oneof(
    fc.constant(""),
    fc.constant(undefined as unknown as string),
    fc.constant(null as unknown as string)
  );

  /**
   * Generator for missing/empty externalUserId values.
   */
  const missingExternalUserId = fc.oneof(
    fc.constant(""),
    fc.constant(undefined as unknown as string),
    fc.constant(null as unknown as string)
  );

  /**
   * Generator for a valid non-empty string (used for fields that should be valid).
   */
  const nonEmptyString = fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0);

  it("throws an error mentioning 'apiKey' when apiKey is missing or empty", () => {
    fc.assert(
      fc.property(
        missingApiKey,
        nonEmptyString, // valid connectionString
        nonEmptyString, // valid externalUserId
        (apiKey, connectionString, externalUserId) => {
          expect(() =>
            createDualServerConfig({
              apiKey,
              connectionString,
              externalUserId,
            } as any)
          ).toThrowError(/apiKey/i);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("throws an error mentioning 'externalUserId' when externalUserId is missing or empty", () => {
    fc.assert(
      fc.property(
        nonEmptyString, // valid apiKey
        nonEmptyString, // valid connectionString
        missingExternalUserId,
        (apiKey, connectionString, externalUserId) => {
          expect(() =>
            createDualServerConfig({
              apiKey,
              connectionString,
              externalUserId,
            } as any)
          ).toThrowError(/externalUserId/i);
        }
      ),
      { numRuns: 100 }
    );
  });
});
