import type { DBConnector, CollectionSchema, MutationResult, QueryResult } from "./interface";
import { MAX_ROWS } from "./sql-builder";

/**
 * The one place that decides what an agent may do to a database.
 *
 * Tools are given a scoped connector and never the real one, so a new tool can't
 * forget a check. The scope holds for every call:
 *  - the operation must be allowed (read, create, update, delete)
 *  - the collection must exist and be permitted
 *  - the mandatory filter (the tenant) is added to every read and write, and no
 *    write can move a record in or out of it
 *  - whatever can't be limited to the tenant is refused
 */

export type Operation = "read" | "create" | "update" | "delete";

export interface Scope {
  schema: CollectionSchema[];
  operations: string[];
  allowedCollections?: string[];
  blockedCollections?: string[];
  mandatoryFilter?: Record<string, any>;
}

export class ScopeError extends Error {}

type Doc = Record<string, any>;

// These run JavaScript in the database or write from inside a read
const FORBIDDEN = new Set(["$where", "$function", "$accumulator", "$out", "$merge"]);

const STAGES = new Set([
  "$match", "$project", "$group", "$sort", "$limit", "$skip", "$unwind", "$count", "$addFields", "$set", "$unset",
  "$replaceRoot", "$replaceWith", "$facet", "$bucket", "$bucketAuto", "$sortByCount", "$sample", "$redact",
  "$setWindowFields", "$densify", "$fill", "$lookup", "$unionWith",
]);

const isObject = (v: unknown): v is Doc => typeof v === "object" && v !== null && !Array.isArray(v) && !(v instanceof Date);

function refuseForbidden(value: unknown): void {
  if (Array.isArray(value)) return value.forEach(refuseForbidden);
  if (!isObject(value)) return;
  for (const [key, inner] of Object.entries(value)) {
    if (FORBIDDEN.has(key)) throw new ScopeError(`${key} is not allowed`);
    refuseForbidden(inner);
  }
}

/** True when a filter sets no condition, such as {} or { $and: [{}] }. */
export function isEmptyFilter(filter: Doc): boolean {
  return Object.entries(filter).every(
    ([key, value]) => ["$and", "$or"].includes(key) && Array.isArray(value) && value.every((f) => isObject(f) && isEmptyFilter(f))
  );
}

/** Every field a filter names, including those inside $and and $or. */
function fieldsOf(filter: Doc): string[] {
  return Object.entries(filter).flatMap(([key, value]) =>
    key.startsWith("$") ? (Array.isArray(value) ? value.filter(isObject).flatMap(fieldsOf) : []) : [key]
  );
}

/** Whether writing `path` could change `field`: the same field, its parent or its child. */
function overlaps(path: string, field: string): boolean {
  const a = path.toLowerCase();
  const b = field.toLowerCase();
  return a === b || a.startsWith(`${b}.`) || b.startsWith(`${a}.`);
}

function getPath(doc: Doc, path: string): any {
  return path.split(".").reduce((value: any, part) => value?.[part], doc);
}

function setPath(doc: Doc, path: string, value: any): Doc {
  const [head, ...rest] = path.split(".");
  const copy: Doc = Object.fromEntries(Object.entries(doc).filter(([k]) => k === head || k.toLowerCase() !== path.toLowerCase()));
  copy[head] = rest.length ? setPath(isObject(copy[head]) ? copy[head] : {}, rest.join("."), value) : value;
  return copy;
}

/** Sample values and counts cover every tenant, so a tenant only gets the names and types. */
function withoutData({ name, fields }: CollectionSchema): CollectionSchema {
  return { name, fields: fields.map((f) => ({ name: f.name, type: f.type })) } as CollectionSchema;
}

const sameValue = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export class ScopedConnector {
  /** The collections in scope. */
  readonly schema: CollectionSchema[];
  readonly hasTenant: boolean;
  readonly filter: Doc;
  /** Raw queries can't be checked, so they need every operation on every collection. */
  readonly canRunRaw: boolean;
  private readonly tenantFields: string[];
  private readonly restricted: boolean;

  constructor(private readonly db: DBConnector, private readonly scope: Scope) {
    this.filter = scope.mandatoryFilter ?? {};
    if (Object.values(this.filter).some((v) => v === undefined)) throw new ScopeError("The mandatory filter has an empty value");
    this.hasTenant = Object.keys(this.filter).length > 0;
    this.tenantFields = fieldsOf(this.filter);
    this.restricted = Boolean(scope.allowedCollections?.length || scope.blockedCollections?.length);
    this.schema = scope.schema
      .filter((s) => this.refusal(s.name) === null)
      .map((s) => (this.hasTenant ? withoutData(s) : s));
    this.canRunRaw =
      Boolean(db.rawQuery) && !this.hasTenant && !this.restricted && (["read", "create", "update", "delete"] as const).every((op) => this.can(op));
  }

  can(operation: Operation): boolean {
    return this.scope.operations.includes(operation);
  }

  supports(method: keyof DBConnector): boolean {
    return typeof this.db[method] === "function";
  }

  private refusal(name: string): string | null {
    const is = (other: string) => other.toLowerCase() === name.toLowerCase();
    if (this.scope.blockedCollections?.some(is)) return `Collection "${name}" is blocked`;
    if (this.scope.allowedCollections?.length && !this.scope.allowedCollections.some(is)) {
      return `Collection "${name}" is not in the allowed list`;
    }
    return null;
  }

  /** Check the operation and return the collection's real name. */
  private open(operation: Operation, name: string): string {
    if (!this.can(operation)) throw new ScopeError(`The "${operation}" operation is not allowed`);
    return this.resolve(name);
  }

  private resolve(name: string): string {
    const refusal = this.refusal(String(name));
    if (refusal) throw new ScopeError(refusal);
    const names = this.schema.map((s) => s.name);
    const match = names.find((n) => n === name) ?? names.find((n) => n.toLowerCase() === String(name).toLowerCase());
    if (!match) throw new ScopeError(`Collection "${name}" does not exist. Available: ${names.join(", ")}`);
    return match;
  }

  /** The agent's filter within the tenant: both must hold, so neither can loosen the other. */
  private within(collection: string, filter: Doc = {}): Doc {
    if (!isObject(filter)) throw new ScopeError("A filter must be an object");
    refuseForbidden(filter);
    const own = this.withDates(collection, filter);
    if (!this.hasTenant) return own;
    return Object.keys(own).length === 0 ? this.filter : { $and: [this.filter, own] };
  }

  /** Writes need a condition of their own, so that a missing filter can't mean "everything". */
  private target(collection: string, filter: Doc): Doc {
    if (!isObject(filter) || isEmptyFilter(filter)) throw new ScopeError("A filter is needed to choose which records to change");
    return this.within(collection, filter);
  }

  /** MongoDB never matches a date with text, and the model can only write dates as text. */
  private withDates(collection: string, filter: Doc): Doc {
    if (this.db.kind !== "mongodb") return filter;
    const fields = this.scope.schema.find((s) => s.name === collection)?.fields ?? [];
    const dates = new Set(fields.filter((f) => f.type === "Date").map((f) => f.name));
    const convert = (value: any): any => {
      if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/.test(value)) {
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? value : date;
      }
      if (Array.isArray(value)) return value.map(convert);
      return isObject(value) ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, convert(v)])) : value;
    };
    const walk = (part: Doc): Doc =>
      Object.fromEntries(
        Object.entries(part).map(([key, value]) => {
          if (["$and", "$or", "$nor"].includes(key) && Array.isArray(value)) return [key, value.map((f) => (isObject(f) ? walk(f) : f))];
          return [key, dates.has(key) ? convert(value) : value];
        })
      );
    return walk(filter);
  }

  private stages(collection: string, pipeline: Doc[], nested = false): Doc[] {
    if (!Array.isArray(pipeline)) throw new ScopeError("A pipeline must be a list of stages");
    const checked = this.db.kind === "mongodb" ? pipeline.map((stage) => this.stage(collection, stage)) : pipeline;
    if (nested) return checked;
    // Keep one $match in front: MongoDB only accepts $text in the first stage
    const [first, ...rest] = checked;
    if (first?.$match) return [{ $match: this.within(collection, first.$match) }, ...rest];
    return this.hasTenant ? [{ $match: this.filter }, ...checked] : checked;
  }

  private stage(collection: string, stage: Doc): Doc {
    const keys = Object.keys(stage ?? {});
    if (keys.length !== 1) throw new ScopeError("Each pipeline stage must have exactly one operator");
    const [op] = keys;
    if (!STAGES.has(op)) throw new ScopeError(`Pipeline stage "${op}" is not allowed`);
    const body = stage[op];

    if (op === "$lookup") {
      const { pipeline = [], ...rest } = body ?? {};
      const from = this.otherCollection(rest.from);
      const inner = this.stages(from, pipeline);
      refuseForbidden(rest);
      return { $lookup: { ...rest, from, ...(inner.length ? { pipeline: inner } : {}) } };
    }
    if (op === "$unionWith") {
      const coll = this.otherCollection(typeof body === "string" ? body : body?.coll);
      return { $unionWith: { coll, pipeline: this.stages(coll, body?.pipeline ?? []) } };
    }
    if (op === "$facet") {
      return { $facet: Object.fromEntries(Object.entries(body ?? {}).map(([k, p]) => [k, this.stages(collection, p as Doc[], true)])) };
    }
    refuseForbidden(body);
    return op === "$match" ? { $match: this.withDates(collection, body) } : stage;
  }

  private otherCollection(name: unknown): string {
    if (typeof name !== "string") throw new ScopeError("A joined collection must be given by name");
    return this.open("read", name);
  }

  /** New records always belong to the tenant. */
  private stamped(collection: string, doc: Doc): Doc {
    if (!isObject(doc)) throw new ScopeError("A record must be an object");
    let result = this.withDates(collection, doc);
    for (const [field, value] of Object.entries(this.filter)) {
      if (field.startsWith("$")) throw new ScopeError(`Can't create records while the scope uses ${field}`);
      if (!isObject(value)) result = setPath(result, field, value);
      else if (Array.isArray(value.$in) && Object.keys(value).length === 1) {
        if (!value.$in.some((v: unknown) => sameValue(v, getPath(result, field)))) {
          throw new ScopeError(`"${field}" must be one of ${JSON.stringify(value.$in)}`);
        }
      } else throw new ScopeError(`Can't create records while the scope on "${field}" is a condition`);
    }
    return result;
  }

  private changes(collection: string, update: Doc): Doc {
    if (!isObject(update)) throw new ScopeError("An update must be an object");
    const fields: Doc = Object.keys(update).length === 1 && isObject(update.$set) ? update.$set : update;
    const result: Doc = {};
    for (const [key, value] of Object.entries(fields)) {
      if (key.startsWith("$")) throw new ScopeError(`Update operator "${key}" is not supported. Give the new field values.`);
      const tenantField = this.tenantFields.find((field) => overlaps(key, field));
      if (!tenantField) result[key] = value;
      else if (!sameValue(this.filter[key], value)) throw new ScopeError(`"${key}" can't be changed: it decides who the record belongs to`);
    }
    if (Object.keys(result).length === 0) throw new ScopeError("Nothing to update");
    return this.withDates(collection, result);
  }

  private async result<T extends QueryResult | MutationResult>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (e: any) {
      return { success: false, error: e.message } as T;
    }
  }

  // ── Reads ──────────────────────────────────────────────────────────────────

  query(collection: string, filter: Doc = {}, options: { limit?: number; sort?: Record<string, 1 | -1>; skip?: number } = {}) {
    return this.result<QueryResult>(async () => {
      const name = this.open("read", collection);
      const limit = Math.min(Math.max(1, Math.trunc(options.limit ?? 50)), MAX_ROWS);
      return this.db.query(name, this.within(name, filter), { ...options, limit });
    });
  }

  aggregate(collection: string, pipeline: Doc[]) {
    return this.result<QueryResult>(async () => {
      const name = this.open("read", collection);
      return this.db.aggregate(name, this.stages(name, pipeline));
    });
  }

  async count(collection: string, filter: Doc = {}): Promise<number> {
    const name = this.open("read", collection);
    return this.db.count(name, this.within(name, filter));
  }

  async explainQuery(collection: string, filter: Doc): Promise<any> {
    const name = this.open("read", collection);
    return this.db.explainQuery!(name, this.within(name, filter));
  }

  async getDistinct(collection: string, field: string, filter: Doc = {}): Promise<any[]> {
    const name = this.open("read", collection);
    return (await this.db.getDistinct!(name, field, this.within(name, filter))).slice(0, MAX_ROWS);
  }

  async getSamples(collection: string, size: number): Promise<any[]> {
    const name = this.open("read", collection);
    const limit = Math.min(Math.max(1, Math.trunc(size)), 50);
    if (!this.hasTenant) return this.db.getSamples!(name, limit);
    const found = await this.query(name, {}, { limit });
    if (!found.success) throw new Error(found.error);
    return found.data!;
  }

  async getCollectionStats(collection: string): Promise<any> {
    const name = this.open("read", collection);
    return this.hasTenant ? { count: await this.count(name) } : this.db.getCollectionStats!(name);
  }

  async getFieldDistribution(collection: string, field: string): Promise<{ value: any; count: number }[]> {
    const name = this.open("read", collection);
    if (!this.hasTenant) return this.db.getFieldDistribution!(name, field);
    const found = await this.aggregate(name, [
      { $group: { _id: `$${field}`, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 50 },
    ]);
    // Never fall back to the unscoped version: that would count other tenants' records
    if (!found.success) throw new Error(found.error);
    return found.data!.map((r) => ({ value: r._id, count: Number(r.count) }));
  }

  findDuplicates(collection: string, fields: string[]) {
    return this.result<QueryResult>(async () => {
      const name = this.open("read", collection);
      if (fields.length === 0) throw new ScopeError("Name at least one field");
      if (!this.hasTenant) return this.db.findDuplicates!(name, fields);
      return this.aggregate(name, [
        { $group: { _id: Object.fromEntries(fields.map((f) => [f, `$${f}`])), count: { $sum: 1 } } },
        { $match: { count: { $gt: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 50 },
      ]);
    });
  }

  async listIndexes(collection: string) {
    return this.db.listIndexes!(this.open("read", collection));
  }

  // ── Writes ─────────────────────────────────────────────────────────────────

  insertOne(collection: string, document: Doc) {
    return this.result<MutationResult>(async () => {
      const name = this.open("create", collection);
      return this.db.insertOne(name, this.stamped(name, document));
    });
  }

  async bulkInsert(collection: string, documents: Doc[]) {
    const name = this.open("create", collection);
    return this.db.bulkInsert!(name, documents.map((doc) => this.stamped(name, doc)));
  }

  updateOne(collection: string, filter: Doc, update: Doc) {
    return this.result<MutationResult>(async () => {
      const name = this.open("update", collection);
      return this.db.updateOne(name, this.target(name, filter), this.changes(name, update));
    });
  }

  async bulkUpdate(collection: string, filter: Doc, update: Doc) {
    const name = this.open("update", collection);
    return this.db.bulkUpdate!(name, this.target(name, filter), this.changes(name, update));
  }

  deleteOne(collection: string, filter: Doc) {
    return this.result<MutationResult>(async () => {
      const name = this.open("delete", collection);
      return this.db.deleteOne(name, this.target(name, filter));
    });
  }

  async bulkDelete(collection: string, filter: Doc) {
    const name = this.open("delete", collection);
    return this.db.bulkDelete!(name, this.target(name, filter));
  }

  async copyCollection(source: string, destination: string, filter: Doc = {}) {
    const from = this.open("read", source);
    this.open("create", source);
    const exists = this.scope.schema.some((s) => s.name.toLowerCase() === destination.toLowerCase());
    if (!exists && (this.hasTenant || this.restricted)) throw new ScopeError(`Collection "${destination}" does not exist`);
    if (!exists && !/^[A-Za-z_][\w-]*$/.test(destination)) throw new ScopeError("Invalid name for the new collection");
    if (this.tenantFields.some((f) => f.includes("."))) throw new ScopeError("Can't copy records in this scope");
    return this.db.copyCollection!(from, exists ? this.resolve(destination) : destination, this.within(from, filter));
  }

  // ── Structure: these affect every tenant, so a tenant can't use them ───────

  private structural(collection: string, ...needed: Operation[]): string {
    if (this.hasTenant) throw new ScopeError("This changes the collection for everyone, so it isn't allowed in this scope");
    return needed.map((op) => this.open(op, collection))[0];
  }

  async createIndex(collection: string, keys: Doc, options?: { unique?: boolean; name?: string }) {
    return this.db.createIndex!(this.structural(collection, "create"), keys, options);
  }

  async dropIndex(collection: string, indexName: string) {
    const name = this.structural(collection, "delete");
    // Some databases ignore the collection, and "*" means every index
    const indexes = await this.db.listIndexes!(name);
    if (!indexes.some((index) => index.name === indexName)) throw new ScopeError(`"${name}" has no index named "${indexName}"`);
    return this.db.dropIndex!(name, indexName);
  }

  async renameCollection(oldName: string, newName: string) {
    if (this.restricted) throw new ScopeError("Collections can't be renamed while access to them is restricted by name");
    if (!/^[A-Za-z_][\w-]*$/.test(newName)) throw new ScopeError("Invalid new name");
    return this.db.renameCollection!(this.structural(oldName, "update", "delete"), newName);
  }

  async rawQuery(query: string, params?: any[]): Promise<QueryResult> {
    if (!this.canRunRaw) throw new ScopeError("Raw queries are not allowed in this scope");
    return this.db.rawQuery!(query, params);
  }
}
