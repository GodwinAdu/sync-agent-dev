/**
 * TextExtractor — downloads and extracts text content from document files.
 *
 * Requirements: 3.1, 3.2, 3.3, 3.4
 */

import { readLimited, safeFetch } from "@/lib/net/safe-fetch";

const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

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
    const response = await safeFetch(url);
    if (!response.ok) {
      return { success: false, error: `Failed to download: ${response.status}`, filename };
    }

    const buffer = await readLimited(response, MAX_DOCUMENT_BYTES);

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
  try {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    await parser.destroy();
    return { success: true, text: result.text, filename };
  } catch (err: any) {
    return { success: false, error: `PDF parse error: ${err.message}`, filename };
  }
}

async function extractDocxText(buffer: Buffer, filename: string): Promise<ExtractionResult> {
  try {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return { success: true, text: result.value, filename };
  } catch (err: any) {
    return { success: false, error: `DOCX parse error: ${err.message}`, filename };
  }
}
