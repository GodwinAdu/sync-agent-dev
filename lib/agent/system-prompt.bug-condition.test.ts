/**
 * Bug Condition Exploration Test
 *
 * Property 1: Vague CORE RULES Produce Low-Quality Responses
 *
 * This test verifies that `buildCustomerAgentSystemPrompt` produces a system prompt
 * containing explicit quality rules for response formatting, off-topic handling,
 * conversational variation, KB answer structure, and empathy detection.
 *
 * EXPECTED: This test FAILS on unfixed code, confirming the bug exists.
 * The current CORE RULES only contain vague directives like:
 *   - "Be helpful, warm, and conversational"
 *   - "Use natural language, not robotic responses"
 *
 * Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { buildCustomerAgentSystemPrompt, CustomerAgentPromptOptions } from "./system-prompt";
import type { CollectionSchema } from "./connectors";
import type { PersonaInput } from "./customer/persona-validator";

// ─── Generators ─────────────────────────────────────────────────────────────

const personaArb: fc.Arbitrary<PersonaInput> = fc.record({
  name: fc.string({ minLength: 1, maxLength: 30 }),
  avatarUrl: fc.constant("https://example.com/avatar.png"),
  welcomeMessage: fc.string({ minLength: 1, maxLength: 100 }),
  toneDirective: fc.string({ minLength: 1, maxLength: 100 }),
  fallbackMessage: fc.string({ minLength: 1, maxLength: 100 }),
});

const schemaFieldArb = fc.record({
  name: fc.stringMatching(/^[a-z][a-zA-Z0-9_]{0,19}$/),
  type: fc.constantFrom("string", "number", "boolean", "date", "ObjectId"),
});

const collectionSchemaArb: fc.Arbitrary<CollectionSchema> = fc.record({
  name: fc.stringMatching(/^[a-z][a-zA-Z0-9_]{0,14}$/),
  fields: fc.array(schemaFieldArb, { minLength: 1, maxLength: 5 }),
  documentCount: fc.integer({ min: 0, max: 10000 }),
});

const ragChunkArb = fc.record({
  content: fc.string({ minLength: 10, maxLength: 200 }),
  documentTitle: fc.string({ minLength: 1, maxLength: 50 }),
  documentId: fc.string({ minLength: 5, maxLength: 20 }),
  score: fc.float({ min: 0, max: 1, noNaN: true }),
});

const optionsArb: fc.Arbitrary<CustomerAgentPromptOptions> = fc.record({
  persona: personaArb,
  toneDirective: fc.string({ minLength: 0, maxLength: 100 }),
  ragChunks: fc.array(ragChunkArb, { minLength: 0, maxLength: 5 }),
  projectName: fc.string({ minLength: 1, maxLength: 30 }),
  dbType: fc.constantFrom("mongodb", "postgresql", "mysql", "sqlite", "mssql"),
  schema: fc.array(collectionSchemaArb, { minLength: 0, maxLength: 5 }),
  allowedOps: fc.subarray(["read", "create", "update", "delete"]),
  mandatoryFilter: fc.constant({}),
  confirmWrites: fc.boolean(),
  language: fc.option(fc.constantFrom("English", "Spanish", "French", "Arabic"), { nil: undefined }),
});

// ─── Test ───────────────────────────────────────────────────────────────────

describe("Bug Condition: Vague CORE RULES Produce Low-Quality Responses", () => {
  it("system prompt should contain explicit paragraph break rules (max 4 sentences per paragraph)", () => {
    fc.assert(
      fc.property(optionsArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);
        const lower = prompt.toLowerCase();

        // The prompt must contain explicit paragraph break / sentence-per-paragraph rules
        const hasParagraphBreakRule =
          lower.includes("paragraph") &&
          (lower.includes("4 sentence") || lower.includes("four sentence") || lower.includes("3-4 sentence"));

        expect(hasParagraphBreakRule).toBe(true);
      }),
      { numRuns: 20 }
    );
  });

  it("system prompt should contain sentence variation rules (no 2 consecutive sentences start with the same word)", () => {
    fc.assert(
      fc.property(optionsArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);
        const lower = prompt.toLowerCase();

        // Must have explicit rule about consecutive sentences not starting with same word
        const hasSentenceVariation =
          lower.includes("consecutive sentence") &&
          lower.includes("same word");

        expect(hasSentenceVariation).toBe(true);
      }),
      { numRuns: 20 }
    );
  });

  it("system prompt should contain off-topic handling section that distinguishes off-topic from domain-unanswerable (does NOT use fallback for off-topic)", () => {
    fc.assert(
      fc.property(optionsArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);
        const lower = prompt.toLowerCase();

        // Must have explicit off-topic handling section
        const hasOffTopicSection =
          lower.includes("off-topic") &&
          lower.includes("redirect");

        // Must NOT conflate off-topic with fallback
        const distinguishesFromFallback =
          lower.includes("off-topic") &&
          !lower.includes("off-topic") === false; // just verifying presence

        // The prompt should have a section that explicitly says NOT to use fallback for off-topic
        const doesNotUseFallbackForOffTopic =
          lower.includes("do not use") && lower.includes("fallback") && lower.includes("off-topic") ||
          lower.includes("not use the fallback") && lower.includes("off-topic") ||
          lower.includes("off-topic") && lower.includes("not") && lower.includes("fallback") && lower.includes("escalat");

        expect(hasOffTopicSection).toBe(true);
        expect(doesNotUseFallbackForOffTopic).toBe(true);
      }),
      { numRuns: 20 }
    );
  });

  it("system prompt should contain opening pattern pool with 5+ distinct patterns and no-reuse-in-last-4 constraint", () => {
    fc.assert(
      fc.property(optionsArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);
        const lower = prompt.toLowerCase();

        // Must have an opening pattern pool
        const hasOpeningPatterns =
          (lower.includes("direct answer") || lower.includes("opening pattern")) &&
          (lower.includes("empathetic lead") || lower.includes("empathy")) &&
          (lower.includes("question recap") || lower.includes("recap")) &&
          (lower.includes("contextual bridge") || lower.includes("bridge")) &&
          (lower.includes("topic continuation") || lower.includes("continuation"));

        // Must have no-reuse constraint (last 4 / consecutive)
        const hasReuseConstraint =
          (lower.includes("last 4") || lower.includes("4 consecutive") || lower.includes("four consecutive")) &&
          (lower.includes("reuse") || lower.includes("repeat") || lower.includes("same pattern"));

        expect(hasOpeningPatterns).toBe(true);
        expect(hasReuseConstraint).toBe(true);
      }),
      { numRuns: 20 }
    );
  });

  it("system prompt should contain KB answer template structure (conversational opening, bulleted body for 3+ facts, closing line)", () => {
    fc.assert(
      fc.property(optionsArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);
        const lower = prompt.toLowerCase();

        // Must have KB answer structure with opening, body, closing
        const hasKBTemplate =
          (lower.includes("conversational opening") || lower.includes("1-2 sentence") && lower.includes("opening")) &&
          (lower.includes("bullet") || lower.includes("numbered list")) &&
          lower.includes("3") &&
          (lower.includes("closing") || lower.includes("further assistance") || lower.includes("further help"));

        expect(hasKBTemplate).toBe(true);
      }),
      { numRuns: 20 }
    );
  });

  it("system prompt should contain empathy detection signals (frustration, confusion, urgency) and empathy-first response structure", () => {
    fc.assert(
      fc.property(optionsArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);
        const lower = prompt.toLowerCase();

        // Must mention frustration/confusion/urgency as detection signals
        const hasEmpathySignals =
          lower.includes("frustration") &&
          lower.includes("confusion") &&
          lower.includes("urgency");

        // Must have empathy-first response structure
        const hasEmpathyFirst =
          lower.includes("empathy") &&
          (lower.includes("first sentence") || lower.includes("acknowledge") && lower.includes("concern"));

        expect(hasEmpathySignals).toBe(true);
        expect(hasEmpathyFirst).toBe(true);
      }),
      { numRuns: 20 }
    );
  });

  it("system prompt should contain banned dismissive words list (\"just\", \"simply\", \"obviously\")", () => {
    fc.assert(
      fc.property(optionsArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);
        const lower = prompt.toLowerCase();

        // Must explicitly ban dismissive words
        const hasBannedDismissive =
          lower.includes("just") &&
          lower.includes("simply") &&
          lower.includes("obviously") &&
          (lower.includes("ban") || lower.includes("avoid") || lower.includes("do not use") || lower.includes("never use") || lower.includes("dismissive"));

        expect(hasBannedDismissive).toBe(true);
      }),
      { numRuns: 20 }
    );
  });

  it("system prompt should contain banned filler phrases list (\"Sure!\", \"Of course!\", \"Absolutely!\", \"Great question!\")", () => {
    fc.assert(
      fc.property(optionsArb, (options) => {
        const prompt = buildCustomerAgentSystemPrompt(options);
        const lower = prompt.toLowerCase();

        // Must explicitly ban filler phrases
        const hasBannedFillers =
          lower.includes("sure!") &&
          lower.includes("of course!") &&
          lower.includes("absolutely!") &&
          lower.includes("great question!");

        expect(hasBannedFillers).toBe(true);
      }),
      { numRuns: 20 }
    );
  });
});
