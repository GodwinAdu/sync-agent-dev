/**
 * Property 2: Missing externalUserId rejects customer mode
 *
 * For any SyncAgentConfig where externalUserId is omitted, empty, or undefined
 * (and customerMode is not true), calling customerChat() on the constructed
 * SyncAgentClient SHALL throw an error containing the text "externalUserId" or "customerMode".
 *
 * **Validates: Requirements 1.2, 2.3**
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { SyncAgentClient } from "../client";

describe("Feature: dual-mode-sdk-simplification, Property 2: Missing externalUserId rejects customer mode", () => {
  /**
   * Generator for externalUserId values that are "missing":
   * - undefined (field omitted)
   * - empty string ""
   */
  const missingExternalUserId = fc.oneof(
    fc.constant(undefined as undefined | string),
    fc.constant("" as undefined | string),
  );

  /**
   * Generator for configs without a valid externalUserId and without customerMode: true.
   * Uses toolsOnly: true to skip connectionString validation.
   */
  const configWithoutExternalUserId = fc.record({
    apiKey: fc.string({ minLength: 1 }).map((s) => `sa_${s}`),
    toolsOnly: fc.constant(true as const),
    externalUserId: missingExternalUserId,
    customerMode: fc.oneof(
      fc.constant(undefined as undefined | boolean),
      fc.constant(false as undefined | boolean),
    ),
  });

  it("customerChat() throws an error containing 'externalUserId' or 'customerMode' when externalUserId is missing", async () => {
    await fc.assert(
      fc.asyncProperty(configWithoutExternalUserId, async (config) => {
        const client = new SyncAgentClient({
          apiKey: config.apiKey,
          toolsOnly: config.toolsOnly,
          ...(config.externalUserId !== undefined && { externalUserId: config.externalUserId }),
          ...(config.customerMode !== undefined && { customerMode: config.customerMode }),
        });

        // customerChat() should reject with an error about externalUserId or customerMode
        try {
          await client.customerChat("test message");
          // If we reach here, the method did not throw — fail the property
          expect.fail("customerChat() should have thrown an error but did not");
        } catch (err: any) {
          const message = err.message || String(err);
          const mentionsExternalUserId = /externalUserId/i.test(message);
          const mentionsCustomerMode = /customerMode/i.test(message);
          expect(
            mentionsExternalUserId || mentionsCustomerMode,
            `Error message should contain "externalUserId" or "customerMode", got: "${message}"`
          ).toBe(true);
        }
      }),
      { numRuns: 100 }
    );
  });
});
