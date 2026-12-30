import mysql from "mysql2/promise";
import type { CollectionSchema, QueryResult, IndexInfo } from "./interface";
import { SqlConnector, limitOffset, type SqlResult } from "./sql-base";
import { quoteWith, type SqlDialect, type SqlStatement } from "./sql-builder";

const quote = quoteWith("`", "`");

export class MySQLConnector extends SqlConnector {
  private pool: mysql.Pool | null = null;

  protected readonly dialect: SqlDialect = { quote, param: () => "?", page: limitOffset, count: "COUNT(*)" };
  protected readonly randomFn = "RAND()";

  constructor(private connectionString: string) {
    super();
  }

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
      const [columns] = await pool.query(`DESCRIBE ${quote(table)}`) as any[];
      const [countResult] = await pool.query(`SELECT COUNT(*) AS count FROM ${quote(table)}`) as any[];
      const [sampleRows] = await pool.query(`SELECT * FROM ${quote(table)} LIMIT 1`) as any[];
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

  protected async run(sql: string, values: any[]): Promise<SqlResult> {
    const [result] = await this.getPool().query(sql, values) as any[];
    if (Array.isArray(result)) return { rows: result, affected: 0 };
    return { rows: [], affected: result.affectedRows ?? 0, insertedId: result.insertId ? String(result.insertId) : undefined };
  }

  protected updateOneSql(_s: SqlStatement, table: string, set: string, where: () => string): string {
    return `UPDATE ${table} SET ${set} ${where()} LIMIT 1`;
  }

  protected deleteOneSql(table: string, where: string): string {
    return `DELETE FROM ${table} ${where} LIMIT 1`;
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
    const [rows] = await this.getPool().query(`SHOW INDEX FROM ${quote(collection)}`) as any[];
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
      const cols = Object.keys(keys).map(k => quote(k)).join(", ");
      const name = options?.name || `idx_${collection}_${Object.keys(keys).join("_")}`;
      const unique = options?.unique ? "UNIQUE " : "";
      await this.getPool().query(`CREATE ${unique}INDEX ${quote(name)} ON ${quote(collection)} (${cols})`);
      return { success: true, name };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async dropIndex(collection: string, indexName: string): Promise<{ success: boolean; error?: string }> {
    try {
      await this.getPool().query(`DROP INDEX ${quote(indexName)} ON ${quote(collection)}`);
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async getCollectionStats(collection: string): Promise<any> {
    const [countRows] = await this.getPool().query(`SELECT COUNT(*) AS count FROM ${quote(collection)}`) as any[];
    const [indexRows] = await this.getPool().query(`SHOW INDEX FROM ${quote(collection)}`) as any[];
    return { count: countRows[0].count, indexCount: indexRows.length, indexes: indexRows };
  }
}
