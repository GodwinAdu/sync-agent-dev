"use server";

import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import { deleteProjects } from "@/lib/projects/delete-projects";
import { getCurrentUser } from "@/lib/auth/session";

function generateApiKey(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return `sa_${Array.from({ length: 48 }, () => chars[randomInt(chars.length)]).join("")}`;
}

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  return user;
}

export async function createProject(data: {
  name: string;
  dbType: "mongodb" | "postgresql" | "mysql" | "sqlite" | "mssql" | "supabase";
  allowedOperations: string[];
}) {
  try {
    const user = await requireUser();
    await connectPlatformDB();

    const rawKey = generateApiKey();
    const hashedKey = await bcrypt.hash(rawKey, 10);

    const project = await Project.create({
      userId: (user as any)._id,
      name: data.name,
      dbType: data.dbType,
      allowedOperations: data.allowedOperations,
      apiKeys: [{
        key: hashedKey,
        prefix: rawKey.substring(0, 12),
        name: "Default Key",
        createdAt: new Date(),
      }],
    });

    return {
      success: true,
      project: { id: project._id.toString(), name: project.name },
      apiKey: rawKey,
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function getProjects() {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized", projects: [] };

    await connectPlatformDB();
    const uid = (user as any)._id;
    const projects = await Project.find({
      isActive: true,
      $or: [{ userId: uid }, { "members.userId": uid }],
    })
      .select("name dbType allowedOperations usage schemaCachedAt createdAt apiKeys userId members")
      .sort({ createdAt: -1 })
      .lean();

    return {
      success: true,
      projects: projects.map((p: any) => ({
        id: p._id.toString(),
        name: p.name,
        dbType: p.dbType,
        allowedOperations: p.allowedOperations,
        requestsThisMonth: p.usage?.requestsThisMonth || 0,
        keyCount: p.apiKeys?.length || 0,
        keys: (p.apiKeys || []).map((k: any) => ({
          id: k._id.toString(),
          prefix: k.prefix,
          name: k.name,
          createdAt: k.createdAt,
          lastUsedAt: k.lastUsedAt,
        })),
        lastSchemaSync: p.schemaCachedAt,
        createdAt: p.createdAt,
        isOwner: p.userId.toString() === uid.toString(),
        memberCount: (p.members?.length || 0) + 1,
      })),
    };
  } catch (e: any) {
    return { success: false, error: e.message, projects: [] };
  }
}

export async function generateNewApiKey(projectId: string, keyName: string) {
  try {
    const user = await requireUser();
    await connectPlatformDB();

    const project = await Project.findOne({ _id: projectId, userId: (user as any)._id });
    if (!project) return { success: false, error: "Project not found" };

    const rawKey = generateApiKey();
    const hashedKey = await bcrypt.hash(rawKey, 10);

    project.apiKeys.push({
      key: hashedKey,
      prefix: rawKey.substring(0, 12),
      name: keyName || "New Key",
      createdAt: new Date(),
      lastUsedAt: null,
    });
    await project.save();

    return { success: true, apiKey: rawKey };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function updateProject(projectId: string, data: {
  name?: string;
  dbType?: "mongodb" | "postgresql" | "mysql" | "sqlite" | "mssql" | "supabase";
  allowedOperations?: string[];
}) {
  try {
    const user = await requireUser();
    await connectPlatformDB();

    const project = await Project.findOneAndUpdate(
      { _id: projectId, userId: (user as any)._id },
      { $set: data },
      { new: true }
    );
    if (!project) return { success: false, error: "Project not found" };

    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function revokeApiKey(projectId: string, keyId: string) {
  try {
    const user = await requireUser();
    await connectPlatformDB();

    const project = await Project.findOne({ _id: projectId, userId: (user as any)._id });
    if (!project) return { success: false, error: "Project not found" };
    if (project.apiKeys.length <= 1) return { success: false, error: "Cannot revoke the last key" };

    project.apiKeys = project.apiKeys.filter((k: any) => k._id.toString() !== keyId);
    await project.save();
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function renameApiKey(projectId: string, keyId: string, newName: string) {
  try {
    const user = await requireUser();
    await connectPlatformDB();

    const project = await Project.findOne({ _id: projectId, userId: (user as any)._id });
    if (!project) return { success: false, error: "Project not found" };

    const key = project.apiKeys.find((k: any) => k._id.toString() === keyId);
    if (!key) return { success: false, error: "Key not found" };

    key.name = newName;
    await project.save();
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function deleteProject(projectId: string) {
  try {
    const user = await requireUser();
    await connectPlatformDB();
    const deleted = await deleteProjects((user as any)._id, projectId);
    return deleted ? { success: true } : { success: false, error: "Project not found" };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function clearSchemaCache(projectId: string) {
  try {
    const user = await requireUser();
    await connectPlatformDB();
    await Project.findOneAndUpdate(
      { _id: projectId, userId: (user as any)._id },
      { $set: { schemaCache: {}, schemaCachedAt: null } }
    );
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function updateCollectionAccess(projectId: string, data: {
  allowedCollections: string[];
  blockedCollections: string[];
}) {
  try {
    const user = await requireUser();
    await connectPlatformDB();
    const project = await Project.findOneAndUpdate(
      { _id: projectId, userId: (user as any)._id },
      { $set: { allowedCollections: data.allowedCollections, blockedCollections: data.blockedCollections } },
      { new: true }
    );
    if (!project) return { success: false, error: "Project not found" };
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
