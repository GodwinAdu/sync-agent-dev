import sql from "mssql";
import type { CollectionSchema } from "./interface";
import { SqlConnector, type SqlResult } from "./sql-base";
import { quoteWith, type SqlDialect, type SqlStatement } from "./sql-builder";

const quote = quoteWith("[", "]");

export class MSSQLConnector extends SqlConnector {
  private pool: sql.ConnectionPool | null = null;

  protected readonly dialect: SqlDialect = {
    quote,
    param: (n) => `@p${n}`,
    // OFFSET is only valid after an ORDER BY
    page: (limit, skip, ordered) =>
      `${ordered ? "" : "ORDER BY (SELECT NULL) "}OFFSET ${skip} ROWS${limit === undefined ? "" : ` FETCH NEXT ${Math.max(limit, 1)} ROWS ONLY`}`,
    count: "COUNT(*)",
  };
  protected readonly randomFn = "NEWID()";

  constructor(private connectionString: string) {
    super();
  }

  async connect() {
    // Not sql.connect(): that returns one pool for the whole process, so a second
    // project would be handed the first project's database.
    this.pool = await new sql.ConnectionPool(this.connectionString).connect();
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

      const columnsResult = await pool.request().input("table", table).query(`
        SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = 'dbo' AND TABLE_NAME = @table
        ORDER BY ORDINAL_POSITION
      `);

      const countResult = await pool.request().query(`SELECT COUNT(*) AS count FROM ${quote(table)}`);
      const sampleResult = await pool.request().query(`SELECT TOP 1 * FROM ${quote(table)}`);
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

  protected async run(text: string, values: any[]): Promise<SqlResult> {
    const request = this.getPool().request();
    values.forEach((value, i) => request.input(`p${i + 1}`, value));
    const result = await request.query(text);
    const rows = result.recordset ?? [];
    const id = rows[0]?.id ?? rows[0]?.Id ?? rows[0]?.ID;
    return { rows, affected: result.rowsAffected[0] ?? 0, insertedId: id === undefined ? undefined : String(id) };
  }

  protected insertSql(table: string, columns: string, values: string): string {
    return `INSERT INTO ${table} (${columns}) OUTPUT INSERTED.* VALUES (${values})`;
  }

  protected updateOneSql(_s: SqlStatement, table: string, set: string, where: () => string): string {
    return `UPDATE TOP(1) ${table} SET ${set} ${where()}`;
  }

  protected deleteOneSql(table: string, where: string): string {
    return `DELETE TOP(1) FROM ${table} ${where}`;
  }
}
