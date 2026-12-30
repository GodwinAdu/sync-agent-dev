# Implementation Plan: Agent Image/File Handling

## Overview

This plan implements image and document attachment handling for the customer agent. It introduces an `AttachmentProcessor` for validation/classification, a `TextExtractor` for document content extraction, a `ContentBuilder` for multi-part message construction, and integrates these into the existing message pipeline.

## Tasks

- [ ] 1. Create AttachmentProcessor module with validation and classification logic
  - Create `lib/agent/attachments/processor.ts`
  - Define constants: `MAX_ATTACHMENTS_PER_MESSAGE` (5), `MAX_FILE_SIZE_BYTES` (10MB), `MAX_TOTAL_SIZE_BYTES` (20MB)
  - Define `SUPPORTED_IMAGE_TYPES` and `SUPPORTED_DOCUMENT_TYPES` arrays
  - Export types: `RawAttachment`, `ClassifiedAttachment`, `ValidationResult`, `AttachmentCategory`
  - Implement `classifyMimeType(mimeType: string): AttachmentCategory`
  - Implement `validateAttachments(attachments: RawAttachment[]): ValidationResult` with count, size, and MIME type checks

- [ ] 2. Write property tests for AttachmentProcessor (Properties 1, 2, 3)
  - Create `lib/agent/attachments/processor.test.ts`
  - Property 1: For any array with length > 5, validation returns `{ valid: false }` with count error
  - Property 2: For any attachment with size > 10MB or combined > 20MB, validation returns `{ valid: false }`
  - Property 3: classifyMimeType returns correct category for all supported/unsupported types
  - Unit tests for boundary values: exactly 5 attachments, exactly 10MB, exactly 20MB

- [ ] 3. Create TextExtractor module for document content extraction
  - Install dependencies: `pdf-parse` and `mammoth`
  - Create `lib/agent/attachments/text-extractor.ts`
  - Define `ExtractionResult` interface with `success`, `text?`, `error?`, `filename` fields
  - Implement `extractText(url, mimeType, filename): Promise<ExtractionResult>` dispatcher
  - Implement PDF extraction using pdf-parse, DOCX extraction using mammoth
  - Implement plain text/CSV extraction via buffer.toString("utf-8")
  - Handle errors: download failure, parse failure, unsupported type

- [ ] 4. Write unit tests for TextExtractor
  - Create `lib/agent/attachments/text-extractor.test.ts`
  - Test text/CSV extraction with sample content strings
  - Test error handling: network failure (mocked fetch), corrupt buffer, empty buffer
  - Test dispatcher routes to correct handler based on MIME type

- [ ] 5. Create ContentBuilder module with multi-part message construction
  - Create `lib/agent/attachments/content-builder.ts`
  - Define types: `ContentPart`, `TextPart`, `ImagePart`, `MessageContent`, `MultiPartMessage`
  - Implement `buildCurrentMessageContent(text, images, documentResults): MessageContent`
  - Implement `reconstructContentFromMetadata(textContent, attachments): MessageContent`

- [ ] 6. Write property tests for ContentBuilder (Properties 4, 5, 6, 9, 10)
  - Create `lib/agent/attachments/content-builder.test.ts`
  - Property 4: For any message with N images, output has N image parts in order with matching URLs
  - Property 5: Document text parts always precede user text part
  - Property 6: Failed extraction results include filename in output text part
  - Property 9: Output is string when no attachments, array when attachments present
  - Property 10: reconstructContentFromMetadata preserves image URLs and order

- [ ] 7. Add system prompt attachment instructions
  - Add `AttachmentContext` interface to `lib/agent/system-prompt.ts`
  - Implement `buildAttachmentInstructions(ctx: AttachmentContext): string`
  - Return empty string when both `hasImages` and `hasDocuments` are false
  - Include image-specific instructions when `hasImages` is true
  - Include document-specific instructions with filenames when `hasDocuments` is true
  - Export both the interface and function

- [ ] 8. Write property test for system prompt attachment instructions (Property 8)
  - Create `lib/agent/system-prompt.attachment.test.ts`
  - Property 8: Non-empty result iff hasImages or hasDocuments is true, empty string otherwise
  - Unit test: image instructions mention "visual content" or "image"
  - Unit test: document instructions include the provided filenames

- [ ] 9. Update conversation model schema to include attachment size
  - Add `size?: number` to `IConversationMessage` attachments type in `lib/models/conversation.ts`
  - Add `size: { type: Number }` to the attachments subdocument in `ConversationSchema`

- [ ] 10. Modify `buildMessageHistory()` to support multi-part content
  - Update return type from `{ role: string; content: string }[]` to `MultiPartMessage[]`
  - Import `buildCurrentMessageContent` and `reconstructContentFromMetadata` from content-builder
  - For historical messages with attachments, call `reconstructContentFromMetadata()`
  - Add parameters for current message images and documentResults
  - For current message, call `buildCurrentMessageContent()` instead of plain string

- [ ] 11. Modify `defaultAIResponseGenerator` to accept multi-part messages
  - Update `AIResponseGenerator` type to accept `MultiPartMessage[]`
  - Update `defaultAIResponseGenerator` parameter type
  - Pass content directly to Vercel AI SDK (natively supports both string and ContentPart[])

- [ ] 12. Integrate attachment processing into CustomerAgent.processMessage()
  - Import `validateAttachments` from processor, `extractText` from text-extractor
  - Import `buildAttachmentInstructions` from system-prompt
  - In `processMessage()`, validate attachments early; return error if invalid
  - Split valid attachments into images and documents using classified results
  - Call `extractText()` for each document attachment
  - Pass images and documentResults to `buildMessageHistory()` for current message
  - Build `AttachmentContext` and append `buildAttachmentInstructions()` to system prompt
  - Persist attachment metadata (type, url, placeholder, size) to conversation message

- [ ] 13. Write integration tests for the full attachment pipeline
  - Create `lib/agent/customer/customer-agent.attachment.test.ts`
  - Property 7: Persisted metadata contains type, url, placeholder, and size fields
  - Integration test: image attachment produces multi-part message with image_url parts
  - Integration test: document attachment extracts text and injects context
  - Integration test: validation failure returns friendly error without calling AI
  - Integration test: messages without attachments continue to produce plain string content

## Task Dependency Graph

```json
{
  "waves": [
    [1, 3, 5, 7, 9],
    [2, 4, 6, 8],
    [10, 11],
    [12],
    [13]
  ]
}
```

Tasks 1, 3, 5, 7, 9 can be done in parallel (wave 1). Tests for those modules (2, 4, 6, 8) follow in wave 2. Tasks 10 and 11 depend on the core modules. Task 12 integrates everything. Task 13 provides end-to-end verification.

## Notes

- No new Mongoose models are introduced; the existing `IConversationMessage.attachments` field is reused with an added `size` property.
- The Vercel AI SDK (`ai` package v6+) natively supports multi-part content arrays, so `defaultAIResponseGenerator` only needs a type signature change.
- `pdf-parse` and `mammoth` are added as new dependencies for document text extraction.
- Property-based tests use `fast-check` (already in devDependencies) with minimum 100 iterations per property.
- Image attachments are passed as URLs — no server-side download or re-encoding is needed for images since gpt-4o-mini accepts image URLs directly.
