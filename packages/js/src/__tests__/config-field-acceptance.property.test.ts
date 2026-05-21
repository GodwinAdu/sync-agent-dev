/**
 * Property 3: Config field acceptance
 *
 * For any valid SyncAgentConfig object containing arbitrary combinations of all
 * supported fields (apiKey, connectionString, filter, operations, tools,
 * systemInstruction, language, maxResults, sensitiveFields, confirmWrites,
 * toolsOnly, externalUserId), the SyncAgentClient constructor SHALL not throw an error.
 *
 * **Validates: Requirements 1.3**
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { SyncAgentClient } from "../client";
import type { SyncAgentConfig, ToolDefinition } from "../types";

describe("Feature: dual-mode-sdk-simplification, Property 3: Config field acceptance", () => {
  /**
   * Generator for a valid ToolDefinition object.
   */
  const toolDefinitionArb: fc.Arbitrary<ToolDefinition> = fc.record({
    description: fc.string({ minLength: 1, maxLength: 50 }),
    inputSchema: fc.constant({}),
    execute: fc.constant((_args: Record<string, any>) => ({ result: "ok" })),
  });

  /**
   * Generator for a tools record (0-3 tools with random names).
   */
  const toolsArb: fc.Arbitrary<Record<string, ToolDefinition>> = fc
    .array(
      fc.tuple(
        fc.string({ minLength: 1, maxLength: 20 }).filter((s) => /^[a-zA-Z_]/.test(s)),
        toolDefinitionArb
      ),
      { minLength: 0, maxLength: 3 }
    )
    .map((entries) => Object.fromEntries(entries));

  /**
   * Generator for the operations array — subset of valid operations.
   */
  const operationsArb = fc.subarray(
    ["read", "create", "update", "delete"] as const,
    { minLength: 0, maxLength: 4 }
  );

  /**
   * Generator for a filter object with random key-value pairs.
   */
  const filterArb = fc.dictionary(
    fc.string({ minLength: 1, maxLength: 15 }).filter((s) => /^[a-zA-Z]/.test(s)),
    fc.oneof(fc.string(), fc.integer(), fc.boolean()),
    { minKeys: 0, maxKeys: 3 }
  );

  /**
   * Generator for sensitiveFields — array of field name strings.
   */
  const sensitiveFieldsArb = fc.array(
    fc.string({ minLength: 1, maxLength: 20 }),
    { minLength: 0, maxLength: 5 }
  );

  /**
   * Generator for a full valid SyncAgentConfig with all supported fields populated.
   * Uses toolsOnly: true to skip connectionString validation.
   */
  const fullConfigArb: fc.Arbitrary<SyncAgentConfig> = fc.record({
    apiKey: fc.string({ minLength: 1, maxLength: 50 }).map((s) => `sa_${s}`),
    connectionString: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: undefined }),
    customerMode: fc.option(fc.boolean(), { nil: undefined }),
    externalUserId: fc.option(
      fc.string({ minLength: 1, maxLength: 50 }),
      { nil: undefined }
    ),
    tools: fc.option(toolsArb, { nil: undefined }),
    baseUrl: fc.option(
      fc.string({ minLength: 1, maxLength: 50 }).map((s) => `https://${s}.example.com`),
      { nil: undefined }
    ),
    filter: fc.option(filterArb, { nil: undefined }),
    operations: fc.option(operationsArb, { nil: undefined }),
    toolsOnly: fc.constant(true as const), // Always true to skip connectionString validation
    autoDetectPage: fc.option(fc.boolean(), { nil: undefined }),
    systemInstruction: fc.option(fc.string({ minLength: 0, maxLength: 200 }), { nil: undefined }),
    confirmWrites: fc.option(fc.boolean(), { nil: undefined }),
    language: fc.option(
      fc.oneof(
        fc.constant("English"),
        fc.constant("French"),
        fc.constant("Spanish"),
        fc.constant("Japanese"),
        fc.string({ minLength: 1, maxLength: 20 })
      ),
      { nil: undefined }
    ),
    maxResults: fc.option(fc.integer({ min: 1, max: 1000 }), { nil: undefined }),
    sensitiveFields: fc.option(sensitiveFieldsArb, { nil: undefined }),
    onBeforeToolCall: fc.option(
      fc.constant((_toolName: string, _args: Record<string, any>) => true),
      { nil: undefined }
    ),
    onAfterToolCall: fc.option(
      fc.constant((_toolName: string, _args: Record<string, any>, _result: any) => {}),
      { nil: undefined }
    ),
  });

  it("constructor does not throw for any valid config with all supported fields populated", () => {
    fc.assert(
      fc.property(fullConfigArb, (config) => {
        // Build the config object, only including defined fields
        const clientConfig: SyncAgentConfig = { apiKey: config.apiKey, toolsOnly: true };

        if (config.connectionString !== undefined) clientConfig.connectionString = config.connectionString;
        if (config.customerMode !== undefined) clientConfig.customerMode = config.customerMode;
        if (config.externalUserId !== undefined) clientConfig.externalUserId = config.externalUserId;
        if (config.tools !== undefined) clientConfig.tools = config.tools;
        if (config.baseUrl !== undefined) clientConfig.baseUrl = config.baseUrl;
        if (config.filter !== undefined) clientConfig.filter = config.filter;
        if (config.operations !== undefined) clientConfig.operations = config.operations;
        if (config.autoDetectPage !== undefined) clientConfig.autoDetectPage = config.autoDetectPage;
        if (config.systemInstruction !== undefined) clientConfig.systemInstruction = config.systemInstruction;
        if (config.confirmWrites !== undefined) clientConfig.confirmWrites = config.confirmWrites;
        if (config.language !== undefined) clientConfig.language = config.language;
        if (config.maxResults !== undefined) clientConfig.maxResults = config.maxResults;
        if (config.sensitiveFields !== undefined) clientConfig.sensitiveFields = config.sensitiveFields;
        if (config.onBeforeToolCall !== undefined) clientConfig.onBeforeToolCall = config.onBeforeToolCall;
        if (config.onAfterToolCall !== undefined) clientConfig.onAfterToolCall = config.onAfterToolCall;

        // The constructor should NOT throw for any valid config
        expect(() => new SyncAgentClient(clientConfig)).not.toThrow();
      }),
      { numRuns: 100 }
    );
  });
});
