/**
 * ContentBuilder — builds multi-part content arrays for AI messages.
 *
 * Requirements: 2.1, 2.2, 2.3, 2.4, 3.5, 3.6, 6.1, 6.2, 6.5
 */

import type { ExtractionResult } from "./text-extractor";
import type { ClassifiedAttachment } from "./processor";

/** Vercel AI SDK content part types */
export type TextPart = { type: "text"; text: string };
export type ImagePart = { type: "image"; image: URL };
export type ContentPart = TextPart | ImagePart;

export type MessageContent = string | ContentPart[];

export interface MultiPartMessage {
  role: string;
  content: MessageContent;
}

/**
 * Builds the multi-part content array for the current user message.
 * - Document text is injected as text parts preceding the user message.
 * - Image URLs are added as image parts after the text.
 * - If no attachments, returns plain string.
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
