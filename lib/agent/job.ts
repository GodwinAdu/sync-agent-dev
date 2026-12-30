import { seal, unseal } from "@/lib/crypto/secrets";
import type { ChatMessage } from "./model";

/** What the web app asks the database agent to do, after it has checked the API key. */
export interface DatabaseJob {
  projectId: string;
  /** What this API key and request may do. The project's own limits apply on top. */
  operations: string[];
  /** Ties proposed changes to one API key */
  keyPrefix: string;
  connectionString?: string;
  /** The conversation, as the SDK sends it */
  messages: any[];
  /** One id for the whole turn, also when it goes on after a custom tool */
  turnId: string;
  /** What the turn had done before it stopped for a custom tool */
  earlier?: ChatMessage[];
  clientTools?: Record<string, any>;
  toolsOnly?: boolean;
  filter: Record<string, any>;
  context?: Record<string, any>;
  systemInstruction?: string;
  confirmWrites?: boolean;
  language?: string;
  maxResults?: number;
  sensitiveFields: string[];
}

const PURPOSE = "syncagent job";
const LIFETIME_MS = 60_000;

/**
 * A job holds a connection string and says what may be done with it. Sealing it keeps both out of
 * anything the agent server records, and means the agent only takes jobs from this web app.
 */
export function sealJob(job: DatabaseJob): string {
  return seal(JSON.stringify({ job, expiresAt: Date.now() + LIFETIME_MS }), PURPOSE);
}

export function openJob(sealed: unknown): DatabaseJob {
  let opened: { job: DatabaseJob; expiresAt: number };
  try {
    opened = JSON.parse(unseal(String(sealed), PURPOSE));
  } catch {
    throw new Error("This request didn't come from the SyncAgent web app, or the two use different ENCRYPTION_KEY or JWT_SECRET values");
  }
  if (!(opened.expiresAt > Date.now())) throw new Error("This request has expired");
  return opened.job;
}
