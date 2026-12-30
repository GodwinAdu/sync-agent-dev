import { MemoryService } from "./tools/memory-service";
import { ICustomerMemory } from "@/lib/models/customer-memory";

export interface LoadedMemories {
  preferences: ICustomerMemory[];
  pastIssues: ICustomerMemory[];
}

/**
 * Fetches memories for injection into the system prompt.
 * Returns empty arrays if externalUserId is null (anonymous conversations).
 */
export async function loadMemoriesForPrompt(
  projectId: string,
  externalUserId: string | null,
  ttlDays: number = 90
): Promise<LoadedMemories> {
  if (!externalUserId) {
    return { preferences: [], pastIssues: [] };
  }

  const service = new MemoryService({ projectId, externalUserId }, ttlDays);

  const [preferences, pastIssues] = await Promise.all([
    service.getPreferences(),
    service.getRecentPastIssues(5),
  ]);

  return { preferences, pastIssues };
}
