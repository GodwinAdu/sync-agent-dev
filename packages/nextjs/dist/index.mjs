"use client";

// src/index.ts
import {
  SyncAgentChat,
  SyncAgentCustomerChat,
  SyncAgentProvider,
  useSyncAgent,
  useSyncAgentClient,
  useCustomerChat,
  useDualChat
} from "@syncagent/react";
import { GuestIdentificationForm } from "@syncagent/react";
import {
  GuestIdentificationRequiredError,
  validateGuestForm,
  validateName,
  validateEmail,
  generateGuestIdentifier
} from "@syncagent/js";
import { SyncAgentClient, detectPageContext } from "@syncagent/js";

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
export {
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
};
