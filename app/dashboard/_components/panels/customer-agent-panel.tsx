"use client";

import { useEffect, useState } from "react";
import {
  getCustomerAgentConfig,
  updateCustomerAgentConfig,
  type CustomerAgentConfig,
} from "@/lib/actions/customer-agent.action";
import type { IEscalationRule } from "@/lib/models/project";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Asia/Tokyo",
  "Asia/Shanghai",
  "Asia/Kolkata",
  "Australia/Sydney",
  "Pacific/Auckland",
];
const RULE_TYPES: IEscalationRule["type"][] = ["sentiment", "keyword", "repeated_failure", "manual_request"];
const ALL_OPERATIONS = ["read", "create", "update", "delete"] as const;

export function CustomerAgentPanel({ projectId }: { projectId: string }) {
  const [config, setConfig] = useState<CustomerAgentConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [tab, setTab] = useState<"persona" | "hours" | "escalation" | "database">("persona");

  useEffect(() => {
    getCustomerAgentConfig(projectId).then((res) => {
      if (res.success && res.config) setConfig(res.config);
      else setError(res.error || "Failed to load config");
      setLoading(false);
    });
  }, [projectId]);

  async function handleSave() {
    if (!config) return;
    setSaving(true);
    setError("");
    setSuccess("");
    const res = await updateCustomerAgentConfig(projectId, config);
    if (res.success) {
      setSuccess("Settings saved successfully");
      setTimeout(() => setSuccess(""), 3000);
    } else {
      setError(res.error || "Failed to save");
    }
    setSaving(false);
  }

  if (loading) return <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">Loading customer agent settings...</p>;
  if (!config) return <p className="text-sm text-red-500 py-6 text-center">{error || "Failed to load configuration"}</p>;

  return (
    <div className="space-y-4">
      {/* Enable toggle */}
      <div className="flex items-center justify-between p-3 bg-[var(--background)] border border-[var(--border)] rounded-lg">
        <div>
          <p className="text-sm font-medium">Customer Agent Mode</p>
          <p className="text-xs text-[var(--muted-foreground)]">Enable AI-powered customer support for this project</p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
            className="sr-only peer"
          />
          <div className="w-9 h-5 bg-gray-300 peer-focus:outline-none rounded-full peer dark:bg-gray-600 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
        </label>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 border-b border-[var(--border)]">
        {([
          { key: "persona", label: "Persona" },
          { key: "hours", label: "Business Hours" },
          { key: "escalation", label: "Escalation" },
          { key: "database", label: "Database Access" },
        ] as const).map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`pb-2 text-sm font-medium border-b-2 transition ${
              tab === t.key
                ? "border-emerald-500 text-[var(--foreground)]"
                : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === "persona" && <PersonaTab config={config} setConfig={setConfig} />}
      {tab === "hours" && <BusinessHoursTab config={config} setConfig={setConfig} />}
      {tab === "escalation" && <EscalationTab config={config} setConfig={setConfig} />}
      {tab === "database" && <DatabaseTab config={config} setConfig={setConfig} />}

      {/* Save button and messages */}
      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 bg-emerald-500 text-white rounded-lg text-sm font-medium hover:bg-emerald-600 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Settings"}
        </button>
        {success && <p className="text-emerald-600 text-xs">{success}</p>}
        {error && <p className="text-red-500 text-xs">{error}</p>}
      </div>
    </div>
  );
}


/* ─── Persona Tab ─── */
function PersonaTab({
  config,
  setConfig,
}: {
  config: CustomerAgentConfig;
  setConfig: (c: CustomerAgentConfig) => void;
}) {
  const updatePersona = (field: string, value: string) => {
    setConfig({
      ...config,
      persona: { ...config.persona, [field]: value },
    });
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
          Agent Name <span className="text-[var(--muted-foreground)]">(max 50 chars)</span>
        </label>
        <input
          type="text"
          value={config.persona.name}
          onChange={(e) => updatePersona("name", e.target.value)}
          maxLength={50}
          placeholder="Support Agent"
          className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
        />
        <p className="text-xs text-[var(--muted-foreground)] mt-0.5 text-right">{config.persona.name.length}/50</p>
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
          Avatar URL <span className="text-[var(--muted-foreground)]">(HTTPS only)</span>
        </label>
        <input
          type="url"
          value={config.persona.avatarUrl}
          onChange={(e) => updatePersona("avatarUrl", e.target.value)}
          placeholder="https://example.com/avatar.png"
          className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
          Welcome Message <span className="text-[var(--muted-foreground)]">(max 500 chars)</span>
        </label>
        <textarea
          value={config.persona.welcomeMessage}
          onChange={(e) => updatePersona("welcomeMessage", e.target.value)}
          maxLength={500}
          rows={3}
          placeholder="Hi! How can I help you today?"
          className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm resize-none"
        />
        <p className="text-xs text-[var(--muted-foreground)] mt-0.5 text-right">{config.persona.welcomeMessage.length}/500</p>
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
          Tone Directive <span className="text-[var(--muted-foreground)]">(max 200 chars)</span>
        </label>
        <input
          type="text"
          value={config.persona.toneDirective}
          onChange={(e) => updatePersona("toneDirective", e.target.value)}
          maxLength={200}
          placeholder="Professional, friendly, and concise"
          className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
        />
        <p className="text-xs text-[var(--muted-foreground)] mt-0.5 text-right">{config.persona.toneDirective.length}/200</p>
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
          Fallback Message <span className="text-[var(--muted-foreground)]">(max 500 chars)</span>
        </label>
        <textarea
          value={config.persona.fallbackMessage}
          onChange={(e) => updatePersona("fallbackMessage", e.target.value)}
          maxLength={500}
          rows={3}
          placeholder="I'm sorry, I couldn't find an answer. Let me connect you with a human agent."
          className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm resize-none"
        />
        <p className="text-xs text-[var(--muted-foreground)] mt-0.5 text-right">{config.persona.fallbackMessage.length}/500</p>
      </div>
    </div>
  );
}

/* ─── Business Hours Tab ─── */
function BusinessHoursTab({
  config,
  setConfig,
}: {
  config: CustomerAgentConfig;
  setConfig: (c: CustomerAgentConfig) => void;
}) {
  const updateHours = (field: string, value: any) => {
    setConfig({
      ...config,
      businessHours: { ...config.businessHours, [field]: value },
    });
  };

  const addScheduleEntry = () => {
    const usedDays = config.businessHours.schedule.map((s) => s.day);
    const nextDay = DAYS.findIndex((_, i) => !usedDays.includes(i));
    if (nextDay === -1) return;
    updateHours("schedule", [
      ...config.businessHours.schedule,
      { day: nextDay, start: "09:00", end: "17:00" },
    ]);
  };

  const removeScheduleEntry = (index: number) => {
    updateHours(
      "schedule",
      config.businessHours.schedule.filter((_, i) => i !== index)
    );
  };

  const updateScheduleEntry = (index: number, field: string, value: any) => {
    const updated = config.businessHours.schedule.map((entry, i) =>
      i === index ? { ...entry, [field]: value } : entry
    );
    updateHours("schedule", updated);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">Enable Business Hours</p>
          <p className="text-xs text-[var(--muted-foreground)]">Send auto-reply outside configured hours</p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={config.businessHours.enabled}
            onChange={(e) => updateHours("enabled", e.target.checked)}
            className="sr-only peer"
          />
          <div className="w-9 h-5 bg-gray-300 peer-focus:outline-none rounded-full peer dark:bg-gray-600 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
        </label>
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Timezone</label>
        <select
          value={config.businessHours.timezone}
          onChange={(e) => updateHours("timezone", e.target.value)}
          className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
        >
          {TIMEZONES.map((tz) => (
            <option key={tz} value={tz}>{tz}</option>
          ))}
        </select>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-medium text-[var(--muted-foreground)]">Schedule</label>
          <button
            onClick={addScheduleEntry}
            disabled={config.businessHours.schedule.length >= 7}
            className="text-xs text-emerald-600 hover:underline font-medium disabled:opacity-50"
          >
            + Add Day
          </button>
        </div>
        {config.businessHours.schedule.length === 0 ? (
          <p className="text-xs text-[var(--muted-foreground)] text-center py-3">No schedule configured. Add days to set business hours.</p>
        ) : (
          <div className="space-y-2">
            {config.businessHours.schedule.map((entry, i) => (
              <div key={i} className="flex items-center gap-2 p-2 bg-[var(--background)] border border-[var(--border)] rounded-lg">
                <select
                  value={entry.day}
                  onChange={(e) => updateScheduleEntry(i, "day", parseInt(e.target.value))}
                  className="px-2 py-1 border border-[var(--border)] rounded bg-[var(--background)] text-xs flex-1"
                >
                  {DAYS.map((d, idx) => (
                    <option key={idx} value={idx}>{d}</option>
                  ))}
                </select>
                <input
                  type="time"
                  value={entry.start}
                  onChange={(e) => updateScheduleEntry(i, "start", e.target.value)}
                  className="px-2 py-1 border border-[var(--border)] rounded bg-[var(--background)] text-xs"
                />
                <span className="text-xs text-[var(--muted-foreground)]">to</span>
                <input
                  type="time"
                  value={entry.end}
                  onChange={(e) => updateScheduleEntry(i, "end", e.target.value)}
                  className="px-2 py-1 border border-[var(--border)] rounded bg-[var(--background)] text-xs"
                />
                <button
                  onClick={() => removeScheduleEntry(i)}
                  className="text-xs text-red-500 hover:text-red-700 px-1"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
          Auto-Reply Message <span className="text-[var(--muted-foreground)]">(sent outside hours, max 500 chars)</span>
        </label>
        <textarea
          value={config.businessHours.autoReply}
          onChange={(e) => updateHours("autoReply", e.target.value)}
          maxLength={500}
          rows={2}
          placeholder="We're currently outside business hours. We'll get back to you as soon as possible."
          className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm resize-none"
        />
      </div>
    </div>
  );
}

/* ─── Escalation Tab ─── */
function EscalationTab({
  config,
  setConfig,
}: {
  config: CustomerAgentConfig;
  setConfig: (c: CustomerAgentConfig) => void;
}) {
  const [editingRule, setEditingRule] = useState<IEscalationRule | null>(null);

  const updateEscalation = (field: string, value: any) => {
    setConfig({
      ...config,
      escalation: { ...config.escalation, [field]: value },
    });
  };

  const addRule = () => {
    const newRule: IEscalationRule = {
      id: crypto.randomUUID(),
      name: "",
      type: "keyword",
      config: {},
      priority: config.escalation.rules.length + 1,
      isActive: true,
    };
    setEditingRule(newRule);
  };

  const saveRule = (rule: IEscalationRule) => {
    const existing = config.escalation.rules.find((r) => r.id === rule.id);
    if (existing) {
      updateEscalation(
        "rules",
        config.escalation.rules.map((r) => (r.id === rule.id ? rule : r))
      );
    } else {
      updateEscalation("rules", [...config.escalation.rules, rule]);
    }
    setEditingRule(null);
  };

  const removeRule = (id: string) => {
    updateEscalation(
      "rules",
      config.escalation.rules.filter((r) => r.id !== id)
    );
  };

  return (
    <div className="space-y-3">
      {/* Timeout setting */}
      <div>
        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
          Handoff Timeout <span className="text-[var(--muted-foreground)]">(1-60 minutes)</span>
        </label>
        <input
          type="number"
          min={1}
          max={60}
          value={config.escalation.timeoutMinutes}
          onChange={(e) => updateEscalation("timeoutMinutes", Math.min(60, Math.max(1, parseInt(e.target.value) || 5)))}
          className="w-32 px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
        />
        <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
          Time to wait for a human agent before fallback
        </p>
      </div>

      {/* Rules list */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-medium text-[var(--muted-foreground)]">Escalation Rules</label>
          <button
            onClick={addRule}
            className="text-xs text-emerald-600 hover:underline font-medium"
          >
            + Add Rule
          </button>
        </div>

        {config.escalation.rules.length === 0 && !editingRule ? (
          <p className="text-xs text-[var(--muted-foreground)] text-center py-3">
            No escalation rules configured. Add rules to trigger human handoff.
          </p>
        ) : (
          <div className="space-y-2">
            {config.escalation.rules.map((rule) => (
              <div
                key={rule.id}
                className="flex items-center justify-between p-2 bg-[var(--background)] border border-[var(--border)] rounded-lg"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${rule.isActive ? "bg-emerald-500" : "bg-gray-400"}`} />
                    <p className="text-sm font-medium truncate">{rule.name || "Unnamed Rule"}</p>
                  </div>
                  <p className="text-xs text-[var(--muted-foreground)] ml-4">
                    Type: {rule.type} · Priority: {rule.priority}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setEditingRule({ ...rule })}
                    className="text-xs text-blue-500 hover:text-blue-700 px-2 py-1"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => removeRule(rule.id)}
                    className="text-xs text-red-500 hover:text-red-700 px-2 py-1"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rule editor modal */}
      {editingRule && (
        <RuleEditor
          rule={editingRule}
          onSave={saveRule}
          onCancel={() => setEditingRule(null)}
        />
      )}
    </div>
  );
}

/* ─── Rule Editor ─── */
function RuleEditor({
  rule,
  onSave,
  onCancel,
}: {
  rule: IEscalationRule;
  onSave: (r: IEscalationRule) => void;
  onCancel: () => void;
}) {
  const [local, setLocal] = useState<IEscalationRule>(rule);

  const updateConfig = (key: string, value: any) => {
    setLocal({ ...local, config: { ...local.config, [key]: value } });
  };

  return (
    <div className="p-3 border border-emerald-300 rounded-lg bg-[var(--background)] space-y-3">
      <p className="text-sm font-medium">
        {rule.name ? "Edit Rule" : "New Escalation Rule"}
      </p>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Name</label>
          <input
            type="text"
            value={local.name}
            onChange={(e) => setLocal({ ...local, name: e.target.value })}
            placeholder="e.g. Negative Sentiment"
            className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Type</label>
          <select
            value={local.type}
            onChange={(e) => setLocal({ ...local, type: e.target.value as IEscalationRule["type"], config: {} })}
            className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
          >
            {RULE_TYPES.map((t) => (
              <option key={t} value={t}>{t.replace(/_/g, " ")}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Priority</label>
          <input
            type="number"
            min={1}
            value={local.priority}
            onChange={(e) => setLocal({ ...local, priority: parseInt(e.target.value) || 1 })}
            className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
          />
        </div>
        <div className="flex items-end pb-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={local.isActive}
              onChange={(e) => setLocal({ ...local, isActive: e.target.checked })}
              className="rounded border-gray-300"
            />
            <span className="text-sm">Active</span>
          </label>
        </div>
      </div>

      {/* Type-specific config */}
      {local.type === "sentiment" && (
        <div>
          <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
            Sentiment Threshold <span className="text-[var(--muted-foreground)]">(-1.0 to 0)</span>
          </label>
          <input
            type="number"
            step={0.1}
            min={-1}
            max={0}
            value={local.config.threshold ?? -0.5}
            onChange={(e) => updateConfig("threshold", parseFloat(e.target.value))}
            className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
          />
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">Escalate when sentiment drops below this value</p>
        </div>
      )}

      {local.type === "keyword" && (
        <div>
          <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
            Keywords <span className="text-[var(--muted-foreground)]">(comma-separated)</span>
          </label>
          <input
            type="text"
            value={(local.config.keywords || []).join(", ")}
            onChange={(e) =>
              updateConfig(
                "keywords",
                e.target.value.split(",").map((k: string) => k.trim()).filter(Boolean)
              )
            }
            placeholder="speak to human, talk to agent, help me"
            className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
          />
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">Escalate when any of these keywords appear in a message</p>
        </div>
      )}

      {local.type === "repeated_failure" && (
        <div>
          <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
            Failure Count Threshold
          </label>
          <input
            type="number"
            min={1}
            max={10}
            value={local.config.maxFailures ?? 3}
            onChange={(e) => updateConfig("maxFailures", parseInt(e.target.value) || 3)}
            className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
          />
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">Escalate after this many consecutive failed responses</p>
        </div>
      )}

      {local.type === "manual_request" && (
        <p className="text-xs text-[var(--muted-foreground)]">
          This rule triggers when a customer explicitly requests to speak with a human agent.
        </p>
      )}

      <div className="flex gap-2 pt-1">
        <button
          onClick={() => onSave(local)}
          disabled={!local.name.trim()}
          className="px-3 py-1.5 bg-emerald-500 text-white rounded-lg text-xs font-medium hover:bg-emerald-600 disabled:opacity-50"
        >
          Save Rule
        </button>
        <button
          onClick={onCancel}
          className="px-3 py-1.5 border border-[var(--border)] rounded-lg text-xs font-medium hover:bg-[var(--background)]"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

/* ─── Database Access Tab ─── */
function DatabaseTab({
  config,
  setConfig,
}: {
  config: CustomerAgentConfig;
  setConfig: (c: CustomerAgentConfig) => void;
}) {
  const [newCollection, setNewCollection] = useState("");

  const toggleOperation = (op: string) => {
    const current = config.allowedOperations;
    if (current.includes(op)) {
      setConfig({ ...config, allowedOperations: current.filter((o) => o !== op) });
    } else {
      setConfig({ ...config, allowedOperations: [...current, op] });
    }
  };

  const addBlockedCollection = () => {
    const trimmed = newCollection.trim();
    if (!trimmed || config.blockedCollections.includes(trimmed)) return;
    setConfig({ ...config, blockedCollections: [...config.blockedCollections, trimmed] });
    setNewCollection("");
  };

  const removeBlockedCollection = (col: string) => {
    setConfig({
      ...config,
      blockedCollections: config.blockedCollections.filter((c) => c !== col),
    });
  };

  return (
    <div className="space-y-4">
      {/* Confirm Writes toggle */}
      <div className="flex items-center justify-between p-3 bg-[var(--background)] border border-[var(--border)] rounded-lg">
        <div>
          <p className="text-sm font-medium">Confirm Writes</p>
          <p className="text-xs text-[var(--muted-foreground)]">
            Require customer confirmation before executing write operations
          </p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={config.confirmWrites}
            onChange={(e) => setConfig({ ...config, confirmWrites: e.target.checked })}
            className="sr-only peer"
          />
          <div className="w-9 h-5 bg-gray-300 peer-focus:outline-none rounded-full peer dark:bg-gray-600 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
        </label>
      </div>

      {/* Allowed Operations */}
      <div>
        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-2">
          Allowed Operations
        </label>
        <div className="flex flex-wrap gap-2">
          {ALL_OPERATIONS.map((op) => (
            <button
              key={op}
              onClick={() => toggleOperation(op)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                config.allowedOperations.includes(op)
                  ? "bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-900/20 dark:border-emerald-700 dark:text-emerald-400"
                  : "bg-[var(--background)] border-[var(--border)] text-[var(--muted-foreground)] hover:border-gray-400"
              }`}
            >
              {op}
            </button>
          ))}
        </div>
        <p className="text-xs text-[var(--muted-foreground)] mt-1">
          Select which database operations the customer agent can perform
        </p>
      </div>

      {/* Blocked Collections */}
      <div>
        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-2">
          Blocked Collections
        </label>
        <div className="flex gap-2 mb-2">
          <input
            type="text"
            value={newCollection}
            onChange={(e) => setNewCollection(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addBlockedCollection()}
            placeholder="Collection name to block"
            className="flex-1 px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
          />
          <button
            onClick={addBlockedCollection}
            disabled={!newCollection.trim()}
            className="px-3 py-2 bg-red-50 border border-red-300 text-red-700 rounded-lg text-xs font-medium hover:bg-red-100 disabled:opacity-50 dark:bg-red-900/20 dark:border-red-700 dark:text-red-400"
          >
            Block
          </button>
        </div>
        {config.blockedCollections.length === 0 ? (
          <p className="text-xs text-[var(--muted-foreground)] text-center py-2">
            No collections blocked. The agent can access all collections.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {config.blockedCollections.map((col) => (
              <span
                key={col}
                className="inline-flex items-center gap-1 px-2 py-1 bg-red-50 border border-red-200 rounded text-xs text-red-700 dark:bg-red-900/20 dark:border-red-700 dark:text-red-400"
              >
                {col}
                <button
                  onClick={() => removeBlockedCollection(col)}
                  className="text-red-500 hover:text-red-700 ml-0.5"
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        )}
        <p className="text-xs text-[var(--muted-foreground)] mt-1">
          Collections listed here will be hidden from the customer agent
        </p>
      </div>
    </div>
  );
}
