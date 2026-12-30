import { describe, it, expect, vi, beforeEach } from "vitest";
import { requireConfirmation, writeScope, type PendingWriteRecord, type PendingWriteStore } from "./confirm-writes";

function memoryStore(): PendingWriteStore {
  const records = new Map<string, PendingWriteRecord>();
  return {
    save: async (record) => { records.set(record.id, record); },
    take: async ({ id, projectId, scope, notRequestId }) => {
      const r = records.get(id);
      if (!r || r.projectId !== projectId || r.scope !== scope || r.requestId === notRequestId || r.expiresAt < new Date()) return null;
      records.delete(id);
      return r;
    },
  };
}

describe("requireConfirmation", () => {
  let store: PendingWriteStore;
  let remove: any;
  let tools: Record<string, any>;
  const guard = (requestId: string, scope = "ama", available = tools) =>
    requireConfirmation(available, { projectId: "p", scope, requestId, store });

  beforeEach(() => {
    store = memoryStore();
    remove = vi.fn(async () => ({ success: true, deletedCount: 1 }));
    tools = { delete_document: { description: "Delete", execute: remove }, query_documents: { execute: vi.fn() } };
  });

  it("writes nothing until a later request confirms, then runs the stored change once", async () => {
    const first = guard("1");
    const args = { collection: "orders", filter: { id: 1 } };
    const { confirmationId, written } = await first.delete_document.execute(args);
    expect(written).toBe(false);
    expect((await first.confirm_write.execute({ confirmationId })).success).toBe(false);
    expect(remove).not.toHaveBeenCalled();

    const second = guard("2");
    expect((await second.confirm_write.execute({ confirmationId })).success).toBe(true);
    expect(remove).toHaveBeenCalledExactlyOnceWith(args);
    expect((await second.confirm_write.execute({ confirmationId })).success).toBe(false);
  });

  it("refuses another user's proposal and a tool that is no longer allowed", async () => {
    const { confirmationId } = await guard("1").delete_document.execute({});
    expect((await guard("2", "kofi").confirm_write.execute({ confirmationId })).success).toBe(false);
    const updateOnly = guard("2", "ama", { update_document: { description: "", execute: vi.fn() } });
    expect((await updateOnly.confirm_write.execute({ confirmationId })).success).toBe(false);
    expect(remove).not.toHaveBeenCalled();
  });

  it("leaves reads alone and adds nothing when there is nothing to confirm", () => {
    expect(guard("1").query_documents).toBe(tools.query_documents);
    expect(guard("1", "ama", { query_documents: tools.query_documents })).not.toHaveProperty("confirm_write");
  });

  it("separates users, databases and filters", () => {
    expect(writeScope("k", { org: "a" })).not.toBe(writeScope("k", { org: "b" }));
  });
});
