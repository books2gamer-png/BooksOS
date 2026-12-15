import React from "react";
import { CheckCircle2, Download, LogIn, LogOut, ShieldCheck, Trash2 } from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";

export function SecurityApp() {
  const {
    user,
    cloudSynced,
    authError,
    signIn,
    signOut,
    clearLocalWorkspace,
    books,
    notes,
    tasks,
    enginePolicy,
  } = useBooksOS();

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

  return (
    <div className="p-5 md:p-6 space-y-5 max-w-4xl mx-auto">
      <div className="border-b border-slate-400/15 pb-4">
        <h3 className="text-xl font-bold text-white">BOOKS Security & Privacy Center</h3>
        <p className="text-xs text-slate-400 mt-1">
          Account authentication, Firestore per-user data isolation, permission transparency, and local data export.
        </p>
      </div>

      {/* Account & Cloud Sync */}
      <div className="p-5 rounded-2xl bg-slate-900/65 border border-slate-700/50 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-sm font-bold text-white">
            {user ? user.displayName || user.email : "Local Guest Session"}
          </div>
          <div className="text-xs text-slate-400">
            {user
              ? cloudSynced
                ? `Cloud Firestore synchronized (${user.email})`
                : "Authenticated — verifying Firestore sync"
              : "Sign in with Google to synchronize preferences, books, notes, tasks, and snapshots across devices."}
          </div>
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

      {/* Security Posture Checks */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {[
          [
            "Zero Client-Exposed AI Secrets",
            "All Gemini Interactions API calls execute on the Express backend using server environment credentials.",
          ],
          [
            "Firestore Owner Isolation",
            "Security rules enforce verified uid ownership, server timestamps, and strict schema keys on every document.",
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

      {/* Data Controls */}
      <div className="p-4 rounded-xl bg-slate-900/55 border border-slate-700/45 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <ShieldCheck className="w-4 h-4 text-cyan-400" />
          <span>Data Portability & Local Cleanup</span>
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
