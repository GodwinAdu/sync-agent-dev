"use server";

import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import { getCurrentUser } from "@/lib/auth/session";
import { validatePersona, type PersonaInput } from "@/lib/agent/customer/persona-validator";
import type { IEscalationRule } from "@/lib/models/project";

export interface CustomerAgentConfig {
  enabled: boolean;
  persona: {
    name: string;
    avatarUrl: string;
    welcomeMessage: string;
    toneDirective: string;
    fallbackMessage: string;
  };
  businessHours: {
    enabled: boolean;
    timezone: string;
    schedule: { day: number; start: string; end: string }[];
    autoReply: string;
  };
  escalation: {
    rules: IEscalationRule[];
    timeoutMinutes: number;
  };
  confirmWrites: boolean;
  allowedOperations: string[];
  blockedCollections: string[];
}

export async function getCustomerAgentConfig(projectId: string) {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    await connectPlatformDB();
    const uid = (user as any)._id;
    const project = await Project.findOne({
      _id: projectId,
      isActive: true,
      $or: [{ userId: uid }, { "members.userId": uid }],
    })
      .select("customerAgent allowedOperations blockedCollections")
      .lean() as any;

    if (!project) return { success: false, error: "Project not found" };

    const ca = project.customerAgent || {};
    return {
      success: true,
      config: {
        enabled: ca.enabled || false,
        persona: {
          name: ca.persona?.name || "",
          avatarUrl: ca.persona?.avatarUrl || "",
          welcomeMessage: ca.persona?.welcomeMessage || "",
          toneDirective: ca.persona?.toneDirective || "",
          fallbackMessage: ca.persona?.fallbackMessage || "",
        },
        businessHours: {
          enabled: ca.businessHours?.enabled || false,
          timezone: ca.businessHours?.timezone || "UTC",
          schedule: ca.businessHours?.schedule || [],
          autoReply: ca.businessHours?.autoReply || "",
        },
        escalation: {
          rules: (ca.escalation?.rules || []).map((r: any) => ({
            id: r.id,
            name: r.name,
            type: r.type,
            config: r.config || {},
            priority: r.priority || 0,
            isActive: r.isActive !== false,
          })),
          timeoutMinutes: ca.escalation?.timeoutMinutes || 5,
        },
        confirmWrites: ca.confirmWrites !== false,
        allowedOperations: project.allowedOperations || ["read", "create", "update", "delete"],
        blockedCollections: project.blockedCollections || [],
      } as CustomerAgentConfig,
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function updateCustomerAgentConfig(
  projectId: string,
  config: Partial<CustomerAgentConfig>
) {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    await connectPlatformDB();
    const uid = (user as any)._id;
    const project = await Project.findOne({
      _id: projectId,
      isActive: true,
      $or: [{ userId: uid }, { "members.userId": uid, "members.role": { $in: ["owner", "admin"] } }],
    });

    if (!project) return { success: false, error: "Project not found or insufficient permissions" };

    // Validate persona if provided
    if (config.persona) {
      const validation = validatePersona(config.persona as PersonaInput);
      if (!validation.valid) {
        return { success: false, error: "Persona validation failed", details: validation.errors };
      }
    }

    // Validate escalation rules if provided
    if (config.escalation?.rules) {
      for (const rule of config.escalation.rules) {
        if (!rule.id || !rule.name || !rule.type) {
          return { success: false, error: "Each escalation rule must have id, name, and type" };
        }
        if (!["sentiment", "keyword", "repeated_failure", "manual_request"].includes(rule.type)) {
          return { success: false, error: `Invalid escalation rule type: ${rule.type}` };
        }
      }
    }

    // Validate business hours schedule if provided
    if (config.businessHours?.schedule) {
      for (const entry of config.businessHours.schedule) {
        if (entry.day < 0 || entry.day > 6) {
          return { success: false, error: "Schedule day must be between 0 (Sunday) and 6 (Saturday)" };
        }
        if (!/^\d{2}:\d{2}$/.test(entry.start) || !/^\d{2}:\d{2}$/.test(entry.end)) {
          return { success: false, error: "Schedule times must be in HH:MM format" };
        }
      }
    }

    // Validate timeout if provided
    if (config.escalation?.timeoutMinutes !== undefined) {
      const t = config.escalation.timeoutMinutes;
      if (t < 1 || t > 60) {
        return { success: false, error: "Timeout must be between 1 and 60 minutes" };
      }
    }

    // Build update object
    const update: Record<string, any> = {};

    if (config.enabled !== undefined) {
      update["customerAgent.enabled"] = config.enabled;
    }
    if (config.persona) {
      update["customerAgent.persona"] = config.persona;
    }
    if (config.businessHours) {
      update["customerAgent.businessHours"] = config.businessHours;
    }
    if (config.escalation) {
      update["customerAgent.escalation"] = config.escalation;
    }
    if (config.confirmWrites !== undefined) {
      update["customerAgent.confirmWrites"] = config.confirmWrites;
    }
    if (config.allowedOperations) {
      update["allowedOperations"] = config.allowedOperations;
    }
    if (config.blockedCollections) {
      update["blockedCollections"] = config.blockedCollections;
    }

    await Project.updateOne({ _id: projectId }, { $set: update });

    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
