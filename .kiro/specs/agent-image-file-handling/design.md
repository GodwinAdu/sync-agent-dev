# Design Document: Agent Image/File Handling

## Overview

This feature enables the customer agent to process image and document attachments sent by end-users. Images are forwarded directly to the gpt-4o-mini vision model as `image_url` content parts. Documents (PDF, DOCX, CSV, TXT) undergo server-side text extraction with extracted content injected as context before the user message. The implementation introduces two new modules (`AttachmentProcessor` and `TextExtractor`) and modifies `buildMessageHistory()` and `defaultAIResponseGenerator` to support multi-part content messages.

## Architecture

### Component Diagram

```
ChannelMessage (with attachments)
        │
        ▼
┌─────────────────────────┐
│  AttachmentProcessor    │  ← Validates limits, classifies MIME types
│  lib/agent/attachments/ │
│  processor.ts           │
└────────┬────────────────┘
         │ Valid attachments split by type
         ├────────────────────────────────┐
         ▼                                ▼
┌─────────────────┐            ┌──────────────────────┐
│ Image Pipeline  │            │  TextExtractor       │
│ (pass-through   │            │  lib/agent/          │
│  URL → parts)   │            │  attachments/        │
└────────┬────────┘            │  text-extractor.ts   │
         │                     └──────────┬───────────┘
         │                                │ Extracted text (or error notice)
         ▼                                ▼
┌─────────────────────────────────────────────────────┐
│  buildMessageHistory()  (modified)                  │
│  Produces multi-part content: text + image_url +    │
│  document-context parts                             │
└────────────────────────┬────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────┐
│  defaultAIResponseGenerator (modified)              │
│  Accepts string | ContentPart[] for content field   │
│  Passes directly to Vercel AI SDK generateText()    │
└─────────────────────────────────────────────────────┘
```

### Data Flow

1. `processChannelMessage()` receives `ChannelMessage` with optional `attachments[]`
2. `AttachmentProcessor.validate()` checks count, individual size, total size, and MIME types
3. `AttachmentProcessor.classify()` splits into `images` and `documents`
4. For documents: `TextExtractor.extract()` downloads and extracts text content
5. `buildMessageHistory()` constructs multi-part content arrays when attachments exist
6. System prompt receives conditional attachment instructions
7. `defaultAIResponseGenerator()` passes multi-part messages to the Vercel AI SDK

## Components and Interfaces

### 1. AttachmentProcessor (`lib/agent/attachments/processor.ts`)

Responsible for validating and classifying incoming attachments.

```typescript
import { z } from "zod";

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
  size?: number; // bytes, resolved via HEAD request if not provided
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
```

### 2. TextExtractor (`lib/agent/attachments/text-extractor.ts`)

Responsible for downloading and extracting text content from document files.

```typescript
export interface ExtractionResult {
  success: boolean;
  text?: string;
  error?: string;
  filename: string;
}

/**
 * Extracts text content from a document attachment URL.
 * Dispatches to format-specific extractors based on MIME type.
 */
export async function extractText(
  url: string,
  mimeType: string,
  filename: string
): Promise<ExtractionResult> {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      return { success: false, error: `Failed to download: ${response.status}`, filename };
    }

    const buffer = Buffer.from(await response.arrayBuffer());

    switch (mimeType) {
      case "text/plain":
      case "text/csv":
        return { success: true, text: buffer.toString("utf-8"), filename };

      case "application/pdf":
        return await extractPdfText(buffer, filename);

      case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        return await extractDocxText(buffer, filename);

      default:
        return { success: false, error: `Unsupported extraction type: ${mimeType}`, filename };
    }
  } catch (err: any) {
    return { success: false, error: err.message || "Unknown extraction error", filename };
  }
}

async function extractPdfText(buffer: Buffer, filename: string): Promise<ExtractionResult> {
  const pdfParse = (await import("pdf-parse")).default;
  const data = await pdfParse(buffer);
  return { success: true, text: data.text, filename };
}

async function extractDocxText(buffer: Buffer, filename: string): Promise<ExtractionResult> {
  const mammoth = await import("mammoth");
  const result = await mammoth.extractRawText({ buffer });
  return { success: true, text: result.value, filename };
}
```

### 3. Content Builder (`lib/agent/attachments/content-builder.ts`)

Builds multi-part content arrays and reconstructs from metadata.

```typescript
import type { ExtractionResult } from "./text-extractor";
import type { ClassifiedAttachment } from "./processor";

/** Vercel AI SDK content part types */
type TextPart = { type: "text"; text: string };
type ImagePart = { type: "image"; image: URL };
type ContentPart = TextPart | ImagePart;

type MessageContent = string | ContentPart[];

interface MultiPartMessage {
  role: string;
  content: MessageContent;
}

/**
 * Builds the multi-part content array for the current user message.
 * - Document text is injected as a text part preceding the user message.
 * - Image URLs are added as image parts.
 * - Plain text is added as a text part.
 */
export function buildCurrentMessageContent(
  text: string,
  images: ClassifiedAttachment[],
  documentResults: ExtractionResult[]
): MessageContent {
  if (images.length === 0 && documentResults.length === 0) {
    return text;
  }

  const parts: ContentPart[] = [];

  // Inject document context first
  for (const doc of documentResults) {
    if (doc.success && doc.text) {
      parts.push({
        type: "text",
        text: `[Document: ${doc.filename}]\n${doc.text}`,
      });
    } else {
      parts.push({
        type: "text",
        text: `[Document: ${doc.filename} — could not be read: ${doc.error || "unknown error"}]`,
      });
    }
  }

  // Add user text if present
  if (text.trim()) {
    parts.push({ type: "text", text });
  }

  // Add image parts (order preserved)
  for (const img of images) {
    parts.push({ type: "image", image: new URL(img.url) });
  }

  return parts;
}

/**
 * Reconstructs multi-part content from persisted attachment metadata.
 * Used when rebuilding message history from stored conversation messages.
 */
export function reconstructContentFromMetadata(
  textContent: string,
  attachments: { type: string; url: string; placeholder: string; size?: number }[]
): MessageContent {
  if (!attachments || attachments.length === 0) {
    return textContent;
  }

  const parts: ContentPart[] = [];
  const images = attachments.filter((a) =>
    (["image/png", "image/jpeg", "image/gif", "image/webp"] as string[]).includes(a.type)
  );
  const documents = attachments.filter((a) =>
    ([
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/csv",
      "text/plain",
    ] as string[]).includes(a.type)
  );

  // Document references (we don't re-extract, just note them)
  for (const doc of documents) {
    parts.push({
      type: "text",
      text: `[Attached document: ${doc.placeholder}]`,
    });
  }

  // User text
  if (textContent.trim()) {
    parts.push({ type: "text", text: textContent });
  }

  // Images
  for (const img of images) {
    parts.push({ type: "image", image: new URL(img.url) });
  }

  return parts;
}
```

### 4. System Prompt Attachment Instructions (`lib/agent/system-prompt.ts`)

New helper function appended conditionally:

```typescript
export interface AttachmentContext {
  hasImages: boolean;
  hasDocuments: boolean;
  imageCount: number;
  documentFilenames: string[];
}

export function buildAttachmentInstructions(ctx: AttachmentContext): string {
  if (!ctx.hasImages && !ctx.hasDocuments) return "";

  const lines: string[] = ["\nATTACHMENT HANDLING"];

  if (ctx.hasImages) {
    lines.push(
      "- The customer has sent image(s). Analyze the visual content carefully.",
      "- Describe what you observe in the image(s) with specific details.",
      "- Reference visual elements (colors, text, layout, objects) when relevant to the question.",
      "- If the image contains text, read and quote it.",
      "- If the image is unclear or you cannot determine the answer from it, say so."
    );
  }

  if (ctx.hasDocuments) {
    lines.push(
      "- The customer has attached document(s): " + ctx.documentFilenames.join(", "),
      "- The extracted text from these documents is included in the message context.",
      "- Treat the document content as reference material provided by the customer.",
      "- Cite specific sections or quotes from the document when answering.",
      "- If a document could not be read, inform the customer and offer alternatives."
    );
  }

  lines.push("");
  return lines.join("\n");
}
```

### 5. Modified `defaultAIResponseGenerator`

Updated to accept multi-part content messages:

```typescript
type MessageContent = string | ContentPart[];

interface MultiPartMessage {
  role: string;
  content: MessageContent;
}

async function defaultAIResponseGenerator(
  systemPrompt: string,
  messages: MultiPartMessage[],
  tools: Record<string, any>
): Promise<{ text: string; toolResults?: ToolCallResult[] }> {
  const { generateText } = await import("ai");
  const { openai } = await import("@ai-sdk/openai");

  const result = await generateText({
    model: openai("gpt-4o-mini"),
    system: systemPrompt,
    messages: messages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content, // string or ContentPart[] — Vercel AI SDK handles both
    })),
    tools,
    maxOutputTokens: 4096,
    temperature: 0.3,
    maxSteps: 10,
  } as any);

  return { text: result.text };
}
```

### Input Types

```typescript
// From channel-router.ts (existing)
interface ChannelMessage {
  channel: "whatsapp" | "email" | "sms" | "slack" | "discord";
  senderId: string;
  content: string;
  timestamp: Date;
  metadata: Record<string, any>;
  attachments?: { type: string; url: string }[];
}
```

### Output Types

```typescript
// Multi-part message for AI SDK
interface MultiPartMessage {
  role: string;
  content: string | ContentPart[];
}

type ContentPart = TextPart | ImagePart;
type TextPart = { type: "text"; text: string };
type ImagePart = { type: "image"; image: URL };
```

### Persisted Attachment Metadata

```typescript
// Extended attachment metadata stored in IConversationMessage.attachments
interface PersistedAttachment {
  type: string;       // MIME type
  url: string;        // Source URL
  placeholder: string; // Original filename
  size?: number;      // File size in bytes
}
```

## Data Models

No new Mongoose models are introduced. The existing `IConversationMessage.attachments` field is reused:

```typescript
// Existing schema (no change to structure)
attachments?: { type: string; url: string; placeholder: string }[];
```

The `size` field is added as an optional property to the attachment subdocument schema:

```typescript
// Updated schema definition in conversation model
attachments: [{
  type: { type: String },
  url: { type: String },
  placeholder: { type: String },
  size: { type: Number },  // NEW: file size in bytes
}]
```

## Error Handling

| Scenario | Handler | Behavior |
|----------|---------|----------|
| Attachment count > 5 | `validateAttachments()` | Return friendly error, do not process |
| Single file > 10 MB | `validateAttachments()` | Return friendly error with filename |
| Total size > 20 MB | `validateAttachments()` | Return friendly error |
| Unsupported MIME type | `validateAttachments()` | Return error listing supported types |
| Document download fails | `extractText()` | Return `ExtractionResult` with `success: false` |
| PDF parse error | `extractPdfText()` | Return `ExtractionResult` with error message |
| DOCX parse error | `extractDocxText()` | Return `ExtractionResult` with error message |
| Extraction failure | `buildCurrentMessageContent()` | Include failure notice in message parts |

All validation errors are returned as user-friendly strings that can be sent directly back through the channel. Extraction failures are non-blocking — the message is still processed, with a notice to the AI about the unreadable document.

## Testing Strategy

### Property-Based Tests (Vitest + fast-check)

All property tests run with minimum 100 iterations. Generators produce:
- Random MIME type strings (from supported sets and outside)
- Random attachment arrays with varying count, size, and types
- Random text content and URL strings
- Random `ExtractionResult` objects with success/failure states

### Unit Tests (Vitest)

- TextExtractor format-specific extraction with sample files
- Edge cases: empty arrays, boundary sizes (exactly 10MB, exactly 20MB)
- Integration points: mock `generateText` to verify content structure pass-through

### Test File Locations

- `lib/agent/attachments/processor.test.ts` — Properties 1, 2, 3
- `lib/agent/attachments/content-builder.test.ts` — Properties 4, 5, 6, 9, 10
- `lib/agent/attachments/text-extractor.test.ts` — Integration tests
- `lib/agent/system-prompt.attachment.test.ts` — Property 8
- `lib/agent/customer/customer-agent.attachment.test.ts` — Property 7, integration tests

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Attachment count validation

*For any* array of attachments with length greater than 5, `validateAttachments()` SHALL return `{ valid: false }` with an error message mentioning the maximum of 5 attachments.

**Validates: Requirements 1.1**

### Property 2: Attachment size validation

*For any* attachment with size exceeding 10 MB, or *for any* set of attachments whose combined size exceeds 20 MB (with each individually ≤ 10 MB), `validateAttachments()` SHALL return `{ valid: false }` with an appropriate size-related error message.

**Validates: Requirements 1.2, 1.3**

### Property 3: MIME type classification correctness

*For any* MIME type string, `classifyMimeType()` SHALL return `"image"` if and only if the string is in the supported image set, `"document"` if and only if it is in the supported document set, and `"unsupported"` otherwise. Furthermore, *for any* attachment with an unsupported MIME type, `validateAttachments()` SHALL return `{ valid: false }`.

**Validates: Requirements 1.4, 1.5, 1.6**

### Property 4: Multi-part content construction preserves images in order

*For any* message with N image attachments (1 ≤ N ≤ 5) and optional text, `buildCurrentMessageContent()` SHALL produce a content array containing exactly N image parts whose URLs match the input URLs in the same order, plus a text part if and only if the input text is non-empty.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4**

### Property 5: Document text positioning

*For any* message with document extraction results, `buildCurrentMessageContent()` SHALL place all document-related text parts before the user's text part in the output array.

**Validates: Requirements 3.5**

### Property 6: Extraction failure notice includes filename

*For any* `ExtractionResult` where `success` is `false`, `buildCurrentMessageContent()` SHALL include a text part containing the document's filename.

**Validates: Requirements 3.6**

### Property 7: Attachment metadata persistence completeness

*For any* classified attachment with known size, the persisted attachment metadata SHALL contain non-empty `type`, `url`, and `placeholder` fields, plus a `size` field equal to the original file size in bytes.

**Validates: Requirements 4.1, 4.2**

### Property 8: System prompt attachment-conditional injection

*For any* `AttachmentContext` where `hasImages` or `hasDocuments` is true, `buildAttachmentInstructions()` SHALL return a non-empty string containing attachment handling instructions. Conversely, *for any* `AttachmentContext` where both are false, it SHALL return an empty string.

**Validates: Requirements 5.1, 5.2, 5.3**

### Property 9: Content type invariant

*For any* input to `buildCurrentMessageContent()`, if both the images array and documentResults array are empty, the output SHALL be a plain string. If either is non-empty, the output SHALL be an array of content parts.

**Validates: Requirements 6.1, 6.2**

### Property 10: Message history reconstruction round-trip

*For any* set of persisted attachment metadata (with type, url, and placeholder fields), `reconstructContentFromMetadata()` SHALL produce a content array where each image attachment appears as an image part with its original URL, and each document attachment appears as a text reference, preserving the original image order.

**Validates: Requirements 6.5**
