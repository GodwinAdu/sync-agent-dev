import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import KnowledgeBase from "@/lib/models/knowledge-base";
import {
  createKnowledgeBaseService,
  KnowledgeBaseError,
} from "@/lib/agent/customer/knowledge-base";

const SUPPORTED_FORMATS = ["pdf", "url", "markdown"] as const;
type DocumentType = (typeof SUPPORTED_FORMATS)[number];

const MAX_PDF_SIZE = 50 * 1024 * 1024; // 50MB
const MAX_MARKDOWN_SIZE = 10 * 1024 * 1024; // 10MB

/**
 * Authenticate the current user and verify they have access to the project.
 */
async function authenticateDashboard(projectId: string) {
  const user = await getCurrentUser();
  if (!user) return null;

  await connectPlatformDB();
  const uid = (user as any)._id;

  const project = await Project.findOne({
    _id: projectId,
    isActive: true,
    $or: [
      { userId: uid },
      { members: { $elemMatch: { userId: uid, role: { $in: ["owner", "admin"] } } } },
    ],
  });

  if (!project) return null;
  return { user, project };
}

/**
 * GET /api/v1/knowledge-base?projectId=xxx
 * List all documents in the project's Knowledge Base.
 *
 * Requirements: 3.1, 3.2, 3.3
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const projectId = url.searchParams.get("projectId");

  if (!projectId) {
    return Response.json({ error: "projectId query parameter is required" }, { status: 400 });
  }

  const auth = await authenticateDashboard(projectId);
  if (!auth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const kb = await KnowledgeBase.findOne({ projectId }).lean();
  if (!kb) {
    return Response.json({
      success: true,
      documents: [],
      totalChunks: 0,
    });
  }

  const documents = (kb as any).documents.map((doc: any) => ({
    id: doc.id,
    title: doc.title,
    type: doc.type,
    sourceUrl: doc.sourceUrl || null,
    sizeBytes: doc.sizeBytes,
    chunkCount: doc.chunkCount,
    status: doc.status,
    error: doc.error || null,
    uploadedAt: doc.uploadedAt?.toISOString?.() || doc.uploadedAt,
  }));

  return Response.json({
    success: true,
    documents,
    totalChunks: (kb as any).totalChunks || 0,
  });
}

/**
 * POST /api/v1/knowledge-base
 * Upload a document to the project's Knowledge Base.
 *
 * Accepts multipart/form-data with fields:
 * - projectId: string (required)
 * - type: "pdf" | "url" | "markdown" (required)
 * - title: string (required)
 * - file: File (required for pdf/markdown)
 * - url: string (required for url type)
 *
 * Requirements: 3.1, 3.2, 3.3, 3.7, 3.8
 */
export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json(
      { error: "Invalid request. Expected multipart/form-data." },
      { status: 400 }
    );
  }

  const projectId = formData.get("projectId") as string | null;
  const type = formData.get("type") as string | null;
  const title = formData.get("title") as string | null;

  if (!projectId) {
    return Response.json({ error: "projectId is required" }, { status: 400 });
  }

  const auth = await authenticateDashboard(projectId);
  if (!auth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!type || !SUPPORTED_FORMATS.includes(type as DocumentType)) {
    return Response.json(
      {
        error: `Unsupported document format: "${type || ""}". Supported formats: PDF, URL, Markdown.`,
      },
      { status: 400 }
    );
  }

  if (!title || title.trim().length === 0) {
    return Response.json({ error: "title is required" }, { status: 400 });
  }

  const docType = type as DocumentType;
  const service = createKnowledgeBaseService();

  try {
    if (docType === "url") {
      const url = formData.get("url") as string | null;
      if (!url || url.trim().length === 0) {
        return Response.json({ error: "url is required for URL document type" }, { status: 400 });
      }

      const doc = await service.ingestDocument(projectId, {
        type: "url",
        content: url.trim(),
        title: title.trim(),
      });

      return Response.json(
        {
          success: true,
          document: {
            id: doc.id,
            title: doc.title,
            type: doc.type,
            sourceUrl: doc.sourceUrl || null,
            sizeBytes: doc.sizeBytes,
            chunkCount: doc.chunkCount,
            status: doc.status,
            uploadedAt: doc.uploadedAt?.toISOString?.() || new Date().toISOString(),
          },
        },
        { status: 201 }
      );
    }

    // For PDF and markdown, a file is required
    const file = formData.get("file") as File | null;
    if (!file) {
      return Response.json(
        { error: "file is required for PDF and Markdown document types" },
        { status: 400 }
      );
    }

    // Validate file size before reading into memory
    if (docType === "pdf" && file.size > MAX_PDF_SIZE) {
      return Response.json(
        {
          error: `PDF file exceeds the maximum size of 50MB. Uploaded file is ${(file.size / (1024 * 1024)).toFixed(1)}MB.`,
        },
        { status: 400 }
      );
    }

    if (docType === "markdown" && file.size > MAX_MARKDOWN_SIZE) {
      return Response.json(
        {
          error: `Markdown file exceeds the maximum size of 10MB. Uploaded file is ${(file.size / (1024 * 1024)).toFixed(1)}MB.`,
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    if (docType === "pdf") {
      const doc = await service.ingestDocument(projectId, {
        type: "pdf",
        content: buffer,
        title: title.trim(),
      });

      return Response.json(
        {
          success: true,
          document: {
            id: doc.id,
            title: doc.title,
            type: doc.type,
            sizeBytes: doc.sizeBytes,
            chunkCount: doc.chunkCount,
            status: doc.status,
            uploadedAt: doc.uploadedAt?.toISOString?.() || new Date().toISOString(),
          },
        },
        { status: 201 }
      );
    }

    // Markdown
    const content = buffer.toString("utf-8");
    const doc = await service.ingestDocument(projectId, {
      type: "markdown",
      content,
      title: title.trim(),
    });

    return Response.json(
      {
        success: true,
        document: {
          id: doc.id,
          title: doc.title,
          type: doc.type,
          sizeBytes: doc.sizeBytes,
          chunkCount: doc.chunkCount,
          status: doc.status,
          uploadedAt: doc.uploadedAt?.toISOString?.() || new Date().toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof KnowledgeBaseError) {
      const statusCode = getStatusCodeForError(error.code);
      return Response.json({ error: error.message }, { status: statusCode });
    }

    console.error("[Knowledge Base API] Upload error:", error);
    return Response.json(
      { error: "An unexpected error occurred while processing the document." },
      { status: 500 }
    );
  }
}

/**
 * Map KnowledgeBaseError codes to HTTP status codes.
 */
function getStatusCodeForError(code: string): number {
  switch (code) {
    case "FILE_TOO_LARGE":
      return 400;
    case "UNSUPPORTED_FORMAT":
      return 400;
    case "INVALID_INPUT":
      return 400;
    case "NO_CONTENT":
      return 422;
    case "NOT_FOUND":
      return 404;
    case "INGESTION_FAILED":
      return 422;
    default:
      return 500;
  }
}
