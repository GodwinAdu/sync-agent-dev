"use client";

import { useEffect, useState } from "react";
import { getFlows, createFlow, updateFlow, deleteFlow, toggleFlow } from "@/lib/actions/flow.action";
import type { IFlowNode } from "@/lib/models/conversation-flow";

interface FlowEntry {
  id: string;
  name: string;
  triggerPhrases: string[];
  priority: number;
  isActive: boolean;
  nodes: IFlowNode[];
  nodeCount: number;
  createdAt: string;
  updatedAt: string;
}

type EditorMode = "list" | "create" | "edit";

export function FlowsPanel({ projectId }: { projectId: string }) {
  const [flows, setFlows] = useState<FlowEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<EditorMode>("list");
  const [editingFlow, setEditingFlow] = useState<FlowEntry | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getFlows(projectId).then((res) => {
      if (res.success && res.flows) setFlows(res.flows as FlowEntry[]);
      setLoading(false);
    });
  }, [projectId]);

  function handleEdit(flow: FlowEntry) {
    setEditingFlow(flow);
    setMode("edit");
    setError("");
  }

  function handleCreate() {
    setEditingFlow(null);
    setMode("create");
    setError("");
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this conversation flow?")) return;
    const res = await deleteFlow(projectId, id);
    if (res.success) setFlows((prev) => prev.filter((f) => f.id !== id));
  }

  async function handleToggle(id: string) {
    const res = await toggleFlow(projectId, id);
    if (res.success) {
      setFlows((prev) => prev.map((f) => (f.id === id ? { ...f, isActive: res.isActive! } : f)));
    }
  }

  async function handleSave(data: { name: string; triggerPhrases: string[]; priority: number; nodes: IFlowNode[] }) {
    setError("");
    if (mode === "create") {
      const res = await createFlow(projectId, data);
      if (res.success && res.flow) {
        setFlows((prev) => [res.flow as FlowEntry, ...prev]);
        setMode("list");
      } else {
        setError(res.error || "Failed to create flow");
      }
    } else if (mode === "edit" && editingFlow) {
      const res = await updateFlow(projectId, editingFlow.id, data);
      if (res.success && res.flow) {
        setFlows((prev) => prev.map((f) => (f.id === editingFlow.id ? (res.flow as FlowEntry) : f)));
        setMode("list");
      } else {
        setError(res.error || "Failed to update flow");
      }
    }
  }

  if (loading) return <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">Loading flows...</p>;

  if (mode === "create" || mode === "edit") {
    return (
      <FlowEditor
        initial={editingFlow}
        onSave={handleSave}
        onCancel={() => setMode("list")}
        error={error}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[var(--muted-foreground)]">
          Define scripted conversation flows for common customer scenarios.
        </p>
        <button onClick={handleCreate} className="text-xs text-emerald-600 hover:underline font-medium">
          + New Flow
        </button>
      </div>

      {flows.length === 0 ? (
        <p className="text-sm text-[var(--muted-foreground)] text-center py-6">No conversation flows configured.</p>
      ) : (
        <div className="space-y-2">
          {flows.map((flow) => (
            <div key={flow.id} className="p-3 bg-[var(--background)] border border-[var(--border)] rounded-lg text-sm">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${flow.isActive ? "bg-emerald-500" : "bg-gray-400"}`} />
                  <span className="font-medium truncate">{flow.name}</span>
                  <span className="text-xs text-[var(--muted-foreground)]">P{flow.priority}</span>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => handleEdit(flow)} className="text-xs text-blue-500 hover:text-blue-700">
                    Edit
                  </button>
                  <button onClick={() => handleToggle(flow.id)} className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
                    {flow.isActive ? "Pause" : "Resume"}
                  </button>
                  <button onClick={() => handleDelete(flow.id)} className="text-xs text-red-500 hover:text-red-700">
                    Delete
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {flow.triggerPhrases.slice(0, 3).map((phrase) => (
                  <span key={phrase} className="text-xs px-1.5 py-0.5 rounded bg-[var(--muted)] text-[var(--muted-foreground)]">
                    &quot;{phrase}&quot;
                  </span>
                ))}
                {flow.triggerPhrases.length > 3 && (
                  <span className="text-xs text-[var(--muted-foreground)]">+{flow.triggerPhrases.length - 3} more</span>
                )}
                <span className="text-xs text-[var(--muted-foreground)] ml-auto">
                  {flow.nodeCount} nodes
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// --- Flow Editor Component ---

interface FlowEditorProps {
  initial: FlowEntry | null;
  onSave: (data: { name: string; triggerPhrases: string[]; priority: number; nodes: IFlowNode[] }) => void;
  onCancel: () => void;
  error: string;
}

function FlowEditor({ initial, onSave, onCancel, error }: FlowEditorProps) {
  const [name, setName] = useState(initial?.name || "");
  const [triggerInput, setTriggerInput] = useState(initial?.triggerPhrases.join(", ") || "");
  const [priority, setPriority] = useState(initial?.priority ?? 0);
  const [nodes, setNodes] = useState<IFlowNode[]>(initial?.nodes || getDefaultNodes());
  const [saving, setSaving] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  function getDefaultNodes(): IFlowNode[] {
    return [
      { id: "entry", type: "decision", content: "How can I help you?", isEntry: true, options: [{ label: "Option 1", nextNodeId: "terminal-1" }] },
      { id: "terminal-1", type: "terminal", content: "Thank you! Your request has been resolved.", terminalAction: "resolve" },
    ];
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const triggerPhrases = triggerInput.split(",").map((s) => s.trim()).filter(Boolean);
    await onSave({ name, triggerPhrases, priority, nodes });
    setSaving(false);
  }

  function addNode(type: IFlowNode["type"]) {
    const id = `node-${Date.now()}`;
    const newNode: IFlowNode = {
      id,
      type,
      content: type === "terminal" ? "End of flow." : "New node content",
      ...(type === "decision" ? { options: [{ label: "Option", nextNodeId: "" }] } : {}),
      ...(type === "response" ? { options: [{ label: "Continue", nextNodeId: "" }] } : {}),
      ...(type === "terminal" ? { terminalAction: "resolve" } : {}),
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(id);
  }

  function updateNode(nodeId: string, updates: Partial<IFlowNode>) {
    setNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, ...updates } : n)));
  }

  function removeNode(nodeId: string) {
    setNodes((prev) => prev.filter((n) => n.id !== nodeId));
    // Clean up references to the removed node
    setNodes((prev) =>
      prev.map((n) => ({
        ...n,
        options: n.options?.map((o) => (o.nextNodeId === nodeId ? { ...o, nextNodeId: "" } : o)),
      }))
    );
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  }

  function addOption(nodeId: string) {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId
          ? { ...n, options: [...(n.options || []), { label: "New option", nextNodeId: "" }] }
          : n
      )
    );
  }

  function updateOption(nodeId: string, optionIndex: number, updates: { label?: string; nextNodeId?: string }) {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId
          ? {
              ...n,
              options: n.options?.map((o, i) => (i === optionIndex ? { ...o, ...updates } : o)),
            }
          : n
      )
    );
  }

  function removeOption(nodeId: string, optionIndex: number) {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId ? { ...n, options: n.options?.filter((_, i) => i !== optionIndex) } : n
      )
    );
  }

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">{initial ? "Edit Flow" : "Create Flow"}</h3>
        <button type="button" onClick={onCancel} className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
          ← Back to list
        </button>
      </div>

      {/* Flow metadata */}
      <div className="space-y-3 p-3 border border-[var(--border)] rounded-lg bg-[var(--background)]">
        <div>
          <label className="text-xs text-[var(--muted-foreground)] block mb-1">Flow Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="e.g. Order Status Check"
            className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
          />
        </div>
        <div>
          <label className="text-xs text-[var(--muted-foreground)] block mb-1">Trigger Phrases (comma-separated)</label>
          <input
            type="text"
            value={triggerInput}
            onChange={(e) => setTriggerInput(e.target.value)}
            required
            placeholder="e.g. order status, where is my order, track order"
            className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
          />
        </div>
        <div>
          <label className="text-xs text-[var(--muted-foreground)] block mb-1">Priority (higher = selected first)</label>
          <input
            type="number"
            value={priority}
            onChange={(e) => setPriority(parseInt(e.target.value) || 0)}
            className="w-24 px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
          />
        </div>
      </div>

      {/* Node builder */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs text-[var(--muted-foreground)]">Flow Nodes ({nodes.length})</label>
          <div className="flex gap-2">
            <button type="button" onClick={() => addNode("decision")} className="text-xs px-2 py-1 rounded bg-blue-50 text-blue-600 hover:bg-blue-100">
              + Decision
            </button>
            <button type="button" onClick={() => addNode("response")} className="text-xs px-2 py-1 rounded bg-purple-50 text-purple-600 hover:bg-purple-100">
              + Response
            </button>
            <button type="button" onClick={() => addNode("terminal")} className="text-xs px-2 py-1 rounded bg-orange-50 text-orange-600 hover:bg-orange-100">
              + Terminal
            </button>
          </div>
        </div>

        {/* Node list (visual representation) */}
        <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto">
          {nodes.map((node) => (
            <button
              key={node.id}
              type="button"
              onClick={() => setSelectedNodeId(node.id === selectedNodeId ? null : node.id)}
              className={`p-2 rounded-lg border text-left text-xs transition-colors ${
                selectedNodeId === node.id
                  ? "border-emerald-500 bg-emerald-50"
                  : "border-[var(--border)] bg-[var(--background)] hover:border-[var(--muted-foreground)]"
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    node.type === "decision" ? "bg-blue-500" : node.type === "response" ? "bg-purple-500" : "bg-orange-500"
                  }`}
                />
                <span className="font-medium truncate">{node.id}</span>
                <span className="text-[var(--muted-foreground)] capitalize">{node.type}</span>
                {node.isEntry && <span className="text-emerald-600 text-[10px] font-medium">ENTRY</span>}
              </div>
              <p className="text-[var(--muted-foreground)] truncate mt-0.5 pl-4">{node.content}</p>
            </button>
          ))}
        </div>

        {/* Node editor */}
        {selectedNode && (
          <NodeEditor
            node={selectedNode}
            allNodes={nodes}
            onUpdate={(updates) => updateNode(selectedNode.id, updates)}
            onRemove={() => removeNode(selectedNode.id)}
            onAddOption={() => addOption(selectedNode.id)}
            onUpdateOption={(idx, updates) => updateOption(selectedNode.id, idx, updates)}
            onRemoveOption={(idx) => removeOption(selectedNode.id, idx)}
          />
        )}
      </div>

      {error && <p className="text-red-500 text-xs">{error}</p>}

      <button
        type="submit"
        disabled={saving}
        className="px-4 py-2 bg-emerald-500 text-white rounded-lg text-xs font-medium hover:bg-emerald-600 disabled:opacity-50"
      >
        {saving ? "Saving..." : initial ? "Update Flow" : "Create Flow"}
      </button>
    </form>
  );
}

// --- Node Editor Component ---

interface NodeEditorProps {
  node: IFlowNode;
  allNodes: IFlowNode[];
  onUpdate: (updates: Partial<IFlowNode>) => void;
  onRemove: () => void;
  onAddOption: () => void;
  onUpdateOption: (index: number, updates: { label?: string; nextNodeId?: string }) => void;
  onRemoveOption: (index: number) => void;
}

function NodeEditor({ node, allNodes, onUpdate, onRemove, onAddOption, onUpdateOption, onRemoveOption }: NodeEditorProps) {
  return (
    <div className="p-3 border border-[var(--border)] rounded-lg bg-[var(--background)] space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium">Editing: {node.id}</span>
        <button type="button" onClick={onRemove} className="text-xs text-red-500 hover:text-red-700">
          Remove Node
        </button>
      </div>

      <div>
        <label className="text-xs text-[var(--muted-foreground)] block mb-1">Content / Message</label>
        <textarea
          value={node.content}
          onChange={(e) => onUpdate({ content: e.target.value })}
          rows={2}
          className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm resize-none"
        />
      </div>

      <div className="flex items-center gap-3">
        <label className="flex items-center gap-1.5 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={node.isEntry || false}
            onChange={(e) => onUpdate({ isEntry: e.target.checked })}
            className="rounded"
          />
          Entry node
        </label>

        {node.type === "terminal" && (
          <div>
            <label className="text-xs text-[var(--muted-foreground)] mr-1">Action:</label>
            <select
              value={node.terminalAction || "resolve"}
              onChange={(e) => onUpdate({ terminalAction: e.target.value as "resolve" | "escalate" })}
              className="text-xs px-2 py-1 border border-[var(--border)] rounded bg-[var(--background)]"
            >
              <option value="resolve">Resolve</option>
              <option value="escalate">Escalate</option>
            </select>
          </div>
        )}
      </div>

      {/* Options / Branches (for decision and response nodes) */}
      {node.type !== "terminal" && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs text-[var(--muted-foreground)]">Branches ({node.options?.length || 0})</label>
            <button type="button" onClick={onAddOption} className="text-xs text-emerald-600 hover:underline">
              + Add Branch
            </button>
          </div>
          {node.options?.map((option, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={option.label}
                onChange={(e) => onUpdateOption(idx, { label: e.target.value })}
                placeholder="Label"
                className="flex-1 px-2 py-1 border border-[var(--border)] rounded text-xs bg-[var(--background)]"
              />
              <select
                value={option.nextNodeId}
                onChange={(e) => onUpdateOption(idx, { nextNodeId: e.target.value })}
                className="flex-1 px-2 py-1 border border-[var(--border)] rounded text-xs bg-[var(--background)]"
              >
                <option value="">— Select target —</option>
                {allNodes
                  .filter((n) => n.id !== node.id)
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.id} ({n.type})
                    </option>
                  ))}
              </select>
              <button type="button" onClick={() => onRemoveOption(idx)} className="text-xs text-red-500 hover:text-red-700">
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
