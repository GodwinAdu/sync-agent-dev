"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/server.ts
var server_exports = {};
__export(server_exports, {
  createServerConfig: () => createServerConfig,
  createServerConfigFromEnv: () => createServerConfigFromEnv
});
module.exports = __toCommonJS(server_exports);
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
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  createServerConfig,
  createServerConfigFromEnv
});
