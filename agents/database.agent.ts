import { defineAgent } from "@kernova/framework";
import { runDatabaseAgent } from "@/lib/agent/database-agent";
import { openJob, type DatabaseJob } from "@/lib/agent/job";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";

/**
 * Answers questions about a project's database, and changes it when that's allowed. The web app
 * calls it (lib/agent/ask-agent.ts) after checking the API key; it takes no other requests.
 */
export default defineAgent({
  name: "Database",
  description: "Reads and changes a project's database, within the limits of its API key",
  instructions: "See lib/agent/system-prompt.ts",
  timeoutMs: 100_000,
  handler: async (ctx) => {
    const job = openJob<DatabaseJob>("database", ctx.data.job);
    await connectPlatformDB();
    const project = await Project.findOne({ _id: job.projectId, isActive: true });
    if (!project) throw new Error("This project no longer exists");

    const report = await runDatabaseAgent(job, project, { model: ctx.model, emit: ctx.emit, signal: ctx.signal });
    // For the web app's request log
    ctx.status(JSON.stringify(report));
    // The reply has been streamed. Kernova would show text returned here when nothing was
    return "";
  },
});
