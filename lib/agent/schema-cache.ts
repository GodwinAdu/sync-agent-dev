import { createHash } from "node:crypto";
import Project from "@/lib/models/project";
import type { CollectionSchema, DBConnector } from "./connectors";

const MAX_AGE_MS = 5 * 60 * 1000;
const MAX_ENTRIES = 100;
const memory = new Map<string, { schema: CollectionSchema[]; at: number }>();

/** Identifies one database of one project, without keeping the connection string. */
export function databaseKey(projectId: unknown, connectionString: string): string {
  return createHash("sha256").update(`${projectId}\n${connectionString}`).digest("hex");
}

/**
 * The schema of a project's database, read again when it is 5 minutes old.
 *
 * It is cached per database, not per project, because an app may use one database
 * per tenant. Sample values stay in memory: they are real data, so only names,
 * types and counts are saved.
 */
export async function loadSchema(
  project: any,
  connector: Pick<DBConnector, "discoverSchema">,
  connectionString: string,
  options: { refresh?: boolean } = {}
): Promise<CollectionSchema[]> {
  const key = databaseKey(project._id, connectionString);
  if (!options.refresh) {
    // "Refresh schema" in the dashboard clears schemaCachedAt
    const savedAt = project.schemaCachedAt ? new Date(project.schemaCachedAt).getTime() : 0;
    const cached = memory.get(key);
    if (savedAt && cached && Date.now() - cached.at < MAX_AGE_MS) return cached.schema;
    const saved = Object.values(project.schemaCache ?? {}) as CollectionSchema[];
    if (project.schemaCacheKey === key && Date.now() - savedAt < MAX_AGE_MS && saved.length > 0) return saved;
  }

  const schema = await connector.discoverSchema();
  memory.delete(key);
  memory.set(key, { schema, at: Date.now() });
  if (memory.size > MAX_ENTRIES) memory.delete(memory.keys().next().value!);

  if (schema.length > 0) {
    const schemaCache = Object.fromEntries(
      schema.map((s) => [s.name, { ...s, fields: s.fields.map(({ name, type }) => ({ name, type })) }])
    );
    await Project.updateOne({ _id: project._id }, { $set: { schemaCache, schemaCacheKey: key, schemaCachedAt: new Date() } });
  }
  return schema;
}
