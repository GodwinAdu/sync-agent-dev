import Database from "better-sqlite3";
import type { CollectionSchema } from "./interface";
import { SqlConnector, limitOffset, type SqlResult } from "./sql-base";
import { quoteWith, type SqlDialect, type SqlStatement } from "./sql-builder";

// Backticks, not double quotes: SQLite reads "no_such_column" as a text value,
// so a misspelt column in a filter would quietly compare two constants.
const quote = quoteWith("`", "`");

export class SQLiteConnector extends SqlConnector {
  private db: Database.Database | null = null;

  protected readonly dialect: SqlDialect = { quote, param: () => "?", page: limitOffset, count: "COUNT(*)" };
  protected readonly randomFn = "RANDOM()";

  constructor(private connectionString: string) {
    super();
  }

  async connect() {
    // connectionString is a file path: /path/to/db.sqlite or file:./db.sqlite
    const filePath = this.connectionString
      .replace(/^sqlite:\/\/\//, "/")
      .replace(/^file:/, "");
    this.db = new Database(filePath, { readonly: false, fileMustExist: true });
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
      const columns = db.prepare(`PRAGMA table_info(${quote(name)})`).all() as any[];
      const countRow = db.prepare(`SELECT COUNT(*) as count FROM ${quote(name)}`).get() as any;
      const sample = db.prepare(`SELECT * FROM ${quote(name)} LIMIT 1`).get() as any || {};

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

  protected async run(sql: string, values: any[]): Promise<SqlResult> {
    const statement = this.getDb().prepare(sql);
    // SQLite has no booleans or dates of its own
    const bound = values.map((v) => (typeof v === "boolean" ? Number(v) : v instanceof Date ? v.toISOString() : v));
    if (statement.reader) {
      const rows = statement.all(...bound);
      return { rows, affected: 0 };
    }
    const info = statement.run(...bound);
    return { rows: [], affected: info.changes, insertedId: String(info.lastInsertRowid) };
  }

  protected updateOneSql(_s: SqlStatement, table: string, set: string, where: () => string): string {
    return `UPDATE ${table} SET ${set} WHERE rowid IN (SELECT rowid FROM ${table} ${where()} LIMIT 1)`;
  }

  protected deleteOneSql(table: string, where: string): string {
    return `DELETE FROM ${table} WHERE rowid IN (SELECT rowid FROM ${table} ${where} LIMIT 1)`;
  }
}
