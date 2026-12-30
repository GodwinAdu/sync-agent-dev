import { defineAgent } from "@kernova/framework";
import { openJob } from "@/lib/agent/job";
import type { ModelJob, ModelReport } from "@/lib/agent/support-model";

/**
 * Writes for the support chat, one model call at a time. The web app runs the conversation and its
 * tools (lib/agent/customer), because they belong to the saved conversation. It calls this through
 * lib/agent/support-model.ts; no other request is taken.
 */
export default defineAgent({
  name: "Support",
  description: "Writes the support chat's replies, and sorts conversations by topic and mood",
  instructions: "See lib/agent/system-prompt.ts",
  timeoutMs: 100_000,
  handler: async (ctx) => {
    const request = openJob<ModelJob>("model", ctx.data.job);
    let report: ModelReport;
    try {
      report = { reply: await ctx.model({ ...request, onText: ctx.emit }) };
    } catch (error: any) {
      // Reported, not thrown: Kernova keeps the text of errors
      report = { error: error?.message || String(error) };
    }
    ctx.status(JSON.stringify(report));
    // The reply has been streamed. Kernova would show text returned here when nothing was
    return "";
  },
});
