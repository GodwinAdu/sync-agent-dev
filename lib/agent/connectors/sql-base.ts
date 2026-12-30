import type { DBConnector, CollectionSchema, QueryResult, MutationResult } from "./interface";
import { SqlStatement, type SqlDialect } from "./sql-builder";

export interface SqlResult {
  rows: any[];
  affected: number;
  insertedId?: string;
}

/** What the PostgreSQL, MySQL, SQLite and SQL Server connectors share. */
export abstract class SqlConnector implements DBConnector {
  readonly kind = "sql" as const;

  protected abstract readonly dialect: SqlDialect;
  protected abstract readonly randomFn: string;
  protected abstract run(sql: string, values: any[]): Promise<SqlResult>;
  /** An UPDATE that touches one matching row at most. */
  protected abstract updateOneSql(s: SqlStatement, table: string, set: string, where: () => string): string;
  protected abstract deleteOneSql(table: string, where: string): string;

  abstract connect(): Promise<void>;
  abstract disconnect(): Promise<void>;
  abstract discoverSchema(): Promise<CollectionSchema[]>;

  protected statement(): SqlStatement {
    return new SqlStatement(this.dialect);
  }

  private async read(build: (s: SqlStatement) => string): Promise<QueryResult> {
    try {
      const s = this.statement();
      const sql = build(s);
      const { rows } = await this.run(sql, s.values);
      return { success: true, data: rows, count: rows.length };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  query(
    collection: string,
    filter: Record<string, any>,
    options?: { limit?: number; sort?: Record<string, 1 | -1>; skip?: number }
  ): Promise<QueryResult> {
    return this.read((s) => {
      const where = s.where(filter);
      const order = s.orderBy(options?.sort);
      return `SELECT * FROM ${s.name(collection)} ${where} ${order} ${s.page(options?.limit ?? 50, options?.skip, Boolean(order))}`;
    });
  }

  aggregate(collection: string, pipeline: Record<string, any>[]): Promise<QueryResult> {
    return this.read((s) => s.pipeline(collection, pipeline));
  }

  async count(collection: string, filter: Record<string, any>): Promise<number> {
    const s = this.statement();
    const { rows } = await this.run(
      `SELECT ${this.dialect.count} AS total FROM ${s.name(collection)} ${s.where(filter)}`,
      s.values
    );
    return Number(rows[0]?.total ?? 0);
  }

  protected insertSql(table: string, columns: string, values: string): string {
    return `INSERT INTO ${table} (${columns}) VALUES (${values})`;
  }

  async insertOne(collection: string, document: Record<string, any>): Promise<MutationResult> {
    try {
      const s = this.statement();
      const keys = Object.keys(document);
      if (keys.length === 0) return { success: false, error: "The new record has no fields" };
      const columns = keys.map((k) => s.name(k)).join(", ");
      const values = keys.map((k) => s.value(document[k])).join(", ");
      const result = await this.run(this.insertSql(s.name(collection), columns, values), s.values);
      return { success: true, insertedId: result.insertedId };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async updateOne(collection: string, filter: Record<string, any>, update: Record<string, any>): Promise<MutationResult> {
    try {
      const s = this.statement();
      const keys = Object.keys(update);
      if (keys.length === 0) return { success: false, error: "Nothing to update" };
      const set = keys.map((k) => `${s.name(k)} = ${s.value(update[k])}`).join(", ");
      const sql = this.updateOneSql(s, s.name(collection), set, () => s.where(filter));
      return { success: true, modifiedCount: (await this.run(sql, s.values)).affected };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async deleteOne(collection: string, filter: Record<string, any>): Promise<MutationResult> {
    try {
      const s = this.statement();
      const sql = this.deleteOneSql(s.name(collection), s.where(filter));
      return { success: true, deletedCount: (await this.run(sql, s.values)).affected };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async bulkDelete(collection: string, filter: Record<string, any>): Promise<{ deletedCount: number }> {
    const s = this.statement();
    const sql = `DELETE FROM ${s.name(collection)} ${s.where(filter)}`;
    return { deletedCount: (await this.run(sql, s.values)).affected };
  }

  async getDistinct(collection: string, field: string, filter: Record<string, any> = {}): Promise<any[]> {
    const s = this.statement();
    const sql = `SELECT DISTINCT ${s.name(field)} AS value FROM ${s.name(collection)} ${s.where(filter)} ${s.page(200, 0, false)}`;
    return (await this.run(sql, s.values)).rows.map((r) => r.value);
  }

  async getSamples(collection: string, size: number): Promise<any[]> {
    const s = this.statement();
    const sql = `SELECT * FROM ${s.name(collection)} ORDER BY ${this.randomFn} ${s.page(size, 0, true)}`;
    return (await this.run(sql, s.values)).rows;
  }

  async getFieldDistribution(collection: string, field: string): Promise<{ value: any; count: number }[]> {
    const result = await this.aggregate(collection, [
      { $group: { _id: `$${field}`, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 50 },
    ]);
    if (!result.success) throw new Error(result.error);
    return result.data!.map((r) => ({ value: r._id, count: Number(r.count) }));
  }

  findDuplicates(collection: string, fields: string[]): Promise<QueryResult> {
    return this.aggregate(collection, [
      { $group: { _id: Object.fromEntries(fields.map((f) => [f, `$${f}`])), count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 50 },
    ]);
  }
}

/** LIMIT/OFFSET for PostgreSQL, MySQL and SQLite. */
export function limitOffset(limit: number | undefined, skip: number): string {
  return `${limit === undefined ? "" : `LIMIT ${limit}`}${skip ? ` OFFSET ${skip}` : ""}`;
}
