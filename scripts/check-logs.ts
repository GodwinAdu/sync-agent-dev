/**
 * Check Request Logs
 * 
 * This script checks if request logs exist in the database
 * Run with: npx tsx scripts/check-logs.ts [projectId]
 */

import { connectPlatformDB } from "../lib/db/platform";
import RequestLog from "../lib/models/request-log";
import Project from "../lib/models/project";

async function checkLogs(projectId?: string) {
  await connectPlatformDB();

  if (projectId) {
    const logs = await RequestLog.find({ projectId }).sort({ timestamp: -1 }).limit(10);
    console.log(`\n📊 Found ${logs.length} logs for project ${projectId}`);
    if (logs.length > 0) {
      console.log("\nRecent logs:");
      logs.forEach((log: any) => {
        console.log(`  - ${log.timestamp.toISOString()} | Status: ${log.status} | Latency: ${log.latencyMs}ms`);
      });
    }
  } else {
    const totalLogs = await RequestLog.countDocuments();
    console.log(`\n📊 Total request logs in database: ${totalLogs}`);
    
    const projects = await Project.find({ isActive: true }).select("name _id");
    console.log(`\n📁 Active projects: ${projects.length}`);
    
    for (const project of projects) {
      const count = await RequestLog.countDocuments({ projectId: project._id });
      console.log(`  - ${project.name} (${project._id}): ${count} logs`);
    }
  }

  process.exit(0);
}

const projectId = process.argv[2];
checkLogs(projectId).catch((e) => {
  console.error("Error:", e.message);
  process.exit(1);
});
