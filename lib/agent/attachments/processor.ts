/**
 * AttachmentProcessor — validates and classifies incoming attachments.
 *
 * Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6
 */

// Constants
export const MAX_ATTACHMENTS_PER_MESSAGE = 5;
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_TOTAL_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

export const SUPPORTED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
] as const;

export const SUPPORTED_DOCUMENT_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/csv",
  "text/plain",
] as const;

export type SupportedImageType = (typeof SUPPORTED_IMAGE_TYPES)[number];
export type SupportedDocumentType = (typeof SUPPORTED_DOCUMENT_TYPES)[number];
export type AttachmentCategory = "image" | "document" | "unsupported";

export interface RawAttachment {
  type: string;
  url: string;
  size?: number;
  filename?: string;
}

export interface ClassifiedAttachment {
  type: string;
  url: string;
  size: number;
  filename: string;
  category: AttachmentCategory;
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  classified?: ClassifiedAttachment[];
}

/**
 * Classifies a MIME type into image, document, or unsupported.
 */
export function classifyMimeType(mimeType: string): AttachmentCategory {
  const normalized = mimeType.toLowerCase().trim();
  if ((SUPPORTED_IMAGE_TYPES as readonly string[]).includes(normalized)) return "image";
  if ((SUPPORTED_DOCUMENT_TYPES as readonly string[]).includes(normalized)) return "document";
  return "unsupported";
}

/**
 * Validates and classifies an array of raw attachments.
 * Returns classified attachments or an error message.
 */
export function validateAttachments(attachments: RawAttachment[]): ValidationResult {
  // Check count limit
  if (attachments.length > MAX_ATTACHMENTS_PER_MESSAGE) {
    return {
      valid: false,
      error: `You can send a maximum of ${MAX_ATTACHMENTS_PER_MESSAGE} attachments per message. You sent ${attachments.length}.`,
    };
  }

  const classified: ClassifiedAttachment[] = [];
  let totalSize = 0;

  for (const attachment of attachments) {
    const size = attachment.size ?? 0;

    // Check individual size limit
    if (size > MAX_FILE_SIZE_BYTES) {
      return {
        valid: false,
        error: `The file "${attachment.filename || "attachment"}" exceeds the 10 MB per-file limit.`,
      };
    }

    // Check MIME type
    const category = classifyMimeType(attachment.type);
    if (category === "unsupported") {
      const supported = [...SUPPORTED_IMAGE_TYPES, ...SUPPORTED_DOCUMENT_TYPES].join(", ");
      return {
        valid: false,
        error: `The file type "${attachment.type}" is not supported. Supported types: ${supported}`,
      };
    }

    totalSize += size;
    classified.push({
      type: attachment.type,
      url: attachment.url,
      size,
      filename: attachment.filename || `attachment_${classified.length + 1}`,
      category,
    });
  }

  // Check total size limit
  if (totalSize > MAX_TOTAL_SIZE_BYTES) {
    return {
      valid: false,
      error: `The combined file size exceeds the 20 MB total limit per message.`,
    };
  }

  return { valid: true, classified };
}
