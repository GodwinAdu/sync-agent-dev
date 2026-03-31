import { tool } from "ai";
import { z } from "zod";
import type { DBConnector } from "../connectors";

export function createAgentTools(
  connector: DBConnector,
  schema: { name: string; fields: { name: string; type: string }[] }[],
  allowedOps: string[],
  allowedCollections: string[],
  blockedCollections: string[]
) {
  const collectionNames = schema.map((s) => s.name);

  function isAllowed(collection: string): string | null {
    // Case-insensitive match — find the real collection name
    const match = collectionNames.find((n) => n.toLowerCase() === collection.toLowerCase());
    if (!match) return `Collection "${collection}" does not exist. Available: ${collectionNames.join(", ")}`;
    if (blockedCollections.some((b) => b.toLowerCase() === match.toLowerCase())) return `Collection "${match}" is blocked`;
    if (allowedCollections.length > 0 && !allowedCollections.some((a) => a.toLowerCase() === match.toLowerCase())) {
      return `Collection "${match}" is not in the allowed list`;
    }
    return null;
  }

  // Resolve to the real (correctly-cased) collection name
  function resolveCollection(collection: string): string {
    return collectionNames.find((n) => n.toLowerCase() === collection.toLowerCase()) || collection;
  }

  const schemaDescription = schema
    .map((s) => `${s.name}: ${s.fields.map((f) => `${f.name} (${f.type})`).join(", ")}`)
    .join("\n");

  const tools: Record<string, any> = {};

  // Always available: schema discovery
  tools.get_schema = tool({
    description: `Get the database schema. Available collections and their fields:\n${schemaDescription}`,
    inputSchema: z.object({}),
    execute: async () => ({ success: true, collections: schema }),
  });

  // Read tools
  if (allowedOps.includes("read")) {
    tools.query_documents = tool({
      description: "Query/search documents from a collection. Use filter to match fields. Returns up to 50 results by default.",
      inputSchema: z.object({
        collection: z.string().describe("Collection/table name"),
        filter: z.record(z.any()).default({}).describe("Filter criteria. For MongoDB: { status: 'active' }. For comparisons: { age: { $gt: 18 } }"),
        sort: z.record(z.number()).optional().describe("Sort order. 1 = ascending, -1 = descending. Example: { createdAt: -1 }"),
        limit: z.number().optional().describe("Max results to return (default 50)"),
        skip: z.number().optional().describe("Number of results to skip (for pagination)"),
      }),
      execute: async ({ collection, filter, sort, limit, skip }) => {
        const err = isAllowed(collection);
        if (err) return { success: false, error: err };
        return connector.query(resolveCollection(collection), filter, { sort: sort as any, limit, skip });
      },
    });

    tools.count_documents = tool({
      description: "Count documents in a collection matching a filter.",
      inputSchema: z.object({
        collection: z.string(),
        filter: z.record(z.any()).default({}),
      }),
      execute: async ({ collection, filter }) => {
        const err = isAllowed(collection);
        if (err) return { success: false, error: err };
        try {
          const count = await connector.count(resolveCollection(collection), filter);
          return { success: true, count };
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });

    tools.aggregate_documents = tool({
      description: "Run an aggregation pipeline on a collection. For MongoDB: full pipeline support. For SQL: supports $group with $sum, $avg, $count.",
      inputSchema: z.object({
        collection: z.string(),
        pipeline: z.array(z.record(z.any())).describe("Aggregation pipeline stages"),
      }),
      execute: async ({ collection, pipeline }) => {
        const err = isAllowed(collection);
        if (err) return { success: false, error: err };
        return connector.aggregate(resolveCollection(collection), pipeline);
      },
    });
  }

  // Create tools
  if (allowedOps.includes("create")) {
    tools.create_document = tool({
      description: "Insert a new document/row into a collection. Always confirm with the user before creating.",
      inputSchema: z.object({
        collection: z.string(),
        document: z.record(z.any()).describe("The document/row to insert"),
      }),
      execute: async ({ collection, document }) => {
        const err = isAllowed(collection);
        if (err) return { success: false, error: err };
        return connector.insertOne(resolveCollection(collection), document);
      },
    });
  }

  // Update tools
  if (allowedOps.includes("update")) {
    tools.update_document = tool({
      description: "Update a single document/row. Provide a filter to find it and the fields to update. Always confirm with the user before updating.",
      inputSchema: z.object({
        collection: z.string(),
        filter: z.record(z.any()).describe("Filter to find the document to update"),
        update: z.record(z.any()).describe("Fields to update"),
      }),
      execute: async ({ collection, filter, update }) => {
        const err = isAllowed(collection);
        if (err) return { success: false, error: err };
        return connector.updateOne(resolveCollection(collection), filter, update);
      },
    });
  }

  // Delete tools
  if (allowedOps.includes("delete")) {
    tools.delete_document = tool({
      description: "Delete a single document/row. DESTRUCTIVE — always confirm with the user first. Only deletes ONE document matching the filter.",
      inputSchema: z.object({
        collection: z.string(),
        filter: z.record(z.any()).describe("Filter to find the document to delete"),
      }),
      execute: async ({ collection, filter }) => {
        const err = isAllowed(collection);
        if (err) return { success: false, error: err };
        if (Object.keys(filter).length === 0) return { success: false, error: "Cannot delete with empty filter — too dangerous" };
        return connector.deleteOne(resolveCollection(collection), filter);
      },
    });
  }

  return tools;
}
