"use client";

import { useEffect, useState } from "react";
import { getWebhooks, createWebhook, deleteWebhook, toggleWebhook } from "@/lib/actions/webhook.action";

interface WebhookEntry { id: string; url: string; events: string[]; secret: string; isActive: boolean; createdAt: string }

const ALL_EVENTS = ["conversation.created", "conversation.escalated", "conversation.resolved", "conversation.db_operation"];

export function WebhooksPanel({ projectId }: { projectId: string }) {
  const [webhooks, setWebhooks] = useState<WebhookEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<string[]>(["conversation.escalated", "conversation.resolved"]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [revealSecret, setRevealSecret] = useState<string | null>(null);

  useEffect(() => {
    getWebhooks(projectId).then((res) => {
      if (res.success && res.webhooks) setWebhooks(res.webhooks);
      setLoading(false);
    });
  }, [projectId]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError("");
    try {
      const res = await createWebhook(projectId, url, events);
      if (res.success && res.webhook) {
        setWebhooks((prev) => [{ ...res.webhook!, createdAt: new Date().toISOString() }, ...prev]);
        setUrl("");
        setShowCreate(false);
      } else {
        setError(res.error || "Failed to create webhook");
      }
    } catch {
      setError("Network error");
    }
    setCreating(false);
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this webhook?")) return;
    const res = await deleteWebhook(projectId, id);
    if (res.success) setWebhooks((prev) => prev.filter((w) => w.id !== id));
  }

  async function handleToggle(id: string) {
    const res = await toggleWebhook(projectId, id);
    if (res.success) setWebhooks((prev) => prev.map((w) => w.id === id ? { ...w, isActive: res.isActive! } : w));
  }

  const toggleEvent = (ev: string) => setEvents((prev) => prev.includes(ev) ? prev.filter((e) => e !== ev) : [...prev, ev]);

  if (loading) return <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">Loading webhooks...</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[var(--muted-foreground)]">Get notified when customer conversations start, escalate or are resolved.</p>
        <button onClick={() => setShowCreate(!showCreate)} className="text-xs text-emerald-600 hover:underline font-medium">
          {showCreate ? "Cancel" : "+ Add Webhook"}
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="space-y-3 p-3 border border-[var(--border)] rounded-lg bg-[var(--background)]">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
            placeholder="https://your-server.com/webhook"
            className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
          />
          <div className="flex gap-2 flex-wrap">
            {ALL_EVENTS.map((ev) => (
              <label key={ev} className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input type="checkbox" checked={events.includes(ev)} onChange={() => toggleEvent(ev)} className="rounded" />
                {ev}
              </label>
            ))}
          </div>
          {error && <p className="text-red-500 text-xs">{error}</p>}
          <button type="submit" disabled={creating} className="px-4 py-2 bg-emerald-500 text-white rounded-lg text-xs font-medium hover:bg-emerald-600 disabled:opacity-50">
            {creating ? "Creating..." : "Create Webhook"}
          </button>
        </form>
      )}

      {webhooks.length === 0 ? (
        <p className="text-sm text-[var(--muted-foreground)] text-center py-6">No webhooks configured.</p>
      ) : (
        <div className="space-y-2">
          {webhooks.map((w) => (
            <div key={w.id} className="p-3 bg-[var(--background)] border border-[var(--border)] rounded-lg text-sm">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${w.isActive ? "bg-emerald-500" : "bg-gray-400"}`} />
                  <span className="font-mono text-xs truncate">{w.url}</span>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={async () => {
                      try {
                        const res = await fetch(w.url, {
                          method: "POST",
                          headers: { "Content-Type": "application/json", "X-SyncAgent-Signature": "test_signature" },
                          body: JSON.stringify({ event: "test", data: { message: "This is a test webhook from SyncAgent", timestamp: new Date().toISOString(), projectId } }),
                        });
                        alert(res.ok ? `✅ Test sent! Status: ${res.status}` : `⚠️ Endpoint returned ${res.status}`);
                      } catch (err: any) {
                        alert(`❌ Failed to reach endpoint: ${err.message}`);
                      }
                    }}
                    className="text-xs text-blue-500 hover:text-blue-700"
                  >
                    Test
                  </button>
                  <button onClick={() => handleToggle(w.id)} className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
                    {w.isActive ? "Pause" : "Resume"}
                  </button>
                  <button onClick={() => handleDelete(w.id)} className="text-xs text-red-500 hover:text-red-700">Delete</button>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {w.events.map((ev) => (
                  <span key={ev} className="text-xs px-1.5 py-0.5 rounded bg-[var(--muted)] text-[var(--muted-foreground)]">{ev}</span>
                ))}
                <button
                  onClick={() => setRevealSecret(revealSecret === w.id ? null : w.id)}
                  className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] ml-auto"
                >
                  {revealSecret === w.id ? "Hide secret" : "Show secret"}
                </button>
              </div>
              {revealSecret === w.id && (
                <code className="block mt-2 text-xs font-mono p-2 bg-[var(--muted)] rounded break-all">{w.secret}</code>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
