import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import Database from "better-sqlite3";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { SQLiteConnector } from "./sqlite";
import { ScopedConnector, isEmptyFilter, type Scope } from "./scoped";
import type { CollectionSchema, DBConnector } from "./interface";

const ALL = ["read", "create", "update", "delete"];

describe("ScopedConnector on a real SQLite database", () => {
  let dir: string;
  let file: string;
  let connector: SQLiteConnector;
  let schema: CollectionSchema[];

  const scoped = (scope: Partial<Scope> = {}) =>
    new ScopedConnector(connector, { schema, operations: ALL, mandatoryFilter: { tenant_id: "a" }, ...scope });
  const rows = () => {
    const db = new Database(file);
    const all = db.prepare("SELECT id, tenant_id, status, amount FROM orders ORDER BY id").all() as any[];
    db.close();
    return all;
  };

  beforeEach(async () => {
    dir = mkdtempSync(path.join(tmpdir(), "syncagent-"));
    file = path.join(dir, "test.sqlite");
    const db = new Database(file);
    db.exec(`
      CREATE TABLE orders (id INTEGER PRIMARY KEY, tenant_id TEXT, status TEXT, amount INTEGER);
      INSERT INTO orders VALUES (1,'a','open',10),(2,'a','open',20),(3,'a','paid',30),(4,'b','open',1000),(5,'b','secret',2000);
      CREATE TABLE salaries (id INTEGER PRIMARY KEY, tenant_id TEXT, pay INTEGER);
      INSERT INTO salaries VALUES (1,'a',5);
    `);
    db.close();
    connector = new SQLiteConnector(file);
    await connector.connect();
    schema = await connector.discoverSchema();
  });

  afterEach(async () => {
    await connector.disconnect();
    rmSync(dir, { recursive: true, force: true });
  });

  it("only reads the tenant's rows, whatever the filter says", async () => {
    const db = scoped();
    expect((await db.query("orders")).data!.map((r) => r.id)).toEqual([1, 2, 3]);
    expect((await db.query("orders", { tenant_id: "b" })).data).toEqual([]);
    expect((await db.query("orders", { TENANT_ID: "b" })).data).toEqual([]);
    expect((await db.query("orders", { $or: [{ status: "open" }, { tenant_id: "b" }] })).data!.map((r) => r.id)).toEqual([1, 2]);
    expect(await db.count("orders", { tenant_id: { $ne: "zzz" } })).toBe(3);
  });

  it("keeps aggregations, distributions, duplicates, distinct values and samples in the tenant", async () => {
    const db = scoped();
    const total = await db.aggregate("orders", [
      { $match: { tenant_id: "b" } },
      { $group: { _id: null, sum: { $sum: "$amount" } } },
    ]);
    expect(total.data).toEqual([{ sum: null }]);
    expect(await db.getFieldDistribution("orders", "status")).toEqual([{ value: "open", count: 2 }, { value: "paid", count: 1 }]);
    expect((await db.findDuplicates("orders", ["status"])).data).toEqual([{ status: "open", count: 2 }]);
    expect((await db.getDistinct("orders", "status")).sort()).toEqual(["open", "paid"]);
    expect((await db.getSamples("orders", 50)).every((r) => r.tenant_id === "a")).toBe(true);
    expect(await db.getCollectionStats("orders")).toEqual({ count: 3 });
  });

  it("runs $match, $group, $sort and $limit in order", async () => {
    const result = await scoped().aggregate("orders", [
      { $match: { amount: { $gte: 10 } } },
      { $group: { _id: "$status", n: { $sum: 1 }, total: { $sum: "$amount" }, top: { $max: "$amount" } } },
      { $match: { total: { $gte: 30 } } },
      { $sort: { total: -1, _id: 1 } },
      { $limit: 5 },
    ]);
    expect(result.error).toBeUndefined();
    expect(result.data).toEqual([
      { _id: "open", n: 2, total: 30, top: 20 },
      { _id: "paid", n: 1, total: 30, top: 30 },
    ]);
  });

  it("does not let field, sort or alias names inject SQL", async () => {
    const db = scoped();
    const attacks = [
      () => db.query("orders", { "id` = 1 OR 1=1 --": 1 }),
      () => db.query("orders", { 'id" = 1 OR 1=1 --': 1 }),
      () => db.query("orders", {}, { sort: { "id`; DROP TABLE orders; --": 1 } as any }),
      () => db.aggregate("orders", [{ $group: { _id: "$status` FROM orders --", n: { $sum: 1 } } }]),
      () => db.updateOne("orders", { id: 4 }, { "status` = 'x' WHERE id = 4 --": 1 }),
    ];
    for (const attack of attacks) expect((await attack()).success).toBe(false);
    const alias = await db.aggregate("orders", [{ $group: { _id: null, "n`, (SELECT 1) AS `x": { $sum: 1 } } }]);
    expect(Object.keys(alias.data![0])).toEqual(["n`, (SELECT 1) AS `x"]);
    expect(rows()).toHaveLength(5);
  });

  it("updates and deletes one row, and only the tenant's", async () => {
    const db = scoped();
    expect(await db.updateOne("orders", { id: 4 }, { status: "hacked" })).toMatchObject({ modifiedCount: 0 });
    expect(await db.deleteOne("orders", { id: 4 })).toMatchObject({ deletedCount: 0 });
    expect(await db.updateOne("orders", { status: "open" }, { status: "done" })).toMatchObject({ modifiedCount: 1 });
    expect(await db.deleteOne("orders", { status: { $in: ["paid", "secret"] } })).toMatchObject({ deletedCount: 1 });
    expect(await db.bulkDelete("orders", { amount: { $gt: 0 } })).toEqual({ deletedCount: 2 });
    expect(rows().map((r) => r.id)).toEqual([4, 5]);
  });

  it("can't move a record between tenants", async () => {
    const db = scoped();
    expect((await db.updateOne("orders", { id: 1 }, { Tenant_Id: "b" })).success).toBe(false);
    await db.insertOne("orders", { id: 9, TENANT_ID: "b", status: "new", amount: 1 });
    expect(rows().find((r) => r.id === 9).tenant_id).toBe("a");
  });

  it("refuses writes without a real filter", async () => {
    const db = scoped();
    for (const filter of [{}, { $and: [] }, { $or: [{}] }]) {
      expect((await db.deleteOne("orders", filter)).success).toBe(false);
      await expect(db.bulkDelete("orders", filter)).rejects.toThrow(/filter/i);
    }
    expect((await db.deleteOne("orders", { status: {} })).success).toBe(false);
    expect(rows()).toHaveLength(5);
  });

  it("refuses operators it doesn't understand instead of ignoring them", async () => {
    const db = scoped();
    expect((await db.query("orders", { status: { $foo: 1 } })).error).toMatch(/\$foo/);
    expect((await db.query("orders", { $where: "1" })).error).toMatch(/\$where/);
    expect((await db.aggregate("orders", [{ $lookup: { from: "salaries" } }])).error).toMatch(/\$lookup/);
  });

  it("searches text without treating wildcards as patterns", async () => {
    const db = scoped();
    expect(await db.count("orders", { status: { $regex: "OPE", $options: "i" } })).toBe(2);
    expect(await db.count("orders", { status: { $regex: "^pai" } })).toBe(1);
    expect(await db.count("orders", { status: { $regex: "%" } })).toBe(0);
  });

  it("enforces operations and collection rules on every method", async () => {
    const readOnly = scoped({ operations: ["read"], mandatoryFilter: {} });
    expect((await readOnly.insertOne("orders", { id: 10 })).success).toBe(false);
    expect((await readOnly.updateOne("orders", { id: 1 }, { status: "x" })).success).toBe(false);
    await expect(readOnly.bulkDelete("orders", { id: 1 })).rejects.toThrow(/not allowed/);
    await expect(readOnly.createIndex("orders", { id: 1 })).rejects.toThrow(/not allowed/);
    await expect(readOnly.rawQuery("SELECT 1")).rejects.toThrow(/not allowed/);

    for (const rule of [{ blockedCollections: ["SALARIES"] }, { allowedCollections: ["orders"] }]) {
      const db = scoped({ ...rule, mandatoryFilter: {} });
      expect(db.schema.map((s) => s.name)).toEqual(["orders"]);
      expect((await db.query("salaries")).success).toBe(false);
      await expect(db.count("Salaries")).rejects.toThrow();
      await expect(db.getDistinct("salaries", "pay")).rejects.toThrow();
      expect(db.canRunRaw).toBe(false);
    }
  });

  it("shows a tenant no sample values or counts from others", () => {
    expect(JSON.stringify(scoped().schema)).not.toMatch(/sample|documentCount/);
    expect(JSON.stringify(scoped({ mandatoryFilter: {} }).schema)).toMatch(/sample/);
  });

  it("refuses a mandatory filter with an empty value", () => {
    expect(() => scoped({ mandatoryFilter: { tenant_id: undefined } })).toThrow(/empty value/);
  });
});

describe("ScopedConnector on MongoDB", () => {
  const schema: CollectionSchema[] = [
    { name: "orders", documentCount: 1, fields: [{ name: "createdAt", type: "Date" }, { name: "orgId", type: "string" }] },
    { name: "users", documentCount: 1, fields: [] },
    { name: "salaries", documentCount: 1, fields: [] },
  ];
  const make = (scope: Partial<Scope> = {}) => {
    const db = {
      kind: "mongodb",
      aggregate: vi.fn(async () => ({ success: true, data: [] })),
      query: vi.fn(async () => ({ success: true, data: [] })),
      insertOne: vi.fn(async () => ({ success: true })),
      updateOne: vi.fn(async () => ({ success: true })),
      listIndexes: vi.fn(async () => [{ name: "a_1", keys: {} }]),
      dropIndex: vi.fn(async () => ({ success: true })),
    };
    const scoped = new ScopedConnector(db as unknown as DBConnector, {
      schema, operations: ALL, mandatoryFilter: { orgId: "a" }, blockedCollections: ["salaries"], ...scope,
    });
    return { db, scoped };
  };

  it("limits joined collections to the tenant and to permitted names", async () => {
    const { db, scoped } = make();
    await scoped.aggregate("orders", [
      { $match: { status: "open" } },
      { $lookup: { from: "users", localField: "u", foreignField: "_id", as: "user" } },
      { $facet: { a: [{ $unionWith: "users" }] } },
    ]);
    expect(db.aggregate.mock.calls[0]).toEqual(["orders", [
      { $match: { $and: [{ orgId: "a" }, { status: "open" }] } },
      { $lookup: { from: "users", localField: "u", foreignField: "_id", as: "user", pipeline: [{ $match: { orgId: "a" } }] } },
      { $facet: { a: [{ $unionWith: { coll: "users", pipeline: [{ $match: { orgId: "a" } }] } }] } },
    ]]);

    for (const stage of [
      { $lookup: { from: "salaries", as: "x" } },
      { $lookup: { from: { db: "other", coll: "users" }, as: "x" } },
      { $lookup: { from: "users", as: "x", pipeline: [{ $unionWith: "salaries" }] } },
      { $facet: { a: [{ $lookup: { from: "salaries", as: "x" } }] } },
      { $unionWith: { coll: "salaries" } },
      { $graphLookup: { from: "users" } },
      { $out: "orders" },
      { $merge: { into: "orders" } },
      { $match: { $where: "true" } },
      { $match: { $or: [{ $where: "true" }] } },
      { $project: { x: { $function: { body: "", args: [], lang: "js" } } } },
      { $match: {}, $out: "orders" },
    ]) {
      expect((await scoped.aggregate("orders", [stage])).success, JSON.stringify(stage)).toBe(false);
    }
    expect(db.aggregate).toHaveBeenCalledTimes(1);
  });

  it("compares date fields as dates", async () => {
    const { db, scoped } = make({ mandatoryFilter: {} });
    await scoped.query("orders", { createdAt: { $gte: "2026-01-01T00:00:00.000Z" }, note: "2026-01-01" });
    expect((db.query.mock.calls[0] as any[])[1]).toEqual({ createdAt: { $gte: new Date("2026-01-01T00:00:00.000Z") }, note: "2026-01-01" });
  });

  it("protects a nested tenant field through its parent and children", async () => {
    const { db, scoped } = make({ mandatoryFilter: { "org.id": "a" } });
    for (const update of [{ org: { id: "b" } }, { "org.id": "b" }, { "org.id.x": 1 }, { $set: { "org.id": "b" } }, { $unset: { org: 1 } }]) {
      expect((await scoped.updateOne("orders", { _id: 1 }, update)).success, JSON.stringify(update)).toBe(false);
    }
    await scoped.insertOne("orders", { org: { id: "b", name: "n" } });
    expect((db.insertOne.mock.calls[0] as any[])[1]).toEqual({ org: { id: "a", name: "n" } });
    expect(db.updateOne).not.toHaveBeenCalled();
  });

  it("drops only an index the collection has", async () => {
    const { db, scoped } = make({ mandatoryFilter: {}, blockedCollections: [] });
    await expect(scoped.dropIndex("orders", "*")).rejects.toThrow(/no index/);
    await scoped.dropIndex("orders", "a_1");
    expect(db.dropIndex).toHaveBeenCalledTimes(1);
    await expect(make().scoped.dropIndex("orders", "a_1")).rejects.toThrow(/everyone/);
  });

  it("creates records in a list scope only with a listed value", async () => {
    const { scoped } = make({ mandatoryFilter: { orgId: { $in: ["a", "b"] } } });
    expect((await scoped.insertOne("orders", { orgId: "b" })).success).toBe(true);
    expect((await scoped.insertOne("orders", { orgId: "c" })).success).toBe(false);
    expect((await scoped.insertOne("orders", {})).success).toBe(false);
  });
});

it("recognises filters that set no condition", () => {
  expect(isEmptyFilter({})).toBe(true);
  expect(isEmptyFilter({ $and: [{}, { $or: [] }] })).toBe(true);
  expect(isEmptyFilter({ $and: [{ id: 1 }] })).toBe(false);
});
