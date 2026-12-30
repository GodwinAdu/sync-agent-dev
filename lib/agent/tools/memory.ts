import { tool } from "ai";
import { z } from "zod";
import { MemoryService } from "./memory-service";

export interface MemoryToolContext {
  projectId: string;
  externalUserId: string | null;
  ttlDays: number;
}

/**
 * Creates memory tools for the customer agent.
 * Returns an empty object when externalUserId is null (no tools without identified customer).
 * Follows the same factory pattern as createActionTools.
 */
export function createMemoryTools(context: MemoryToolContext): Record<string, any> {
  const tools: Record<string, any> = {};

  // Guard: memory tools require an identified customer
  if (!context.externalUserId) {
    return tools;
  }

  const service = new MemoryService(
    { projectId: context.projectId, externalUserId: context.externalUserId },
    context.ttlDays
  );

  tools.save_memory = tool({
    description:
      "Save a memory about the current customer. Use this to record preferences, issue resolutions, or interaction notes for future reference.",
    inputSchema: z.discriminatedUnion("category", [
      z.object({
        category: z.literal("preference"),
        key: z.string().min(1).describe("Preference type, e.g. 'language', 'contact_method', 'timezone'"),
        value: z.string().min(1).describe("Preference value"),
      }),
      z.object({
        category: z.literal("past_issue"),
        summary: z.string().min(1).describe("Brief summary of the issue"),
        resolution: z.string().min(1).describe("How the issue was resolved"),
      }),
      z.object({
        category: z.literal("interaction_note"),
        content: z.string().min(1).describe("Note content to remember"),
      }),
    ]),
    execute: async (input) => {
      const result = await service.save(input);
      if (!result.success) return { success: false, error: result.error };
      return {
        success: true,
        message: `Memory saved (${input.category})`,
        memoryId: result.data?._id?.toString(),
      };
    },
  });

  tools.update_memory = tool({
    description:
      "Update an existing memory record. Use this to correct or refine previously saved information.",
    inputSchema: z.object({
      memoryId: z.string().min(1).describe("ID of the memory to update"),
      fields: z
        .object({
          key: z.string().optional(),
          value: z.string().optional(),
          summary: z.string().optional(),
          resolution: z.string().optional(),
          content: z.string().optional(),
        })
        .describe("Fields to update"),
    }),
    execute: async ({ memoryId, fields }) => {
      const result = await service.update({ memoryId, fields });
      if (!result.success) return { success: false, error: result.error };
      return { success: true, message: "Memory updated" };
    },
  });

  tools.delete_memory = tool({
    description:
      "Delete an outdated or incorrect memory record. Use this when information is no longer relevant.",
    inputSchema: z.object({
      memoryId: z.string().min(1).describe("ID of the memory to delete"),
    }),
    execute: async ({ memoryId }) => {
      const result = await service.delete(memoryId);
      if (!result.success) return { success: false, error: result.error };
      return { success: true, message: "Memory deleted" };
    },
  });

  return tools;
}
