import mysql from "mysql2/promise";
import type { DBConnector, CollectionSchema, QueryResult, MutationResult, IndexInfo } from "./interface";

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
      let matchFilter: Record<string, any> = {};
      let groupStage: Record<string, any> | null = null;

      for (const stage of pipeline) {
        if (stage.$match) matchFilter = { ...matchFilter, ...stage.$match };
        if (stage.$group) groupStage = stage.$group;
      }

      if (groupStage) {
        const group = groupStage;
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

        const { clause, values } = this.buildWhere(matchFilter);
        const sql = `SELECT ${[...selects, ...aggs].join(", ")} FROM \`${collection}\` ${clause}${groupBy ? ` GROUP BY ${groupBy}` : ""}`;
        const [rows] = await this.getPool().query(sql, values) as any[];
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

  // Power operations

  async bulkDelete(collection: string, filter: Record<string, any>): Promise<{ deletedCount: number }> {
    const { clause, values } = this.buildWhere(filter);
    const [result] = await this.getPool().query(`DELETE FROM \`${collection}\` ${clause}`, values) as any[];
    return { deletedCount: result.affectedRows };
  }

  async rawQuery(query: string, params?: any[]): Promise<QueryResult> {
    try {
      const [rows] = await this.getPool().query(query, params) as any[];
      return { success: true, data: Array.isArray(rows) ? rows : [rows], count: Array.isArray(rows) ? rows.length : 1 };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async listIndexes(collection: string): Promise<IndexInfo[]> {
    const [rows] = await this.getPool().query(`SHOW INDEX FROM \`${collection}\``) as any[];
    const indexMap = new Map<string, IndexInfo>();
    for (const r of rows) {
      if (!indexMap.has(r.Key_name)) {
        indexMap.set(r.Key_name, { name: r.Key_name, keys: {}, unique: !r.Non_unique });
      }
      indexMap.get(r.Key_name)!.keys[r.Column_name] = r.Collation === "A" ? 1 : -1;
    }
    return Array.from(indexMap.values());
  }

  async createIndex(collection: string, keys: Record<string, any>, options?: { unique?: boolean; name?: string }): Promise<{ success: boolean; name?: string; error?: string }> {
    try {
      const cols = Object.keys(keys).map(k => `\`${k}\``).join(", ");
      const name = options?.name || `idx_${collection}_${Object.keys(keys).join("_")}`;
      const unique = options?.unique ? "UNIQUE " : "";
      await this.getPool().query(`CREATE ${unique}INDEX \`${name}\` ON \`${collection}\` (${cols})`);
      return { success: true, name };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async dropIndex(collection: string, indexName: string): Promise<{ success: boolean; error?: string }> {
    try {
      await this.getPool().query(`DROP INDEX \`${indexName}\` ON \`${collection}\``);
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async getDistinct(collection: string, field: string, filter?: Record<string, any>): Promise<any[]> {
    const { clause, values } = this.buildWhere(filter || {});
    const [rows] = await this.getPool().query(`SELECT DISTINCT \`${field}\` FROM \`${collection}\` ${clause} LIMIT 200`, values) as any[];
    return rows.map((r: any) => r[field]);
  }

  async getSamples(collection: string, size: number): Promise<any[]> {
    const [rows] = await this.getPool().query(`SELECT * FROM \`${collection}\` ORDER BY RAND() LIMIT ?`, [size]) as any[];
    return rows;
  }

  async getCollectionStats(collection: string): Promise<any> {
    const [countRows] = await this.getPool().query(`SELECT COUNT(*) AS count FROM \`${collection}\``) as any[];
    const [indexRows] = await this.getPool().query(`SHOW INDEX FROM \`${collection}\``) as any[];
    return { count: countRows[0].count, indexCount: indexRows.length, indexes: indexRows };
  }

  async getFieldDistribution(collection: string, field: string): Promise<{ value: any; count: number }[]> {
    const [rows] = await this.getPool().query(
      `SELECT \`${field}\` AS value, COUNT(*) AS count FROM \`${collection}\` GROUP BY \`${field}\` ORDER BY count DESC LIMIT 50`
    ) as any[];
    return rows;
  }

  async findDuplicates(collection: string, fields: string[]): Promise<QueryResult> {
    try {
      const cols = fields.map(f => `\`${f}\``).join(", ");
      const [rows] = await this.getPool().query(
        `SELECT ${cols}, COUNT(*) AS count FROM \`${collection}\` GROUP BY ${cols} HAVING COUNT(*) > 1 ORDER BY count DESC LIMIT 50`
      ) as any[];
      return { success: true, data: rows, count: rows.length };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }
}
