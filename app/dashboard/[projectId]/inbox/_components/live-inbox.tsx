"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { getPusherClient, disconnectPusher } from "@/lib/realtime/pusher-client";

type AgentStatus = "online" | "away" | "offline";

interface ConversationPreviewMessage {
  role: string;
  content: string;
  timestamp: string;
}

interface InboxConversation {
  id: string;
  externalUserId: string;
  title: string;
  channel: string;
  status: string;
  assignedTo: string | null;
  escalationReason: string | null;
  elapsedSeconds: number;
  lastCustomerMessageAt: string;
  preview: ConversationPreviewMessage[];
  messageCount: number;
  createdAt: string;
  updatedAt: string;
  deliveryFailed?: boolean;
}

interface LiveInboxProps {
  projectId: string;
  user: { id: string; name: string; email: string };
}

// Channel icon mapping
const CHANNEL_ICONS: Record<string, string> = {
  widget: "💬",
  whatsapp: "📱",
  email: "📧",
  sms: "📲",
  slack: "💼",
  discord: "🎮",
};

// Status badge colors
const STATUS_COLORS: Record<string, string> = {
  pending_handoff: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  human_assigned: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  resolved: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
};

const AGENT_STATUS_COLORS: Record<AgentStatus, string> = {
  online: "bg-green-500",
  away: "bg-amber-500",
  offline: "bg-gray-400",
};

function formatElapsed(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86400)}d`;
}

export function LiveInbox({ projectId, user }: LiveInboxProps) {
  const [conversations, setConversations] = useState<InboxConversation[]>([]);
  const [agentStatus, setAgentStatus] = useState<AgentStatus>("online");
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(true);
  const [notification, setNotification] = useState<string | null>(null);
  const [otherAgents, setOtherAgents] = useState<Record<string, AgentStatus>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const reconnectTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Show error with auto-dismiss
  const showError = useCallback((msg: string) => {
    setError(msg);
    setTimeout(() => setError(""), 5000);
  }, []);

  // Show notification with auto-dismiss
  const showNotification = useCallback((msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  }, []);

  // Fetch conversations from API
  const fetchConversations = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/inbox/conversations?projectId=${projectId}`);
      if (!res.ok) throw new Error("Failed to fetch conversations");
      const data = await res.json();
      if (data.success) {
        setConversations(data.conversations);
      }
    } catch (err) {
      showError("Failed to load conversations");
    } finally {
      setLoading(false);
    }
  }, [projectId, showError]);

  // Set agent status
  const updateAgentStatus = useCallback(async (status: AgentStatus) => {
    try {
      const res = await fetch("/api/v1/inbox/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, status }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      setAgentStatus(status);
    } catch {
      showError("Failed to update status");
    }
  }, [projectId, showError]);

  // Accept a conversation
  const handleAccept = useCallback(async (conversationId: string) => {
    setActionLoading(`accept-${conversationId}`);
    try {
      const res = await fetch("/api/v1/inbox/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || "Failed to accept conversation");
        return;
      }
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId
            ? { ...c, status: "human_assigned", assignedTo: user.id }
            : c
        )
      );
      setSelectedConversation(conversationId);
    } catch {
      showError("Failed to accept conversation");
    } finally {
      setActionLoading(null);
    }
  }, [user.id, showError]);

  // Send a message
  const handleSendMessage = useCallback(async () => {
    if (!selectedConversation || !replyContent.trim()) return;
    setActionLoading("send");
    try {
      const res = await fetch("/api/v1/inbox/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: selectedConversation,
          content: replyContent.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || "Failed to send message");
        return;
      }
      // Update the conversation preview with the new message
      setConversations((prev) =>
        prev.map((c) =>
          c.id === selectedConversation
            ? {
                ...c,
                preview: [
                  ...(c.preview.length >= 2 ? c.preview.slice(-1) : c.preview),
                  { role: "human_agent", content: replyContent.trim(), timestamp: new Date().toISOString() },
                ],
                deliveryFailed: data.delivery && !data.delivery.success,
              }
            : c
        )
      );
      setReplyContent("");
      if (data.delivery && !data.delivery.success) {
        showError(`Delivery failed: ${data.delivery.error || "Unknown error"}`);
      }
    } catch {
      showError("Failed to send message");
    } finally {
      setActionLoading(null);
    }
  }, [selectedConversation, replyContent, showError]);

  // Resolve a conversation
  const handleResolve = useCallback(async (conversationId: string) => {
    setActionLoading(`resolve-${conversationId}`);
    try {
      const res = await fetch("/api/v1/inbox/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || "Failed to resolve conversation");
        return;
      }
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      if (selectedConversation === conversationId) {
        setSelectedConversation(null);
      }
      showNotification("Conversation resolved");
    } catch {
      showError("Failed to resolve conversation");
    } finally {
      setActionLoading(null);
    }
  }, [selectedConversation, showError, showNotification]);

  // Retry delivery for a failed message
  const handleRetryDelivery = useCallback(async (conversationId: string) => {
    setActionLoading(`retry-${conversationId}`);
    try {
      const res = await fetch("/api/v1/inbox/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          content: conversations.find((c) => c.id === conversationId)
            ?.preview.slice(-1)[0]?.content || "",
        }),
      });
      const data = await res.json();
      if (res.ok && (!data.delivery || data.delivery.success)) {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === conversationId ? { ...c, deliveryFailed: false } : c
          )
        );
        showNotification("Message re-delivered successfully");
      } else {
        showError("Retry failed — message could not be delivered");
      }
    } catch {
      showError("Retry failed");
    } finally {
      setActionLoading(null);
    }
  }, [conversations, showError, showNotification]);

  // Play notification sound
  const playNotificationSound = useCallback(() => {
    try {
      if (!audioRef.current) {
        audioRef.current = new Audio(
          "data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdH2Mj4yCdHB8goqNjIJ8eH6Dh4mIhYJ/fYGEhoaFg4GAgIKEhYWEg4KBgIGCg4OEg4OCgYGBgoKDg4KCgoGBgYKCgoKCgoGBgYGCgoKCgoKBgYGBgoKCgoKCgYGBgYKCgoKCgoGBgQ=="
        );
      }
      audioRef.current.play().catch(() => {});
    } catch {}
  }, []);

  // Pusher setup and event handling
  useEffect(() => {
    // Set initial status to online
    updateAgentStatus("online");
    // Fetch initial conversations
    fetchConversations();

    const pusher = getPusherClient();

    // Monitor connection state
    pusher.connection.bind("connected", () => {
      setConnected(true);
      // Sync state on reconnect
      fetchConversations();
    });

    pusher.connection.bind("disconnected", () => {
      setConnected(false);
    });

    pusher.connection.bind("error", () => {
      setConnected(false);
    });

    // Subscribe to project channel for conversation updates
    const projectChannel = pusher.subscribe(`private-project-${projectId}`);

    projectChannel.bind("conversation:new", (data: any) => {
      // New escalation — show notification
      setConversations((prev) => {
        if (prev.find((c) => c.id === data.conversationId)) return prev;
        return [
          {
            id: data.conversationId,
            externalUserId: data.externalUserId || "Unknown",
            title: data.title || "",
            channel: data.channel || "widget",
            status: data.status || "pending_handoff",
            assignedTo: null,
            escalationReason: data.escalationReason || null,
            elapsedSeconds: 0,
            lastCustomerMessageAt: new Date().toISOString(),
            preview: data.preview || [],
            messageCount: data.messageCount || 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          ...prev,
        ];
      });
      playNotificationSound();
      showNotification(`New escalation from ${data.externalUserId || "customer"}`);
    });

    projectChannel.bind("conversation:updated", (data: any) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === data.conversationId
            ? { ...c, status: data.status || c.status, assignedTo: data.assignedTo || c.assignedTo }
            : c
        ).filter((c) => c.status !== "resolved" && c.status !== "closed")
      );
    });

    // Subscribe to presence channel for agent status
    const presenceChannel = pusher.subscribe(`presence-inbox-${projectId}`);

    presenceChannel.bind("agent:status_changed", (data: any) => {
      if (data.agentId !== user.id) {
        setOtherAgents((prev) => ({ ...prev, [data.agentId]: data.status }));
      }
    });

    // Elapsed time ticker — update every 30 seconds
    const ticker = setInterval(() => {
      setConversations((prev) =>
        prev.map((c) => ({
          ...c,
          elapsedSeconds: Math.floor(
            (Date.now() - new Date(c.lastCustomerMessageAt).getTime()) / 1000
          ),
        }))
      );
    }, 30000);

    return () => {
      clearInterval(ticker);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      pusher.unsubscribe(`private-project-${projectId}`);
      pusher.unsubscribe(`presence-inbox-${projectId}`);
      disconnectPusher();
    };
  }, [projectId, user.id, fetchConversations, updateAgentStatus, playNotificationSound, showNotification]);

  const selectedConv = conversations.find((c) => c.id === selectedConversation);

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Nav */}
      <nav className="sticky top-0 z-40 bg-[var(--background)]/80 backdrop-blur border-b border-[var(--border)]">
        <div className="max-w-7xl mx-auto px-6 py-3 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="flex items-center gap-2">
              <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">S</div>
              <span className="font-bold text-lg">SyncAgent</span>
            </Link>
            <span className="text-[var(--muted-foreground)]">/</span>
            <Link href={`/dashboard/${projectId}`} className="text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
              Project
            </Link>
            <span className="text-[var(--muted-foreground)]">/</span>
            <span className="text-sm font-medium">Live Inbox</span>
          </div>
          <div className="flex items-center gap-4">
            {/* Connection indicator */}
            {!connected && (
              <span className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                Reconnecting...
              </span>
            )}
            {/* Agent status selector */}
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${AGENT_STATUS_COLORS[agentStatus]}`} />
              <select
                value={agentStatus}
                onChange={(e) => updateAgentStatus(e.target.value as AgentStatus)}
                className="text-sm bg-transparent border border-[var(--border)] rounded-lg px-2 py-1 cursor-pointer"
              >
                <option value="online">Online</option>
                <option value="away">Away</option>
                <option value="offline">Offline</option>
              </select>
            </div>
            <span className="text-sm text-[var(--muted-foreground)]">{user.name}</span>
          </div>
        </div>
      </nav>

      {/* Notifications */}
      {notification && (
        <div className="fixed top-16 right-6 z-50 animate-in slide-in-from-top-2">
          <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl dark:bg-emerald-900/20 dark:border-emerald-800 shadow-lg">
            <p className="text-sm text-emerald-700 dark:text-emerald-300">{notification}</p>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="fixed top-16 right-6 z-50">
          <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-xl dark:bg-red-900/20 dark:border-red-800 shadow-lg">
            <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-6 py-6">
        <div className="flex gap-6 h-[calc(100vh-8rem)]">
          {/* Conversation list */}
          <div className="w-96 shrink-0 flex flex-col border border-[var(--border)] rounded-xl bg-[var(--card)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)]">
              <h2 className="font-semibold text-sm">
                Conversations ({conversations.length})
              </h2>
              <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                Pending and assigned conversations
              </p>
            </div>

            <div className="flex-1 overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : conversations.length === 0 ? (
                <div className="text-center py-12 text-[var(--muted-foreground)]">
                  <p className="text-3xl mb-2">📭</p>
                  <p className="text-sm">No pending conversations</p>
                </div>
              ) : (
                conversations.map((conv) => (
                  <button
                    key={conv.id}
                    onClick={() => setSelectedConversation(conv.id)}
                    className={`w-full text-left px-4 py-3 border-b border-[var(--border)] hover:bg-[var(--muted)]/50 transition ${
                      selectedConversation === conv.id ? "bg-emerald-500/5 border-l-2 border-l-emerald-500" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm">{CHANNEL_ICONS[conv.channel] || "💬"}</span>
                        <span className="text-sm font-medium truncate">
                          {conv.externalUserId || "Anonymous"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {conv.deliveryFailed && (
                          <span className="text-xs text-red-500" title="Delivery failed">⚠️</span>
                        )}
                        <span className="text-xs text-[var(--muted-foreground)]">
                          {formatElapsed(conv.elapsedSeconds)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${STATUS_COLORS[conv.status] || ""}`}>
                        {conv.status === "pending_handoff" ? "Pending" : "Assigned"}
                      </span>
                      <span className="text-[10px] text-[var(--muted-foreground)] capitalize">{conv.channel}</span>
                    </div>
                    {/* 2-message preview */}
                    {conv.preview.length > 0 && (
                      <div className="space-y-0.5">
                        {conv.preview.map((msg, i) => (
                          <p key={i} className="text-xs text-[var(--muted-foreground)] truncate">
                            <span className="font-medium">
                              {msg.role === "user" ? "Customer" : msg.role === "assistant" ? "AI" : "Agent"}:
                            </span>{" "}
                            {msg.content}
                          </p>
                        ))}
                      </div>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Conversation detail / action panel */}
          <div className="flex-1 flex flex-col border border-[var(--border)] rounded-xl bg-[var(--card)] overflow-hidden">
            {!selectedConv ? (
              <div className="flex-1 flex items-center justify-center text-[var(--muted-foreground)]">
                <div className="text-center">
                  <p className="text-4xl mb-3">📨</p>
                  <p className="text-sm">Select a conversation to view details</p>
                </div>
              </div>
            ) : (
              <>
                {/* Header */}
                <div className="px-5 py-3 border-b border-[var(--border)] flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span>{CHANNEL_ICONS[selectedConv.channel] || "💬"}</span>
                      <h3 className="font-semibold text-sm">
                        {selectedConv.externalUserId || "Anonymous"}
                      </h3>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${STATUS_COLORS[selectedConv.status] || ""}`}>
                        {selectedConv.status === "pending_handoff" ? "Pending" : "Assigned"}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                      {selectedConv.channel} · {selectedConv.messageCount} messages · waiting {formatElapsed(selectedConv.elapsedSeconds)}
                      {selectedConv.escalationReason && ` · Reason: ${selectedConv.escalationReason}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Accept button */}
                    {selectedConv.status === "pending_handoff" && (
                      <button
                        onClick={() => handleAccept(selectedConv.id)}
                        disabled={actionLoading === `accept-${selectedConv.id}`}
                        className="px-3 py-1.5 bg-emerald-500 text-white rounded-lg text-xs font-medium hover:bg-emerald-600 disabled:opacity-50"
                      >
                        {actionLoading === `accept-${selectedConv.id}` ? "Accepting..." : "Accept"}
                      </button>
                    )}
                    {/* Resolve button */}
                    {selectedConv.status === "human_assigned" && selectedConv.assignedTo === user.id && (
                      <button
                        onClick={() => handleResolve(selectedConv.id)}
                        disabled={actionLoading === `resolve-${selectedConv.id}`}
                        className="px-3 py-1.5 bg-blue-500 text-white rounded-lg text-xs font-medium hover:bg-blue-600 disabled:opacity-50"
                      >
                        {actionLoading === `resolve-${selectedConv.id}` ? "Resolving..." : "Resolve"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Message preview area */}
                <div className="flex-1 overflow-y-auto px-5 py-4">
                  {selectedConv.preview.length === 0 ? (
                    <p className="text-sm text-[var(--muted-foreground)] text-center py-8">
                      No messages to preview
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {selectedConv.preview.map((msg, i) => (
                        <div
                          key={i}
                          className={`flex ${msg.role === "user" ? "justify-start" : "justify-end"}`}
                        >
                          <div
                            className={`max-w-[80%] px-3 py-2 rounded-lg text-sm ${
                              msg.role === "user"
                                ? "bg-[var(--muted)] text-[var(--foreground)]"
                                : "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                            }`}
                          >
                            <p className="text-[10px] font-medium mb-0.5 opacity-70">
                              {msg.role === "user" ? "Customer" : msg.role === "assistant" ? "AI Agent" : "You"}
                            </p>
                            <p>{msg.content}</p>
                            <p className="text-[10px] opacity-50 mt-1">
                              {new Date(msg.timestamp).toLocaleTimeString()}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Delivery failure indicator */}
                  {selectedConv.deliveryFailed && (
                    <div className="mt-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-red-500">⚠️</span>
                        <span className="text-xs text-red-700 dark:text-red-300">
                          Message delivery failed
                        </span>
                      </div>
                      <button
                        onClick={() => handleRetryDelivery(selectedConv.id)}
                        disabled={actionLoading === `retry-${selectedConv.id}`}
                        className="px-2.5 py-1 bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 rounded text-xs font-medium hover:bg-red-200 disabled:opacity-50"
                      >
                        {actionLoading === `retry-${selectedConv.id}` ? "Retrying..." : "Retry"}
                      </button>
                    </div>
                  )}
                </div>

                {/* Reply input — only show when assigned to this agent */}
                {selectedConv.status === "human_assigned" && selectedConv.assignedTo === user.id && (
                  <div className="px-5 py-3 border-t border-[var(--border)]">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={replyContent}
                        onChange={(e) => setReplyContent(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            handleSendMessage();
                          }
                        }}
                        placeholder="Type your reply..."
                        className="flex-1 px-4 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
                      />
                      <button
                        onClick={handleSendMessage}
                        disabled={actionLoading === "send" || !replyContent.trim()}
                        className="px-4 py-2 bg-emerald-500 text-white rounded-lg text-sm font-medium hover:bg-emerald-600 disabled:opacity-50"
                      >
                        {actionLoading === "send" ? "..." : "Send"}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right sidebar — Agent status panel */}
          <div className="w-56 shrink-0 border border-[var(--border)] rounded-xl bg-[var(--card)] p-4">
            <h3 className="font-semibold text-sm mb-3">Team Status</h3>
            <div className="space-y-2">
              {/* Current user */}
              <div className="flex items-center gap-2 p-2 rounded-lg bg-[var(--muted)]/50">
                <span className={`w-2.5 h-2.5 rounded-full ${AGENT_STATUS_COLORS[agentStatus]}`} />
                <span className="text-sm font-medium truncate">{user.name}</span>
                <span className="text-[10px] text-[var(--muted-foreground)] ml-auto">(you)</span>
              </div>
              {/* Other agents */}
              {Object.entries(otherAgents).map(([agentId, status]) => (
                <div key={agentId} className="flex items-center gap-2 p-2 rounded-lg">
                  <span className={`w-2.5 h-2.5 rounded-full ${AGENT_STATUS_COLORS[status]}`} />
                  <span className="text-sm text-[var(--muted-foreground)] truncate">
                    Agent {agentId.slice(-4)}
                  </span>
                  <span className="text-[10px] text-[var(--muted-foreground)] ml-auto capitalize">
                    {status}
                  </span>
                </div>
              ))}
              {Object.keys(otherAgents).length === 0 && (
                <p className="text-xs text-[var(--muted-foreground)] py-2">
                  No other agents connected
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
