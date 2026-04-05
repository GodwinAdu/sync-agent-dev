import Database from "better-sqlite3";
import type { DBConnector, CollectionSchema, QueryResult, MutationResult } from "./interface";

export class SQLiteConnector implements DBConnector {
  private db: Database.Database | null = null;

  constructor(private connectionString: string) {}

  async connect() {
    // connectionString is a file path: /path/to/db.sqlite or file:./db.sqlite
    const filePath = this.connectionString
      .replace(/^sqlite:\/\/\//, "/")
      .replace(/^file:/, "");
    this.db = new Database(filePath, { readonly: false, fileMustExist: false });
    // Enable WAL mode for better concurrent read performance
    this.db.pragma("journal_mode = WAL");
  }

  async disconnect() {
    this.db?.close();
    this.db = null;
  }

  private getDb(): Database.Database {
    if (!this.db) throw new Error("Not connected");
    return this.db;
  }

  async discoverSchema(): Promise<CollectionSchema[]> {
    const db = this.getDb();
    const tables = db.prepare(
      `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name`
    ).all() as { name: string }[];

    const schemas: CollectionSchema[] = [];

    for (const { name } of tables) {
      const columns = db.prepare(`PRAGMA table_info("${name}")`).all() as any[];
      const countRow = db.prepare(`SELECT COUNT(*) as count FROM "${name}"`).get() as any;
      const sample = db.prepare(`SELECT * FROM "${name}" LIMIT 1`).get() as any || {};

      schemas.push({
        name,
        documentCount: countRow?.count || 0,
        fields: columns.map(col => ({
          name: col.name,
          type: col.type || "TEXT",
          sample: sample[col.name] ?? null,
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
          conditions.push(`"${key}" ${sqlOp} ?`);
          values.push(val);
        }
      } else {
        conditions.push(`"${key}" = ?`);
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
      const db = this.getDb();
      const { clause, values } = this.buildWhere(filter);
      const orderBy = options?.sort
        ? "ORDER BY " + Object.entries(options.sort).map(([k, v]) => `"${k}" ${v === 1 ? "ASC" : "DESC"}`).join(", ")
        : "";
      const limit = `LIMIT ${options?.limit ?? 50}`;
      const offset = options?.skip ? `OFFSET ${options.skip}` : "";

      const rows = db.prepare(`SELECT * FROM "${collection}" ${clause} ${orderBy} ${limit} ${offset}`).all(...values);
      return { success: true, data: rows as any[], count: rows.length };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async aggregate(collection: string, pipeline: Record<string, any>[]): Promise<QueryResult> {
    try {
      const db = this.getDb();
      let matchFilter: Record<string, any> = {};
      let groupStage: Record<string, any> | null = null;

      for (const stage of pipeline) {
        if (stage.$match) matchFilter = { ...matchFilter, ...stage.$match };
        if (stage.$group) groupStage = stage.$group;
      }

      if (groupStage) {
        const group = groupStage;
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

        const { clause, values } = this.buildWhere(matchFilter);
        const sql = `SELECT ${[...selects, ...aggs].join(", ")} FROM "${collection}" ${clause}${groupBy ? ` GROUP BY ${groupBy}` : ""}`;
        const rows = db.prepare(sql).all(...values);
        return { success: true, data: rows as any[], count: rows.length };
      }

      return { success: false, error: "Complex aggregation not supported for SQLite. Use a simpler query." };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async count(collection: string, filter: Record<string, any>): Promise<number> {
    const db = this.getDb();
    const { clause, values } = this.buildWhere(filter);
    const row = db.prepare(`SELECT COUNT(*) as count FROM "${collection}" ${clause}`).get(...values) as any;
    return row?.count || 0;
  }

  async insertOne(collection: string, document: Record<string, any>): Promise<MutationResult> {
    try {
      const db = this.getDb();
      const keys = Object.keys(document);
      const values = Object.values(document);
      const placeholders = keys.map(() => "?");
      const result = db.prepare(
        `INSERT INTO "${collection}" (${keys.map(k => `"${k}"`).join(", ")}) VALUES (${placeholders.join(", ")})`
      ).run(...values);
      return { success: true, insertedId: String(result.lastInsertRowid) };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async updateOne(collection: string, filter: Record<string, any>, update: Record<string, any>): Promise<MutationResult> {
    try {
      const db = this.getDb();
      const setClauses = Object.keys(update).map(k => `"${k}" = ?`);
      const setValues = Object.values(update);
      const { clause, values: whereValues } = this.buildWhere(filter);

      const result = db.prepare(
        `UPDATE "${collection}" SET ${setClauses.join(", ")} ${clause} LIMIT 1`
      ).run(...setValues, ...whereValues);
      return { success: true, modifiedCount: result.changes };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async deleteOne(collection: string, filter: Record<string, any>): Promise<MutationResult> {
    try {
      const db = this.getDb();
      const { clause, values } = this.buildWhere(filter);
      const result = db.prepare(`DELETE FROM "${collection}" ${clause} LIMIT 1`).run(...values);
      return { success: true, deletedCount: result.changes };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }
}
