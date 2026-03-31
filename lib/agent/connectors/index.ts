import type { DBConnector } from "./interface";
import { MongoDBConnector } from "./mongodb";
import { PostgreSQLConnector } from "./postgresql";
import { MySQLConnector } from "./mysql";

export function createConnector(dbType: string, connectionString: string): DBConnector {
  switch (dbType) {
    case "mongodb":
      return new MongoDBConnector(connectionString);
    case "postgresql":
      return new PostgreSQLConnector(connectionString);
    case "mysql":
      return new MySQLConnector(connectionString);
    default:
      throw new Error(`Unsupported database type: ${dbType}`);
  }
}

export type { DBConnector, CollectionSchema, QueryResult, MutationResult } from "./interface";
