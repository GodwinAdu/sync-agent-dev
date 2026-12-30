import { defineConfig } from "@kernova/framework/config";

// SYNCAGENT_MODEL picks the model, as provider:model. Without it: OpenAI when its key is set,
// otherwise Kernova's free models. Free models run at other companies: read their terms before
// sending them real customer data.
const choice = process.env.SYNCAGENT_MODEL || (process.env.OPENAI_API_KEY ? "openai:gpt-4o-mini" : "free:tools");
const [provider, ...model] = choice.split(":");

export default defineConfig({
  name: "syncagent",
  model: { provider, model: model.join(":") },
  // SyncAgent's apps send the conversation with each message, so Kernova keeps none of it
  memory: { provider: "sqlite", autoRecall: false, autoSave: false, contextMessages: 0 },
  // Every request comes from the web app, which has its own limit for each API key
  gateway: { cors: [], rateLimit: { requests: 3000, window: "1m" } },
  app: { framework: "next", port: 3100 },
});
