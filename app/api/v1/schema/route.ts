import { authenticateApiKey } from "@/lib/auth/api-key";
import { filterSchema } from "@/lib/agent/customer/customer-agent";
import { loadSchema } from "@/lib/agent/schema-cache";
import { createConnector } from "@/lib/agent/connectors";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  const auth = await authenticateApiKey(request);
  if (auth instanceof Response) {
    const headers = new Headers(auth.headers);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
    return new Response(auth.body, { status: auth.status, headers });
  }

  const { project, logRequest } = auth;
  const { connectionString } = await request.json();
  const startTime = Date.now();

  if (!connectionString) {
    logRequest({ status: 400, latencyMs: Date.now() - startTime, error: "connectionString is required" });
    return Response.json({ error: "connectionString is required" }, { status: 400, headers: CORS_HEADERS });
  }

  try {
    const connector = createConnector(project.dbType, connectionString);
    await connector.connect();
    let found;
    try {
      found = await loadSchema(project, connector, connectionString, { refresh: true });
    } finally {
      await connector.disconnect().catch(() => {});
    }
    // Names and types only, of the collections this project allows. Samples are real data.
    const schema = filterSchema(found, project.allowedCollections, project.blockedCollections)
      .map((s) => ({ ...s, fields: s.fields.map(({ name, type }) => ({ name, type })) }));

    logRequest({ status: 200, latencyMs: Date.now() - startTime });
    return Response.json({ success: true, dbType: project.dbType, collections: schema }, { headers: CORS_HEADERS });
  } catch (e: any) {
    logRequest({ status: 500, latencyMs: Date.now() - startTime, error: e.message });
    return Response.json({ error: `Failed to connect: ${e.message}` }, { status: 500, headers: CORS_HEADERS });
  }
}
