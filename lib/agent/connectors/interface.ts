export interface CollectionSchema {
  name: string;
  fields: { name: string; type: string; sample?: any }[];
  documentCount: number;
}

export interface QueryResult {
  success: boolean;
  data?: any[];
  count?: number;
  error?: string;
}

export interface MutationResult {
  success: boolean;
  insertedId?: string;
  modifiedCount?: number;
  deletedCount?: number;
  error?: string;
}

export interface IndexInfo {
  name: string;
  keys: Record<string, any>;
  unique?: boolean;
}

export interface DBConnector {
  /** Which rules apply to filters and pipelines. */
  readonly kind?: "mongodb" | "sql" | "supabase";
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  discoverSchema(): Promise<CollectionSchema[]>;
  query(collection: string, filter: Record<string, any>, options?: { limit?: number; sort?: Record<string, 1 | -1>; skip?: number; projection?: Record<string, 0 | 1> }): Promise<QueryResult>;
  aggregate(collection: string, pipeline: Record<string, any>[]): Promise<QueryResult>;
  count(collection: string, filter: Record<string, any>): Promise<number>;
  insertOne(collection: string, document: Record<string, any>): Promise<MutationResult>;
  updateOne(collection: string, filter: Record<string, any>, update: Record<string, any>): Promise<MutationResult>;
  deleteOne(collection: string, filter: Record<string, any>): Promise<MutationResult>;

  // Advanced operations
  bulkInsert?(collection: string, documents: Record<string, any>[]): Promise<{ insertedCount: number }>;
  bulkUpdate?(collection: string, filter: Record<string, any>, update: Record<string, any>): Promise<{ matchedCount: number; modifiedCount: number }>;
  bulkDelete?(collection: string, filter: Record<string, any>): Promise<{ deletedCount: number }>;
  explainQuery?(collection: string, filter: Record<string, any>): Promise<any>;
  getDistinct?(collection: string, field: string, filter?: Record<string, any>): Promise<any[]>;
  getSamples?(collection: string, size: number): Promise<any[]>;
  getCollectionStats?(collection: string): Promise<any>;

  // Power operations
  rawQuery?(query: string, params?: any[]): Promise<QueryResult>;
  listIndexes?(collection: string): Promise<IndexInfo[]>;
  createIndex?(collection: string, keys: Record<string, any>, options?: { unique?: boolean; name?: string }): Promise<{ success: boolean; name?: string; error?: string }>;
  dropIndex?(collection: string, indexName: string): Promise<{ success: boolean; error?: string }>;
  renameCollection?(oldName: string, newName: string): Promise<{ success: boolean; error?: string }>;
  copyCollection?(source: string, destination: string, filter?: Record<string, any>): Promise<{ success: boolean; copiedCount?: number; error?: string }>;
  getFieldDistribution?(collection: string, field: string): Promise<{ value: any; count: number }[]>;
  findDuplicates?(collection: string, fields: string[]): Promise<QueryResult>;
}
