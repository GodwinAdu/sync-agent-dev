/**
 * Property test for system prompt attachment instructions (Property 8)
 *
 * **Validates: Requirements 5.1, 5.2, 5.3**
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { buildAttachmentInstructions, AttachmentContext } from "./system-prompt";

// ─── Arbitraries ───────────────────────────────────────────────────────────────

const filenameArb = fc
  .string({ minLength: 1, maxLength: 30 })
  .filter((s) => s.trim().length > 0)
  .map((s) => s.replace(/\s/g, "_") + ".pdf");

const contextWithAttachmentsArb: fc.Arbitrary<AttachmentContext> = fc.record({
  hasImages: fc.boolean(),
  hasDocuments: fc.boolean(),
  imageCount: fc.integer({ min: 0, max: 5 }),
  documentFilenames: fc.array(filenameArb, { minLength: 0, maxLength: 5 }),
}).filter((ctx) => ctx.hasImages || ctx.hasDocuments);

const contextWithoutAttachmentsArb: fc.Arbitrary<AttachmentContext> = fc.record({
  hasImages: fc.constant(false),
  hasDocuments: fc.constant(false),
  imageCount: fc.constant(0),
  documentFilenames: fc.constant([] as string[]),
});

// ─── Property 8: System prompt attachment-conditional injection ──────────────

describe("Property 8: System prompt attachment-conditional injection", () => {
  /**
   * **Validates: Requirements 5.1, 5.2, 5.3**
   */
  it("returns non-empty string when hasImages or hasDocuments is true", () => {
    fc.assert(
      fc.property(contextWithAttachmentsArb, (ctx) => {
        const result = buildAttachmentInstructions(ctx);
        expect(result.length).toBeGreaterThan(0);
        expect(result).toContain("ATTACHMENT HANDLING");
      }),
      { numRuns: 100 }
    );
  });

  it("returns empty string when both hasImages and hasDocuments are false", () => {
    fc.assert(
      fc.property(contextWithoutAttachmentsArb, (ctx) => {
        const result = buildAttachmentInstructions(ctx);
        expect(result).toBe("");
      }),
      { numRuns: 100 }
    );
  });

  it("includes image-specific instructions when hasImages is true", () => {
    const imageContextArb = fc.record({
      hasImages: fc.constant(true),
      hasDocuments: fc.boolean(),
      imageCount: fc.integer({ min: 1, max: 5 }),
      documentFilenames: fc.array(filenameArb, { minLength: 0, maxLength: 3 }),
    });

    fc.assert(
      fc.property(imageContextArb, (ctx) => {
        const result = buildAttachmentInstructions(ctx);
        // Should reference images or visual content
        const hasImageRef =
          result.includes("image") || result.includes("visual");
        expect(hasImageRef).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it("includes document-specific instructions with filenames when hasDocuments is true", () => {
    const docContextArb = fc.record({
      hasImages: fc.boolean(),
      hasDocuments: fc.constant(true),
      imageCount: fc.integer({ min: 0, max: 5 }),
      documentFilenames: fc.array(filenameArb, { minLength: 1, maxLength: 3 }),
    });

    fc.assert(
      fc.property(docContextArb, (ctx) => {
        const result = buildAttachmentInstructions(ctx);
        // Should include filenames
        for (const filename of ctx.documentFilenames) {
          expect(result).toContain(filename);
        }
        // Should reference documents
        expect(result).toContain("document");
      }),
      { numRuns: 100 }
    );
  });
});
