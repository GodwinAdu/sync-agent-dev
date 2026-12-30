"use client";

import { useEffect, useState, useCallback } from "react";
import { getPusherClient } from "@/lib/realtime/pusher-client";

// ─── Types ─────────────────────────────────────────────────────────────────

type ChannelType = "whatsapp" | "email" | "sms" | "slack";
type ChannelStatus = "connected" | "disconnected" | "error";

interface ChannelInfo {
  type: ChannelType;
  status: ChannelStatus;
  activatedAt: string | null;
  lastError: string | null;
  credentialKeys: string[];
  hasCredentials: boolean;
  inboundAddress?: string;
}

interface ExpiryNotification {
  channelType: ChannelType;
  projectId: string;
  message: string;
  timestamp: string;
}

interface CredentialField {
  key: string;
  label: string;
  type: "text" | "password";
  placeholder: string;
  required: boolean;
}

// ─── Channel Metadata ──────────────────────────────────────────────────────

const CHANNEL_META: Record<ChannelType, { label: string; icon: string; description: string; fields: CredentialField[] }> = {
  whatsapp: {
    label: "WhatsApp",
    icon: "💬",
    description: "Connect via WhatsApp Business API to receive and send messages.",
    fields: [
      { key: "phoneNumberId", label: "Phone Number ID", type: "text", placeholder: "e.g. 123456789012345", required: true },
      { key: "accessToken", label: "Access Token", type: "password", placeholder: "Your WhatsApp Business API access token", required: true },
      { key: "businessAccountId", label: "Business Account ID", type: "text", placeholder: "e.g. 987654321098765", required: true },
      { key: "appSecret", label: "App Secret", type: "password", placeholder: "Your Meta app secret, to check incoming messages", required: true },
    ],
  },
  email: {
    label: "Email",
    icon: "📧",
    description: "Answer the emails your mail provider forwards to the webhook address.",
    fields: [
      { key: "smtpHost", label: "SMTP Host", type: "text", placeholder: "e.g. smtp.gmail.com", required: true },
      { key: "smtpPort", label: "SMTP Port", type: "text", placeholder: "e.g. 587", required: true },
      { key: "smtpUser", label: "SMTP Username", type: "text", placeholder: "your-email@domain.com", required: true },
      { key: "smtpPass", label: "SMTP Password", type: "password", placeholder: "Your SMTP password or app password", required: true },
      { key: "fromAddress", label: "Send as", type: "text", placeholder: "support@domain.com, if it isn't the username", required: false },
      { key: "inboundAddress", label: "Address customers write to", type: "text", placeholder: "support@domain.com, empty to have one made", required: false },
    ],
  },
  sms: {
    label: "SMS",
    icon: "📱",
    description: "Connect via Twilio to send and receive SMS messages.",
    fields: [
      { key: "accountSid", label: "Account SID", type: "text", placeholder: "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", required: true },
      { key: "authToken", label: "Auth Token", type: "password", placeholder: "Your Twilio auth token", required: true },
      { key: "phoneNumber", label: "Phone Number", type: "text", placeholder: "+15551234567 (E.164 format)", required: true },
    ],
  },
  slack: {
    label: "Slack",
    icon: "🔗",
    description: "Connect a Slack Bot to receive messages from Slack channels and DMs.",
    fields: [
      { key: "botToken", label: "Bot Token", type: "password", placeholder: "xoxb-...", required: true },
      { key: "signingSecret", label: "Signing Secret", type: "password", placeholder: "Your Slack app signing secret", required: true },
      { key: "teamId", label: "Workspace ID", type: "text", placeholder: "T0123ABCD, only if several projects share one Slack app", required: false },
    ],
  },
};

const ALL_CHANNELS: ChannelType[] = ["whatsapp", "email", "sms", "slack"];

// ─── Component ─────────────────────────────────────────────────────────────

export function ChannelsPanel({ projectId }: { projectId: string }) {
  const [channels, setChannels] = useState<ChannelInfo[]>([]);
  const [expiryNotifications, setExpiryNotifications] = useState<ExpiryNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [configuring, setConfiguring] = useState<ChannelType | null>(null);
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [disconnecting, setDisconnecting] = useState<ChannelType | null>(null);

  // ─── Fetch channels ────────────────────────────────────────────────────

  const fetchChannels = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/channels/config?projectId=${projectId}`);
      const data = await res.json();
      if (data.success) {
        setChannels(data.channels || []);
        setExpiryNotifications(data.expiryNotifications || []);
      }
    } catch {
      // Silently fail — will retry on next render or Pusher event
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchChannels();
  }, [fetchChannels]);

  // ─── Real-time updates via Pusher ──────────────────────────────────────

  useEffect(() => {
    const pusher = getPusherClient();
    if (!pusher) return;
    const channelName = `private-project-${projectId}`;
    const pusherChannel = pusher.subscribe(channelName);

    pusherChannel.bind("channel:status_changed", (data: { channel: string; status: string; lastError?: string }) => {
      setChannels((prev) =>
        prev.map((ch) =>
          ch.type === data.channel
            ? { ...ch, status: data.status as ChannelStatus, lastError: data.lastError || null }
            : ch
        )
      );
    });

    return () => {
      pusherChannel.unbind("channel:status_changed");
      pusher.unsubscribe(channelName);
    };
  }, [projectId]);

  // ─── Handlers ──────────────────────────────────────────────────────────

  function getChannelStatus(type: ChannelType): ChannelInfo | undefined {
    return channels.find((ch) => ch.type === type);
  }

  function handleStartConfigure(type: ChannelType) {
    setConfiguring(type);
    setCredentials({});
    setError("");
  }

  function handleCancelConfigure() {
    setConfiguring(null);
    setCredentials({});
    setError("");
  }

  async function handleSubmitCredentials(e: React.FormEvent) {
    e.preventDefault();
    if (!configuring) return;

    setSubmitting(true);
    setError("");

    try {
      const res = await fetch("/api/v1/channels/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          channelType: configuring,
          credentials,
        }),
      });

      const data = await res.json();

      if (data.success) {
        // Update local state with the new channel info
        setChannels((prev) => {
          const existing = prev.findIndex((ch) => ch.type === configuring);
          const newChannel: ChannelInfo = {
            type: configuring,
            status: "connected",
            activatedAt: data.channel.activatedAt,
            lastError: null,
            credentialKeys: Object.keys(credentials),
            hasCredentials: true,
            inboundAddress: data.channel.inboundAddress,
          };
          if (existing >= 0) {
            const updated = [...prev];
            updated[existing] = newChannel;
            return updated;
          }
          return [...prev, newChannel];
        });
        setConfiguring(null);
        setCredentials({});
      } else {
        setError(data.channel?.lastError || data.error || "Credential validation failed");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDisconnect(type: ChannelType) {
    if (!confirm(`Disconnect ${CHANNEL_META[type].label}? This will remove stored credentials.`)) return;

    setDisconnecting(type);
    try {
      const res = await fetch("/api/v1/channels/config", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, channelType: type }),
      });

      const data = await res.json();
      if (data.success) {
        setChannels((prev) =>
          prev.map((ch) =>
            ch.type === type
              ? { ...ch, status: "disconnected", activatedAt: null, lastError: null, hasCredentials: false, credentialKeys: [] }
              : ch
          )
        );
      }
    } catch {
      // Silently fail
    } finally {
      setDisconnecting(null);
    }
  }

  // ─── Render helpers ────────────────────────────────────────────────────

  function renderStatusBadge(status: ChannelStatus) {
    const styles: Record<ChannelStatus, string> = {
      connected: "bg-emerald-100 text-emerald-700",
      disconnected: "bg-gray-100 text-gray-600",
      error: "bg-red-100 text-red-700",
    };
    const labels: Record<ChannelStatus, string> = {
      connected: "Connected",
      disconnected: "Disconnected",
      error: "Error",
    };
    return (
      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${styles[status]}`}>
        {labels[status]}
      </span>
    );
  }

  function renderStatusDot(status: ChannelStatus) {
    const colors: Record<ChannelStatus, string> = {
      connected: "bg-emerald-500",
      disconnected: "bg-gray-400",
      error: "bg-red-500",
    };
    return <span className={`w-2 h-2 rounded-full shrink-0 ${colors[status]}`} />;
  }

  // ─── Loading state ─────────────────────────────────────────────────────

  if (loading) {
    return (
      <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">
        Loading channels...
      </p>
    );
  }

  // ─── Main render ───────────────────────────────────────────────────────

  return (
    <div className="space-y-4">
      <p className="text-xs text-[var(--muted-foreground)]">
        Connect communication channels so customers can reach your agent via their preferred platform.
      </p>

      {/* Expiry Notifications */}
      {expiryNotifications.length > 0 && (
        <div className="space-y-2">
          {expiryNotifications.map((notif, i) => (
            <div
              key={i}
              className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800"
            >
              <span className="font-medium">⚠️ {CHANNEL_META[notif.channelType].label}:</span>{" "}
              {notif.message}
            </div>
          ))}
        </div>
      )}

      {/* Channel List */}
      <div className="space-y-2">
        {ALL_CHANNELS.map((type) => {
          const meta = CHANNEL_META[type];
          const channelInfo = getChannelStatus(type);
          const status: ChannelStatus = channelInfo?.status || "disconnected";
          const isConfiguring = configuring === type;

          return (
            <div
              key={type}
              className="p-3 bg-[var(--background)] border border-[var(--border)] rounded-lg"
            >
              {/* Channel Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {renderStatusDot(status)}
                  <span className="text-sm font-medium">
                    {meta.icon} {meta.label}
                  </span>
                  {renderStatusBadge(status)}
                </div>
                <div className="flex gap-2">
                  {status === "connected" ? (
                    <button
                      onClick={() => handleDisconnect(type)}
                      disabled={disconnecting === type}
                      className="text-xs text-red-500 hover:text-red-700 disabled:opacity-50"
                    >
                      {disconnecting === type ? "Disconnecting..." : "Disconnect"}
                    </button>
                  ) : (
                    <button
                      onClick={() => isConfiguring ? handleCancelConfigure() : handleStartConfigure(type)}
                      className="text-xs text-emerald-600 hover:underline font-medium"
                    >
                      {isConfiguring ? "Cancel" : "Configure"}
                    </button>
                  )}
                </div>
              </div>

              {/* Channel Description */}
              <p className="text-xs text-[var(--muted-foreground)] mt-1 ml-4">
                {meta.description}
              </p>

              {/* Last Error */}
              {channelInfo?.lastError && status !== "connected" && (
                <div className="mt-2 ml-4 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700">
                  {channelInfo.lastError}
                </div>
              )}

              {status === "connected" && (
                <p className="text-xs text-[var(--muted-foreground)] mt-1 ml-4 break-all">
                  Webhook address for the provider: <code>{`${window.location.origin}/api/v1/channels/${type}`}</code>
                  {channelInfo?.inboundAddress && <> · Customers write to <code>{channelInfo.inboundAddress}</code></>}
                </p>
              )}

              {/* Activated At */}
              {status === "connected" && channelInfo?.activatedAt && (
                <p className="text-xs text-[var(--muted-foreground)] mt-1 ml-4">
                  Connected since {new Date(channelInfo.activatedAt).toLocaleDateString()}
                </p>
              )}

              {/* Credential Form */}
              {isConfiguring && (
                <form
                  onSubmit={handleSubmitCredentials}
                  className="mt-3 ml-4 space-y-3 p-3 border border-[var(--border)] rounded-lg bg-[var(--muted)]/30"
                >
                  {meta.fields.map((field) => (
                    <div key={field.key}>
                      <label className="block text-xs font-medium text-[var(--foreground)] mb-1">
                        {field.label}
                        {field.required && <span className="text-red-500 ml-0.5">*</span>}
                      </label>
                      <input
                        type={field.type}
                        value={credentials[field.key] || ""}
                        onChange={(e) =>
                          setCredentials((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        required={field.required}
                        placeholder={field.placeholder}
                        className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
                      />
                    </div>
                  ))}

                  {error && configuring === type && (
                    <p className="text-red-500 text-xs">{error}</p>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-4 py-2 bg-emerald-500 text-white rounded-lg text-xs font-medium hover:bg-emerald-600 disabled:opacity-50"
                    >
                      {submitting ? "Validating..." : "Connect Channel"}
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelConfigure}
                      className="px-4 py-2 border border-[var(--border)] rounded-lg text-xs font-medium hover:bg-[var(--muted)]"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
