import React, { useState } from "react";
import {
  CheckCircle2,
  Cloud,
  Disc,
  Download,
  Plus,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Upload,
} from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import { usePWAUpdate } from "../../hooks/usePWAInstall";
import { verifySnapshotBundleSha256 } from "../../lib/validation";
import type { PortableSnapshotBundle } from "../../types/booksos";

export function RecoveryApp() {
  const {
    snapshots,
    createSnapshot,
    restoreSnapshot,
    buildSignedPortableSnapshotBundle,
    restorePortableSnapshotBundle,
    cloudSynced,
    lastSnapshotSyncAt,
    autoSnapshotOnUpdate,
    setAutoSnapshotOnUpdate,
    isAdmin,
    isoRevisions,
    restoreIsoRevision,
    user,
    signIn,
    openModule,
  } = useBooksOS();

  const { updateAvailable, checkingUpdate, checkForUpdates, applyUpdate } = usePWAUpdate();
  const [label, setLabel] = useState("");
  const [syncingNow, setSyncingNow] = useState(false);
  const [importedBundle, setImportedBundle] = useState<PortableSnapshotBundle | null>(null);
  const [importIntegrity, setImportIntegrity] = useState<{
    status: "verified" | "unsigned" | "tampered";
    computedSha256: string;
  } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [applyingBundle, setApplyingBundle] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    await createSnapshot(label.trim(), "manual");
    setLabel("");
  };

  const handleSyncAndSnapshotNow = async () => {
    setSyncingNow(true);
    try {
      await createSnapshot("Phone & Desktop Sync Checkpoint", "manual");
      await checkForUpdates();
    } finally {
      setSyncingNow(false);
    }
  };

  const handleExportBundle = async () => {
    const bundle = await buildSignedPortableSnapshotBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `booksos-snapshot-${new Date().toISOString().slice(0, 10)}.booksos-snapshot.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setImportError(null);
    setImportIntegrity(null);
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PortableSnapshotBundle;
      if (!parsed || parsed.schemaVersion !== 1 || parsed.app !== "BOOKS OS" || !parsed.enginePolicy) {
        setImportError("File is not a valid BOOKS OS v1 snapshot bundle.");
        setImportedBundle(null);
        return;
      }
      const integrity = await verifySnapshotBundleSha256(parsed);
      setImportIntegrity(integrity);
      setImportedBundle(parsed);
    } catch {
      setImportError("Could not parse snapshot JSON file.");
      setImportedBundle(null);
    }
  };

  const handleApplyImported = async () => {
    if (!importedBundle || importIntegrity?.status === "tampered") return;
    setApplyingBundle(true);
    try {
      await restorePortableSnapshotBundle(importedBundle);
      setImportedBundle(null);
      setImportIntegrity(null);
    } finally {
      setApplyingBundle(false);
    }
  };

  return (
    <div className="p-5 md:p-6 space-y-5 max-w-4xl mx-auto">
      <div className="border-b border-slate-400/15 pb-4">
        <h3 className="text-xl font-bold text-white">Recovery Manager (Btrfs & Snapper Model)</h3>
        <p className="text-xs text-slate-400 mt-1">
          Live Firestore snapshot sync across desktop and phone Chrome PWA, portable snapshot bundles, and instant state restore.
        </p>
      </div>

      {/* Live Phone & Desktop Snapshot Sync Banner */}
      <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-400/30 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center shrink-0">
              <Cloud className="w-4 h-4 text-cyan-300" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-white">Live Phone & Desktop Snapshot Sync</span>
                {cloudSynced ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                    <CheckCircle2 className="w-3 h-3" />
                    onSnapshot Active
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                    Local Cache Only
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {cloudSynced
                  ? "Signed in — mode, workspace, policies, notes, tasks, books, and Garuda ISO settings push live between desktop and phone."
                  : "Sign in with the same Google account on your desktop and phone Chrome PWA to keep snapshots synced live."}
              </p>
              <div className="text-[11px] font-mono text-slate-400 tabular-nums mt-1">
                Last snapshot sync:{" "}
                {lastSnapshotSyncAt ? new Date(lastSnapshotSyncAt).toLocaleString() : "Waiting for cloud snapshot"}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!user && (
              <button
                type="button"
                onClick={signIn}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
              >
                Sign In to Sync Phone
              </button>
            )}
            {updateAvailable ? (
              <button
                type="button"
                onClick={() => void applyUpdate()}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-xs font-semibold text-slate-950"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload New Build</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void checkForUpdates()}
                disabled={checkingUpdate}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? "animate-spin" : ""}`} />
                <span>{checkingUpdate ? "Checking..." : "Check PWA Update"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSyncAndSnapshotNow}
              disabled={syncingNow}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-cyan-300 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingNow ? "animate-spin" : ""}`} />
              <span>{syncingNow ? "Saving..." : "Snapshot & Sync Now"}</span>
            </button>
            <button
              type="button"
              onClick={() => openModule("mobile")}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200"
            >
              <Smartphone className="w-3.5 h-3.5 text-cyan-300" />
              <span>Phone PWA</span>
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2.5 pt-2 border-t border-blue-400/20 text-xs text-slate-200 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoSnapshotOnUpdate}
            onChange={(e) => setAutoSnapshotOnUpdate(e.target.checked)}
            className="w-4 h-4 rounded accent-blue-500"
          />
          <span>Auto-create recovery snapshot whenever Garuda ISO settings, app wiring, or engine policies update</span>
        </label>
      </div>

      {/* Portable Full-System Snapshot Bundle (Export / Import) */}
      <div className="p-4 rounded-2xl bg-slate-900/65 border border-slate-700/50 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-white">Portable Full-System Snapshot Bundle</h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Export or restore a complete <span className="font-mono text-cyan-300">.booksos-snapshot.json</span> backup across phone, desktop, or Garuda Linux.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportBundle}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-cyan-300"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Snapshot JSON</span>
            </button>
            <label className="cursor-pointer flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600/25 hover:bg-blue-600/40 border border-blue-400/35 text-xs font-medium text-blue-100">
              <Upload className="w-3.5 h-3.5" />
              <span>Import Snapshot</span>
              <input type="file" accept=".json,.booksos-snapshot.json" onChange={handleImportFile} className="hidden" />
            </label>
          </div>
        </div>

        {importError && <div className="text-xs text-rose-400 font-medium">{importError}</div>}

        {importedBundle && (
          <div className="p-3.5 rounded-xl bg-slate-950/85 border border-cyan-400/35 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-white">
                  Ready to Restore Snapshot ({new Date(importedBundle.exportedAt).toLocaleString()})
                </span>
                {importIntegrity && (
                  <span
                    className={`font-mono text-[10px] ${
                      importIntegrity.status === "verified"
                        ? "text-emerald-300"
                        : importIntegrity.status === "unsigned"
                        ? "text-amber-300"
                        : "text-rose-400"
                    }`}
                  >
                    {importIntegrity.status === "verified"
                      ? "SHA-256 Verified"
                      : importIntegrity.status === "unsigned"
                      ? "Unsigned Legacy Bundle"
                      : "SHA-256 Mismatch (Blocked)"}
                  </span>
                )}
              </div>
              <div className="text-slate-300 font-mono text-[11px] tabular-nums">
                Policy: {importedBundle.enginePolicy.gamingPercent}% Gaming / {importedBundle.enginePolicy.miningPercent}% Compute ({importedBundle.enginePolicy.performanceProfile}) · Mode: {importedBundle.interfaceMode} · W{importedBundle.activeWorkspace}
              </div>
              <div className="text-slate-400 text-[11px]">
                Includes {importedBundle.notesCount} notes, {importedBundle.tasksCount} tasks
                {importedBundle.garudaIso ? `, and ${importedBundle.garudaIso.isoName}` : ""}.
              </div>
              {importIntegrity && (
                <div className="text-[10px] font-mono text-slate-500 break-all">
                  Digest: {importIntegrity.computedSha256}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={applyingBundle || importIntegrity?.status === "tampered"}
                onClick={() => void handleApplyImported()}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-semibold text-white"
              >
                {applyingBundle ? "Restoring..." : "Apply Snapshot Bundle"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportedBundle(null);
                  setImportIntegrity(null);
                }}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create Manual Snapshot */}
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

      {/* Workspace Recovery Snapshots */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-white">Workspace Recovery Snapshots</h4>
          <span className="text-xs font-mono text-slate-400 tabular-nums">{snapshots.length} stored</span>
        </div>
        {snapshots.map((snap) => (
          <div
            key={snap.id}
            className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-white">{snap.label}</span>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-mono text-cyan-300">
                  {snap.triggerType}
                </span>
              </div>
              <div className="text-xs text-slate-400">{snap.summary}</div>
              <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                Created {new Date(snap.createdAt).toLocaleString()}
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

      {/* Admin Garuda ISO Revision Snapshots */}
      {isAdmin && isoRevisions.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-slate-400/15">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Disc className="w-4 h-4 text-cyan-300" />
              <h4 className="text-sm font-bold text-white">Garuda ISO Revision Snapshots</h4>
            </div>
            <span className="text-xs font-mono text-slate-400 tabular-nums">{isoRevisions.length} revisions</span>
          </div>
          {isoRevisions.map((rev) => (
            <div
              key={rev.id}
              className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="text-sm font-semibold text-white">{rev.label}</div>
                <div className="text-xs text-slate-400">{rev.summary}</div>
                <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                  {rev.configSnapshot.isoName} · Saved {new Date(rev.createdAt).toLocaleString()}
                </div>
              </div>

              <button
                type="button"
                onClick={() => restoreIsoRevision(rev.id)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-cyan-300"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore ISO Revision</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
