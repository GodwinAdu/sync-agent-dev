import { describe, it, expect } from "vitest";
import {
  resolveDotPath,
  extractResponseFields,
  IResponseMapping,
} from "./external-api-response";

describe("resolveDotPath", () => {
  it("resolves a top-level key", () => {
    expect(resolveDotPath({ status: "active" }, "status")).toBe("active");
  });

  it("resolves a nested path", () => {
    const obj = { data: { shipment: { status: "delivered" } } };
    expect(resolveDotPath(obj, "data.shipment.status")).toBe("delivered");
  });

  it("resolves a deeply nested path", () => {
    const obj = { a: { b: { c: { d: { e: 42 } } } } };
    expect(resolveDotPath(obj, "a.b.c.d.e")).toBe(42);
  });

  it("returns undefined when a segment is missing", () => {
    const obj = { data: { shipment: {} } };
    expect(resolveDotPath(obj, "data.shipment.status")).toBeUndefined();
  });

  it("returns undefined when an intermediate segment is missing", () => {
    const obj = { data: {} };
    expect(resolveDotPath(obj, "data.shipment.status")).toBeUndefined();
  });

  it("returns undefined when the root key is missing", () => {
    expect(resolveDotPath({}, "missing")).toBeUndefined();
  });

  it("returns undefined when traversing through a null value", () => {
    const obj = { data: null };
    expect(resolveDotPath(obj as any, "data.nested")).toBeUndefined();
  });

  it("returns undefined when traversing through a primitive", () => {
    const obj = { data: "string_value" };
    expect(resolveDotPath(obj, "data.nested")).toBeUndefined();
  });

  it("resolves to a falsy value (0) correctly", () => {
    const obj = { count: 0 };
    expect(resolveDotPath(obj, "count")).toBe(0);
  });

  it("resolves to a falsy value (empty string) correctly", () => {
    const obj = { name: "" };
    expect(resolveDotPath(obj, "name")).toBe("");
  });

  it("resolves to a falsy value (false) correctly", () => {
    const obj = { enabled: false };
    expect(resolveDotPath(obj, "enabled")).toBe(false);
  });

  it("resolves to null correctly", () => {
    const obj = { value: null };
    expect(resolveDotPath(obj, "value")).toBeNull();
  });

  it("resolves to an array value", () => {
    const obj = { items: [1, 2, 3] };
    expect(resolveDotPath(obj, "items")).toEqual([1, 2, 3]);
  });

  it("resolves to a nested object", () => {
    const obj = { data: { nested: { key: "val" } } };
    expect(resolveDotPath(obj, "data.nested")).toEqual({ key: "val" });
  });
});

describe("extractResponseFields", () => {
  it("extracts multiple fields with aliases", () => {
    const responseBody = {
      data: {
        shipment: {
          status: "in_transit",
          eta: "2024-01-15",
          carrier: "FedEx",
        },
      },
    };

    const mappings: IResponseMapping[] = [
      { sourcePath: "data.shipment.status", alias: "status" },
      { sourcePath: "data.shipment.eta", alias: "estimated_arrival" },
      { sourcePath: "data.shipment.carrier", alias: "carrier_name" },
    ];

    const result = extractResponseFields(responseBody, mappings);

    expect(result).toEqual({
      status: "in_transit",
      estimated_arrival: "2024-01-15",
      carrier_name: "FedEx",
    });
  });

  it("returns null for missing paths", () => {
    const responseBody = { data: { shipment: { status: "delivered" } } };

    const mappings: IResponseMapping[] = [
      { sourcePath: "data.shipment.status", alias: "status" },
      { sourcePath: "data.shipment.tracking_url", alias: "url" },
    ];

    const result = extractResponseFields(responseBody, mappings);

    expect(result).toEqual({
      status: "delivered",
      url: null,
    });
  });

  it("returns an empty object when mappings are empty", () => {
    const responseBody = { data: { key: "value" } };
    const result = extractResponseFields(responseBody, []);
    expect(result).toEqual({});
  });

  it("all paths missing resolves all to null", () => {
    const responseBody = {};
    const mappings: IResponseMapping[] = [
      { sourcePath: "a.b.c", alias: "first" },
      { sourcePath: "x.y.z", alias: "second" },
    ];

    const result = extractResponseFields(responseBody, mappings);

    expect(result).toEqual({
      first: null,
      second: null,
    });
  });

  it("preserves falsy values (0, empty string, false) without converting to null", () => {
    const responseBody = {
      count: 0,
      name: "",
      enabled: false,
    };

    const mappings: IResponseMapping[] = [
      { sourcePath: "count", alias: "total" },
      { sourcePath: "name", alias: "display_name" },
      { sourcePath: "enabled", alias: "is_active" },
    ];

    const result = extractResponseFields(responseBody, mappings);

    expect(result).toEqual({
      total: 0,
      display_name: "",
      is_active: false,
    });
  });

  it("handles a single mapping correctly", () => {
    const responseBody = { result: { id: "abc-123" } };
    const mappings: IResponseMapping[] = [
      { sourcePath: "result.id", alias: "order_id" },
    ];

    const result = extractResponseFields(responseBody, mappings);
    expect(result).toEqual({ order_id: "abc-123" });
  });

  it("discards non-mapped response data", () => {
    const responseBody = {
      data: { a: 1, b: 2, c: 3 },
      metadata: { page: 1 },
    };

    const mappings: IResponseMapping[] = [
      { sourcePath: "data.a", alias: "value_a" },
    ];

    const result = extractResponseFields(responseBody, mappings);

    expect(result).toEqual({ value_a: 1 });
    expect(Object.keys(result)).toHaveLength(1);
  });

  it("handles null value at resolved path by returning null (not undefined)", () => {
    const responseBody = { data: { value: null } };
    const mappings: IResponseMapping[] = [
      { sourcePath: "data.value", alias: "result" },
    ];

    const result = extractResponseFields(responseBody, mappings);
    // null is a valid resolved value — it's explicitly set in the response
    expect(result).toEqual({ result: null });
  });
});
