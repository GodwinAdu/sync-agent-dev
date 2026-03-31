import mysql from "mysql2/promise";
import type { DBConnector, CollectionSchema, QueryResult, MutationResult } from "./interface";

export class MySQLConnector implements DBConnector {
  private pool: mysql.Pool | null = null;

  constructor(private connectionString: string) {}

  async connect() {
    this.pool = mysql.createPool({ uri: this.connectionString, connectionLimit: 5, connectTimeout: 10_000 });
    const conn = await this.pool.getConnection();
    conn.release();
  }

  async disconnect() {
    await this.pool?.end();
  }

  private getPool(): mysql.Pool {
    if (!this.pool) throw new Error("Not connected");
    return this.pool;
  }

  async discoverSchema(): Promise<CollectionSchema[]> {
    const pool = this.getPool();
    const [tables] = await pool.query("SHOW TABLES") as any[];
    const schemas: CollectionSchema[] = [];

    if (!tables || tables.length === 0) return schemas;

    const tableKey = Object.keys(tables[0])[0]; // "Tables_in_dbname"

    for (const row of tables) {
      const table = row[tableKey];
      const [columns] = await pool.query(`DESCRIBE \`${table}\``) as any[];
      const [countResult] = await pool.query(`SELECT COUNT(*) AS count FROM \`${table}\``) as any[];
      const [sampleRows] = await pool.query(`SELECT * FROM \`${table}\` LIMIT 1`) as any[];
      const sample = sampleRows[0] || {};

      schemas.push({
        name: table,
        documentCount: countResult[0].count,
        fields: columns.map((col: any) => ({
          name: col.Field,
          type: col.Type,
          sample: sample[col.Field] ?? null,
        })),
      });
    }

    return schemas;
  }

  private buildWhere(filter: Record<string, any>): { clause: string; values: any[] } {
    const conditions: string[] = [];
    const values: any[] = [];

    for (const [key, value] of Object.entries(filter)) {
      if (typeof value === "object" && value !== null) {
        for (const [op, val] of Object.entries(value)) {
          const sqlOp = op === "$gt" ? ">" : op === "$gte" ? ">=" : op === "$lt" ? "<" : op === "$lte" ? "<=" : op === "$ne" ? "!=" : "=";
          conditions.push(`\`${key}\` ${sqlOp} ?`);
          values.push(val);
        }
      } else {
        conditions.push(`\`${key}\` = ?`);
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
        ? "ORDER BY " + Object.entries(options.sort).map(([k, v]) => `\`${k}\` ${v === 1 ? "ASC" : "DESC"}`).join(", ")
        : "";
      const limit = `LIMIT ${options?.limit ?? 50}`;
      const offset = options?.skip ? `OFFSET ${options.skip}` : "";

      const [rows] = await this.getPool().query(
        `SELECT * FROM \`${collection}\` ${clause} ${orderBy} ${limit} ${offset}`,
        values
      ) as any[];
      return { success: true, data: rows, count: rows.length };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async aggregate(collection: string, pipeline: Record<string, any>[]): Promise<QueryResult> {
    try {
      const stage = pipeline[0];
      if (stage?.$group) {
        const group = stage.$group;
        const groupBy = group._id && group._id !== null ? `\`${group._id.replace("$", "")}\`` : null;
        const selects: string[] = [];
        const aggs: string[] = [];

        if (groupBy) selects.push(`${groupBy} AS _id`);

        for (const [key, val] of Object.entries(group)) {
          if (key === "_id") continue;
          const op = val as Record<string, string>;
          if (op.$sum) aggs.push(`SUM(\`${op.$sum.replace("$", "")}\`) AS \`${key}\``);
          else if (op.$avg) aggs.push(`AVG(\`${op.$avg.replace("$", "")}\`) AS \`${key}\``);
          else if (op.$count) aggs.push(`COUNT(*) AS \`${key}\``);
        }

        const sql = `SELECT ${[...selects, ...aggs].join(", ")} FROM \`${collection}\`${groupBy ? ` GROUP BY ${groupBy}` : ""}`;
        const [rows] = await this.getPool().query(sql) as any[];
        return { success: true, data: rows, count: rows.length };
      }

      return { success: false, error: "Complex aggregation pipelines are not supported for MySQL. Use a raw query instead." };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async count(collection: string, filter: Record<string, any>): Promise<number> {
    const { clause, values } = this.buildWhere(filter);
    const [rows] = await this.getPool().query(`SELECT COUNT(*) AS count FROM \`${collection}\` ${clause}`, values) as any[];
    return rows[0].count;
  }

  async insertOne(collection: string, document: Record<string, any>): Promise<MutationResult> {
    try {
      const keys = Object.keys(document);
      const values = Object.values(document);
      const placeholders = keys.map(() => "?");

      const [result] = await this.getPool().query(
        `INSERT INTO \`${collection}\` (${keys.map(k => `\`${k}\``).join(", ")}) VALUES (${placeholders.join(", ")})`,
        values
      ) as any[];
      return { success: true, insertedId: result.insertId?.toString() };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async updateOne(collection: string, filter: Record<string, any>, update: Record<string, any>): Promise<MutationResult> {
    try {
      const setClauses: string[] = [];
      const values: any[] = [];

      for (const [key, value] of Object.entries(update)) {
        setClauses.push(`\`${key}\` = ?`);
        values.push(value);
      }

      for (const value of Object.values(filter)) {
        values.push(value);
      }

      const conditions = Object.keys(filter).map(k => `\`${k}\` = ?`);

      const [result] = await this.getPool().query(
        `UPDATE \`${collection}\` SET ${setClauses.join(", ")} WHERE ${conditions.join(" AND ")} LIMIT 1`,
        values
      ) as any[];
      return { success: true, modifiedCount: result.affectedRows };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async deleteOne(collection: string, filter: Record<string, any>): Promise<MutationResult> {
    try {
      const { clause, values } = this.buildWhere(filter);
      const [result] = await this.getPool().query(`DELETE FROM \`${collection}\` ${clause} LIMIT 1`, values) as any[];
      return { success: true, deletedCount: result.affectedRows };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }
}
