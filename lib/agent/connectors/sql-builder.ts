/**
 * Turns the filter and pipeline objects the agent writes into parameterised SQL.
 *
 * Everything here comes from a language model, so nothing is trusted: values
 * always become parameters, names are always quoted and escaped, and anything
 * that isn't understood is an error. It must never be dropped or guessed at,
 * because a dropped condition widens what the query can reach.
 */

export interface SqlDialect {
  /** Quote and escape a table or column name. */
  quote(name: string): string;
  /** Placeholder for the nth parameter, counting from 1. */
  param(n: number): string;
  /** SQL for LIMIT/OFFSET. `ordered` says whether an ORDER BY comes before it. */
  page(limit: number | undefined, skip: number, ordered: boolean): string;
  /** COUNT(*) as an integer the driver returns as a number. */
  count: string;
}

export const MAX_ROWS = 1000;

export class SqlFilterError extends Error {}

function checkedName(name: unknown): string {
  if (typeof name !== "string" || name.length === 0 || name.length > 128 || name.includes("\0")) {
    throw new SqlFilterError(`Invalid table or column name: ${JSON.stringify(name)}`);
  }
  return name;
}

/** Quote a name by doubling the closing character, the escape every supported database uses. */
export function quoteWith(open: string, close: string) {
  return (name: string) => open + checkedName(name).split(close).join(close + close) + close;
}

function wholeNumber(value: unknown, what: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) throw new SqlFilterError(`${what} must be a whole number of 0 or more`);
  return n;
}

function isScalar(value: unknown): boolean {
  return value === null || typeof value !== "object" || value instanceof Date || Buffer.isBuffer(value);
}

const COMPARE: Record<string, string> = { $gt: ">", $gte: ">=", $lt: "<", $lte: "<=" };

function literalPattern(regex: unknown): string {
  if (typeof regex !== "string") throw new SqlFilterError("$regex must be text");
  const start = regex.startsWith("^");
  const end = regex.endsWith("$") && !regex.endsWith("\\$");
  const body = regex.slice(start ? 1 : 0, end ? -1 : undefined).replace(/^\.\*|\.\*$/g, "");
  const plain = body.replace(/\\([^A-Za-z0-9])/g, "$1");
  if (/[.*+?^${}()|[\]\\]/.test(body.replace(/\\[^A-Za-z0-9]/g, ""))) {
    throw new SqlFilterError(`This database can only search for plain text, not the pattern "${regex}"`);
  }
  const escaped = plain.replace(/[!%_[]/g, "!$&");
  return `${start ? "" : "%"}${escaped}${end ? "" : "%"}`;
}

/** Builds one statement and collects its parameters in order. */
export class SqlStatement {
  readonly values: any[] = [];

  constructor(private readonly dialect: SqlDialect) {}

  name(name: string): string {
    return this.dialect.quote(name);
  }

  value(value: any): string {
    if (value === undefined) throw new SqlFilterError("A value is missing");
    this.values.push(isScalar(value) ? value : JSON.stringify(value));
    return this.dialect.param(this.values.length);
  }

  /** Condition for a filter, or "" when the filter is empty. */
  condition(filter: Record<string, any>): string {
    if (filter === null || typeof filter !== "object" || Array.isArray(filter)) {
      throw new SqlFilterError("A filter must be an object");
    }
    const parts: string[] = [];
    for (const [key, value] of Object.entries(filter)) {
      if (key === "$and" || key === "$or" || key === "$nor") {
        if (!Array.isArray(value) || value.length === 0) throw new SqlFilterError(`${key} needs a list of filters`);
        const inner = value.map((f) => this.condition(f) || "1=1").map((c) => `(${c})`);
        const joined = `(${inner.join(key === "$and" ? " AND " : " OR ")})`;
        parts.push(key === "$nor" ? `NOT ${joined}` : joined);
      } else if (key.startsWith("$")) {
        throw new SqlFilterError(`Filter operator "${key}" is not supported for this database`);
      } else {
        parts.push(this.field(key, value));
      }
    }
    return parts.join(" AND ");
  }

  where(filter: Record<string, any>): string {
    const condition = this.condition(filter);
    return condition ? `WHERE ${condition}` : "";
  }

  private field(key: string, value: any): string {
    const column = this.name(key);
    if (value === undefined) throw new SqlFilterError(`The filter on "${key}" has no value`);
    if (value === null) return `${column} IS NULL`;
    if (isScalar(value)) return `${column} = ${this.value(value)}`;
    if (Array.isArray(value)) throw new SqlFilterError(`Use $in to match "${key}" against a list`);

    const entries = Object.entries(value);
    if (entries.length === 0) throw new SqlFilterError(`The filter on "${key}" is empty`);
    return entries
      .filter(([op]) => op !== "$options" || !("$regex" in value))
      .map(([op, operand]) => this.operator(column, op, operand, value))
      .join(" AND ");
  }

  private operator(column: string, op: string, operand: any, all: Record<string, any>): string {
    if (op in COMPARE) {
      if (!isScalar(operand) || operand === null) throw new SqlFilterError(`${op} needs a single value`);
      return `${column} ${COMPARE[op]} ${this.value(operand)}`;
    }
    switch (op) {
      case "$eq":
      case "$ne": {
        if (!isScalar(operand)) throw new SqlFilterError(`${op} needs a single value`);
        if (operand === null) return `${column} IS ${op === "$ne" ? "NOT " : ""}NULL`;
        return `${column} ${op === "$ne" ? "<>" : "="} ${this.value(operand)}`;
      }
      case "$in":
      case "$nin": {
        if (!Array.isArray(operand) || !operand.every(isScalar)) throw new SqlFilterError(`${op} needs a list of values`);
        if (operand.length === 0) return op === "$in" ? "1=0" : "1=1";
        return `${column} ${op === "$nin" ? "NOT " : ""}IN (${operand.map((v) => this.value(v)).join(", ")})`;
      }
      case "$exists":
        return `${column} IS ${operand ? "NOT " : ""}NULL`;
      case "$regex": {
        const pattern = this.value(literalPattern(operand));
        return String(all.$options ?? "").includes("i")
          ? `LOWER(${column}) LIKE LOWER(${pattern}) ESCAPE '!'`
          : `${column} LIKE ${pattern} ESCAPE '!'`;
      }
      default:
        throw new SqlFilterError(`Filter operator "${op}" is not supported for this database`);
    }
  }

  orderBy(sort?: Record<string, any>): string {
    const entries = Object.entries(sort ?? {});
    if (entries.length === 0) return "";
    return `ORDER BY ${entries.map(([k, dir]) => `${this.name(k)} ${Number(dir) < 0 ? "DESC" : "ASC"}`).join(", ")}`;
  }

  page(limit: number | undefined, skip: unknown, ordered: boolean): string {
    const rows = limit === undefined ? undefined : Math.min(wholeNumber(limit, "limit"), MAX_ROWS);
    return this.dialect.page(rows, wholeNumber(skip ?? 0, "skip"), ordered);
  }

  /** SELECT for the subset of aggregation pipelines that has an SQL equivalent. */
  pipeline(table: string, stages: Record<string, any>[]): string {
    let source = this.name(table);
    let depth = 0;
    let where: string[] = [];
    let sort: Record<string, any> | undefined;
    let limit: number | undefined;
    let skip = 0;

    const select = (columns: string, tail = "", final = false) => {
      const clause = where.length ? `WHERE ${where.map((w) => `(${w})`).join(" AND ")}` : "";
      const paged = limit !== undefined || skip > 0;
      const order = paged || final ? this.orderBy(sort) : "";
      const page = paged || final ? this.page(limit ?? MAX_ROWS, skip, Boolean(order)) : "";
      const sql = ["SELECT", columns, "FROM", source, clause, tail, order, page].filter(Boolean).join(" ");
      where = [];
      if (paged) { sort = undefined; limit = undefined; skip = 0; }
      return sql;
    };
    const nest = (sql: string) => { source = `(${sql}) AS q${++depth}`; };
    /** Finish the rows so far, so that the next stage sees only them. */
    const settle = () => { if (limit !== undefined || skip > 0) nest(select("*")); };

    for (const stage of stages) {
      const keys = Object.keys(stage ?? {});
      if (keys.length !== 1) throw new SqlFilterError("Each pipeline stage must have exactly one operator");
      const body = stage[keys[0]];
      switch (keys[0]) {
        case "$match": {
          settle();
          const condition = this.condition(body);
          if (condition) where.push(condition);
          break;
        }
        case "$sort":
          settle();
          sort = body;
          break;
        case "$skip":
          if (limit !== undefined) settle();
          skip += wholeNumber(body, "$skip");
          break;
        case "$limit":
          limit = Math.min(limit ?? MAX_ROWS, wholeNumber(body, "$limit"));
          break;
        case "$group": {
          settle();
          sort = undefined;
          const { columns, groupBy } = this.group(body);
          nest(select(columns, groupBy));
          break;
        }
        case "$count":
          settle();
          sort = undefined;
          nest(select(`${this.dialect.count} AS ${this.name(body)}`));
          break;
        default:
          throw new SqlFilterError(
            `Pipeline stage "${keys[0]}" is not supported for this database. Use $match, $group, $sort, $skip, $limit or $count.`
          );
      }
    }
    return select("*", "", true);
  }

  private column(ref: unknown): string {
    if (typeof ref !== "string" || !/^\$[^$]/.test(ref)) {
      throw new SqlFilterError(`Expected a field such as "$amount", got ${JSON.stringify(ref)}`);
    }
    return this.name(ref.slice(1));
  }

  private group(body: Record<string, any>): { columns: string; groupBy: string } {
    const { _id, ...totals } = body ?? {};
    const columns: string[] = [];
    const keys: string[] = [];
    if (_id !== null && _id !== undefined) {
      const parts: [string, unknown][] = typeof _id === "object" ? Object.entries(_id) : [["_id", _id]];
      for (const [alias, ref] of parts) {
        const column = this.column(ref);
        keys.push(column);
        columns.push(`${column} AS ${this.name(alias)}`);
      }
    }
    for (const [alias, spec] of Object.entries(totals)) {
      columns.push(`${this.accumulator(spec)} AS ${this.name(alias)}`);
    }
    if (columns.length === 0) throw new SqlFilterError("$group needs an _id or at least one total");
    return { columns: columns.join(", "), groupBy: keys.length ? `GROUP BY ${keys.join(", ")}` : "" };
  }

  private accumulator(spec: any): string {
    const [op, ...rest] = Object.keys(spec ?? {});
    if (!op || rest.length) throw new SqlFilterError("Each total needs exactly one operator, such as $sum");
    if (op === "$count" || (op === "$sum" && spec.$sum === 1)) return this.dialect.count;
    const fn = ({ $sum: "SUM", $avg: "AVG", $min: "MIN", $max: "MAX" } as Record<string, string>)[op];
    if (!fn) throw new SqlFilterError(`Total "${op}" is not supported. Use $sum, $avg, $min, $max or $count.`);
    return `${fn}(${this.column(spec[op])})`;
  }
}
