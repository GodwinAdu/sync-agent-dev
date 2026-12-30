/**
 * Property 2: Preservation - Operational Prompt Structure Unchanged
 *
 * These property-based tests verify that `buildCustomerAgentSystemPrompt` produces
 * a system prompt that preserves all operational structural elements regardless of
 * option combinations. This serves as a regression baseline to ensure the fix
 * doesn't break existing operational behavior.
 *
 * **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7**
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { buildCustomerAgentSystemPrompt, CustomerAgentPromptOptions, RAGChunk } from "./system-prompt";
import type { CollectionSchema } from "./connectors";
import type { PersonaInput } from "./customer/persona-validator";

// ─── Arbitraries ───────────────────────────────────────────────────────────────

const personaArb: fc.Arbitrary<PersonaInput> = fc.record({
  name: fc.string({ minLength: 1, maxLength: 40 }).filter(s => s.trim().length > 0),
  avatarUrl: fc.constant("https://example.com/avatar.png"),
  welcomeMessage: fc.string({ minLength: 1, maxLength: 200 }).filter(s => s.trim().length > 0),
  toneDirective: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
  fallbackMessage: fc.string({ minLength: 1, maxLength: 200 }).filter(s => s.trim().length > 0),
});

const ragChunkArb: fc.Arbitrary<RAGChunk> = fc.record({
  content: fc.string({ minLength: 5, maxLength: 200 }).filter(s => s.trim().length > 0),
  documentTitle: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
  documentId: fc.uuid(),
  score: fc.float({ min: 0, max: 1, noNaN: true }),
});

const schemaFieldArb = fc.record({
  name: fc.stringMatching(/^[a-zA-Z][a-zA-Z0-9_]{0,19}$/),
  type: fc.constantFrom("string", "number", "boolean", "date", "ObjectId", "array"),
  sample: fc.oneof(fc.constant(undefined), fc.string({ maxLength: 20 }), fc.integer()),
});

const collectionSchemaArb: fc.Arbitrary<CollectionSchema> = fc.record({
  name: fc.stringMatching(/^[a-zA-Z][a-zA-Z0-9_]{1,14}$/),
  fields: fc.array(schemaFieldArb, { minLength: 1, maxLength: 6 }),
  documentCount: fc.integer({ min: 0, max: 100000 }),
});

const permissionCombinationArb = fc.subarray(["read", "create", "update", "delete"], { minLength: 0 });

const languageArb: fc.Arbitrary<string | undefined> = fc.oneof(
  fc.constant(undefined),
  fc.constantFrom("Spanish", "French", "Arabic", "Japanese", "German", "Portuguese")
);

const dbTypeArb = fc.constantFrom("mongodb", "postgresql", "mysql", "sqlite", "mssql", "supabase");

const optionsArb: fc.Arbitrary<CustomerAgentPromptOptions> = fc.record({
  persona: personaArb,
  toneDirective: fc.oneof(
    fc.constant(""),
    fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0)
  ),
  ragChunks: fc.oneof(
    fc.constant([] as RAGChunk[]),
    fc.array(ragChunkArb, { minLength: 1, maxLength: 5 })
  ),
  projectName: fc.string({ minLength: 1, maxLength: 30 }).filter(s => s.trim().length > 0),
  dbType: dbTypeArb,
  schema: fc.oneof(
    fc.constant([] as CollectionSchema[]),
    fc.array(collectionSchemaArb, { minLength: 1, maxLength: 5 })
  ),
  allowedOps: permissionCombinationArb,
  mandatoryFilter: fc.oneof(
    fc.constant({} as Record<string, any>),
    fc.record({ tenantId: fc.uuid() })
  ),
  confirmWrites: fc.boolean(),
  language: languageArb,
});

// ─── Preservation Property Tests ────────────────────────────────────────────────

describe("Property 2: Preservation - Operational Prompt Structure Unchanged", () => {
  it("KB context block is present and correctly formatted when RAG chunks are provided", () => {
    const optionsWithRagArb = optionsArb.filter(o => o.ragChunks.length > 0);

    fc.assert(
      fc.property(optionsWithRagArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);

        // Must have KNOWLEDGE BASE CONTEXT header
        expect(prompt).toContain("KNOWLEDGE BASE CONTEXT");

        // Must contain the chunk content formatted as [title]: content
        for (const chunk of options.ragChunks.slice(0, 5)) {
          const chunkText = `[${chunk.documentTitle}]: ${chunk.content}`;
          const chunkBytes = Buffer.byteLength(chunkText, "utf-8");
          // Only check chunks that fit within the 5KB limit
          if (chunkBytes <= 5 * 1024) {
            expect(prompt).toContain(`[${chunk.documentTitle}]`);
          }
        }

        // Must contain instruction to answer from KB context
        expect(prompt).toContain("Base your answer on the above documentation");
      }),
      { numRuns: 50 }
    );
  });

  it("Schema block is present and correctly rendered when schema is provided", () => {
    const optionsWithSchemaArb = optionsArb.filter(o => o.schema.length > 0);

    fc.assert(
      fc.property(optionsWithSchemaArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);

        // Must have SCHEMA header
        expect(prompt).toContain("SCHEMA");

        // Each collection should be rendered with name and document count
        for (const collection of options.schema) {
          expect(prompt).toContain(collection.name);
          expect(prompt).toContain(`[${collection.documentCount}]`);

          // Each field should appear in compact format: fieldName(type)
          for (const field of collection.fields) {
            expect(prompt).toContain(`${field.name}(${field.type})`);
          }
        }
      }),
      { numRuns: 50 }
    );
  });

  it("Permission display shows correct emojis for each permission combination", () => {
    fc.assert(
      fc.property(optionsArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);
        const canRead = options.allowedOps.includes("read");
        const canCreate = options.allowedOps.includes("create");
        const canUpdate = options.allowedOps.includes("update");
        const canDelete = options.allowedOps.includes("delete");

        // Check READ permission emoji
        if (canRead) {
          expect(prompt).toContain("READ ✅");
        } else {
          expect(prompt).toContain("READ 🚫");
        }

        // Check CREATE permission emoji
        if (canCreate) {
          expect(prompt).toContain("CREATE ✅");
        } else {
          expect(prompt).toContain("CREATE 🚫");
        }

        // Check UPDATE permission emoji
        if (canUpdate) {
          expect(prompt).toContain("UPDATE ✅");
        } else {
          expect(prompt).toContain("UPDATE 🚫");
        }

        // Check DELETE permission emoji
        if (canDelete) {
          expect(prompt).toContain("DELETE ✅");
        } else {
          expect(prompt).toContain("DELETE 🚫");
        }
      }),
      { numRuns: 100 }
    );
  });

  it("Fallback message is referenced for domain-relevant unanswerable questions", () => {
    fc.assert(
      fc.property(optionsArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);

        // The persona block must reference the fallback message
        expect(prompt).toContain("Fallback message:");
        expect(prompt).toContain(
          options.persona.fallbackMessage || "I'm sorry, I couldn't find an answer to your question. Let me connect you with a human agent."
        );

        // Must instruct to use fallback when KB/DB can't answer
        expect(prompt).toContain("Use the fallback message when you cannot find a relevant answer from the knowledge base or database");
      }),
      { numRuns: 50 }
    );
  });

  it("Language enforcement rule is present when language option is set", () => {
    const optionsWithLangArb = optionsArb.filter(o => o.language !== undefined);

    fc.assert(
      fc.property(optionsWithLangArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);

        // Must contain the language enforcement rule
        expect(prompt).toContain(`ALWAYS respond in ${options.language}`);
      }),
      { numRuns: 50 }
    );
  });

  it("Language enforcement rule is absent when language option is not set", () => {
    const optionsWithoutLangArb = optionsArb.map(o => ({ ...o, language: undefined }));

    fc.assert(
      fc.property(optionsWithoutLangArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);

        // Must NOT contain "ALWAYS respond in" when no language is set
        expect(prompt).not.toContain("ALWAYS respond in");
      }),
      { numRuns: 30 }
    );
  });

  it("Tone directive block is included when toneDirective is provided", () => {
    const optionsWithToneArb = optionsArb.filter(o => o.toneDirective.length > 0);

    fc.assert(
      fc.property(optionsWithToneArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);

        // Must have TONE DIRECTIVE header
        expect(prompt).toContain("TONE DIRECTIVE");

        // Must contain the actual tone directive text
        expect(prompt).toContain(options.toneDirective);

        // Must instruct to follow the tone
        expect(prompt).toContain("Always follow this tone in all responses to the customer");
      }),
      { numRuns: 50 }
    );
  });

  it("Tone directive block is absent when toneDirective is empty", () => {
    const optionsWithoutToneArb = optionsArb.map(o => ({ ...o, toneDirective: "" }));

    fc.assert(
      fc.property(optionsWithoutToneArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);

        // Must NOT have TONE DIRECTIVE section when not configured
        expect(prompt).not.toContain("TONE DIRECTIVE");
      }),
      { numRuns: 30 }
    );
  });

  it("Write confirmation rules are present when write permissions are enabled", () => {
    const optionsWithWritesArb = optionsArb.filter(
      o => o.confirmWrites && (o.allowedOps.includes("create") || o.allowedOps.includes("update") || o.allowedOps.includes("delete"))
    );

    fc.assert(
      fc.property(optionsWithWritesArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);

        // Must have WRITE RULES section
        expect(prompt).toContain("WRITE RULES");

        // Must contain confirmation requirement for enabled operations
        if (options.allowedOps.includes("create")) {
          expect(prompt).toContain("CREATE:");
          expect(prompt).toContain("confirm");
        }
        if (options.allowedOps.includes("update")) {
          expect(prompt).toContain("UPDATE:");
          expect(prompt).toContain("confirm");
        }
        if (options.allowedOps.includes("delete")) {
          expect(prompt).toContain("DELETE:");
          expect(prompt).toContain("confirm");
        }
      }),
      { numRuns: 50 }
    );
  });

  it("Persona block contains configured name, welcome message, and fallback message", () => {
    fc.assert(
      fc.property(optionsArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);

        // Must have AGENT PERSONA section
        expect(prompt).toContain("AGENT PERSONA");

        // Must contain the persona name
        const expectedName = options.persona.name || "Support Agent";
        expect(prompt).toContain(`Name: ${expectedName}`);

        // Must contain the welcome message
        const expectedWelcome = options.persona.welcomeMessage || "Hello! How can I help you today?";
        expect(prompt).toContain(`Welcome message: ${expectedWelcome}`);

        // Must contain the fallback message
        const expectedFallback = options.persona.fallbackMessage || "I'm sorry, I couldn't find an answer to your question. Let me connect you with a human agent.";
        expect(prompt).toContain(`Fallback message: ${expectedFallback}`);
      }),
      { numRuns: 50 }
    );
  });

  it("Sensitive field masking rule is always present", () => {
    fc.assert(
      fc.property(optionsArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);

        // Must always contain masking rule with the mask pattern
        expect(prompt).toContain("••••••••");

        // Must reference sensitive fields
        expect(prompt).toContain("password");
        expect(prompt).toContain("token");
        expect(prompt).toContain("secret");
      }),
      { numRuns: 50 }
    );
  });

  it("Escalation reference is present when escalation is configured", () => {
    fc.assert(
      fc.property(optionsArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);

        // The prompt always has escalation references (via fallback message usage and core rules)
        // "offer to connect with a human agent" or "offer to escalate"
        const hasEscalation =
          prompt.includes("connect with a human agent") ||
          prompt.includes("escalate");

        expect(hasEscalation).toBe(true);
      }),
      { numRuns: 50 }
    );
  });
});
