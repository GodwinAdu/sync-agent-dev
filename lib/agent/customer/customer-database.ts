import type { CollectionSchema, DBConnector } from "@/lib/agent/connectors";
import { ScopedConnector } from "@/lib/agent/connectors/scoped";
import { createAgentTools } from "@/lib/agent/tools/database";
import { requireConfirmation, writeScope } from "@/lib/agent/tools/confirm-writes";
import { maskSensitive } from "@/lib/agent/sensitive-fields";
import type { IConversation } from "@/lib/models/conversation";
import type { IProject } from "@/lib/models/project";

/** What a customer's conversation is limited to in the database. */
export function customerFilter(conversation: Pick<IConversation, "externalUserId" | "metadata">): Record<string, any> {
  const given = conversation.metadata?.mandatoryFilter;
  return {
    ...(conversation.externalUserId ? { userId: conversation.externalUserId } : {}),
    ...(given && typeof given === "object" && !Array.isArray(given) ? given : {}),
  };
}

/**
 * The database as one customer may see it, or null when there is none to see.
 * A visitor who is neither identified nor given a filter gets no database at all:
 * without one, their questions would reach every customer's records.
 */
export function customerDatabase(options: {
  project: IProject;
  connector: DBConnector | null | undefined;
  schema: CollectionSchema[];
  conversation: Pick<IConversation, "externalUserId" | "metadata">;
  operations: string[];
}): ScopedConnector | null {
  const { project, connector, schema, conversation, operations } = options;
  const mandatoryFilter = customerFilter(conversation);
  if (!connector || schema.length === 0 || Object.keys(mandatoryFilter).length === 0) return null;
  const scoped = new ScopedConnector(connector, {
    schema,
    operations,
    allowedCollections: project.allowedCollections || [],
    blockedCollections: project.blockedCollections || [],
    mandatoryFilter,
  });
  return scoped.schema.length > 0 ? scoped : null;
}

export function customerDatabaseTools(
  database: ScopedConnector | null,
  projectId: string,
  conversationId: string
): Record<string, any> {
  if (!database) return {};
  const tools = Object.fromEntries(
    Object.entries(createAgentTools(database)).map(([name, tool]) => [
      name,
      { ...tool, execute: async (args: any) => maskSensitive(await tool.execute(args)) },
    ])
  );
  return requireConfirmation(tools, {
    projectId,
    scope: writeScope("customer", conversationId, database.filter),
  });
}
