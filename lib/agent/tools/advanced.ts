import { tool } from "ai";
import { z } from "zod";
import type { DBConnector, CollectionSchema } from "../connectors";
import { AgentOrchestrator } from "../orchestrator";

export function createAdvancedTools(
  connector: DBConnector,
  schema: CollectionSchema[],
  allowedOperations: string[],
  mandatoryFilter: Record<string, any> = {}
) {
  const tools: Record<string, any> = {};
  const orchestrator = new AgentOrchestrator();
  const hasMandatory = Object.keys(mandatoryFilter).length > 0;

  function applyFilter(filter: Record<string, any>) {
    return hasMandatory ? { ...filter, ...mandatoryFilter } : filter;
  }

  // ── Bulk Insert ────────────────────────────────────────────────────────────
  if (allowedOperations.includes("create") && connector.bulkInsert) {
    tools.bulk_insert = tool({
      description: "Insert multiple records at once. Much faster than individual inserts.",
      inputSchema: z.object({
        collection: z.string(),
        records: z.array(z.record(z.any())).describe("Array of records to insert"),
      }),
      execute: async ({ collection, records }) => {
        if (!records.length) return { success: false, error: "No records provided" };
        const stamped = hasMandatory ? records.map(r => ({ ...r, ...mandatoryFilter })) : records;
        try {
          const result = await connector.bulkInsert!(collection, stamped);
          return { success: true, inserted: result.insertedCount };
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });
  }

  // ── Bulk Update ────────────────────────────────────────────────────────────
  if (allowedOperations.includes("update") && connector.bulkUpdate) {
    tools.bulk_update = tool({
      description: "Update ALL records matching a filter. Shows count before executing.",
      inputSchema: z.object({
        collection: z.string(),
        filter: z.record(z.any()),
        update: z.record(z.any()),
      }),
      execute: async ({ collection, filter, update }) => {
        try {
          const result = await connector.bulkUpdate!(collection, applyFilter(filter), update);
          return { success: true, matched: result.matchedCount, modified: result.modifiedCount };
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });
  }

  // ── Bulk Delete ────────────────────────────────────────────────────────────
  if (allowedOperations.includes("delete") && connector.bulkDelete) {
    tools.bulk_delete = tool({
      description: "Delete ALL records matching a filter. DANGEROUS — always confirm with user first.",
      inputSchema: z.object({
        collection: z.string(),
        filter: z.record(z.any()).describe("Filter — must not be empty"),
      }),
      execute: async ({ collection, filter }) => {
        const f = applyFilter(filter);
        if (Object.keys(f).length === 0) return { success: false, error: "Cannot bulk delete with empty filter" };
        try {
          const count = await connector.count(collection, f);
          const result = await connector.bulkDelete!(collection, f);
          return { success: true, deleted: result.deletedCount, wasGoingToDelete: count };
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });
  }

  // ── Raw Query ──────────────────────────────────────────────────────────────
  if (connector.rawQuery && !hasMandatory) {
    // Raw queries bypass all scoping — only available when no mandatory filter is set
    tools.raw_query = tool({
      description: "Execute a raw database query/command. For SQL: pass SQL string. For MongoDB: pass JSON command string. Use when standard tools can't handle the request.",
      inputSchema: z.object({
        query: z.string().describe("The raw query string"),
        params: z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])).optional().describe("Query parameters (for SQL parameterized queries)"),
      }),
      execute: async ({ query, params }) => {
        try {
          return await connector.rawQuery!(query, params);
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });
  }

  // ── Index Management ───────────────────────────────────────────────────────
  if (connector.listIndexes) {
    tools.list_indexes = tool({
      description: "List all indexes on a collection/table. Use to understand query performance.",
      inputSchema: z.object({ collection: z.string() }),
      execute: async ({ collection }) => {
        try {
          const indexes = await connector.listIndexes!(collection);
          return { success: true, indexes, count: indexes.length };
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });
  }

  if (connector.createIndex) {
    tools.create_index = tool({
      description: "Create an index to speed up queries. Specify the fields and whether it should be unique.",
      inputSchema: z.object({
        collection: z.string(),
        keys: z.record(z.number()).describe("Fields to index. 1 = ascending, -1 = descending"),
        unique: z.boolean().optional().describe("Whether the index should enforce uniqueness"),
        name: z.string().optional().describe("Custom index name"),
      }),
      execute: async ({ collection, keys, unique, name }) => {
        try {
          return await connector.createIndex!(collection, keys, { unique, name });
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });
  }

  if (connector.dropIndex) {
    tools.drop_index = tool({
      description: "Remove an index from a collection. Use list_indexes first to find the name.",
      inputSchema: z.object({
        collection: z.string(),
        indexName: z.string(),
      }),
      execute: async ({ collection, indexName }) => {
        try {
          return await connector.dropIndex!(collection, indexName);
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });
  }

  // ── Field Analysis ─────────────────────────────────────────────────────────
  if (connector.getFieldDistribution) {
    tools.field_distribution = tool({
      description: "Get the distribution of values for a field — shows each unique value and its count. Great for understanding data patterns.",
      inputSchema: z.object({
        collection: z.string(),
        field: z.string(),
      }),
      execute: async ({ collection, field }) => {
        try {
          // For multi-tenant: use aggregation with mandatory filter instead of raw distribution
          if (hasMandatory) {
            const res = await connector.aggregate(collection, [
              { $match: mandatoryFilter },
              { $group: { _id: `$${field}`, count: { $sum: 1 } } },
              { $sort: { count: -1 } },
              { $limit: 50 },
            ]);
            if (res.success && res.data) {
              const dist = res.data.map((r: any) => ({ value: r._id, count: r.count }));
              return { success: true, distribution: dist, uniqueValues: dist.length };
            }
          }
          const dist = await connector.getFieldDistribution!(collection, field);
          return { success: true, distribution: dist, uniqueValues: dist.length };
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });
  }

  // ── Duplicate Detection ────────────────────────────────────────────────────
  if (connector.findDuplicates) {
    tools.find_duplicates = tool({
      description: "Find duplicate records based on one or more fields. Returns groups with count > 1.",
      inputSchema: z.object({
        collection: z.string(),
        fields: z.array(z.string()).describe("Fields to check for duplicates"),
      }),
      execute: async ({ collection, fields }) => {
        try {
          // For multi-tenant: scope duplicates to the tenant's data
          if (hasMandatory) {
            const groupId: Record<string, string> = {};
            for (const f of fields) groupId[f] = `$${f}`;
            const res = await connector.aggregate(collection, [
              { $match: mandatoryFilter },
              { $group: { _id: groupId, count: { $sum: 1 } } },
              { $match: { count: { $gt: 1 } } },
            ]);
            return res;
          }
          return await connector.findDuplicates!(collection, fields);
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });
  }

  // ── Data Migration / Copy ──────────────────────────────────────────────────
  if (allowedOperations.includes("create") && connector.copyCollection) {
    tools.copy_collection = tool({
      description: "Copy records from one collection to another. Optionally filter which records to copy.",
      inputSchema: z.object({
        source: z.string(),
        destination: z.string(),
        filter: z.record(z.any()).optional().describe("Optional filter to copy only matching records"),
      }),
      execute: async ({ source, destination, filter }) => {
        try {
          // Always scope: use mandatory filter when no user filter provided
          const f = filter ? applyFilter(filter) : (hasMandatory ? mandatoryFilter : undefined);
          return await connector.copyCollection!(source, destination, f);
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });
  }

  // ── Rename Collection ──────────────────────────────────────────────────────
  // Disabled in multi-tenant mode — renaming affects ALL tenants
  if (connector.renameCollection && !hasMandatory) {
    tools.rename_collection = tool({
      description: "Rename a collection/table. The old name will no longer exist.",
      inputSchema: z.object({
        oldName: z.string(),
        newName: z.string(),
      }),
      execute: async ({ oldName, newName }) => {
        try {
          return await connector.renameCollection!(oldName, newName);
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });
  }

  // ── Explain Query ──────────────────────────────────────────────────────────
  if (connector.explainQuery) {
    tools.explain_query = tool({
      description: "Analyze a query's execution plan. Shows if indexes are used and how many documents are scanned.",
      inputSchema: z.object({
        collection: z.string(),
        filter: z.record(z.any()),
      }),
      execute: async ({ collection, filter }) => {
        try {
          const explanation = await connector.explainQuery!(collection, applyFilter(filter));
          return {
            success: true,
            ...explanation,
            suggestion: explanation.indexUsed ? "Query is optimized with index" : "Consider adding an index for better performance",
          };
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });
  }

  // ── Distinct Values ────────────────────────────────────────────────────────
  if (connector.getDistinct) {
    tools.get_distinct_values = tool({
      description: "Get all unique values for a field. Useful for finding categories, statuses, types.",
      inputSchema: z.object({
        collection: z.string(),
        field: z.string(),
        filter: z.record(z.any()).optional(),
      }),
      execute: async ({ collection, field, filter }) => {
        try {
          const f = filter ? applyFilter(filter) : (hasMandatory ? mandatoryFilter : undefined);
          const values = await connector.getDistinct!(collection, field, f);
          return { success: true, values, count: values.length };
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });
  }

  // ── Sample Data ────────────────────────────────────────────────────────────
  if (connector.getSamples) {
    tools.sample_data = tool({
      description: "Get random sample records to understand data structure and values.",
      inputSchema: z.object({
        collection: z.string(),
        size: z.number().optional().describe("Number of samples (default 3)"),
      }),
      execute: async ({ collection, size }) => {
        try {
          // For multi-tenant: query with filter instead of random sample
          if (hasMandatory) {
            const res = await connector.query(collection, mandatoryFilter, { limit: size || 3 });
            return { success: true, samples: res.data || [], count: res.data?.length || 0 };
          }
          const samples = await connector.getSamples!(collection, size || 3);
          return { success: true, samples, count: samples.length };
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });
  }

  // ── Collection Stats ───────────────────────────────────────────────────────
  if (connector.getCollectionStats) {
    tools.collection_stats = tool({
      description: "Get statistics about a collection: count, indexes, size.",
      inputSchema: z.object({ collection: z.string() }),
      execute: async ({ collection }) => {
        try {
          if (hasMandatory) {
            const count = await connector.count(collection, mandatoryFilter);
            const stats = await connector.getCollectionStats!(collection);
            return { success: true, ...stats, count };
          }
          return { success: true, ...(await connector.getCollectionStats!(collection)) };
        } catch (e: any) {
          return { success: false, error: e.message };
        }
      },
    });
  }

  // ── Cross-Collection Search (dynamic tool) ─────────────────────────────────
  tools.cross_search = tool({
    description: "Search for a term across ALL collections. Finds matching records everywhere in the database.",
    inputSchema: z.object({
      searchTerm: z.string().describe("The value to search for"),
      field: z.string().optional().describe("Specific field to search in (searches all text fields if omitted)"),
    }),
    execute: async ({ searchTerm, field }) => {
      const results: Record<string, any[]> = {};
      for (const s of schema) {
        try {
          // Always use the generic approach — fetch scoped records and filter client-side
          // This works for both MongoDB and SQL connectors
          const baseFilter = applyFilter({});
          const res = await connector.query(s.name, baseFilter, { limit: 50 });
          if (res.success && res.data) {
            const matches = res.data.filter(doc => {
              if (field) {
                const val = doc[field];
                return val && String(val).toLowerCase().includes(searchTerm.toLowerCase());
              }
              return JSON.stringify(doc).toLowerCase().includes(searchTerm.toLowerCase());
            });
            if (matches.length) results[s.name] = matches.slice(0, 5);
          }
        } catch { /* skip */ }
      }
      return { success: true, results, collectionsSearched: schema.length, collectionsWithMatches: Object.keys(results).length };
    },
  });

  // ── Data Health Check ──────────────────────────────────────────────────────
  tools.data_health_check = tool({
    description: "Analyze data quality for a collection: find null fields, empty values, and potential issues.",
    inputSchema: z.object({ collection: z.string() }),
    execute: async ({ collection }) => {
      const s = schema.find(c => c.name.toLowerCase() === collection.toLowerCase());
      if (!s) return { success: false, error: `Collection "${collection}" not found` };
      const total = await connector.count(collection, applyFilter({}));
      const issues: { field: string; issue: string; count: number; percentage: string }[] = [];
      for (const field of s.fields) {
        if (field.name === "_id" || field.name === "id") continue;
        try {
          const nullCount = await connector.count(collection, applyFilter({ [field.name]: null }));
          if (nullCount > 0) {
            issues.push({ field: field.name, issue: "null values", count: nullCount, percentage: `${((nullCount / total) * 100).toFixed(1)}%` });
          }
        } catch { /* skip */ }
      }
      return { success: true, collection, totalRecords: total, issues, issueCount: issues.length, healthScore: issues.length === 0 ? "excellent" : issues.length < 3 ? "good" : "needs attention" };
    },
  });

  // ── Compare Data ───────────────────────────────────────────────────────────
  tools.compare_data = tool({
    description: "Compare counts between two filters on the same collection. Great for period-over-period comparisons.",
    inputSchema: z.object({
      collection: z.string(),
      filterA: z.record(z.any()).describe("First filter (e.g. this month)"),
      filterB: z.record(z.any()).describe("Second filter (e.g. last month)"),
      labelA: z.string().optional(),
      labelB: z.string().optional(),
    }),
    execute: async ({ collection, filterA, filterB, labelA, labelB }) => {
      const [a, b] = await Promise.all([
        connector.count(collection, applyFilter(filterA)),
        connector.count(collection, applyFilter(filterB)),
      ]);
      const diff = a - b;
      const pct = b !== 0 ? ((diff / b) * 100).toFixed(1) : "N/A";
      return { success: true, [labelA || "periodA"]: a, [labelB || "periodB"]: b, difference: diff, percentChange: `${pct}%`, trend: diff > 0 ? "up" : diff < 0 ? "down" : "flat" };
    },
  });

  // ── Validate & Preview ─────────────────────────────────────────────────────
  tools.preview_operation = tool({
    description: "Preview what a write operation would affect WITHOUT executing it. Shows matching records count and samples.",
    inputSchema: z.object({
      collection: z.string(),
      filter: z.record(z.any()),
      operation: z.enum(["update", "delete"]),
    }),
    execute: async ({ collection, filter, operation }) => {
      const f = applyFilter(filter);
      const count = await connector.count(collection, f);
      const sample = await connector.query(collection, f, { limit: 3 });
      return {
        success: true,
        operation,
        wouldAffect: count,
        sampleRecords: sample.data || [],
        warning: count > 100 ? `⚠️ This would ${operation} ${count} records!` : undefined,
      };
    },
  });

  // ── Database Overview ──────────────────────────────────────────────────────
  tools.database_overview = tool({
    description: "Get a complete overview of the entire database: all collections, record counts, and total size.",
    inputSchema: z.object({}),
    execute: async () => {
      // Always count live — cached schema counts go stale quickly
      const overview = await Promise.all(schema.map(async (s) => {
        try {
          const count = await connector.count(s.name, hasMandatory ? mandatoryFilter : {});
          return { name: s.name, records: count, fields: s.fields.length };
        } catch {
          return { name: s.name, records: s.documentCount, fields: s.fields.length };
        }
      }));
      const totalRecords = overview.reduce((sum, s) => sum + s.records, 0);
      return {
        success: true,
        collections: overview,
        totalCollections: schema.length,
        totalRecords,
        largestCollection: [...overview].sort((a, b) => b.records - a.records)[0]?.name || "none",
      };
    },
  });

  return tools;
}
