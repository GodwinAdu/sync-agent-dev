// src/server.ts
function createServerConfig(options) {
  if (!options.apiKey) throw new Error("@syncagent/nextjs: apiKey is required");
  if (!options.connectionString) throw new Error("@syncagent/nextjs: connectionString is required");
  return {
    apiKey: options.apiKey,
    connectionString: options.connectionString,
    ...options.filter && { filter: options.filter },
    ...options.operations && { operations: options.operations },
    ...options.baseUrl && { baseUrl: options.baseUrl }
  };
}
function createServerConfigFromEnv(overrides) {
  const apiKey = overrides?.apiKey || process.env.SYNCAGENT_KEY || process.env.NEXT_PUBLIC_SYNCAGENT_KEY;
  const connectionString = overrides?.connectionString || process.env.DATABASE_URL || process.env.SYNCAGENT_CONNECTION_STRING;
  if (!apiKey) throw new Error("@syncagent/nextjs: Set SYNCAGENT_KEY environment variable");
  if (!connectionString) throw new Error("@syncagent/nextjs: Set DATABASE_URL environment variable");
  return createServerConfig({ apiKey, connectionString, ...overrides });
}
export {
  createServerConfig,
  createServerConfigFromEnv
};
