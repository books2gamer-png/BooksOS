import React, { useState } from "react";
import { Plus, RotateCcw } from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";

export function RecoveryApp() {
  const { snapshots, createSnapshot, restoreSnapshot } = useBooksOS();
  const [label, setLabel] = useState("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    await createSnapshot(label.trim(), "manual");
    setLabel("");
  };

  return (
    <div className="p-5 md:p-6 space-y-5 max-w-4xl mx-auto">
      <div className="border-b border-slate-400/15 pb-4">
        <h3 className="text-xl font-bold text-white">Recovery Manager (Btrfs & Snapper Model)</h3>
        <p className="text-xs text-slate-400 mt-1">
          Configuration snapshot history for BOOKS Engine policies and pre-update recovery checkpoints.
        </p>
      </div>

      <form onSubmit={handleCreate} className="flex flex-wrap gap-2">
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Snapshot label (e.g. Pre-kernel test checkpoint)..."
          className="flex-1 min-w-[240px] bg-slate-900/80 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-500"
        />
        <button
          type="submit"
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Snapshot</span>
        </button>
      </form>

      <div className="space-y-2.5">
        {snapshots.map((snap) => (
          <div
            key={snap.id}
            className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="text-sm font-semibold text-white">{snap.label}</div>
              <div className="text-xs text-slate-400">{snap.summary}</div>
              <div className="text-[11px] font-mono text-slate-500">
                Type: {snap.triggerType} · Created {new Date(snap.createdAt).toLocaleString()}
              </div>
            </div>

            <button
              type="button"
              onClick={() => restoreSnapshot(snap.id)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-cyan-300"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore State</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
