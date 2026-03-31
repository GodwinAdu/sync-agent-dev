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

export interface DBConnector {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  discoverSchema(): Promise<CollectionSchema[]>;
  query(collection: string, filter: Record<string, any>, options?: { limit?: number; sort?: Record<string, 1 | -1>; skip?: number; projection?: Record<string, 0 | 1> }): Promise<QueryResult>;
  aggregate(collection: string, pipeline: Record<string, any>[]): Promise<QueryResult>;
  count(collection: string, filter: Record<string, any>): Promise<number>;
  insertOne(collection: string, document: Record<string, any>): Promise<MutationResult>;
  updateOne(collection: string, filter: Record<string, any>, update: Record<string, any>): Promise<MutationResult>;
  deleteOne(collection: string, filter: Record<string, any>): Promise<MutationResult>;
}
