import { MongoClient, Db, ObjectId } from "mongodb";
import type { DBConnector, CollectionSchema, QueryResult, MutationResult, IndexInfo } from "./interface";

export class MongoDBConnector implements DBConnector {
  readonly kind = "mongodb" as const;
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
    const dbName = this.extractDbName(this.connectionString);
    if (dbName) {
      // Explicit db name in connection string — use it directly
      this.db = this.client.db(dbName);
    } else {
      // No db name — scan all databases to find the right one
      await this.resolveDatabase();
    }
  }

  private async resolveDatabase(): Promise<void> {
    try {
      const adminDb = this.client.db("admin");
      const { databases } = await adminDb.command({ listDatabases: 1, nameOnly: true });
      const skip = new Set(["admin", "local", "config"]);

      for (const { name } of databases) {
        if (skip.has(name)) continue;
        const candidate = this.client.db(name);
        const cols = await candidate.listCollections().toArray();
        if (cols.length > 0) {
          this.db = candidate;
          console.log(`[SyncAgent] Auto-selected database: ${name}`);
          return;
        }
      }
      // Fallback — just use default db
      this.db = this.client.db();
    } catch {
      this.db = this.client.db();
    }
  }

  private extractDbName(connectionString: string): string | null {
    try {
      // mongodb+srv://user:pass@host/dbname?options  or  mongodb://host/dbname
      const url = new URL(connectionString);
      const pathname = url.pathname; // e.g. "/mydb" or "/"
      const name = pathname.replace(/^\//, "").split("?")[0].trim();
      return name && name !== "" && name !== "test" ? name : null;
    } catch {
      return null;
    }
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

    if (collections.length === 0) return [];

    const schemas: CollectionSchema[] = [];

    for (const col of collections) {
      if (col.name.startsWith("system.")) continue;
      const coll = this.getDb().collection(col.name);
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

  /** Convert ObjectId strings, at any depth, so that they match stored ids. */
  private parseValue(value: any): any {
    if (typeof value === "string") return /^[0-9a-f]{24}$/i.test(value) ? new ObjectId(value) : value;
    if (Array.isArray(value)) return value.map((v) => this.parseValue(v));
    if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) return this.parseFilter(value);
    return value;
  }

  private parseFilter(filter: Record<string, any>): Record<string, any> {
    return Object.fromEntries(Object.entries(filter).map(([key, value]) => [key, this.parseValue(value)]));
  }

  /** The same for every $match in a pipeline, including those in $lookup, $unionWith and $facet. */
  private parsePipeline(pipeline: Record<string, any>[]): Record<string, any>[] {
    return pipeline.map((stage) => {
      if (stage.$match) return { $match: this.parseFilter(stage.$match) };
      if (stage.$lookup?.pipeline) return { $lookup: { ...stage.$lookup, pipeline: this.parsePipeline(stage.$lookup.pipeline) } };
      if (stage.$unionWith?.pipeline) return { $unionWith: { ...stage.$unionWith, pipeline: this.parsePipeline(stage.$unionWith.pipeline) } };
      if (stage.$facet) {
        return { $facet: Object.fromEntries(Object.entries(stage.$facet).map(([name, p]) => [name, this.parsePipeline(p as any)])) };
      }
      return stage;
    });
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
      const data = await coll.aggregate(this.parsePipeline(pipeline)).toArray();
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
        ...this.parseFilter(document),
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
        { $set: { ...this.parseFilter(update), updatedAt: new Date() } }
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

  // Advanced operations
  async bulkInsert(collection: string, documents: Record<string, any>[]): Promise<{ insertedCount: number }> {
    const docsWithTimestamp = documents.map(doc => ({ ...this.parseFilter(doc), createdAt: new Date() }));
    const result = await this.getDb().collection(collection).insertMany(docsWithTimestamp);
    return { insertedCount: result.insertedCount };
  }

  async bulkUpdate(collection: string, filter: Record<string, any>, update: Record<string, any>): Promise<{ matchedCount: number; modifiedCount: number }> {
    const result = await this.getDb().collection(collection).updateMany(
      this.parseFilter(filter),
      { $set: { ...this.parseFilter(update), updatedAt: new Date() } }
    );
    return { matchedCount: result.matchedCount, modifiedCount: result.modifiedCount };
  }

  async explainQuery(collection: string, filter: Record<string, any>): Promise<any> {
    const explanation = await this.getDb().collection(collection).find(this.parseFilter(filter)).explain("executionStats");
    return {
      executionTimeMillis: explanation.executionStats?.executionTimeMillis || 0,
      totalDocsExamined: explanation.executionStats?.totalDocsExamined || 0,
      indexUsed: explanation.executionStats?.executionStages?.indexName || null,
    };
  }

  async getDistinct(collection: string, field: string, filter?: Record<string, any>): Promise<any[]> {
    return this.getDb().collection(collection).distinct(field, filter ? this.parseFilter(filter) : {});
  }

  async getSamples(collection: string, size: number): Promise<any[]> {
    const samples = await this.getDb().collection(collection).aggregate([
      { $sample: { size } }
    ]).toArray();
    return JSON.parse(JSON.stringify(samples));
  }

  async getCollectionStats(collection: string): Promise<any> {
    const coll = this.getDb().collection(collection);
    const count = await coll.countDocuments();
    const indexes = await coll.indexes();
    const sample = await coll.findOne();
    return {
      count,
      indexCount: indexes.length,
      indexes: indexes.map(i => ({ name: i.name, keys: i.key })),
      sampleDocument: sample ? JSON.parse(JSON.stringify(sample)) : null,
    };
  }

  // ── Power operations ──────────────────────────────────────────────

  async bulkDelete(collection: string, filter: Record<string, any>): Promise<{ deletedCount: number }> {
    const result = await this.getDb().collection(collection).deleteMany(this.parseFilter(filter));
    return { deletedCount: result.deletedCount };
  }

  async rawQuery(query: string): Promise<QueryResult> {
    try {
      // Parse a simplified command format: { collection: "x", operation: "find", args: {...} }
      const cmd = JSON.parse(query);
      const coll = this.getDb().collection(cmd.collection);
      let data: any[];

      switch (cmd.operation) {
        case "find":
          data = await coll.find(cmd.filter || {}).limit(cmd.limit || 50).toArray();
          break;
        case "aggregate":
          data = await coll.aggregate(cmd.pipeline || []).toArray();
          break;
        case "distinct":
          data = await coll.distinct(cmd.field, cmd.filter || {});
          return { success: true, data: data.map(v => ({ value: v })), count: data.length };
        default:
          return { success: false, error: `Unknown operation: ${cmd.operation}` };
      }
      return { success: true, data: JSON.parse(JSON.stringify(data)), count: data.length };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async listIndexes(collection: string): Promise<IndexInfo[]> {
    const indexes = await this.getDb().collection(collection).indexes();
    return indexes.map(i => ({ name: i.name!, keys: i.key as Record<string, any>, unique: !!i.unique }));
  }

  async createIndex(collection: string, keys: Record<string, any>, options?: { unique?: boolean; name?: string }): Promise<{ success: boolean; name?: string; error?: string }> {
    try {
      const name = await this.getDb().collection(collection).createIndex(keys, {
        unique: options?.unique,
        name: options?.name,
      });
      return { success: true, name };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async dropIndex(collection: string, indexName: string): Promise<{ success: boolean; error?: string }> {
    try {
      await this.getDb().collection(collection).dropIndex(indexName);
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async renameCollection(oldName: string, newName: string): Promise<{ success: boolean; error?: string }> {
    try {
      await this.getDb().collection(oldName).rename(newName);
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async copyCollection(source: string, destination: string, filter?: Record<string, any>): Promise<{ success: boolean; copiedCount?: number; error?: string }> {
    try {
      const docs = await this.getDb().collection(source).find(filter ? this.parseFilter(filter) : {}).toArray();
      if (docs.length === 0) return { success: true, copiedCount: 0 };
      // Remove _id so MongoDB generates new ones
      const cleaned = docs.map(({ _id, ...rest }) => rest);
      const result = await this.getDb().collection(destination).insertMany(cleaned);
      return { success: true, copiedCount: result.insertedCount };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async getFieldDistribution(collection: string, field: string): Promise<{ value: any; count: number }[]> {
    const pipeline = [
      { $group: { _id: `$${field}`, count: { $sum: 1 } } },
      { $sort: { count: -1 as const } },
      { $limit: 50 },
      { $project: { _id: 0, value: "$_id", count: 1 } },
    ];
    const data = await this.getDb().collection(collection).aggregate(pipeline).toArray();
    return data as { value: any; count: number }[];
  }

  async findDuplicates(collection: string, fields: string[]): Promise<QueryResult> {
    try {
      const groupId: Record<string, string> = {};
      for (const f of fields) groupId[f] = `$${f}`;
      const pipeline = [
        { $group: { _id: groupId, count: { $sum: 1 } } },
        { $match: { count: { $gt: 1 } } },
        { $sort: { count: -1 as const } },
        { $limit: 50 },
      ];
      const data = await this.getDb().collection(collection).aggregate(pipeline).toArray();
      return { success: true, data: JSON.parse(JSON.stringify(data)), count: data.length };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }
}
