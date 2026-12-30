import { openai } from "@ai-sdk/openai";
import { generateText } from "ai";
import type { CollectionSchema } from "@/lib/agent/connectors";
import { WRITE_TOOLS } from "./tools/confirm-writes";

export interface OrchestratorEvent {
  type: "retry" | "self_heal" | "recovered" | "failed" | "schema_refresh";
  message: string;
  data?: any;
}

type EventCallback = (event: OrchestratorEvent) => void;

const SCHEMA_ERROR_PATTERNS = [
  "not found", "doesn't exist", "does not exist", "unknown collection",
  "unknown table", "no such table", "no such collection", "invalid collection",
  "relation", "unknown column", "unknown field", "field not found",
  "ns not found", "doesn't have field",
];

function isSchemaError(error: string): boolean {
  const lower = error.toLowerCase();
  return SCHEMA_ERROR_PATTERNS.some(p => lower.includes(p));
}

/**
 * AgentOrchestrator — self-healing wrapper for tool executions.
 *
 * When a tool call fails, it:
 * 1. Retries the tool once (transient errors)
 * 2. If the error looks schema-related, triggers a schema refresh
 * 3. Uses AI to analyze the error and suggest what went wrong
 * 4. Returns a structured error the model can learn from instead of crashing
 */
export class AgentOrchestrator {
  private onEvent: EventCallback = () => {};
  private onSchemaStale: (() => Promise<CollectionSchema[]>) | null = null;
  private schemaRefreshed = false;

  setEventCallback(cb: EventCallback) {
    this.onEvent = cb;
  }

  /**
   * Set a callback that refreshes the schema from the database.
   * Called automatically when a schema-related error is detected.
   */
  setSchemaRefresher(cb: () => Promise<CollectionSchema[]>) {
    this.onSchemaStale = cb;
  }

  private emit(type: OrchestratorEvent["type"], message: string, data?: any) {
    this.onEvent({ type, message, data });
  }

  /**
   * Wrap a tool's execute function with self-healing.
   */
  wrapToolExecute(
    toolName: string,
    originalExecute: (args: any) => Promise<any>,
    schema: CollectionSchema[]
  ): (args: any) => Promise<any> {
    // A write that failed may still have happened, so it is never repeated here
    if (WRITE_TOOLS.includes(toolName) || toolName === "confirm_write") {
      return async (args: any) => {
        try {
          return await originalExecute(args);
        } catch (error: any) {
          return { success: false, error: error.message || String(error), note: "Check whether the change was made before trying again." };
        }
      };
    }

    return async (args: any) => {
      // First attempt
      try {
        const result = await originalExecute(args);

        // Check soft errors for schema issues
        if (result && result.success === false && result.error && isSchemaError(result.error)) {
          const refreshed = await this.trySchemaRefresh(result.error);
          if (refreshed) {
            // Retry after schema refresh
            try {
              const retryResult = await originalExecute(args);
              this.emit("recovered", `${toolName} succeeded after schema refresh`);
              return retryResult;
            } catch { /* fall through to return original error */ }
          }
        }

        return result;
      } catch (firstError: any) {
        const errorMsg = firstError.message || String(firstError);

        // If schema-related, try refreshing schema first before normal retry
        if (isSchemaError(errorMsg)) {
          const refreshed = await this.trySchemaRefresh(errorMsg);
          if (refreshed) {
            try {
              const result = await originalExecute(args);
              this.emit("recovered", `${toolName} succeeded after schema refresh`);
              return result;
            } catch { /* fall through to normal retry */ }
          }
        }

        this.emit("retry", `${toolName} threw an error: ${errorMsg}. Retrying...`);

        // Second attempt — simple retry for transient errors
        try {
          const result = await originalExecute(args);
          this.emit("recovered", `${toolName} succeeded on retry`);
          return result;
        } catch (secondError: any) {
          const secondMsg = secondError.message || String(secondError);
          this.emit("self_heal", `${toolName} failed again. Analyzing error...`);

          const analysis = await this.analyzeError(toolName, args, secondMsg, schema);
          this.emit("failed", `${toolName} failed: ${analysis}`);

          return {
            success: false,
            error: secondMsg,
            recovery_hint: analysis,
            failed_tool: toolName,
            failed_args: args,
          };
        }
      }
    };
  }

  /**
   * Try to refresh the schema. Only does it once per request to avoid loops.
   */
  private async trySchemaRefresh(error: string): Promise<boolean> {
    if (this.schemaRefreshed || !this.onSchemaStale) return false;
    this.schemaRefreshed = true;
    this.emit("schema_refresh", `Schema may be stale (${error.slice(0, 80)}). Refreshing...`);
    try {
      await this.onSchemaStale();
      return true;
    } catch {
      return false;
    }
  }

  private async analyzeError(
    toolName: string,
    args: any,
    error: string,
    schema: CollectionSchema[]
  ): Promise<string> {
    try {
      const schemaNames = schema.map(s => s.name).join(", ");
      const result = await generateText({
        model: openai("gpt-4o-mini"),
        prompt: `A database tool "${toolName}" failed.
Args: ${JSON.stringify(args).slice(0, 500)}
Error: ${error}
Available collections: ${schemaNames}

In ONE sentence, explain what likely went wrong and suggest a fix. Be specific.`,
        temperature: 0.1,
        maxOutputTokens: 100,
      });
      return result.text;
    } catch {
      return `Tool "${toolName}" failed with: ${error}. Try a different approach.`;
    }
  }
}
