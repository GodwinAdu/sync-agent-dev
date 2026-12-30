import ActionConfiguration from "@/lib/models/action-configuration";
import Conversation from "@/lib/models/conversation";
import ConversationFlow from "@/lib/models/conversation-flow";
import CrawlJob from "@/lib/models/crawl-job";
import CustomerMemory from "@/lib/models/customer-memory";
import ExternalApiConfiguration from "@/lib/models/external-api-configuration";
import HumanAgent from "@/lib/models/human-agent";
import KBChunk from "@/lib/models/kb-chunk";
import KnowledgeBase from "@/lib/models/knowledge-base";
import PendingWrite from "@/lib/models/pending-write";
import Project from "@/lib/models/project";
import RequestLog from "@/lib/models/request-log";
import SuggestionRule from "@/lib/models/suggestion-rule";
import Webhook from "@/lib/models/webhook";

/** Every collection whose records belong to a project. */
export const PROJECT_DATA = [
  ActionConfiguration, Conversation, ConversationFlow, CrawlJob, CustomerMemory, ExternalApiConfiguration,
  HumanAgent, KBChunk, KnowledgeBase, PendingWrite, RequestLog, SuggestionRule, Webhook,
];

/** Permanently delete a user's projects and everything saved for them. Without an id: all of them. */
export async function deleteProjects(ownerId: unknown, projectId?: string): Promise<number> {
  const owned = { userId: ownerId, ...(projectId && { _id: projectId }) };
  const ids = (await Project.find(owned).select("_id").lean()).map((p: any) => p._id);
  if (ids.length === 0) return 0;

  // Stop the API keys first, so no request saves anything new in the meantime
  await Project.updateMany({ _id: { $in: ids } }, { isActive: false });
  await Promise.all(PROJECT_DATA.map((model) => (model as any).deleteMany({ projectId: { $in: ids } })));
  // Last, so a failure above can be retried
  await Project.deleteMany({ _id: { $in: ids } });
  return ids.length;
}
