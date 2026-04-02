/**
 * Seed Analytics Data
 * 
 * This script creates sample request logs for testing the analytics dashboard.
 * Run with: npx tsx scripts/seed-analytics.ts <projectId>
 */

import mongoose from "mongoose";
import RequestLog from "../lib/models/request-log";
import { connectPlatformDB } from "../lib/db/platform";

async function seedAnalytics(projectId: string) {
  await connectPlatformDB();

  const projectObjectId = new mongoose.Types.ObjectId(projectId);
  const now = Date.now();
  const logs = [];

  // Generate 30 days of sample data
  for (let day = 0; day < 30; day++) {
    const date = new Date(now - day * 24 * 60 * 60 * 1000);
    const requestsPerDay = Math.floor(Math.random() * 20) + 5; // 5-25 requests per day

    for (let i = 0; i < requestsPerDay; i++) {
      const isError = Math.random() < 0.1; // 10% error rate
      logs.push({
        projectId: projectObjectId,
        timestamp: new Date(date.getTime() + Math.random() * 24 * 60 * 60 * 1000),
        status: isError ? (Math.random() < 0.5 ? 400 : 500) : 200,
        latencyMs: Math.floor(Math.random() * 2000) + 100, // 100-2100ms
        toolsUsed: isError ? [] : ["query_documents", "get_schema"],
        error: isError ? "Sample error message" : null,
        tokensUsed: Math.floor(Math.random() * 500) + 100,
      });
    }
  }

  await RequestLog.insertMany(logs);
  console.log(`✅ Created ${logs.length} sample request logs for project ${projectId}`);
  process.exit(0);
}

const projectId = process.argv[2];
if (!projectId) {
  console.error("Usage: npx tsx scripts/seed-analytics.ts <projectId>");
  process.exit(1);
}

seedAnalytics(projectId).catch((e) => {
  console.error("Error:", e.message);
  process.exit(1);
});
