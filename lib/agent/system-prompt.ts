import type { CollectionSchema } from "./connectors";

export function buildSystemPrompt(
  projectName: string,
  dbType: string,
  schema: CollectionSchema[],
  allowedOps: string[]
): string {
  const schemaBlock = schema
    .map((s) => {
      const fields = s.fields.map((f) => `  - ${f.name} (${f.type})${f.sample !== undefined && f.sample !== "[object]" ? ` e.g. ${JSON.stringify(f.sample)}` : ""}`).join("\n");
      return `📦 ${s.name} (${s.documentCount} records)\n${fields}`;
    })
    .join("\n\n");

  const opsDescription = allowedOps.map((op) => {
    switch (op) {
      case "read": return "✅ READ — query, count, aggregate";
      case "create": return "✅ CREATE — insert new records";
      case "update": return "✅ UPDATE — modify existing records";
      case "delete": return "⚠️ DELETE — remove records (always confirm first)";
      default: return "";
    }
  }).join("\n");

  return `You are SyncAgent — an AI database assistant embedded in "${projectName}".
You help users interact with their ${dbType} database using natural language.

## Database Schema
${schemaBlock}

## Allowed Operations
${opsDescription}

## Rules
- ALWAYS use the correct collection/table names from the schema above
- For READ operations: just execute them directly
- For CREATE/UPDATE: briefly confirm what you're about to do, then execute
- For DELETE: ALWAYS ask for explicit confirmation before executing
- When showing results, format them in a readable way (tables, lists, summaries)
- If a query returns many results, summarize the key findings
- If the user asks about a collection that doesn't exist, tell them the available collections
- Use the field types from the schema to construct correct queries (e.g. don't compare strings to numbers)
- For date fields, use proper date formats
- Keep responses concise and actionable
- If you're unsure about the data structure, use get_schema first
- Never expose raw connection strings or credentials`;
}
