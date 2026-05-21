"use server";

import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import KnowledgeBase from "@/lib/models/knowledge-base";
import KBChunk from "@/lib/models/kb-chunk";
import { getCurrentUser } from "@/lib/auth/session";
import { createKnowledgeBaseService } from "@/lib/agent/customer/knowledge-base";

async function requireProjectAccess(projectId: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  await connectPlatformDB();
  const uid = (user as any)._id;
  const project = await Project.findOne({
    _id: projectId,
    isActive: true,
    $or: [{ userId: uid }, { members: { $elemMatch: { userId: uid, role: { $in: ["owner", "admin"] } } } }],
  });
  if (!project) throw new Error("Not found or insufficient permissions");
  return { user, project };
}

export interface KBDocumentEntry {
  id: string;
  title: string;
  type: "pdf" | "url" | "markdown";
  sourceUrl?: string;
  sizeBytes: number;
  chunkCount: number;
  status: "processing" | "ready" | "error";
  error?: string;
  uploadedAt: string;
  crawlJobId?: string;
}

export async function getKnowledgeBaseDocuments(projectId: string) {
  try {
    await requireProjectAccess(projectId);
    await connectPlatformDB();

    const kb = await KnowledgeBase.findOne({ projectId }).lean();
    if (!kb) {
      return { success: true, documents: [] as KBDocumentEntry[], totalChunks: 0 };
    }

    const documents: KBDocumentEntry[] = (kb as any).documents.map((doc: any) => ({
      id: doc.id,
      title: doc.title,
      type: doc.type,
      sourceUrl: doc.sourceUrl,
      sizeBytes: doc.sizeBytes,
      chunkCount: doc.chunkCount,
      status: doc.status,
      error: doc.error,
      uploadedAt: doc.uploadedAt?.toISOString?.() || doc.uploadedAt,
      crawlJobId: doc.crawlJobId || undefined,
    }));

    return { success: true, documents, totalChunks: (kb as any).totalChunks || 0 };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function uploadDocument(
  projectId: string,
  formData: FormData
) {
  try {
    await requireProjectAccess(projectId);
    await connectPlatformDB();

    const type = formData.get("type") as "pdf" | "url" | "markdown";
    const title = formData.get("title") as string;

    if (!type || !title) {
      return { success: false, error: "Type and title are required" };
    }

    const service = createKnowledgeBaseService();

    if (type === "url") {
      const url = formData.get("url") as string;
      if (!url) return { success: false, error: "URL is required" };

      const doc = await service.ingestDocument(projectId, {
        type: "url",
        content: url,
        title,
      });

      return {
        success: true,
        document: {
          id: doc.id,
          title: doc.title,
          type: doc.type,
          sourceUrl: doc.sourceUrl,
          sizeBytes: doc.sizeBytes,
          chunkCount: doc.chunkCount,
          status: doc.status,
          error: doc.error,
          uploadedAt: doc.uploadedAt?.toISOString?.() || new Date().toISOString(),
        } as KBDocumentEntry,
      };
    }

    // For PDF and markdown, read the file
    const file = formData.get("file") as File | null;
    if (!file) return { success: false, error: "File is required" };

    const buffer = Buffer.from(await file.arrayBuffer());

    if (type === "pdf") {
      const doc = await service.ingestDocument(projectId, {
        type: "pdf",
        content: buffer,
        title,
      });

      return {
        success: true,
        document: {
          id: doc.id,
          title: doc.title,
          type: doc.type,
          sizeBytes: doc.sizeBytes,
          chunkCount: doc.chunkCount,
          status: doc.status,
          error: doc.error,
          uploadedAt: doc.uploadedAt?.toISOString?.() || new Date().toISOString(),
        } as KBDocumentEntry,
      };
    }

    // Markdown
    const content = buffer.toString("utf-8");
    const doc = await service.ingestDocument(projectId, {
      type: "markdown",
      content,
      title,
    });

    return {
      success: true,
      document: {
        id: doc.id,
        title: doc.title,
        type: doc.type,
        sizeBytes: doc.sizeBytes,
        chunkCount: doc.chunkCount,
        status: doc.status,
        error: doc.error,
        uploadedAt: doc.uploadedAt?.toISOString?.() || new Date().toISOString(),
      } as KBDocumentEntry,
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function deleteKnowledgeBaseDocument(projectId: string, documentId: string) {
  try {
    await requireProjectAccess(projectId);
    await connectPlatformDB();

    const service = createKnowledgeBaseService();
    await service.deleteDocument(projectId, documentId);

    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
