import type { DBConnector } from "./interface";
import { MongoDBConnector } from "./mongodb";
import { PostgreSQLConnector } from "./postgresql";
import { MySQLConnector } from "./mysql";
import { SQLiteConnector } from "./sqlite";
import { MSSQLConnector } from "./mssql";
import { SupabaseConnector } from "./supabase";

export function createConnector(dbType: string, connectionString: string): DBConnector {
  switch (dbType) {
    case "mongodb":    return new MongoDBConnector(connectionString);
    case "postgresql": return new PostgreSQLConnector(connectionString);
    case "mysql":      return new MySQLConnector(connectionString);
    case "sqlite":     return new SQLiteConnector(connectionString);
    case "mssql":      return new MSSQLConnector(connectionString);
    case "supabase":   return new SupabaseConnector(connectionString);
    default:
      throw new Error(`Unsupported database type: ${dbType}`);
  }
}

export type { DBConnector, CollectionSchema, QueryResult, MutationResult, IndexInfo } from "./interface";
