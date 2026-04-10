import { tool } from "ai";
import { z } from "zod";
import type { DBConnector } from "../connectors";

export function createAgentTools(
  connector: DBConnector,
  schema: { name: string; fields: { name: string; type: string }[] }[],
  allowedOps: string[],
  allowedCollections: string[],
  blockedCollections: string[],
  mandatoryFilter: Record<string, any> = {},
  defaultLimit: number = 50
) {
  const hasMandatoryFilter = Object.keys(mandatoryFilter).length > 0;

  /**
   * Merge mandatory filter into any user-provided filter.
   * Mandatory fields always win — the agent cannot override them.
   */
  function applyFilter(filter: Record<string, any>): Record<string, any> {
    if (!hasMandatoryFilter) return filter;
    // Mandatory fields are merged last so they cannot be overridden by the agent
    return { ...filter, ...mandatoryFilter };
  }

  /**
   * For inserts — stamp the mandatory filter fields onto the document
   * so new records are always created within the correct tenant scope.
   */
  function stampDocument(doc: Record<string, any>): Record<string, any> {
    if (!hasMandatoryFilter) return doc;
    return { ...doc, ...mandatoryFilter };
  }

  /**
   * For aggregation pipelines — prepend a $match stage with the mandatory filter
   * so aggregations are always scoped to the correct tenant.
   */
  function scopePipeline(pipeline: Record<string, any>[]): Record<string, any>[] {
    if (!hasMandatoryFilter) return pipeline;
    return [{ $match: mandatoryFilter }, ...pipeline];
  }

  const collectionNames = schema.map((s) => s.name);

  function isAllowed(collection: string): string | null {
    const match = collectionNames.find((n) => n.toLowerCase() === collection.toLowerCase());
    if (!match) return `Collection "${collection}" does not exist. Available: ${collectionNames.join(", ")}`;
    if (blockedCollections.some((b) => b.toLowerCase() === match.toLowerCase())) return `Collection "${match}" is blocked`;
    if (allowedCollections.length > 0 && !allowedCollections.some((a) => a.toLowerCase() === match.toLowerCase())) {
      return `Collection "${match}" is not in the allowed list`;
    }
    return null;
  }

  function resolveCollection(collection: string): string {
    return collectionNames.find((n) => n.toLowerCase() === collection.toLowerCase()) || collection;
  }

  const filterNote = hasMandatoryFilter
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
    execute: async () => ({ success: true, collections: schema, scope: hasMandatoryFilter ? mandatoryFilter : null }),
  });

  // Read tools
  if (allowedOps.includes("read")) {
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
        const err = isAllowed(collection);
        if (err) return { success: false, error: err };
        return connector.query(resolveCollection(collection), applyFilter(filter), { sort: sort as any, limit: limit ?? defaultLimit, skip });
      },
    });

    tools.count_documents = tool({
      description: `Count documents in a collection matching a filter.${filterNote}`,
      inputSchema: z.object({
        collection: z.string(),
        filter: z.record(z.any()).default({}),
      }),
      execute: async ({ collection, filter }) => {
        const err = isAllowed(collection);
        if (err) return { success: false, error: err };
        try {
          const count = await connector.count(resolveCollection(collection), applyFilter(filter));
          return { success: true, count };
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });

    tools.aggregate_documents = tool({
      description: `Run an aggregation pipeline on a collection. For MongoDB: full pipeline support. For SQL: supports $group with $sum, $avg, $count.${filterNote}`,
      inputSchema: z.object({
        collection: z.string(),
        pipeline: z.array(z.record(z.any())).describe("Aggregation pipeline stages"),
      }),
      execute: async ({ collection, pipeline }) => {
        const err = isAllowed(collection);
        if (err) return { success: false, error: err };
        return connector.aggregate(resolveCollection(collection), scopePipeline(pipeline));
      },
    });
  }

  // Create tools
  if (allowedOps.includes("create")) {
    tools.create_document = tool({
      description: `Insert a new document/row into a collection. Always confirm with the user before creating.${filterNote}`,
      inputSchema: z.object({
        collection: z.string(),
        document: z.record(z.any()).describe("The document/row to insert"),
      }),
      execute: async ({ collection, document }) => {
        const err = isAllowed(collection);
        if (err) return { success: false, error: err };
        // Stamp mandatory filter fields onto the new document
        return connector.insertOne(resolveCollection(collection), stampDocument(document));
      },
    });
  }

  // Update tools
  if (allowedOps.includes("update")) {
    tools.update_document = tool({
      description: `Update a single document/row. Provide a filter to find it and the fields to update. Always confirm with the user before updating.${filterNote}`,
      inputSchema: z.object({
        collection: z.string(),
        filter: z.record(z.any()).describe("Filter to find the document to update"),
        update: z.record(z.any()).describe("Fields to update"),
      }),
      execute: async ({ collection, filter, update }) => {
        const err = isAllowed(collection);
        if (err) return { success: false, error: err };
        // Apply mandatory filter to the lookup — can only update records within scope
        return connector.updateOne(resolveCollection(collection), applyFilter(filter), update);
      },
    });
  }

  // Delete tools
  if (allowedOps.includes("delete")) {
    tools.delete_document = tool({
      description: `Delete a single document/row. DESTRUCTIVE — always confirm with the user first. Only deletes ONE document matching the filter.${filterNote}`,
      inputSchema: z.object({
        collection: z.string(),
        filter: z.record(z.any()).describe("Filter to find the document to delete"),
      }),
      execute: async ({ collection, filter }) => {
        const err = isAllowed(collection);
        if (err) return { success: false, error: err };
        if (Object.keys(filter).length === 0 && !hasMandatoryFilter) {
          return { success: false, error: "Cannot delete with empty filter — too dangerous" };
        }
        // Apply mandatory filter — can only delete records within scope
        return connector.deleteOne(resolveCollection(collection), applyFilter(filter));
      },
    });
  }

  return tools;
}
