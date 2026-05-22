"use client";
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

// src/index.ts
var index_exports = {};
__export(index_exports, {
  GuestIdentificationForm: () => import_react2.GuestIdentificationForm,
  GuestIdentificationRequiredError: () => import_js.GuestIdentificationRequiredError,
  SyncAgentChat: () => import_react.SyncAgentChat,
  SyncAgentClient: () => import_js2.SyncAgentClient,
  SyncAgentCustomerChat: () => import_react.SyncAgentCustomerChat,
  SyncAgentProvider: () => import_react.SyncAgentProvider,
  createCustomerServerConfig: () => createCustomerServerConfig,
  createDualServerConfig: () => createDualServerConfig,
  createServerConfig: () => createServerConfig,
  createServerConfigFromEnv: () => createServerConfigFromEnv,
  detectPageContext: () => import_js2.detectPageContext,
  generateGuestIdentifier: () => import_js.generateGuestIdentifier,
  useCustomerChat: () => import_react.useCustomerChat,
  useDualChat: () => import_react.useDualChat,
  useSyncAgent: () => import_react.useSyncAgent,
  useSyncAgentClient: () => import_react.useSyncAgentClient,
  validateEmail: () => import_js.validateEmail,
  validateGuestForm: () => import_js.validateGuestForm,
  validateName: () => import_js.validateName
});
module.exports = __toCommonJS(index_exports);
var import_react = require("@syncagent/react");
var import_react2 = require("@syncagent/react");
var import_js = require("@syncagent/js");
var import_js2 = require("@syncagent/js");

// src/server.ts
function createServerConfig(options) {
  if (!options.apiKey) throw new Error("@syncagent/nextjs: apiKey is required");
  if (!options.connectionString && !options.toolsOnly) throw new Error("@syncagent/nextjs: connectionString is required (or set toolsOnly: true)");
  const config = {};
  for (const [key, value] of Object.entries(options)) {
    if (value !== void 0) config[key] = value;
  }
  return config;
}
function createServerConfigFromEnv(overrides) {
  const apiKey = overrides?.apiKey || process.env.SYNCAGENT_KEY || process.env.NEXT_PUBLIC_SYNCAGENT_KEY;
  const connectionString = overrides?.connectionString || process.env.DATABASE_URL || process.env.SYNCAGENT_CONNECTION_STRING;
  if (!apiKey) throw new Error("@syncagent/nextjs: Set SYNCAGENT_KEY environment variable");
  if (!connectionString && !overrides?.toolsOnly) throw new Error("@syncagent/nextjs: Set DATABASE_URL environment variable (or set toolsOnly: true)");
  return createServerConfig({ apiKey, connectionString, ...overrides });
}
function createCustomerServerConfig(options) {
  if (!options.externalUserId) {
    throw new Error("@syncagent/nextjs: externalUserId is required for customer mode");
  }
  return createServerConfig({ ...options, customerMode: true });
}
function createDualServerConfig(options) {
  if (!options.apiKey) {
    throw new Error("@syncagent/nextjs: apiKey is required");
  }
  if (!options.externalUserId) {
    throw new Error("@syncagent/nextjs: externalUserId is required for dual mode");
  }
  if (!options.connectionString && !options.toolsOnly) {
    throw new Error("@syncagent/nextjs: connectionString is required (or set toolsOnly: true)");
  }
  const { externalUserId, ...shared } = options;
  const db = createServerConfig(shared);
  const support = createServerConfig({
    ...shared,
    customerMode: true,
    externalUserId
  });
  return { db, support };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  GuestIdentificationForm,
  GuestIdentificationRequiredError,
  SyncAgentChat,
  SyncAgentClient,
  SyncAgentCustomerChat,
  SyncAgentProvider,
  createCustomerServerConfig,
  createDualServerConfig,
  createServerConfig,
  createServerConfigFromEnv,
  detectPageContext,
  generateGuestIdentifier,
  useCustomerChat,
  useDualChat,
  useSyncAgent,
  useSyncAgentClient,
  validateEmail,
  validateGuestForm,
  validateName
});
