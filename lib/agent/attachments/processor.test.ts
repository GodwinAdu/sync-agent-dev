/**
 * Property tests for AttachmentProcessor (Properties 1, 2, 3)
 *
 * **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6**
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  classifyMimeType,
  validateAttachments,
  SUPPORTED_IMAGE_TYPES,
  SUPPORTED_DOCUMENT_TYPES,
  MAX_ATTACHMENTS_PER_MESSAGE,
  MAX_FILE_SIZE_BYTES,
  MAX_TOTAL_SIZE_BYTES,
  RawAttachment,
} from "./processor";

// ─── Arbitraries ───────────────────────────────────────────────────────────────

const supportedImageTypeArb = fc.constantFrom(...SUPPORTED_IMAGE_TYPES);
const supportedDocumentTypeArb = fc.constantFrom(...SUPPORTED_DOCUMENT_TYPES);
const supportedTypeArb = fc.oneof(supportedImageTypeArb, supportedDocumentTypeArb);

const unsupportedTypeArb = fc
  .string({ minLength: 1, maxLength: 50 })
  .filter(
    (s) =>
      !(SUPPORTED_IMAGE_TYPES as readonly string[]).includes(s.toLowerCase().trim()) &&
      !(SUPPORTED_DOCUMENT_TYPES as readonly string[]).includes(s.toLowerCase().trim())
  );

const validAttachmentArb: fc.Arbitrary<RawAttachment> = fc.record({
  type: supportedTypeArb,
  url: fc.webUrl(),
  size: fc.integer({ min: 0, max: MAX_FILE_SIZE_BYTES }),
  filename: fc.string({ minLength: 1, maxLength: 50 }),
});

// ─── Property 1: Attachment count validation ────────────────────────────────

describe("Property 1: Attachment count validation", () => {
  /**
   * **Validates: Requirements 1.1**
   */
  it("rejects arrays with more than 5 attachments", () => {
    fc.assert(
      fc.property(
        fc.array(validAttachmentArb, {
          minLength: MAX_ATTACHMENTS_PER_MESSAGE + 1,
          maxLength: 20,
        }),
        (attachments) => {
          const result = validateAttachments(attachments);
          expect(result.valid).toBe(false);
          expect(result.error).toBeDefined();
          expect(result.error).toContain("maximum of 5");
        }
      ),
      { numRuns: 100 }
    );
  });

  it("accepts arrays with exactly 5 or fewer attachments (boundary)", () => {
    fc.assert(
      fc.property(
        fc.array(validAttachmentArb, {
          minLength: 1,
          maxLength: MAX_ATTACHMENTS_PER_MESSAGE,
        }),
        (attachments) => {
          // Make sure total size doesn't exceed the limit
          const totalSize = attachments.reduce((sum, a) => sum + (a.size ?? 0), 0);
          fc.pre(totalSize <= MAX_TOTAL_SIZE_BYTES);

          const result = validateAttachments(attachments);
          expect(result.valid).toBe(true);
          expect(result.classified).toHaveLength(attachments.length);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ─── Property 2: Attachment size validation ──────────────────────────────────

describe("Property 2: Attachment size validation", () => {
  /**
   * **Validates: Requirements 1.2**
   */
  it("rejects individual attachments exceeding 10 MB", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: MAX_FILE_SIZE_BYTES + 1, max: MAX_FILE_SIZE_BYTES * 3 }),
        supportedTypeArb,
        fc.webUrl(),
        (size, type, url) => {
          const attachments: RawAttachment[] = [{ type, url, size, filename: "large.pdf" }];
          const result = validateAttachments(attachments);
          expect(result.valid).toBe(false);
          expect(result.error).toContain("10 MB per-file limit");
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Validates: Requirements 1.3**
   */
  it("rejects combined size exceeding 20 MB", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            type: supportedTypeArb,
            url: fc.webUrl(),
            // Each file <= 10MB but combined > 20MB
            size: fc.integer({ min: 5 * 1024 * 1024, max: MAX_FILE_SIZE_BYTES }),
            filename: fc.string({ minLength: 1, maxLength: 20 }),
          }),
          { minLength: 3, maxLength: 5 }
        ),
        (attachments) => {
          const totalSize = attachments.reduce((sum, a) => sum + (a.size ?? 0), 0);
          fc.pre(totalSize > MAX_TOTAL_SIZE_BYTES);

          const result = validateAttachments(attachments);
          expect(result.valid).toBe(false);
          expect(result.error).toContain("20 MB total limit");
        }
      ),
      { numRuns: 100 }
    );
  });

  it("accepts exactly 10 MB files (boundary)", () => {
    const attachments: RawAttachment[] = [
      { type: "image/png", url: "https://example.com/file.png", size: MAX_FILE_SIZE_BYTES, filename: "exact.png" },
    ];
    const result = validateAttachments(attachments);
    expect(result.valid).toBe(true);
  });

  it("accepts exactly 20 MB total (boundary)", () => {
    const attachments: RawAttachment[] = [
      { type: "image/png", url: "https://example.com/a.png", size: MAX_FILE_SIZE_BYTES, filename: "a.png" },
      { type: "image/jpeg", url: "https://example.com/b.jpg", size: MAX_FILE_SIZE_BYTES, filename: "b.jpg" },
    ];
    const result = validateAttachments(attachments);
    expect(result.valid).toBe(true);
  });
});

// ─── Property 3: MIME type classification correctness ────────────────────────

describe("Property 3: MIME type classification correctness", () => {
  /**
   * **Validates: Requirements 1.4**
   */
  it("classifies all supported image types as 'image'", () => {
    fc.assert(
      fc.property(supportedImageTypeArb, (mimeType) => {
        expect(classifyMimeType(mimeType)).toBe("image");
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Validates: Requirements 1.5**
   */
  it("classifies all supported document types as 'document'", () => {
    fc.assert(
      fc.property(supportedDocumentTypeArb, (mimeType) => {
        expect(classifyMimeType(mimeType)).toBe("document");
      }),
      { numRuns: 100 }
    );
  });

  it("classifies unsupported MIME types as 'unsupported'", () => {
    fc.assert(
      fc.property(unsupportedTypeArb, (mimeType) => {
        expect(classifyMimeType(mimeType)).toBe("unsupported");
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Validates: Requirements 1.6**
   */
  it("rejects attachments with unsupported MIME types", () => {
    fc.assert(
      fc.property(unsupportedTypeArb, fc.webUrl(), (type, url) => {
        const attachments: RawAttachment[] = [{ type, url, size: 1000, filename: "file.xyz" }];
        const result = validateAttachments(attachments);
        expect(result.valid).toBe(false);
        expect(result.error).toContain("not supported");
        expect(result.error).toContain("Supported types:");
      }),
      { numRuns: 100 }
    );
  });

  it("handles case-insensitive MIME types", () => {
    expect(classifyMimeType("IMAGE/PNG")).toBe("image");
    expect(classifyMimeType("Image/Jpeg")).toBe("image");
    expect(classifyMimeType("APPLICATION/PDF")).toBe("document");
    expect(classifyMimeType("  image/gif  ")).toBe("image");
  });
});
