import { openai } from "@ai-sdk/openai";
import { streamText, convertToModelMessages, stepCountIs } from "ai";
import { authenticateApiKey } from "@/lib/auth/api-key";
import { createConnector } from "@/lib/agent/connectors";
import { createAgentTools } from "@/lib/agent/tools/database";
import { buildSystemPrompt } from "@/lib/agent/system-prompt";
import type { CollectionSchema } from "@/lib/agent/connectors";

export const maxDuration = 120;

const connectorCache = new Map<string, { connector: any; expiresAt: number }>();
const CACHE_TTL = 2 * 60 * 1000; // 2 minutes — short enough to recover from wrong-db issues

async function getConnector(cacheKey: string, dbType: string, connectionString: string) {
  const cached = connectorCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.connector;

  const connector = createConnector(dbType, connectionString);
  await connector.connect();
  connectorCache.set(cacheKey, { connector, expiresAt: Date.now() + CACHE_TTL });
  return connector;
}

export async function POST(request: Request) {
  const auth = await authenticateApiKey(request);
  if (auth instanceof Response) return auth;

  const { project, logRequest } = auth;
  const body = await request.json();
  const { messages, connectionString, clientTools } = body;
  const startTime = Date.now();

  if (!messages || !Array.isArray(messages)) {
    logRequest({ status: 400, latencyMs: Date.now() - startTime, error: "messages array is required" });
    return Response.json({ error: "messages array is required" }, { status: 400 });
  }
  if (!connectionString) {
    logRequest({ status: 400, latencyMs: Date.now() - startTime, error: "connectionString is required" });
    return Response.json({ error: "connectionString is required — pass it via the SDK config" }, { status: 400 });
  }

  try {
    // Cache key = project + hash of connection string (so different DBs don't collide)
    const cacheKey = `${project._id}_${simpleHash(connectionString)}`;
    const connector = await getConnector(cacheKey, project.dbType, connectionString);

    // Schema discovery — use project cache if fresh (and non-empty)
    let schema: CollectionSchema[];
    const cacheAge = project.schemaCachedAt
      ? Date.now() - new Date(project.schemaCachedAt).getTime()
      : Infinity;

    const hasFreshCache =
      cacheAge < 60 * 60 * 1000 &&
      project.schemaCache &&
      Object.keys(project.schemaCache).length > 0;

    if (hasFreshCache) {
      schema = Object.values(project.schemaCache) as CollectionSchema[];
    } else {
      schema = await connector.discoverSchema();
      if (schema.length > 0) {
        project.schemaCache = Object.fromEntries(schema.map((s: CollectionSchema) => [s.name, s]));
        project.schemaCachedAt = new Date();
        await project.save();
      }
    }

    const tools = createAgentTools(
      connector,
      schema,
      project.allowedOperations,
      project.allowedCollections,
      project.blockedCollections
    );

    const systemPrompt = buildSystemPrompt(
      project.name,
      project.dbType,
      schema,
      project.allowedOperations
    );

    // Merge server DB tools with client-defined tools
    let allTools = { ...tools };
    if (clientTools && typeof clientTools === "object") {
      for (const [name, def] of Object.entries(clientTools) as [string, any][]) {
        allTools[`client_${name}`] = {
          description: def.description || name,
          inputSchema: jsonSchemaFromParams(def.inputSchema || {}),
          execute: async (args: any) => {
            // Return a marker — the streaming response will signal the client to execute this
            return { __clientToolCall: true, name, args };
          },
        };
      }
    }

    const result = streamText({
      model: openai("gpt-4o-mini"),
      system: systemPrompt,
      messages: await convertToModelMessages(messages),
      tools: allTools,
      maxOutputTokens: 4096,
      temperature: 0.3,
      stopWhen: stepCountIs(50),
    });

    logRequest({ status: 200, latencyMs: Date.now() - startTime, toolsUsed: Object.keys(allTools) });
    return result.toTextStreamResponse();
  } catch (e: any) {
    logRequest({ status: 500, latencyMs: Date.now() - startTime, error: e.message });
    return Response.json({ error: `Agent error: ${e.message}` }, { status: 500 });
  }
}

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36);
}

function jsonSchemaFromParams(params: Record<string, any>) {
  const properties: Record<string, any> = {};
  const required: string[] = [];
  for (const [key, val] of Object.entries(params)) {
    properties[key] = { type: val.type || "string", description: val.description };
    if (val.enum) properties[key].enum = val.enum;
    if (val.required !== false) required.push(key);
  }
  return { type: "object" as const, properties, required };
}
