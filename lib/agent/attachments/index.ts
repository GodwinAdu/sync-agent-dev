/**
 * Attachment handling module — barrel export.
 */

export {
  MAX_ATTACHMENTS_PER_MESSAGE,
  MAX_FILE_SIZE_BYTES,
  MAX_TOTAL_SIZE_BYTES,
  SUPPORTED_IMAGE_TYPES,
  SUPPORTED_DOCUMENT_TYPES,
  classifyMimeType,
  validateAttachments,
} from "./processor";

export type {
  SupportedImageType,
  SupportedDocumentType,
  AttachmentCategory,
  RawAttachment,
  ClassifiedAttachment,
  ValidationResult,
} from "./processor";

export { extractText } from "./text-extractor";
export type { ExtractionResult } from "./text-extractor";

export {
  buildCurrentMessageContent,
  reconstructContentFromMetadata,
} from "./content-builder";

export type {
  TextPart,
  ImagePart,
  ContentPart,
  MessageContent,
  MultiPartMessage,
} from "./content-builder";
