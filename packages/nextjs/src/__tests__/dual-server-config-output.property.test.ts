/**
 * Property 5: createDualServerConfig output structure
 *
 * For any valid input to createDualServerConfig() (with non-empty apiKey,
 * connectionString, and externalUserId), the returned object SHALL contain
 * a `db` property without `customerMode: true` and a `support` property
 * with `customerMode: true` and the provided `externalUserId`.
 *
 * **Validates: Requirements 6.2**
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { createDualServerConfig } from "../server";

describe("Feature: dual-mode-sdk-simplification, Property 5: createDualServerConfig output structure", () => {
  /**
   * Generator for non-empty apiKey strings.
   */
  const apiKeyArb = fc.string({ minLength: 1, maxLength: 50 }).map((s) => `sa_${s}`);

  /**
   * Generator for non-empty connectionString strings.
   */
  const connectionStringArb = fc
    .string({ minLength: 1, maxLength: 100 })
    .map((s) => `postgresql://user:pass@localhost/${s}`);

  /**
   * Generator for non-empty externalUserId strings.
   */
  const externalUserIdArb = fc.string({ minLength: 1, maxLength: 50 });

  /**
   * Generator for valid inputs to createDualServerConfig.
   */
  const validInputArb = fc.record({
    apiKey: apiKeyArb,
    connectionString: connectionStringArb,
    externalUserId: externalUserIdArb,
  });

  it("returned object has `db` without customerMode: true and `support` with customerMode: true and the provided externalUserId", () => {
    fc.assert(
      fc.property(validInputArb, (input) => {
        const result = createDualServerConfig(input);

        // Result should have both `db` and `support` keys
        expect(result).toHaveProperty("db");
        expect(result).toHaveProperty("support");

        // `db` config should NOT have customerMode: true
        const dbConfig = result.db as Record<string, any>;
        expect(dbConfig.customerMode).not.toBe(true);

        // `support` config should have customerMode: true
        const supportConfig = result.support as Record<string, any>;
        expect(supportConfig.customerMode).toBe(true);

        // `support` config should have the provided externalUserId
        expect(supportConfig.externalUserId).toBe(input.externalUserId);
      }),
      { numRuns: 100 }
    );
  });
});
