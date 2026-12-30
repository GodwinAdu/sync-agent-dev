import type { CollectionSchema } from "./connectors";

export const DEFAULT_SENSITIVE_FIELDS = ["password", "token", "secret"];

const MASK = "••••••••";
const normalise = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Hide sensitive values before the model or the browser sees them. A field is
 * hidden when its name is listed, and also when it is text and its name contains
 * a listed name ("passwordHash"). A renamed field in an aggregation isn't caught.
 */
export function maskSensitive<T>(value: T, fields: string[] = DEFAULT_SENSITIVE_FIELDS): T {
  const names = fields.map(normalise).filter(Boolean);
  const visit = (current: any): any => {
    if (Array.isArray(current)) return current.map(visit);
    if (!current || typeof current !== "object" || Object.getPrototypeOf(current) !== Object.prototype) return current;
    return Object.fromEntries(
      Object.entries(current).map(([key, inner]) => {
        const name = normalise(key);
        const hide = inner !== null && inner !== undefined &&
          (names.includes(name) || (typeof inner === "string" && names.some((n) => name.includes(n))));
        return [key, hide ? MASK : visit(inner)];
      })
    );
  };
  return names.length ? visit(value) : value;
}

/** Whether a field's own values are sensitive, going by its name ("user.password", "resetToken"). */
export function isSensitive(field: unknown, fields: string[] = DEFAULT_SENSITIVE_FIELDS): boolean {
  const name = normalise(String(field));
  return fields.map(normalise).some((n) => n !== "" && name.includes(n));
}

/** The schema without example values of sensitive fields: the model sees those examples. */
export function hideSensitiveSamples(schema: CollectionSchema[], fields: string[]): CollectionSchema[] {
  return schema.map((collection) => ({
    ...collection,
    fields: collection.fields.map((f) => (isSensitive(f.name, fields) ? { name: f.name, type: f.type } : f)),
  }));
}
