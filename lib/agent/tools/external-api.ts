/**
 * External API tool factory.
 * Converts enabled integrations from the project's ExternalApiConfiguration
 * into Vercel AI SDK tool() instances with Zod-validated parameters.
 *
 * Follows the same pattern as createActionTools: factory function → Record<string, any> → merged into allTools.
 */

import { tool } from "ai";
import { z } from "zod";
import ExternalApiConfiguration, {
  IExternalApiIntegration,
} from "@/lib/models/external-api-configuration";
import { ExternalApiService } from "./external-api-service";
import { extractPlaceholders } from "./external-api-template";

export interface ExternalApiToolContext {
  projectId: string;
  conversationId: string;
}

/**
 * Creates external API tools from the project's ExternalApiConfiguration.
 * Returns Record<string, any> compatible with the existing tool merge pattern.
 *
 * - Loads the ExternalApiConfiguration for the given projectId
 * - Returns {} if no config or no integrations
 * - Creates one ExternalApiService instance per invocation (scoped to conversation)
 * - For each enabled integration: extracts placeholders, builds Zod schema, creates tool()
 *
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 8.1, 8.2, 8.3
 */
export async function createExternalApiTools(
  context: ExternalApiToolContext
): Promise<Record<string, any>> {
  // Load configuration for this project
  const config = await ExternalApiConfiguration.findOne({
    projectId: context.projectId,
  }).lean();

  if (!config || !config.integrations || config.integrations.length === 0) {
    return {};
  }

  // Filter to enabled integrations only
  const enabledIntegrations = (
    config.integrations as IExternalApiIntegration[]
  ).filter((integration) => integration.enabled);

  if (enabledIntegrations.length === 0) {
    return {};
  }

  // Create a single ExternalApiService instance scoped to this conversation
  const service = new ExternalApiService({
    projectId: context.projectId,
    conversationId: context.conversationId,
  });

  const tools: Record<string, any> = {};

  for (const integration of enabledIntegrations) {
    // Extract placeholders from URL template and request template (POST body)
    const urlPlaceholders = extractPlaceholders(integration.endpointUrlTemplate);
    let bodyPlaceholders: string[] = [];
    if (integration.httpMethod === "POST" && integration.requestTemplate) {
      bodyPlaceholders = extractPlaceholders(integration.requestTemplate);
    }

    // Deduplicate placeholders
    const allPlaceholders = Array.from(
      new Set([...urlPlaceholders, ...bodyPlaceholders])
    );

    // Build Zod schema: each placeholder → z.string().describe(name)
    const schemaShape: Record<string, z.ZodString> = {};
    for (const placeholder of allPlaceholders) {
      schemaShape[placeholder] = z.string().describe(placeholder);
    }

    const inputSchema =
      allPlaceholders.length > 0
        ? z.object(schemaShape)
        : z.object({});

    // Create the tool instance
    tools[integration.name] = tool({
      description: integration.description,
      inputSchema,
      execute: async (params: Record<string, string>) => {
        const result = await service.execute(integration, params);
        return result;
      },
    });
  }

  return tools;
}
