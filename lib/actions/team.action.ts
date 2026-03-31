"use server";

import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import User from "@/lib/models/user";
import { getCurrentUser } from "@/lib/auth/session";

async function requireOwnerOrAdmin(projectId: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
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
  if (!project) throw new Error("Not found or insufficient permissions");
  return { user, project };
}

export async function inviteMember(projectId: string, email: string, role: "admin" | "member" | "viewer" = "member") {
  try {
    const { project } = await requireOwnerOrAdmin(projectId);
    await connectPlatformDB();

    const target = await User.findOne({ email: email.toLowerCase() });
    if (!target) return { success: false, error: "No user found with that email" };

    const targetId = target._id.toString();
    if (project.userId.toString() === targetId) return { success: false, error: "User is already the owner" };
    if (project.members.some((m: any) => m.userId.toString() === targetId)) {
      return { success: false, error: "User is already a member" };
    }

    project.members.push({ userId: target._id, role, joinedAt: new Date() });
    await project.save();

    return { success: true, member: { userId: targetId, name: target.name, email: target.email, role } };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function removeMember(projectId: string, userId: string) {
  try {
    const { project } = await requireOwnerOrAdmin(projectId);
    if (project.userId.toString() === userId) return { success: false, error: "Cannot remove the owner" };

    project.members = project.members.filter((m: any) => m.userId.toString() !== userId);
    await project.save();
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function updateMemberRole(projectId: string, userId: string, role: "admin" | "member" | "viewer") {
  try {
    const { project } = await requireOwnerOrAdmin(projectId);
    const member = project.members.find((m: any) => m.userId.toString() === userId);
    if (!member) return { success: false, error: "Member not found" };

    member.role = role;
    await project.save();
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function getProjectMembers(projectId: string) {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };
    await connectPlatformDB();

    const uid = (user as any)._id;
    const project = await Project.findOne({
      _id: projectId,
      isActive: true,
      $or: [{ userId: uid }, { "members.userId": uid }],
    }).populate("userId", "name email").lean();

    if (!project) return { success: false, error: "Project not found" };

    // Get member user details
    const memberIds = (project.members || []).map((m: any) => m.userId);
    const users = await User.find({ _id: { $in: memberIds } }).select("name email").lean();
    const userMap = new Map(users.map((u: any) => [u._id.toString(), u]));

    const owner = project.userId as any;
    const members = [
      { userId: owner._id.toString(), name: owner.name, email: owner.email, role: "owner" as const },
      ...(project.members || []).map((m: any) => {
        const u = userMap.get(m.userId.toString());
        return {
          userId: m.userId.toString(),
          name: u?.name || "Unknown",
          email: u?.email || "",
          role: m.role,
        };
      }),
    ];

    return { success: true, members };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
