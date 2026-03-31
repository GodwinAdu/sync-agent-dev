"use client";

import { useEffect, useState } from "react";
import { getProjectMembers, inviteMember, removeMember, updateMemberRole } from "@/lib/actions/team.action";

interface Member { userId: string; name: string; email: string; role: string }

export function TeamPanel({ projectId, isOwner }: { projectId: string; isOwner: boolean }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "member" | "viewer">("member");
  const [error, setError] = useState("");
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    getProjectMembers(projectId).then((res) => {
      if (res.success && res.members) setMembers(res.members);
      setLoading(false);
    });
  }, [projectId]);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true);
    setError("");
    try {
      const res = await inviteMember(projectId, email, role);
      if (res.success && res.member) {
        setMembers((prev) => [...prev, res.member!]);
        setEmail("");
      } else {
        setError(res.error || "Failed to invite");
      }
    } catch {
      setError("Network error");
    }
    setInviting(false);
  }

  async function handleRemove(userId: string) {
    if (!confirm("Remove this member?")) return;
    const res = await removeMember(projectId, userId);
    if (res.success) setMembers((prev) => prev.filter((m) => m.userId !== userId));
  }

  async function handleRoleChange(userId: string, newRole: "admin" | "member" | "viewer") {
    const res = await updateMemberRole(projectId, userId, newRole);
    if (res.success) setMembers((prev) => prev.map((m) => m.userId === userId ? { ...m, role: newRole } : m));
  }

  if (loading) return <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">Loading team...</p>;

  return (
    <div className="space-y-4">
      {/* Members list */}
      <div className="space-y-2">
        {members.map((m) => (
          <div key={m.userId} className="flex items-center gap-3 p-3 bg-[var(--background)] border border-[var(--border)] rounded-lg text-sm">
            <div className="w-8 h-8 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-600 font-semibold text-xs">
              {m.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium truncate">{m.name}</p>
              <p className="text-xs text-[var(--muted-foreground)] truncate">{m.email}</p>
            </div>
            {m.role === "owner" ? (
              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 font-medium">Owner</span>
            ) : isOwner ? (
              <div className="flex items-center gap-2">
                <select
                  value={m.role}
                  onChange={(e) => handleRoleChange(m.userId, e.target.value as any)}
                  className="text-xs px-2 py-1 border border-[var(--border)] rounded bg-[var(--background)]"
                >
                  <option value="admin">Admin</option>
                  <option value="member">Member</option>
                  <option value="viewer">Viewer</option>
                </select>
                <button onClick={() => handleRemove(m.userId)} className="text-xs text-red-500 hover:text-red-700">Remove</button>
              </div>
            ) : (
              <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--muted)] text-[var(--muted-foreground)] font-medium capitalize">{m.role}</span>
            )}
          </div>
        ))}
      </div>

      {/* Invite form */}
      {isOwner && (
        <form onSubmit={handleInvite} className="flex gap-2">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="teammate@example.com"
            className="flex-1 px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm"
          />
          <select value={role} onChange={(e) => setRole(e.target.value as any)} className="px-2 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-xs">
            <option value="admin">Admin</option>
            <option value="member">Member</option>
            <option value="viewer">Viewer</option>
          </select>
          <button type="submit" disabled={inviting} className="px-4 py-2 bg-emerald-500 text-white rounded-lg text-sm font-medium hover:bg-emerald-600 disabled:opacity-50">
            {inviting ? "..." : "Invite"}
          </button>
        </form>
      )}
      {error && <p className="text-red-500 text-xs">{error}</p>}
    </div>
  );
}
