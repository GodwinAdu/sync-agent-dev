import { createClient, SupabaseClient } from "@supabase/supabase-js";
import type { DBConnector, CollectionSchema, QueryResult, MutationResult } from "./interface";

// Names PostgREST gives a meaning of its own in the query string
const RESERVED = new Set(["select", "order", "limit", "offset", "and", "or", "not", "columns", "on_conflict"]);

/**
 * Column names go into the REST query, where punctuation has meaning: "orders(*)"
 * would read another table. So only plain names are accepted.
 */
function column(name: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) || RESERVED.has(name.toLowerCase())) {
    throw new Error(`Invalid column name: ${JSON.stringify(name)}`);
  }
  return name;
}

function fieldRef(ref: unknown): string {
  if (typeof ref !== "string" || !ref.startsWith("$")) throw new Error(`Expected a field such as "$amount", got ${JSON.stringify(ref)}`);
  return column(ref.slice(1));
}

const OPERATORS: Record<string, string> = { $eq: "eq", $ne: "neq", $gt: "gt", $gte: "gte", $lt: "lt", $lte: "lte" };

/** Apply a filter to a query. Anything not understood is an error, never skipped. */
function applyFilter(query: any, filter: Record<string, any>): any {
  for (const [key, value] of Object.entries(filter)) {
    if (key === "$and") {
      if (!Array.isArray(value) || value.length === 0) throw new Error("$and needs a list of filters");
      for (const part of value) query = applyFilter(query, part);
      continue;
    }
    const name = column(key);
    if (value === undefined) throw new Error(`The filter on "${key}" has no value`);
    if (value === null) { query = query.is(name, null); continue; }
    if (typeof value !== "object") { query = query.eq(name, value); continue; }
    const entries = Array.isArray(value) ? [] : Object.entries(value);
    if (entries.length === 0) throw new Error(`The filter on "${key}" is not supported`);
    for (const [op, operand] of entries as [string, any][]) {
      if ((op === "$eq" || op === "$ne") && operand === null) {
        query = op === "$eq" ? query.is(name, null) : query.not(name, "is", null);
      } else if (OPERATORS[op] && typeof operand !== "object") {
        query = query[OPERATORS[op]](name, operand);
      } else if (op === "$in" && Array.isArray(operand)) {
        query = query.in(name, operand);
      } else if (op === "$exists") {
        query = operand ? query.not(name, "is", null) : query.is(name, null);
      } else {
        throw new Error(`Filter operator "${op}" is not supported for Supabase`);
      }
    }
  }
  return query;
}

/**
 * Supabase connector — uses the Supabase JS client (REST API).
 * Connection string format: https://your-project.supabase.co|your-anon-key
 * Or pass as: supabase://your-project.supabase.co?key=your-anon-key
 */
export class SupabaseConnector implements DBConnector {
  readonly kind = "supabase" as const;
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
      let query = applyFilter(this.getClient().from(collection).select("*"), filter);
      for (const [col, dir] of Object.entries(options?.sort ?? {})) {
        query = query.order(column(col), { ascending: Number(dir) >= 0 });
      }
      const skip = options?.skip ?? 0;
      const { data, error } = await query.range(skip, skip + (options?.limit ?? 50) - 1);
      if (error) return { success: false, error: error.message };
      return { success: true, data: data || [], count: data?.length || 0 };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async aggregate(collection: string, pipeline: Record<string, any>[]): Promise<QueryResult> {
    try {
      const matches: Record<string, any>[] = [];
      const after: [string, any][] = [];
      let group: Record<string, any> | null = null;
      for (const stage of pipeline) {
        const keys = Object.keys(stage ?? {});
        if (keys.length !== 1) throw new Error("Each pipeline stage must have exactly one operator");
        const [op] = keys;
        if (op === "$match" && !group) matches.push(stage.$match);
        else if (op === "$group" && !group) group = stage.$group;
        else if (group && ["$sort", "$skip", "$limit"].includes(op)) after.push([op, stage[op]]);
        else throw new Error(`Pipeline stage "${op}" is not supported here for Supabase. Use $match, then $group, then $sort, $skip or $limit.`);
      }
      if (!group) throw new Error("Supabase aggregation needs a $group stage. Use query_documents to list records.");

      const { _id, ...totals } = group;
      const selects = _id === null || _id === undefined ? [] : [`_id:${fieldRef(_id)}`];
      for (const [alias, spec] of Object.entries(totals) as [string, any][]) {
        const [op, ...rest] = Object.keys(spec ?? {});
        const name = column(alias);
        if (rest.length === 0 && (op === "$count" || (op === "$sum" && spec.$sum === 1))) selects.push(`${name}:count()`);
        else if (rest.length === 0 && ["$sum", "$avg", "$min", "$max"].includes(op)) selects.push(`${name}:${fieldRef(spec[op])}.${op.slice(1)}()`);
        else throw new Error(`Total ${JSON.stringify(spec)} is not supported`);
      }

      let query: any = this.getClient().from(collection).select(selects.join(","));
      for (const match of matches) query = applyFilter(query, match);
      const { data, error } = await query;
      if (error) return { success: false, error: error.message };

      let rows: any[] = data || [];
      for (const [op, body] of after) {
        if (op === "$skip") rows = rows.slice(Number(body));
        else if (op === "$limit") rows = rows.slice(0, Number(body));
        else {
          rows = [...rows].sort((a, b) => {
            for (const [key, dir] of Object.entries(body)) {
              if (a[key] === b[key]) continue;
              return (a[key] > b[key] ? 1 : -1) * (Number(dir) < 0 ? -1 : 1);
            }
            return 0;
          });
        }
      }
      return { success: true, data: rows, count: rows.length };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async count(collection: string, filter: Record<string, any>): Promise<number> {
    const { count, error } = await applyFilter(
      this.getClient().from(collection).select("*", { count: "exact", head: true }),
      filter
    );
    if (error) throw new Error(error.message || "Count failed");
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

  /** The id of one row that matches the filter. */
  private async findId(collection: string, filter: Record<string, any>): Promise<any> {
    const { data, error } = await applyFilter(this.getClient().from(collection).select("id"), filter).limit(1).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error("Record not found");
    return data.id;
  }

  // Both writes repeat the filter next to the id, so a row that has changed since
  // the lookup and no longer matches is left alone.

  async updateOne(collection: string, filter: Record<string, any>, update: Record<string, any>): Promise<MutationResult> {
    try {
      const id = await this.findId(collection, filter);
      const { data, error } = await applyFilter(this.getClient().from(collection).update(update).eq("id", id), filter).select("id");
      if (error) return { success: false, error: error.message };
      return { success: true, modifiedCount: data?.length ?? 0 };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async deleteOne(collection: string, filter: Record<string, any>): Promise<MutationResult> {
    try {
      const id = await this.findId(collection, filter);
      const { data, error } = await applyFilter(this.getClient().from(collection).delete().eq("id", id), filter).select("id");
      if (error) return { success: false, error: error.message };
      return { success: true, deletedCount: data?.length ?? 0 };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }
}
