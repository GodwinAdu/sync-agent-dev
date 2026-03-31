"use server";

import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import { getCurrentUser } from "@/lib/auth/session";

export async function getProject(projectId: string) {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    await connectPlatformDB();
    const uid = (user as any)._id;
    const p = await Project.findOne({
      _id: projectId,
      isActive: true,
      $or: [{ userId: uid }, { "members.userId": uid }],
    })
      .select("name dbType allowedOperations plan usage schemaCachedAt createdAt apiKeys userId members subscriptionStatus subscriptionCode")
      .lean() as any;

    if (!p) return { success: false, error: "Project not found" };

    return {
      success: true,
      project: {
        id: p._id.toString(),
        name: p.name,
        dbType: p.dbType,
        allowedOperations: p.allowedOperations,
        plan: p.plan,
        requestsThisMonth: p.usage?.requestsThisMonth || 0,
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
        subscriptionStatus: p.subscriptionStatus || "none",
        hasSubscription: !!p.subscriptionCode,
      },
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
