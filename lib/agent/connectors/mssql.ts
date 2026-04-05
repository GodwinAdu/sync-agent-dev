import sql from "mssql";
import type { DBConnector, CollectionSchema, QueryResult, MutationResult } from "./interface";

export class MSSQLConnector implements DBConnector {
  private pool: sql.ConnectionPool | null = null;

  constructor(private connectionString: string) {}

  async connect() {
    this.pool = await sql.connect(this.connectionString);
  }

  async disconnect() {
    await this.pool?.close();
    this.pool = null;
  }

  private getPool(): sql.ConnectionPool {
    if (!this.pool) throw new Error("Not connected");
    return this.pool;
  }

  async discoverSchema(): Promise<CollectionSchema[]> {
    const pool = this.getPool();

    const tablesResult = await pool.request().query(`
      SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_TYPE = 'BASE TABLE' AND TABLE_SCHEMA = 'dbo'
      ORDER BY TABLE_NAME
    `);

    const schemas: CollectionSchema[] = [];

    for (const row of tablesResult.recordset) {
      const table = row.TABLE_NAME;

      const columnsResult = await pool.request().query(`
        SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = 'dbo' AND TABLE_NAME = '${table}'
        ORDER BY ORDINAL_POSITION
      `);

      const countResult = await pool.request().query(`SELECT COUNT(*) AS count FROM [${table}]`);
      const sampleResult = await pool.request().query(`SELECT TOP 1 * FROM [${table}]`);
      const sample = sampleResult.recordset[0] || {};

      schemas.push({
        name: table,
        documentCount: countResult.recordset[0]?.count || 0,
        fields: columnsResult.recordset.map((col: any) => ({
          name: col.COLUMN_NAME,
          type: col.DATA_TYPE,
          sample: sample[col.COLUMN_NAME] ?? null,
        })),
      });
    }

    return schemas;
  }

  private buildWhere(filter: Record<string, any>): { clause: string; request: sql.Request } {
    const conditions: string[] = [];
    const request = this.getPool().request();
    let i = 0;

    for (const [key, value] of Object.entries(filter)) {
      if (typeof value === "object" && value !== null) {
        for (const [op, val] of Object.entries(value)) {
          const sqlOp = op === "$gt" ? ">" : op === "$gte" ? ">=" : op === "$lt" ? "<" : op === "$lte" ? "<=" : op === "$ne" ? "!=" : "=";
          const param = `p${i++}`;
          conditions.push(`[${key}] ${sqlOp} @${param}`);
          request.input(param, val);
        }
      } else {
        const param = `p${i++}`;
        conditions.push(`[${key}] = @${param}`);
        request.input(param, value);
      }
    }

    return {
      clause: conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
      request,
    };
  }

  async query(collection: string, filter: Record<string, any>, options?: { limit?: number; sort?: Record<string, 1 | -1>; skip?: number }): Promise<QueryResult> {
    try {
      const { clause, request } = this.buildWhere(filter);
      const top = options?.limit ?? 50;
      const orderBy = options?.sort
        ? "ORDER BY " + Object.entries(options.sort).map(([k, v]) => `[${k}] ${v === 1 ? "ASC" : "DESC"}`).join(", ")
        : "ORDER BY (SELECT NULL)";
      const offset = options?.skip ? `OFFSET ${options.skip} ROWS FETCH NEXT ${top} ROWS ONLY` : `OFFSET 0 ROWS FETCH NEXT ${top} ROWS ONLY`;

      const result = await request.query(`SELECT * FROM [${collection}] ${clause} ${orderBy} ${offset}`);
      return { success: true, data: result.recordset, count: result.recordset.length };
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
        const groupBy = group._id && group._id !== null ? `[${group._id.replace("$", "")}]` : null;
        const selects: string[] = [];
        const aggs: string[] = [];

        if (groupBy) selects.push(`${groupBy} AS _id`);

        for (const [key, val] of Object.entries(group)) {
          if (key === "_id") continue;
          const op = val as Record<string, string>;
          if (op.$sum) aggs.push(`SUM([${op.$sum.replace("$", "")}]) AS [${key}]`);
          else if (op.$avg) aggs.push(`AVG([${op.$avg.replace("$", "")}]) AS [${key}]`);
          else if (op.$count) aggs.push(`COUNT(*) AS [${key}]`);
        }

        const { clause, request } = this.buildWhere(matchFilter);
        const sql_str = `SELECT ${[...selects, ...aggs].join(", ")} FROM [${collection}] ${clause}${groupBy ? ` GROUP BY ${groupBy}` : ""}`;
        const result = await request.query(sql_str);
        return { success: true, data: result.recordset, count: result.recordset.length };
      }

      return { success: false, error: "Complex aggregation not supported for SQL Server. Use a simpler query." };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async count(collection: string, filter: Record<string, any>): Promise<number> {
    const { clause, request } = this.buildWhere(filter);
    const result = await request.query(`SELECT COUNT(*) AS count FROM [${collection}] ${clause}`);
    return result.recordset[0]?.count || 0;
  }

  async insertOne(collection: string, document: Record<string, any>): Promise<MutationResult> {
    try {
      const pool = this.getPool();
      const request = pool.request();
      const keys = Object.keys(document);
      keys.forEach((k, i) => request.input(`v${i}`, document[k]));
      const cols = keys.map(k => `[${k}]`).join(", ");
      const vals = keys.map((_, i) => `@v${i}`).join(", ");
      const result = await request.query(`INSERT INTO [${collection}] (${cols}) OUTPUT INSERTED.* VALUES (${vals})`);
      const row = result.recordset[0];
      return { success: true, insertedId: String(row?.id || row?.Id || "inserted") };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async updateOne(collection: string, filter: Record<string, any>, update: Record<string, any>): Promise<MutationResult> {
    try {
      const { clause, request } = this.buildWhere(filter);
      const setClauses: string[] = [];
      Object.entries(update).forEach(([k, v], i) => {
        const param = `u${i}`;
        setClauses.push(`[${k}] = @${param}`);
        request.input(param, v);
      });
      // Use TOP 1 to update only one row
      const result = await request.query(`UPDATE TOP(1) [${collection}] SET ${setClauses.join(", ")} ${clause}`);
      return { success: true, modifiedCount: result.rowsAffected[0] };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async deleteOne(collection: string, filter: Record<string, any>): Promise<MutationResult> {
    try {
      const { clause, request } = this.buildWhere(filter);
      const result = await request.query(`DELETE TOP(1) FROM [${collection}] ${clause}`);
      return { success: true, deletedCount: result.rowsAffected[0] };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }
}
