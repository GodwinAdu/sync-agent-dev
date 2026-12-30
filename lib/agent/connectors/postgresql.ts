import { Pool } from "pg";
import type { CollectionSchema, QueryResult, IndexInfo } from "./interface";
import { SqlConnector, limitOffset, type SqlResult } from "./sql-base";
import { quoteWith, type SqlDialect, type SqlStatement } from "./sql-builder";

const quote = quoteWith('"', '"');

export class PostgreSQLConnector extends SqlConnector {
  private pool: Pool;

  protected readonly dialect: SqlDialect = { quote, param: (n) => `$${n}`, page: limitOffset, count: "COUNT(*)::int" };
  protected readonly randomFn = "RANDOM()";

  constructor(connectionString: string) {
    super();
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

      const countResult = await this.pool.query(`SELECT COUNT(*)::int AS count FROM ${quote(table)}`);

      // Sample one row for example values
      const sampleResult = await this.pool.query(`SELECT * FROM ${quote(table)} LIMIT 1`);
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

  protected async run(sql: string, values: any[]): Promise<SqlResult> {
    const result = await this.pool.query(sql, values);
    const id = result.command === "INSERT" ? result.rows[0]?.id : undefined;
    return { rows: result.rows, affected: result.rowCount ?? 0, insertedId: id === undefined ? undefined : String(id) };
  }

  protected insertSql(table: string, columns: string, values: string): string {
    return `INSERT INTO ${table} (${columns}) VALUES (${values}) RETURNING *`;
  }

  // Row ids repeat across the partitions of a table, hence tableoid
  protected updateOneSql(_s: SqlStatement, table: string, set: string, where: () => string): string {
    return `UPDATE ${table} SET ${set} WHERE (tableoid, ctid) = (SELECT tableoid, ctid FROM ${table} ${where()} LIMIT 1)`;
  }

  protected deleteOneSql(table: string, where: string): string {
    return `DELETE FROM ${table} WHERE (tableoid, ctid) = (SELECT tableoid, ctid FROM ${table} ${where} LIMIT 1)`;
  }

  async rawQuery(query: string, params?: any[]): Promise<QueryResult> {
    try {
      const result = await this.pool.query(query, params);
      return { success: true, data: result.rows, count: result.rowCount ?? 0 };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async listIndexes(collection: string): Promise<IndexInfo[]> {
    const result = await this.pool.query(
      `SELECT indexname, indexdef FROM pg_indexes WHERE tablename = $1`, [collection]
    );
    return result.rows.map((r: any) => ({ name: r.indexname, keys: { definition: r.indexdef }, unique: r.indexdef?.includes("UNIQUE") }));
  }

  async createIndex(collection: string, keys: Record<string, any>, options?: { unique?: boolean; name?: string }): Promise<{ success: boolean; name?: string; error?: string }> {
    try {
      const cols = Object.keys(keys).map(k => quote(k)).join(", ");
      const name = options?.name || `idx_${collection}_${Object.keys(keys).join("_")}`;
      const unique = options?.unique ? "UNIQUE " : "";
      await this.pool.query(`CREATE ${unique}INDEX IF NOT EXISTS ${quote(name)} ON ${quote(collection)} (${cols})`);
      return { success: true, name };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async dropIndex(_collection: string, indexName: string): Promise<{ success: boolean; error?: string }> {
    try {
      await this.pool.query(`DROP INDEX IF EXISTS ${quote(indexName)}`);
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async getCollectionStats(collection: string): Promise<any> {
    const countRes = await this.pool.query(`SELECT COUNT(*)::int AS count FROM ${quote(collection)}`);
    const indexRes = await this.pool.query(`SELECT indexname FROM pg_indexes WHERE tablename = $1`, [collection]);
    return { count: countRes.rows[0].count, indexCount: indexRes.rowCount, indexes: indexRes.rows };
  }
}
