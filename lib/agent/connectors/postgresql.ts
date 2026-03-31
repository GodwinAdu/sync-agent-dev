import { Pool } from "pg";
import type { DBConnector, CollectionSchema, QueryResult, MutationResult } from "./interface";

export class PostgreSQLConnector implements DBConnector {
  private pool: Pool;

  constructor(private connectionString: string) {
    this.pool = new Pool({ connectionString, max: 5, connectionTimeoutMillis: 10_000 });
  }

  async connect() {
    const client = await this.pool.connect();
    client.release();
  }

  async disconnect() {
    await this.pool.end();
  }

  async discoverSchema(): Promise<CollectionSchema[]> {
    const tablesResult = await this.pool.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);

    const schemas: CollectionSchema[] = [];

    for (const row of tablesResult.rows) {
      const table = row.table_name;

      const columnsResult = await this.pool.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = $1
        ORDER BY ordinal_position
      `, [table]);

      const countResult = await this.pool.query(`SELECT COUNT(*)::int AS count FROM "${table}"`);

      // Sample one row for example values
      const sampleResult = await this.pool.query(`SELECT * FROM "${table}" LIMIT 1`);
      const sample = sampleResult.rows[0] || {};

      schemas.push({
        name: table,
        documentCount: countResult.rows[0].count,
        fields: columnsResult.rows.map((col: any) => ({
          name: col.column_name,
          type: col.data_type,
          sample: sample[col.column_name] ?? null,
        })),
      });
    }

    return schemas;
  }

  private buildWhere(filter: Record<string, any>): { clause: string; values: any[] } {
    const conditions: string[] = [];
    const values: any[] = [];
    let i = 1;

    for (const [key, value] of Object.entries(filter)) {
      if (typeof value === "object" && value !== null) {
        // Handle operators: { $gt: 5 } → column > 5
        for (const [op, val] of Object.entries(value)) {
          const sqlOp = op === "$gt" ? ">" : op === "$gte" ? ">=" : op === "$lt" ? "<" : op === "$lte" ? "<=" : op === "$ne" ? "!=" : "=";
          conditions.push(`"${key}" ${sqlOp} $${i++}`);
          values.push(val);
        }
      } else {
        conditions.push(`"${key}" = $${i++}`);
        values.push(value);
      }
    }

    return {
      clause: conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
      values,
    };
  }

  async query(collection: string, filter: Record<string, any>, options?: { limit?: number; sort?: Record<string, 1 | -1>; skip?: number }): Promise<QueryResult> {
    try {
      const { clause, values } = this.buildWhere(filter);
      const orderBy = options?.sort
        ? "ORDER BY " + Object.entries(options.sort).map(([k, v]) => `"${k}" ${v === 1 ? "ASC" : "DESC"}`).join(", ")
        : "";
      const limit = `LIMIT ${options?.limit ?? 50}`;
      const offset = options?.skip ? `OFFSET ${options.skip}` : "";

      const result = await this.pool.query(
        `SELECT * FROM "${collection}" ${clause} ${orderBy} ${limit} ${offset}`,
        values
      );
      return { success: true, data: result.rows, count: result.rowCount ?? 0 };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async aggregate(collection: string, pipeline: Record<string, any>[]): Promise<QueryResult> {
    // For SQL, we translate simple aggregation pipelines to SQL
    // This handles the most common case: GROUP BY with SUM/COUNT/AVG
    try {
      const stage = pipeline[0];
      if (stage?.$group) {
        const group = stage.$group;
        const groupBy = group._id && group._id !== null ? `"${group._id.replace("$", "")}"` : null;
        const selects: string[] = [];
        const aggs: string[] = [];

        if (groupBy) selects.push(`${groupBy} AS _id`);

        for (const [key, val] of Object.entries(group)) {
          if (key === "_id") continue;
          const op = val as Record<string, string>;
          if (op.$sum) aggs.push(`SUM("${op.$sum.replace("$", "")}") AS "${key}"`);
          else if (op.$avg) aggs.push(`AVG("${op.$avg.replace("$", "")}") AS "${key}"`);
          else if (op.$count) aggs.push(`COUNT(*) AS "${key}"`);
        }

        const sql = `SELECT ${[...selects, ...aggs].join(", ")} FROM "${collection}"${groupBy ? ` GROUP BY ${groupBy}` : ""}`;
        const result = await this.pool.query(sql);
        return { success: true, data: result.rows, count: result.rowCount ?? 0 };
      }

      return { success: false, error: "Complex aggregation pipelines are not supported for SQL. Use a raw query instead." };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async count(collection: string, filter: Record<string, any>): Promise<number> {
    const { clause, values } = this.buildWhere(filter);
    const result = await this.pool.query(`SELECT COUNT(*)::int AS count FROM "${collection}" ${clause}`, values);
    return result.rows[0].count;
  }

  async insertOne(collection: string, document: Record<string, any>): Promise<MutationResult> {
    try {
      const keys = Object.keys(document);
      const values = Object.values(document);
      const placeholders = keys.map((_, i) => `$${i + 1}`);

      const result = await this.pool.query(
        `INSERT INTO "${collection}" (${keys.map(k => `"${k}"`).join(", ")}) VALUES (${placeholders.join(", ")}) RETURNING *`,
        values
      );
      const row = result.rows[0];
      return { success: true, insertedId: row?.id?.toString() || row?._id?.toString() || "inserted" };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async updateOne(collection: string, filter: Record<string, any>, update: Record<string, any>): Promise<MutationResult> {
    try {
      const setClauses: string[] = [];
      const values: any[] = [];
      let i = 1;

      for (const [key, value] of Object.entries(update)) {
        setClauses.push(`"${key}" = $${i++}`);
        values.push(value);
      }

      const conditions: string[] = [];
      for (const [key, value] of Object.entries(filter)) {
        conditions.push(`"${key}" = $${i++}`);
        values.push(value);
      }

      const result = await this.pool.query(
        `UPDATE "${collection}" SET ${setClauses.join(", ")} WHERE ${conditions.join(" AND ")}`,
        values
      );
      return { success: true, modifiedCount: result.rowCount ?? 0 };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async deleteOne(collection: string, filter: Record<string, any>): Promise<MutationResult> {
    try {
      const { clause, values } = this.buildWhere(filter);
      // PostgreSQL doesn't support LIMIT in DELETE — use a subquery to delete one row
      const sql = clause
        ? `DELETE FROM "${collection}" WHERE ctid = (SELECT ctid FROM "${collection}" ${clause} LIMIT 1)`
        : `DELETE FROM "${collection}" WHERE ctid = (SELECT ctid FROM "${collection}" LIMIT 1)`;
      const result = await this.pool.query(sql, values);
      return { success: true, deletedCount: result.rowCount ?? 0 };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }
}
