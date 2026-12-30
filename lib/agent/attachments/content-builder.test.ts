/**
 * Property tests for ContentBuilder (Properties 4, 5, 6, 9, 10)
 *
 * **Validates: Requirements 2.1, 2.2, 2.3, 2.4, 3.5, 3.6, 6.1, 6.2, 6.5**
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  buildCurrentMessageContent,
  reconstructContentFromMetadata,
  ContentPart,
} from "./content-builder";
import type { ClassifiedAttachment } from "./processor";
import type { ExtractionResult } from "./text-extractor";

// ─── Arbitraries ───────────────────────────────────────────────────────────────

const imageAttachmentArb: fc.Arbitrary<ClassifiedAttachment> = fc.record({
  type: fc.constantFrom("image/png", "image/jpeg", "image/gif", "image/webp"),
  url: fc.webUrl(),
  size: fc.integer({ min: 1, max: 10 * 1024 * 1024 }),
  filename: fc.string({ minLength: 1, maxLength: 30 }).map((s) => s.replace(/\s/g, "_") + ".png"),
  category: fc.constant("image" as const),
});

const successfulExtractionArb: fc.Arbitrary<ExtractionResult> = fc.record({
  success: fc.constant(true),
  text: fc.string({ minLength: 1, maxLength: 200 }),
  filename: fc.string({ minLength: 1, maxLength: 30 }).map((s) => s.replace(/\s/g, "_") + ".pdf"),
});

const failedExtractionArb: fc.Arbitrary<ExtractionResult> = fc.record({
  success: fc.constant(false),
  error: fc.string({ minLength: 1, maxLength: 100 }),
  filename: fc.string({ minLength: 1, maxLength: 30 }).map((s) => s.replace(/\s/g, "_") + ".pdf"),
});

const extractionResultArb: fc.Arbitrary<ExtractionResult> = fc.oneof(
  successfulExtractionArb,
  failedExtractionArb
);

const nonEmptyTextArb = fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0);

// ─── Property 4: Multi-part content construction preserves images in order ───

describe("Property 4: Image content parts preserve order and count", () => {
  /**
   * **Validates: Requirements 2.1, 2.2, 2.3, 2.4**
   */
  it("produces N image parts with matching URLs in same order", () => {
    fc.assert(
      fc.property(
        nonEmptyTextArb,
        fc.array(imageAttachmentArb, { minLength: 1, maxLength: 5 }),
        (text, images) => {
          const result = buildCurrentMessageContent(text, images, []);

          // Must return array when images present
          expect(Array.isArray(result)).toBe(true);
          const parts = result as ContentPart[];

          // Filter image parts
          const imageParts = parts.filter((p) => p.type === "image");
          expect(imageParts.length).toBe(images.length);

          // URLs must match in order
          for (let i = 0; i < images.length; i++) {
            const imgPart = imageParts[i] as { type: "image"; image: URL };
            expect(imgPart.image.toString()).toBe(new URL(images[i].url).toString());
          }

          // Text part should be present since text is non-empty
          const textParts = parts.filter((p) => p.type === "text");
          const hasUserText = textParts.some(
            (p) => (p as { type: "text"; text: string }).text === text
          );
          expect(hasUserText).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("produces only image parts when text is empty", () => {
    fc.assert(
      fc.property(
        fc.array(imageAttachmentArb, { minLength: 1, maxLength: 5 }),
        (images) => {
          const result = buildCurrentMessageContent("", images, []);
          expect(Array.isArray(result)).toBe(true);
          const parts = result as ContentPart[];

          // Should only have image parts (no text part for empty text)
          const textParts = parts.filter((p) => p.type === "text");
          expect(textParts.length).toBe(0);

          const imageParts = parts.filter((p) => p.type === "image");
          expect(imageParts.length).toBe(images.length);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ─── Property 5: Document text positioning ──────────────────────────────────

describe("Property 5: Document text parts precede user text", () => {
  /**
   * **Validates: Requirements 3.5**
   */
  it("document parts always come before user text part", () => {
    fc.assert(
      fc.property(
        nonEmptyTextArb,
        fc.array(successfulExtractionArb, { minLength: 1, maxLength: 3 }),
        (text, documentResults) => {
          const result = buildCurrentMessageContent(text, [], documentResults);
          expect(Array.isArray(result)).toBe(true);
          const parts = result as ContentPart[];

          // Find the index of the user text part
          const userTextIdx = parts.findIndex(
            (p) => p.type === "text" && (p as { type: "text"; text: string }).text === text
          );

          // Find indices of document parts (they start with "[Document:")
          const docIndices = parts
            .map((p, i) => ({
              idx: i,
              isDoc:
                p.type === "text" &&
                (p as { type: "text"; text: string }).text.startsWith("[Document:"),
            }))
            .filter((x) => x.isDoc)
            .map((x) => x.idx);

          // All document parts must come before user text
          for (const docIdx of docIndices) {
            expect(docIdx).toBeLessThan(userTextIdx);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ─── Property 6: Extraction failure notice includes filename ────────────────

describe("Property 6: Failed extraction includes filename", () => {
  /**
   * **Validates: Requirements 3.6**
   */
  it("includes filename in error text part for failed extractions", () => {
    fc.assert(
      fc.property(
        nonEmptyTextArb,
        fc.array(failedExtractionArb, { minLength: 1, maxLength: 3 }),
        (text, documentResults) => {
          const result = buildCurrentMessageContent(text, [], documentResults);
          expect(Array.isArray(result)).toBe(true);
          const parts = result as ContentPart[];

          for (const doc of documentResults) {
            const hasFilename = parts.some(
              (p) =>
                p.type === "text" &&
                (p as { type: "text"; text: string }).text.includes(doc.filename)
            );
            expect(hasFilename).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ─── Property 9: Content type invariant ─────────────────────────────────────

describe("Property 9: Content type invariant", () => {
  /**
   * **Validates: Requirements 6.1, 6.2**
   */
  it("returns plain string when no attachments are present", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 500 }), (text) => {
        const result = buildCurrentMessageContent(text, [], []);
        expect(typeof result).toBe("string");
        expect(result).toBe(text);
      }),
      { numRuns: 100 }
    );
  });

  it("returns array when images are present", () => {
    fc.assert(
      fc.property(
        fc.string({ maxLength: 200 }),
        fc.array(imageAttachmentArb, { minLength: 1, maxLength: 5 }),
        (text, images) => {
          const result = buildCurrentMessageContent(text, images, []);
          expect(Array.isArray(result)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("returns array when documents are present", () => {
    fc.assert(
      fc.property(
        fc.string({ maxLength: 200 }),
        fc.array(extractionResultArb, { minLength: 1, maxLength: 3 }),
        (text, docs) => {
          const result = buildCurrentMessageContent(text, [], docs);
          expect(Array.isArray(result)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ─── Property 10: Message history reconstruction round-trip ─────────────────

describe("Property 10: reconstructContentFromMetadata preserves image URLs and order", () => {
  /**
   * **Validates: Requirements 6.5**
   */
  it("produces image parts matching stored URLs in order", () => {
    const imageMetadataArb = fc.record({
      type: fc.constantFrom("image/png", "image/jpeg", "image/gif", "image/webp"),
      url: fc.webUrl(),
      placeholder: fc.string({ minLength: 1, maxLength: 30 }),
      size: fc.integer({ min: 1, max: 10 * 1024 * 1024 }),
    });

    fc.assert(
      fc.property(
        nonEmptyTextArb,
        fc.array(imageMetadataArb, { minLength: 1, maxLength: 5 }),
        (text, imageAttachments) => {
          const result = reconstructContentFromMetadata(text, imageAttachments);
          expect(Array.isArray(result)).toBe(true);
          const parts = result as ContentPart[];

          // Filter image parts
          const imageParts = parts.filter((p) => p.type === "image");
          expect(imageParts.length).toBe(imageAttachments.length);

          // URLs must match in order
          for (let i = 0; i < imageAttachments.length; i++) {
            const imgPart = imageParts[i] as { type: "image"; image: URL };
            expect(imgPart.image.toString()).toBe(new URL(imageAttachments[i].url).toString());
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("includes document references as text parts", () => {
    const docMetadataArb = fc.record({
      type: fc.constantFrom("application/pdf", "text/plain", "text/csv"),
      url: fc.webUrl(),
      placeholder: fc.string({ minLength: 1, maxLength: 30 }).filter((s) => s.trim().length > 0),
      size: fc.integer({ min: 1, max: 10 * 1024 * 1024 }),
    });

    fc.assert(
      fc.property(
        nonEmptyTextArb,
        fc.array(docMetadataArb, { minLength: 1, maxLength: 3 }),
        (text, docAttachments) => {
          const result = reconstructContentFromMetadata(text, docAttachments);
          expect(Array.isArray(result)).toBe(true);
          const parts = result as ContentPart[];

          // Each document should have a reference text part
          for (const doc of docAttachments) {
            const hasRef = parts.some(
              (p) =>
                p.type === "text" &&
                (p as { type: "text"; text: string }).text.includes(doc.placeholder)
            );
            expect(hasRef).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("returns plain string when no attachments", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), (text) => {
        const result = reconstructContentFromMetadata(text, []);
        expect(typeof result).toBe("string");
        expect(result).toBe(text);
      }),
      { numRuns: 100 }
    );
  });
});
