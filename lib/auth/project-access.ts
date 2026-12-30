import mongoose from "mongoose";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";

export type ProjectRole = "owner" | "admin" | "member" | "viewer";

/** The person's role in an active project, or null when they have none. */
export async function projectRole(userId: unknown, projectId: unknown): Promise<ProjectRole | null> {
  if (!mongoose.isValidObjectId(projectId)) return null;
  await connectPlatformDB();
  const project = (await Project.findOne({ _id: String(projectId), isActive: true }).select("userId members").lean()) as any;
  if (!project) return null;
  if (String(project.userId) === String(userId)) return "owner";
  return project.members?.find((m: any) => String(m.userId) === String(userId))?.role ?? null;
}

/** Everyone in the project may read its inbox. Viewers can't answer. */
export async function canUseInbox(userId: unknown, projectId: unknown, use: "read" | "write"): Promise<boolean> {
  const role = await projectRole(userId, projectId);
  return role !== null && (use === "read" || role !== "viewer");
}
