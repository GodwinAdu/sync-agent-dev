import { openai } from "@ai-sdk/openai";
import { generateText } from "ai";
import type { DBConnector, CollectionSchema } from "@/lib/agent/connectors";

// ── Types ────────────────────────────────────────────────────────────────────

interface ToolExecution {
  tool: string;
  args: any;
  result: any;
  success: boolean;
  durationMs: number;
}

interface StrategyAttempt {
  strategy: string;
  success: boolean;
  error?: string;
  toolsUsed: string[];
}

export interface OrchestratorEvent {
  type: "status" | "tool_call" | "retry" | "strategy_switch" | "self_heal" | "done";
  message: string;
  data?: any;
}

type EventCallback = (event: OrchestratorEvent) => void;

// ── Autonomous Orchestrator ──────────────────────────────────────────────────

export class AgentOrchestrator {
  private history: ToolExecution[] = [];
  private strategyAttempts: StrategyAttempt[] = [];
  private onEvent: EventCallback = () => {};

  setEventCallback(cb: EventCallback) {
    this.onEvent = cb;
  }

  private emit(type: OrchestratorEvent["type"], message: string, data?: any) {
    this.onEvent({ type, message, data });
  }

  /**
   * Execute a tool with automatic error recovery.
   * If it fails, tries up to `maxRetries` alternative approaches.
   */
  async executeWithRecovery<T>(
    toolName: string,
    executor: () => Promise<T>,
    recovery: (error: string, attempt: number) => Promise<T>,
    maxRetries = 3
  ): Promise<T> {
    const start = Date.now();
    try {
      const result = await executor();
      this.history.push({ tool: toolName, args: null, result, success: true, durationMs: Date.now() - start });
      return result;
    } catch (e: any) {
      this.emit("retry", `${toolName} failed: ${e.message}. Trying alternative approach...`);
      for (let i = 0; i < maxRetries; i++) {
        try {
          this.emit("self_heal", `Self-healing attempt ${i + 1}/${maxRetries} for ${toolName}`);
          const result = await recovery(e.message, i);
          this.history.push({ tool: toolName, args: null, result, success: true, durationMs: Date.now() - start });
          return result;
        } catch (retryErr: any) {
          if (i === maxRetries - 1) {
            this.history.push({ tool: toolName, args: null, result: retryErr.message, success: false, durationMs: Date.now() - start });
            throw retryErr;
          }
        }
      }
      throw e;
    }
  }

  /**
   * Dynamically create a tool at runtime based on what the agent needs.
   * This lets the agent build its own tools when existing ones aren't enough.
   */
  createDynamicTool(
    connector: DBConnector,
    schema: CollectionSchema[],
    taskDescription: string
  ): Record<string, any> {
    const tools: Record<string, any> = {};

    // Cross-collection search — search a term across all collections
    tools.cross_collection_search = {
      description: "Search for a value across ALL collections. Finds matching records everywhere.",
      execute: async (args: { searchTerm: string; field?: string }) => {
        const results: Record<string, any[]> = {};
        for (const s of schema) {
          try {
            const filter = args.field
              ? { [args.field]: { $regex: args.searchTerm, $options: "i" } }
              : {};
            const res = await connector.query(s.name, filter, { limit: 5 });
            if (res.success && res.data && res.data.length > 0) {
              // If no specific field, do a client-side text search
              const matches = args.field
                ? res.data
                : res.data.filter((doc: any) =>
                    JSON.stringify(doc).toLowerCase().includes(args.searchTerm.toLowerCase())
                  );
              if (matches.length > 0) results[s.name] = matches;
            }
          } catch { /* skip inaccessible collections */ }
        }
        return { success: true, results, collectionsSearched: schema.length, collectionsWithMatches: Object.keys(results).length };
      },
    };

    // Multi-collection aggregation — run the same aggregation across multiple collections
    tools.multi_collection_aggregate = {
      description: "Run the same aggregation pipeline across multiple collections and combine results.",
      execute: async (args: { collections: string[]; pipeline: any[] }) => {
        const results: Record<string, any> = {};
        for (const col of args.collections) {
          try {
            const res = await connector.aggregate(col, args.pipeline);
            if (res.success) results[col] = res.data;
          } catch { /* skip */ }
        }
        return { success: true, results };
      },
    };

    // Data comparison — compare two collections or two time periods
    tools.compare_data = {
      description: "Compare data between two collections, or two filters on the same collection.",
      execute: async (args: { collection: string; filterA: any; filterB: any; labelA?: string; labelB?: string }) => {
        const [a, b] = await Promise.all([
          connector.count(args.collection, args.filterA),
          connector.count(args.collection, args.filterB),
        ]);
        const diff = a - b;
        const pct = b !== 0 ? ((diff / b) * 100).toFixed(1) : "N/A";
        return {
          success: true,
          [args.labelA || "A"]: a,
          [args.labelB || "B"]: b,
          difference: diff,
          percentChange: pct,
        };
      },
    };

    // Schema diff — compare two collections' schemas
    tools.compare_schemas = {
      description: "Compare the schemas of two collections to find differences.",
      execute: async (args: { collectionA: string; collectionB: string }) => {
        const a = schema.find(s => s.name.toLowerCase() === args.collectionA.toLowerCase());
        const b = schema.find(s => s.name.toLowerCase() === args.collectionB.toLowerCase());
        if (!a || !b) return { success: false, error: "Collection not found" };
        const fieldsA = new Set(a.fields.map((f: any) => f.name));
        const fieldsB = new Set(b.fields.map((f: any) => f.name));
        return {
          success: true,
          onlyInA: [...fieldsA].filter(f => !fieldsB.has(f)),
          onlyInB: [...fieldsB].filter(f => !fieldsA.has(f)),
          common: [...fieldsA].filter(f => fieldsB.has(f)),
        };
      },
    };

    // Data health check — find nulls, empty strings, orphans
    tools.data_health_check = {
      description: "Analyze data quality: find null fields, empty values, and data distribution issues.",
      execute: async (args: { collection: string }) => {
        const s = schema.find(c => c.name.toLowerCase() === args.collection.toLowerCase());
        if (!s) return { success: false, error: "Collection not found" };
        const total = await connector.count(args.collection, {});
        const issues: { field: string; issue: string; count: number }[] = [];
        for (const field of s.fields) {
          if (field.name === "_id" || field.name === "id") continue;
          try {
            const nullCount = await connector.count(args.collection, { [field.name]: null });
            if (nullCount > 0) issues.push({ field: field.name, issue: "null values", count: nullCount });
          } catch { /* skip */ }
        }
        return { success: true, collection: args.collection, totalRecords: total, issues, issueCount: issues.length };
      },
    };

    return tools;
  }

  /**
   * Analyze an error and generate a fix strategy using AI.
   */
  async analyzeAndFix(
    error: string,
    query: string,
    schema: CollectionSchema[],
    previousAttempts: string[]
  ): Promise<{ fixedQuery: string; explanation: string }> {
    try {
      const result = await generateText({
        model: openai("gpt-4o-mini"),
        prompt: `You are a database error recovery expert. Fix this query.

Error: ${error}
Failed query/operation: ${query}
Schema: ${JSON.stringify(schema.map(s => ({ name: s.name, fields: s.fields.map((f: any) => f.name) })))}
Previous failed attempts: ${previousAttempts.join("; ")}

Return ONLY a JSON object: { "fixedQuery": "...", "explanation": "..." }
The fixedQuery should be a corrected version. The explanation should be one sentence.`,
        temperature: 0.2,
      });
      return JSON.parse(result.text);
    } catch {
      return { fixedQuery: query, explanation: "Could not auto-fix, returning original" };
    }
  }

  /**
   * Plan a multi-step task by breaking it into sub-tasks.
   */
  async planTask(
    task: string,
    schema: CollectionSchema[],
    availableTools: string[]
  ): Promise<{ steps: { tool: string; description: string; args: any }[] }> {
    try {
      const result = await generateText({
        model: openai("gpt-4o-mini"),
        prompt: `You are a database task planner. Break this task into steps.

Task: ${task}
Available tools: ${availableTools.join(", ")}
Schema: ${JSON.stringify(schema.map(s => ({ name: s.name, fields: s.fields.map((f: any) => f.name), count: s.documentCount })))}

Return ONLY a JSON object: { "steps": [{ "tool": "tool_name", "description": "what this step does", "args": {} }] }
Keep it minimal — fewest steps possible.`,
        temperature: 0.2,
      });
      return JSON.parse(result.text);
    } catch {
      return { steps: [] };
    }
  }

  getHistory(): ToolExecution[] {
    return this.history;
  }

  getAttempts(): StrategyAttempt[] {
    return this.strategyAttempts;
  }

  clearHistory() {
    this.history = [];
    this.strategyAttempts = [];
  }
}

export const agentOrchestrator = new AgentOrchestrator();
