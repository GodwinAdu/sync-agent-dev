import { authenticateApiKey } from "@/lib/auth/api-key";
import { createConnector } from "@/lib/agent/connectors";

export async function POST(request: Request) {
  const auth = await authenticateApiKey(request);
  if (auth instanceof Response) return auth;

  const { project, logRequest } = auth;
  const { connectionString } = await request.json();
  const startTime = Date.now();

  if (!connectionString) {
    logRequest({ status: 400, latencyMs: Date.now() - startTime, error: "connectionString is required" });
    return Response.json({ error: "connectionString is required" }, { status: 400 });
  }

  try {
    const connector = createConnector(project.dbType, connectionString);
    await connector.connect();
    const schema = await connector.discoverSchema();
    await connector.disconnect();

    project.schemaCache = Object.fromEntries(schema.map((s) => [s.name, s]));
    project.schemaCachedAt = new Date();
    await project.save();

    logRequest({ status: 200, latencyMs: Date.now() - startTime });
    return Response.json({ success: true, dbType: project.dbType, collections: schema });
  } catch (e: any) {
    logRequest({ status: 500, latencyMs: Date.now() - startTime, error: e.message });
    return Response.json({ error: `Failed to connect: ${e.message}` }, { status: 500 });
  }
}
