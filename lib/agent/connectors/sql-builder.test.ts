import { describe, it, expect } from "vitest";
import { PostgreSQLConnector } from "./postgresql";
import { MySQLConnector } from "./mysql";
import { MSSQLConnector } from "./mssql";
import { SupabaseConnector } from "./supabase";

/** Record the SQL a connector would send, without a server. */
function recording(connector: any) {
  const calls: { sql: string; values: any[] }[] = [];
  connector.run = async (sql: string, values: any[]) => {
    calls.push({ sql: sql.replace(/\s+/g, " ").trim(), values });
    return { rows: [], affected: 1 };
  };
  return { connector, calls };
}

const pg = () => recording(new PostgreSQLConnector("postgresql://localhost/none"));
const mysql = () => recording(new MySQLConnector("mysql://localhost/none"));
const mssql = () => recording(new MSSQLConnector("Server=localhost"));

describe("SQL for servers that aren't available in tests", () => {
  it("escapes names the way each database does", async () => {
    for (const [make, sql] of [
      [pg, 'SELECT * FROM "t" WHERE "a""b" = $1 LIMIT 50'],
      [mysql, "SELECT * FROM `t` WHERE `a\"b` = ? LIMIT 50"],
      [mssql, 'SELECT * FROM [t] WHERE [a"b] = @p1 ORDER BY (SELECT NULL) OFFSET 0 ROWS FETCH NEXT 50 ROWS ONLY'],
    ] as const) {
      const { connector, calls } = make();
      await connector.query("t", { 'a"b': 1 });
      expect(calls[0]).toEqual({ sql, values: [1] });
    }
    const { connector, calls } = mssql();
    await connector.query("t", { "a] = 1 OR 1=1 --": 1 });
    expect(calls[0].sql).toContain("[a]] = 1 OR 1=1 --]");
  });

  it("changes one row at most", async () => {
    const run = async (make: any) => {
      const { connector, calls } = make();
      await connector.updateOne("t", { a: { $gt: 1 } }, { b: 2 });
      return calls[0];
    };
    expect(await run(pg)).toEqual({
      sql: 'UPDATE "t" SET "b" = $1 WHERE (tableoid, ctid) = (SELECT tableoid, ctid FROM "t" WHERE "a" > $2 LIMIT 1)',
      values: [2, 1],
    });
    expect(await run(mysql)).toEqual({ sql: "UPDATE `t` SET `b` = ? WHERE `a` > ? LIMIT 1", values: [2, 1] });
    expect(await run(mssql)).toEqual({ sql: "UPDATE TOP(1) [t] SET [b] = @p1 WHERE [a] > @p2", values: [2, 1] });
  });

  it("numbers parameters in the order they appear", async () => {
    const { connector, calls } = pg();
    await connector.aggregate("t", [
      { $match: { org: "a" } }, { $match: { org: "b" } },
      { $group: { _id: "$s", n: { $sum: 1 } } }, { $match: { n: { $gt: 3 } } }, { $sort: { n: -1 } }, { $limit: 2 },
    ]);
    expect(calls[0]).toEqual({
      sql: 'SELECT * FROM (SELECT "s" AS "_id", COUNT(*)::int AS "n" FROM "t" WHERE ("org" = $1) AND ("org" = $2) GROUP BY "s") AS q1 WHERE ("n" > $3) ORDER BY "n" DESC LIMIT 2',
      values: ["a", "b", 3],
    });
  });

  it("never passes objects to the MySQL driver, which would expand them into SQL", async () => {
    const { connector, calls } = mysql();
    await connector.insertOne("t", { a: { id: 1 }, b: [1, 2] });
    expect(calls[0].values).toEqual(['{"id":1}', "[1,2]"]);
  });
});

describe("Supabase filters", () => {
  const make = () => {
    const calls: any[] = [];
    const query: any = new Proxy({}, {
      get: (_, name) => name === "then"
        ? (resolve: any) => resolve({ data: [], error: null, count: 0 })
        : (...args: any[]) => { calls.push([name, ...args]); return query; },
    });
    const connector: any = new SupabaseConnector("https://x.supabase.co|key");
    connector.client = { from: () => query };
    return { connector, calls };
  };

  it("applies both sides of $and", async () => {
    const { connector, calls } = make();
    await connector.query("t", { $and: [{ org: "a" }, { org: "b", n: { $in: [1] }, gone: null }] });
    expect(calls).toContainEqual(["eq", "org", "a"]);
    expect(calls).toContainEqual(["eq", "org", "b"]);
    expect(calls).toContainEqual(["in", "n", [1]]);
    expect(calls).toContainEqual(["is", "gone", null]);
  });

  it("refuses unknown operators and names with a meaning in the REST query", async () => {
    const { connector } = make();
    for (const filter of [{ a: { $foo: 1 } }, { $or: [{ a: 1 }] }, { select: "*" }, { or: "(a.eq.1)" }, { "x(*)": 1 }]) {
      expect((await connector.query("t", filter)).success, JSON.stringify(filter)).toBe(false);
      await expect(connector.count("t", filter)).rejects.toThrow();
    }
    expect((await connector.aggregate("t", [{ $group: { _id: "$salaries(*)", n: { $sum: 1 } } }])).success).toBe(false);
  });
});
