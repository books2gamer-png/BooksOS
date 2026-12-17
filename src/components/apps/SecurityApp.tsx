import React, { useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  LogIn,
  LogOut,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";

export function SecurityApp() {
  const {
    user,
    cloudSynced,
    isAdmin,
    isPrimaryAdmin,
    delegatedAdmins,
    addDelegatedAdmin,
    removeDelegatedAdmin,
    authError,
    signIn,
    signOut,
    clearLocalWorkspace,
    books,
    notes,
    tasks,
    enginePolicy,
    pushNotification,
    userAuditEvents,
    adminAuditEvents,
    isoRevisions,
    restoreIsoRevision,
  } = useBooksOS();

  const [delegateUid, setDelegateUid] = useState("");
  const [delegateLabel, setDelegateLabel] = useState("");
  const [addingAdmin, setAddingAdmin] = useState(false);
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);
  const [rollingBackRev, setRollingBackRev] = useState(false);

  const exportUserJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      enginePolicy,
      booksCount: books.length,
      notes,
      tasks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "booksos-workspace-export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      pushNotification("UID Copied", "Copied your Firebase user UID to clipboard.");
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!delegateUid.trim()) return;
    setAddingAdmin(true);
    try {
      await addDelegatedAdmin(delegateUid, delegateLabel);
      setDelegateUid("");
      setDelegateLabel("");
    } finally {
      setAddingAdmin(false);
    }
  };

  return (
    <div className="p-5 md:p-6 space-y-5 max-w-4xl mx-auto">
      <div className="border-b border-slate-400/15 pb-4">
        <h3 className="text-xl font-bold text-white">BOOKS Security & Privacy Center</h3>
        <p className="text-xs text-slate-400 mt-1">
          Account authentication, Firestore per-user data isolation, delegated admin RBAC, and local data export.
        </p>
      </div>

      {/* Account & Cloud Sync */}
      <div className="p-5 rounded-2xl bg-slate-900/65 border border-slate-700/50 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-white">
              {user ? user.displayName || user.email : "Local Guest Session"}
            </span>
            {isAdmin && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/35 text-[10px] font-semibold text-emerald-300">
                {isPrimaryAdmin ? "Primary Admin" : "Delegated Admin"}
              </span>
            )}
          </div>
          <div className="text-xs text-slate-400">
            {user
              ? cloudSynced
                ? `Cloud Firestore synchronized (${user.email})`
                : "Authenticated — verifying Firestore sync"
              : "Sign in with Google to synchronize preferences, books, notes, tasks, and snapshots across devices."}
          </div>
          {user?.uid && (
            <div className="flex items-center gap-2 pt-1">
              <span className="text-[11px] font-mono text-slate-400">UID: {user.uid}</span>
              <button
                type="button"
                onClick={handleCopyUid}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-200"
              >
                <Copy className="w-3 h-3" />
                <span>Copy UID</span>
              </button>
            </div>
          )}
          {authError && <div className="text-xs text-rose-400 pt-1">{authError}</div>}
        </div>

        {user ? (
          <button
            type="button"
            onClick={signOut}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={signIn}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign in with Google</span>
          </button>
        )}
      </div>

      {/* Admin Delegation Panel (/admins/{uid}) — Primary Admin Only */}
      {isPrimaryAdmin && (
        <div className="p-5 rounded-2xl bg-slate-900/70 border border-emerald-500/35 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400" />
              <h4 className="text-sm font-bold text-white">Delegated Admins (/admins Registry)</h4>
            </div>
            <span className="text-[11px] font-mono text-emerald-300">
              {delegatedAdmins.length} delegated
            </span>
          </div>
          <p className="text-xs text-slate-300">
            Grant another verified BooksOS account permission to edit Garuda Linux ISO app options and instructions by adding their Firebase UID (visible in their Security Center).
          </p>

          <form onSubmit={handleAddAdmin} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={delegateUid}
              onChange={(e) => setDelegateUid(e.target.value)}
              placeholder="Target Firebase UID (e.g. Xy9k2...)"
              className="sm:col-span-6 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder:text-slate-500"
            />
            <input
              type="text"
              value={delegateLabel}
              onChange={(e) => setDelegateLabel(e.target.value)}
              placeholder="Role label (e.g. Build Host Operator)"
              className="sm:col-span-4 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={addingAdmin || !delegateUid.trim()}
              className="sm:col-span-2 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{addingAdmin ? "Adding..." : "Grant"}</span>
            </button>
          </form>

          {delegatedAdmins.length > 0 ? (
            <div className="space-y-2">
              {delegatedAdmins.map((admin) => (
                <div
                  key={admin.uid}
                  className="p-3 rounded-xl bg-slate-950/75 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">{admin.label || "Delegated Admin"}</div>
                    <div className="font-mono text-[11px] text-slate-400">UID: {admin.uid}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeDelegatedAdmin(admin.uid)}
                    className="px-2.5 py-1 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/30 text-rose-200 text-[11px]"
                  >
                    Revoke
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs text-slate-400 bg-slate-950/50 rounded-xl px-3 py-2.5 border border-slate-800">
              No secondary admins delegated yet. Only primary admin administrator112326@gmail.com has edit access.
            </div>
          )}
        </div>
      )}

      {/* Security Posture Checks */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {[
          [
            "Zero Client-Exposed AI Secrets",
            "All Gemini Interactions API calls execute on the Express backend using server environment credentials.",
          ],
          [
            "Firestore Owner & Admin RBAC",
            "Security rules enforce verified uid ownership, server timestamps, and verified admin writes on systemConfig/garudaIso.",
          ],
          [
            "Controlled AI Tool Registry",
            "Sensitive policy updates proposed by BooksOS AI require explicit human approval before taking effect.",
          ],
          [
            "AOSP Firmware Policy",
            "SELinux enforcing, AVB 2.0, and signed OTAs are mandated in BooksOS-Firmware/security/.",
          ],
        ].map(([title, desc]) => (
          <div
            key={title}
            className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 space-y-1.5"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{title}</span>
            </div>
            <p className="text-xs text-slate-400">{desc}</p>
          </div>
        ))}
      </div>

      {/* Audit Log Viewer & One-Click ISO Rollback */}
      <div className="p-5 rounded-2xl bg-slate-900/65 border border-slate-700/50 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-cyan-400" />
            <h4 className="text-sm font-bold text-white">Immutable Audit History</h4>
          </div>
          <div className="flex items-center gap-2.5">
            {isAdmin && isoRevisions.length > 1 && (
              <button
                type="button"
                disabled={rollingBackRev}
                onClick={async () => {
                  setRollingBackRev(true);
                  try {
                    await restoreIsoRevision(isoRevisions[1].id);
                  } finally {
                    setRollingBackRev(false);
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-600/25 hover:bg-amber-600/40 border border-amber-500/35 text-[11px] font-medium text-amber-200 disabled:opacity-50"
              >
                {rollingBackRev ? "Rolling Back..." : "Rollback ISO to Previous Revision"}
              </button>
            )}
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              {userAuditEvents.length} user · {isAdmin ? `${adminAuditEvents.length} admin` : "admin hidden"}
            </span>
          </div>
        </div>

        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {[...(isAdmin ? adminAuditEvents : []), ...userAuditEvents]
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .slice(0, 15)
            .map((ev) => {
              const expanded = expandedAuditId === ev.id;
              return (
                <div
                  key={ev.id}
                  className="p-2.5 rounded-xl bg-slate-950/75 border border-slate-800 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 space-y-0.5 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-cyan-300">{ev.scope}</span>
                        <span className="text-slate-600">·</span>
                        <span className="font-mono font-semibold text-white">{ev.action}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{ev.detail}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-mono text-slate-500">
                        {ev.outcome} · {new Date(ev.createdAt).toLocaleTimeString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandedAuditId(expanded ? null : ev.id)}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-200"
                      >
                        {expanded ? "Hide" : "Inspect"}
                      </button>
                    </div>
                  </div>
                  {expanded && (
                    <pre className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300 overflow-x-auto">
                      {JSON.stringify(ev, null, 2)}
                    </pre>
                  )}
                </div>
              );
            })}
          {userAuditEvents.length === 0 && (!isAdmin || adminAuditEvents.length === 0) && (
            <div className="text-xs text-slate-400">
              No audit events recorded in this session yet. Privileged AI confirmations, recovery restores, and admin edits log automatically.
            </div>
          )}
        </div>
      </div>

      {/* Data Controls */}
      <div className="p-4 rounded-xl bg-slate-900/55 border border-slate-700/45 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <ShieldCheck className="w-4 h-4 text-cyan-400" />
          <span>Data Portability &amp; Local Cleanup</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportUserJson}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={clearLocalWorkspace}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/30 text-xs text-rose-200"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Reset Local State</span>
          </button>
        </div>
      </div>
    </div>
  );
}
