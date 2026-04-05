import { createClient, SupabaseClient } from "@supabase/supabase-js";
import type { DBConnector, CollectionSchema, QueryResult, MutationResult } from "./interface";

/**
 * Supabase connector — uses the Supabase JS client (REST API).
 * Connection string format: https://your-project.supabase.co|your-anon-key
 * Or pass as: supabase://your-project.supabase.co?key=your-anon-key
 */
export class SupabaseConnector implements DBConnector {
  private client: SupabaseClient | null = null;
  private url: string;
  private key: string;

  constructor(private connectionString: string) {
    // Support two formats:
    // 1. "https://xxx.supabase.co|anon-key"
    // 2. "supabase://xxx.supabase.co?key=anon-key"
    if (connectionString.includes("|")) {
      const [url, key] = connectionString.split("|");
      this.url = url.trim();
      this.key = key.trim();
    } else {
      const parsed = new URL(connectionString.replace(/^supabase:\/\//, "https://"));
      this.url = `https://${parsed.hostname}`;
      this.key = parsed.searchParams.get("key") || "";
    }
  }

  async connect() {
    if (!this.url || !this.key) throw new Error("Supabase connection string must include URL and API key");
    this.client = createClient(this.url, this.key);
    // Test connection
    const { error } = await this.client.from("_test_connection_").select("*").limit(1);
    // Ignore "relation does not exist" — that just means the table doesn't exist, connection is fine
    if (error && !error.message.includes("does not exist") && !error.message.includes("permission denied")) {
      throw new Error(`Supabase connection failed: ${error.message}`);
    }
  }

  async disconnect() {
    this.client = null;
  }

  private getClient(): SupabaseClient {
    if (!this.client) throw new Error("Not connected");
    return this.client;
  }

  async discoverSchema(): Promise<CollectionSchema[]> {
    const client = this.getClient();

    // Use Supabase's information_schema via RPC or direct query
    const { data: tables, error } = await client
      .from("information_schema.tables")
      .select("table_name")
      .eq("table_schema", "public")
      .eq("table_type", "BASE TABLE")
      .order("table_name");

    if (error) throw new Error(`Schema discovery failed: ${error.message}`);

    const schemas: CollectionSchema[] = [];

    for (const { table_name } of (tables || [])) {
      // Get columns
      const { data: columns } = await client
        .from("information_schema.columns")
        .select("column_name, data_type")
        .eq("table_schema", "public")
        .eq("table_name", table_name)
        .order("ordinal_position");

      // Get count
      const { count } = await client.from(table_name).select("*", { count: "exact", head: true });

      // Get sample
      const { data: sample } = await client.from(table_name).select("*").limit(1);
      const sampleRow = sample?.[0] || {};

      schemas.push({
        name: table_name,
        documentCount: count || 0,
        fields: (columns || []).map((col: any) => ({
          name: col.column_name,
          type: col.data_type,
          sample: sampleRow[col.column_name] ?? null,
        })),
      });
    }

    return schemas;
  }

  async query(collection: string, filter: Record<string, any>, options?: { limit?: number; sort?: Record<string, 1 | -1>; skip?: number }): Promise<QueryResult> {
    try {
      const client = this.getClient();
      let query = client.from(collection).select("*");

      // Apply filters
      for (const [key, value] of Object.entries(filter)) {
        if (typeof value === "object" && value !== null) {
          for (const [op, val] of Object.entries(value)) {
            if (op === "$gt")  query = query.gt(key, val as any);
            else if (op === "$gte") query = query.gte(key, val as any);
            else if (op === "$lt")  query = query.lt(key, val as any);
            else if (op === "$lte") query = query.lte(key, val as any);
            else if (op === "$ne")  query = query.neq(key, val as any);
            else if (op === "$in")  query = query.in(key, val as any);
          }
        } else {
          query = query.eq(key, value);
        }
      }

      // Sort
      if (options?.sort) {
        for (const [col, dir] of Object.entries(options.sort)) {
          query = query.order(col, { ascending: dir === 1 });
        }
      }

      // Pagination
      const limit = options?.limit ?? 50;
      const skip = options?.skip ?? 0;
      query = query.range(skip, skip + limit - 1);

      const { data, error } = await query;
      if (error) return { success: false, error: error.message };
      return { success: true, data: data || [], count: data?.length || 0 };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async aggregate(collection: string, pipeline: Record<string, any>[]): Promise<QueryResult> {
    try {
      const client = this.getClient();
      let matchFilter: Record<string, any> = {};
      let groupStage: Record<string, any> | null = null;

      for (const stage of pipeline) {
        if (stage.$match) matchFilter = { ...matchFilter, ...stage.$match };
        if (stage.$group) groupStage = stage.$group;
      }

      if (groupStage) {
        const group = groupStage;
        const groupField = group._id ? group._id.replace("$", "") : null;

        const selects: string[] = [];
        if (groupField) selects.push(groupField);

        for (const [key, val] of Object.entries(group)) {
          if (key === "_id") continue;
          const op = val as Record<string, string>;
          if (op.$sum) selects.push(`${op.$sum.replace("$", "")}.sum()`);
          else if (op.$avg) selects.push(`${op.$avg.replace("$", "")}.avg()`);
          else if (op.$count) selects.push("count()");
        }

        let query = client.from(collection).select(selects.join(","));
        // Apply $match filter
        for (const [key, value] of Object.entries(matchFilter)) {
          if (typeof value === "object" && value !== null) {
            for (const [op, val] of Object.entries(value)) {
              if (op === "$gt")  query = query.gt(key, val as any);
              else if (op === "$gte") query = query.gte(key, val as any);
              else if (op === "$lt")  query = query.lt(key, val as any);
              else if (op === "$lte") query = query.lte(key, val as any);
              else if (op === "$ne")  query = query.neq(key, val as any);
            }
          } else {
            query = query.eq(key, value);
          }
        }

        const { data, error } = await query;
        if (error) return { success: false, error: error.message };
        return { success: true, data: data || [], count: data?.length || 0 };
      }

      return { success: false, error: "Complex aggregation not supported via Supabase REST API. Use a simpler query." };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async count(collection: string, filter: Record<string, any>): Promise<number> {
    const client = this.getClient();
    let query = client.from(collection).select("*", { count: "exact", head: true });
    for (const [key, value] of Object.entries(filter)) {
      if (typeof value === "object" && value !== null) {
        for (const [op, val] of Object.entries(value)) {
          if (op === "$gt")  query = query.gt(key, val as any);
          else if (op === "$gte") query = query.gte(key, val as any);
          else if (op === "$lt")  query = query.lt(key, val as any);
          else if (op === "$lte") query = query.lte(key, val as any);
          else if (op === "$ne")  query = query.neq(key, val as any);
        }
      } else {
        query = query.eq(key, value);
      }
    }
    const { count } = await query;
    return count || 0;
  }

  async insertOne(collection: string, document: Record<string, any>): Promise<MutationResult> {
    try {
      const { data, error } = await this.getClient().from(collection).insert(document).select().single();
      if (error) return { success: false, error: error.message };
      return { success: true, insertedId: String((data as any)?.id || "inserted") };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async updateOne(collection: string, filter: Record<string, any>, update: Record<string, any>): Promise<MutationResult> {
    try {
      const client = this.getClient();
      // Find the record first to get its id
      const { data: found } = await client.from(collection).select("id").match(filter).limit(1).single();
      if (!found) return { success: false, error: "Record not found" };

      const { error } = await client.from(collection).update(update).eq("id", (found as any).id);
      if (error) return { success: false, error: error.message };
      return { success: true, modifiedCount: 1 };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async deleteOne(collection: string, filter: Record<string, any>): Promise<MutationResult> {
    try {
      const client = this.getClient();
      const { data: found } = await client.from(collection).select("id").match(filter).limit(1).single();
      if (!found) return { success: false, error: "Record not found" };

      const { error } = await client.from(collection).delete().eq("id", (found as any).id);
      if (error) return { success: false, error: error.message };
      return { success: true, deletedCount: 1 };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }
}
