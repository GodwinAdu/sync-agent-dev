import { tool } from "ai";
import { z } from "zod";
import type { ScopedConnector } from "../connectors/scoped";

/** Read and write tools. Every check on what they may touch is in ScopedConnector. */
export function createAgentTools(connector: ScopedConnector, defaultLimit: number = 50) {
  const { schema, filter: mandatoryFilter, hasTenant } = connector;

  const filterNote = hasTenant
    ? `\nNOTE: All queries are automatically scoped to: ${JSON.stringify(mandatoryFilter)} — you cannot query outside this scope.`
    : "";

  const schemaDescription = schema
    .map((s) => `${s.name}: ${s.fields.map((f) => `${f.name} (${f.type})`).join(", ")}`)
    .join("\n");

  const tools: Record<string, any> = {};

  // Always available: schema discovery
  tools.get_schema = tool({
    description: `Get the database schema. Available collections and their fields:\n${schemaDescription}${filterNote}`,
    inputSchema: z.object({}),
    execute: async () => ({ success: true, collections: schema, scope: hasTenant ? mandatoryFilter : null }),
  });

  // Read tools
  if (connector.can("read")) {
    tools.query_documents = tool({
      description: `Query/search documents from a collection. Returns up to ${defaultLimit} results by default.${filterNote}`,
      inputSchema: z.object({
        collection: z.string().describe("Collection/table name"),
        filter: z.record(z.any()).default({}).describe("Additional filter criteria on top of the mandatory scope filter"),
        sort: z.record(z.number()).optional().describe("Sort order. 1 = ascending, -1 = descending"),
        limit: z.number().optional().describe(`Max results to return (default ${defaultLimit})`),
        skip: z.number().optional().describe("Number of results to skip (for pagination)"),
      }),
      execute: async ({ collection, filter, sort, limit, skip }) => {
        return connector.query(collection, filter, { sort: sort as any, limit: limit ?? defaultLimit, skip });
      },
    });

    tools.count_documents = tool({
      description: `Count documents in a collection matching a filter.${filterNote}`,
      inputSchema: z.object({
        collection: z.string(),
        filter: z.record(z.any()).default({}),
      }),
      execute: async ({ collection, filter }) => {
        try {
          const count = await connector.count(collection, filter);
          return { success: true, count };
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });

    tools.aggregate_documents = tool({
      description: `Run an aggregation pipeline on a collection. For MongoDB: full pipeline support. For SQL: supports $match, $group (with $sum, $avg, $min, $max, $count), $sort, $skip, $limit and $count.${filterNote}`,
      inputSchema: z.object({
        collection: z.string(),
        pipeline: z.array(z.record(z.any())).describe("Aggregation pipeline stages"),
      }),
      execute: async ({ collection, pipeline }) => {
        return connector.aggregate(collection, pipeline);
      },
    });
  }

  // Create tools
  if (connector.can("create")) {
    tools.create_document = tool({
      description: `Insert a new document/row into a collection. Always confirm with the user before creating.${filterNote}`,
      inputSchema: z.object({
        collection: z.string(),
        document: z.record(z.any()).describe("The document/row to insert"),
      }),
      execute: async ({ collection, document }) => {
        return connector.insertOne(collection, document);
      },
    });
  }

  // Update tools
  if (connector.can("update")) {
    tools.update_document = tool({
      description: `Update a single document/row. Provide a filter to find it and the fields to update. Always confirm with the user before updating.${filterNote}`,
      inputSchema: z.object({
        collection: z.string(),
        filter: z.record(z.any()).describe("Filter to find the document to update"),
        update: z.record(z.any()).describe("Fields to update"),
      }),
      execute: async ({ collection, filter, update }) => {
        return connector.updateOne(collection, filter, update);
      },
    });
  }

  // Delete tools
  if (connector.can("delete")) {
    tools.delete_document = tool({
      description: `Delete a single document/row. DESTRUCTIVE — always confirm with the user first. Only deletes ONE document matching the filter.${filterNote}`,
      inputSchema: z.object({
        collection: z.string(),
        filter: z.record(z.any()).describe("Filter to find the document to delete"),
      }),
      execute: async ({ collection, filter }) => {
        return connector.deleteOne(collection, filter);
      },
    });
  }

  return tools;
}
