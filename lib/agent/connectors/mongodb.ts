import { MongoClient, Db, ObjectId } from "mongodb";
import type { DBConnector, CollectionSchema, QueryResult, MutationResult } from "./interface";

export class MongoDBConnector implements DBConnector {
  private client: MongoClient;
  private db: Db | null = null;

  constructor(private connectionString: string) {
    this.client = new MongoClient(connectionString, {
      connectTimeoutMS: 10_000,
      socketTimeoutMS: 30_000,
      maxPoolSize: 5,
    });
  }

  async connect() {
    await this.client.connect();
    this.db = this.client.db();
  }

  async disconnect() {
    await this.client.close();
  }

  private getDb(): Db {
    if (!this.db) throw new Error("Not connected");
    return this.db;
  }

  async discoverSchema(): Promise<CollectionSchema[]> {
    const db = this.getDb();
    const collections = await db.listCollections().toArray();
    const schemas: CollectionSchema[] = [];

    for (const col of collections) {
      if (col.name.startsWith("system.")) continue;
      const coll = db.collection(col.name);
      const count = await coll.estimatedDocumentCount();
      const samples = await coll.find().limit(5).toArray();

      const fieldMap = new Map<string, { type: string; sample?: any }>();
      for (const doc of samples) {
        for (const [key, value] of Object.entries(doc)) {
          if (!fieldMap.has(key)) {
            fieldMap.set(key, {
              type: value instanceof ObjectId ? "ObjectId"
                : value instanceof Date ? "Date"
                : Array.isArray(value) ? "Array"
                : value === null ? "null"
                : typeof value,
              sample: value instanceof ObjectId ? value.toString()
                : value instanceof Date ? value.toISOString()
                : typeof value === "object" ? "[object]"
                : value,
            });
          }
        }
      }

      schemas.push({
        name: col.name,
        documentCount: count,
        fields: Array.from(fieldMap.entries()).map(([name, info]) => ({
          name,
          type: info.type,
          sample: info.sample,
        })),
      });
    }

    return schemas;
  }

  private parseFilter(filter: Record<string, any>): Record<string, any> {
    const parsed: Record<string, any> = {};
    for (const [key, value] of Object.entries(filter)) {
      if (key === "_id" && typeof value === "string" && ObjectId.isValid(value)) {
        parsed[key] = new ObjectId(value);
      } else if (typeof value === "object" && value !== null && !Array.isArray(value)) {
        parsed[key] = this.parseFilter(value);
      } else {
        parsed[key] = value;
      }
    }
    return parsed;
  }

  async query(collection: string, filter: Record<string, any>, options?: { limit?: number; sort?: Record<string, 1 | -1>; skip?: number; projection?: Record<string, 0 | 1> }): Promise<QueryResult> {
    try {
      const coll = this.getDb().collection(collection);
      let cursor = coll.find(this.parseFilter(filter));
      if (options?.projection) cursor = cursor.project(options.projection);
      if (options?.sort) cursor = cursor.sort(options.sort);
      if (options?.skip) cursor = cursor.skip(options.skip);
      cursor = cursor.limit(options?.limit ?? 50);
      const data = await cursor.toArray();
      return { success: true, data: JSON.parse(JSON.stringify(data)), count: data.length };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async aggregate(collection: string, pipeline: Record<string, any>[]): Promise<QueryResult> {
    try {
      const coll = this.getDb().collection(collection);
      const data = await coll.aggregate(pipeline).toArray();
      return { success: true, data: JSON.parse(JSON.stringify(data)), count: data.length };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async count(collection: string, filter: Record<string, any>): Promise<number> {
    return this.getDb().collection(collection).countDocuments(this.parseFilter(filter));
  }

  async insertOne(collection: string, document: Record<string, any>): Promise<MutationResult> {
    try {
      const result = await this.getDb().collection(collection).insertOne({
        ...document,
        createdAt: new Date(),
      });
      return { success: true, insertedId: result.insertedId.toString() };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async updateOne(collection: string, filter: Record<string, any>, update: Record<string, any>): Promise<MutationResult> {
    try {
      const result = await this.getDb().collection(collection).updateOne(
        this.parseFilter(filter),
        { $set: { ...update, updatedAt: new Date() } }
      );
      return { success: true, modifiedCount: result.modifiedCount };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async deleteOne(collection: string, filter: Record<string, any>): Promise<MutationResult> {
    try {
      const result = await this.getDb().collection(collection).deleteOne(this.parseFilter(filter));
      return { success: true, deletedCount: result.deletedCount };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }
}
