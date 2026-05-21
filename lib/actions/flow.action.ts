"use server";

import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import ConversationFlow from "@/lib/models/conversation-flow";
import { validateFlow } from "@/lib/agent/customer/flow-validator";
import { getCurrentUser } from "@/lib/auth/session";
import type { IFlowNode } from "@/lib/models/conversation-flow";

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

export async function getFlows(projectId: string) {
  try {
    await requireProjectAccess(projectId);
    await connectPlatformDB();

    const flows = await ConversationFlow.find({ projectId }).sort({ priority: -1, createdAt: -1 }).lean();
    return {
      success: true,
      flows: flows.map((f: any) => ({
        id: f._id.toString(),
        name: f.name,
        triggerPhrases: f.triggerPhrases,
        priority: f.priority,
        isActive: f.isActive,
        nodes: f.nodes,
        nodeCount: f.nodes?.length || 0,
        createdAt: f.createdAt?.toISOString?.() || f.createdAt,
        updatedAt: f.updatedAt?.toISOString?.() || f.updatedAt,
      })),
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function createFlow(
  projectId: string,
  data: { name: string; triggerPhrases: string[]; priority?: number; nodes: IFlowNode[] }
) {
  try {
    await requireProjectAccess(projectId);
    await connectPlatformDB();

    // Validate flow structure
    const validation = validateFlow({ triggerPhrases: data.triggerPhrases, nodes: data.nodes });
    if (!validation.valid) {
      return { success: false, error: validation.errors.join("; ") };
    }

    const flow = await ConversationFlow.create({
      projectId,
      name: data.name,
      triggerPhrases: data.triggerPhrases,
      priority: data.priority ?? 0,
      isActive: true,
      nodes: data.nodes,
    });

    return {
      success: true,
      flow: {
        id: flow._id.toString(),
        name: flow.name,
        triggerPhrases: flow.triggerPhrases,
        priority: flow.priority,
        isActive: flow.isActive,
        nodes: flow.nodes,
        nodeCount: flow.nodes.length,
        createdAt: flow.createdAt.toISOString(),
        updatedAt: flow.updatedAt.toISOString(),
      },
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function updateFlow(
  projectId: string,
  flowId: string,
  data: { name?: string; triggerPhrases?: string[]; priority?: number; isActive?: boolean; nodes?: IFlowNode[] }
) {
  try {
    await requireProjectAccess(projectId);
    await connectPlatformDB();

    const existing = await ConversationFlow.findOne({ _id: flowId, projectId });
    if (!existing) return { success: false, error: "Flow not found" };

    // Validate the resulting flow
    const updatedTriggerPhrases = data.triggerPhrases ?? existing.triggerPhrases;
    const updatedNodes = data.nodes ?? existing.nodes;

    const validation = validateFlow({ triggerPhrases: updatedTriggerPhrases, nodes: updatedNodes });
    if (!validation.valid) {
      return { success: false, error: validation.errors.join("; ") };
    }

    if (data.name !== undefined) existing.name = data.name;
    if (data.triggerPhrases !== undefined) existing.triggerPhrases = data.triggerPhrases;
    if (data.priority !== undefined) existing.priority = data.priority;
    if (data.isActive !== undefined) existing.isActive = data.isActive;
    if (data.nodes !== undefined) existing.nodes = data.nodes;

    await existing.save();

    return {
      success: true,
      flow: {
        id: existing._id.toString(),
        name: existing.name,
        triggerPhrases: existing.triggerPhrases,
        priority: existing.priority,
        isActive: existing.isActive,
        nodes: existing.nodes,
        nodeCount: existing.nodes.length,
        createdAt: existing.createdAt.toISOString(),
        updatedAt: existing.updatedAt.toISOString(),
      },
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function deleteFlow(projectId: string, flowId: string) {
  try {
    await requireProjectAccess(projectId);
    await connectPlatformDB();
    const result = await ConversationFlow.deleteOne({ _id: flowId, projectId });
    if (result.deletedCount === 0) return { success: false, error: "Flow not found" };
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function toggleFlow(projectId: string, flowId: string) {
  try {
    await requireProjectAccess(projectId);
    await connectPlatformDB();
    const flow = await ConversationFlow.findOne({ _id: flowId, projectId });
    if (!flow) return { success: false, error: "Flow not found" };
    flow.isActive = !flow.isActive;
    await flow.save();
    return { success: true, isActive: flow.isActive };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
