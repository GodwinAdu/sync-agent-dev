import { createHash, randomBytes, randomUUID } from "node:crypto";
import { tool } from "ai";
import { z } from "zod";

/**
 * Makes "ask before writing" a rule the server keeps, not a request to the model.
 *
 * A write tool stores the exact change and returns a code. confirm_write runs the
 * stored change, and only in a later request than the one that proposed it, so
 * there is always a message from the user in between. The model can't alter the
 * change on the way.
 */

export const WRITE_TOOLS = [
  "create_document", "update_document", "delete_document",
  "bulk_insert", "bulk_update", "bulk_delete",
  "raw_query", "create_index", "drop_index", "copy_collection", "rename_collection",
];

const LIFETIME_MS = 10 * 60 * 1000;

export interface PendingWriteRecord {
  id: string;
  projectId: string;
  scope: string;
  requestId: string;
  tool: string;
  args: string;
  expiresAt: Date;
}

export interface PendingWriteStore {
  save(record: PendingWriteRecord): Promise<void>;
  /** Remove and return the matching record, so that it can only run once. */
  take(match: { id: string; projectId: string; scope: string; notRequestId: string }): Promise<PendingWriteRecord | null>;
}

export const mongoPendingWrites: PendingWriteStore = {
  async save({ id, ...record }) {
    const { default: PendingWrite } = await import("@/lib/models/pending-write");
    await PendingWrite.create({ _id: id, ...record });
  },
  async take({ id, projectId, scope, notRequestId }) {
    const { default: PendingWrite } = await import("@/lib/models/pending-write");
    const found = await PendingWrite.findOneAndDelete({
      _id: id, projectId, scope, requestId: { $ne: notRequestId }, expiresAt: { $gt: new Date() },
    }).lean();
    return found ? { ...found, id: found._id } : null;
  },
};

/** Ties a proposal to one user of one database, whatever the parts are. */
export function writeScope(...parts: unknown[]): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

export function requireConfirmation(
  tools: Record<string, any>,
  options: { projectId: string; scope: string; requestId?: string; store?: PendingWriteStore }
): Record<string, any> {
  const { projectId, scope, requestId = randomUUID(), store = mongoPendingWrites } = options;
  const writes = Object.keys(tools).filter((name) => WRITE_TOOLS.includes(name));
  if (writes.length === 0) return tools;

  const guarded = { ...tools };
  for (const name of writes) {
    guarded[name] = {
      ...tools[name],
      description: `${tools[name].description}\nThis only PROPOSES the change and returns a confirmationId. Nothing is written until the user agrees and you call confirm_write.`,
      execute: async (args: any) => {
        const id = randomBytes(4).toString("hex");
        await store.save({
          id, projectId, scope, requestId, tool: name,
          args: JSON.stringify(args), expiresAt: new Date(Date.now() + LIFETIME_MS),
        });
        return {
          success: true,
          status: "waiting_for_confirmation",
          written: false,
          confirmationId: id,
          change: { tool: name, ...args },
          next: "Nothing has been written. Show the user exactly this change and its confirmationId, ask them to confirm, and end your turn.",
        };
      },
    };
  }

  guarded.confirm_write = tool({
    description:
      "Carry out a change proposed earlier. Call it only when the user's latest message clearly agrees to that change. It fails in the turn that proposed the change, and each confirmationId works once, for 10 minutes.",
    inputSchema: z.object({ confirmationId: z.string().describe("The confirmationId shown with the proposed change") }),
    execute: async ({ confirmationId }) => {
      const found = await store.take({ id: String(confirmationId), projectId, scope, notRequestId: requestId });
      if (!found) {
        return {
          success: false,
          error: "There is no change waiting under that confirmationId, or it was proposed in this same turn. The user must answer first. If it has expired, propose it again.",
        };
      }
      // Today's permissions apply, not those at the time of the proposal
      if (!writes.includes(found.tool)) return { success: false, error: `${found.tool} is no longer allowed` };
      return tools[found.tool].execute(JSON.parse(found.args));
    },
  });

  return guarded;
}
