import React, { useState } from "react";
import { ArrowRight, Cpu, HardDrive, Search, Sparkles } from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import { MODULE_REGISTRY, WALLPAPER_URL } from "../../data/seedData";
import type { AppWindowId } from "../../types/booksos";
import { ModuleIcon } from "./ModuleIcon";

const DESKTOP_SHORTCUTS: AppWindowId[] = [
  "engine",
  "assistant",
  "gaming",
  "mining",
  "library",
  "productivity",
  "files",
  "mobile",
  "installer",
  "vmware",
  "linux",
  "recovery",
  "hub",
];

export function DesktopCanvas() {
  const {
    openModule,
    enginePolicy,
    activeMode,
    setActiveMode,
    activeWorkspace,
    cloudSynced,
    lastSnapshotSyncAt,
    createSnapshot,
    user,
    isOnline,
    setSearchOpen,
  } = useBooksOS();

  const [quickPrompt, setQuickPrompt] = useState("");

  const handleQuickAsk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPrompt.trim()) {
      openModule("assistant");
      return;
    }
    sessionStorage.setItem("booksos_pending_prompt", quickPrompt.trim());
    setQuickPrompt("");
    openModule("assistant");
  };

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      {/* Midnight Blue Glass Wallpaper */}
      <img
        src={WALLPAPER_URL}
        alt="BOOKS OS Midnight Blue desktop wallpaper"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-br from-[#060b16]/65 via-[#070d1c]/45 to-[#050811]/75"
      />

      {/* Desktop Content Layer (offset from left taskbar) */}
      <div className="relative z-10 h-full w-full md:pl-16 pb-16 md:pb-4 p-4 md:p-6 flex flex-col justify-between overflow-y-auto">
        {/* Top Ambient Header Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-display text-sm font-bold tracking-tight text-white">
              BOOKS OS
            </span>
            <span className="text-xs text-slate-400">
              Gaming Edition 1.0 · Workspace {activeWorkspace} · Mode:{" "}
              <span className="text-cyan-300 capitalize">{activeMode}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg books-glass text-xs text-slate-300 hover:text-white hover:border-blue-400/40 transition-colors"
            >
              <Search className="w-3.5 h-3.5 text-blue-300" />
              <span>Universal Search</span>
              <span className="font-mono text-[10px] text-slate-400">Ctrl+K</span>
            </button>
          </div>
        </div>

        {/* Main Desktop Split: Shortcuts Grid + Widgets Panel */}
        <div className="my-auto py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Desktop Shortcuts */}
          <div className="lg:col-span-7 grid grid-cols-3 sm:grid-cols-4 gap-3 max-w-2xl">
            {DESKTOP_SHORTCUTS.map((id) => {
              const mod = MODULE_REGISTRY.find((m) => m.id === id);
              const label =
                mod?.name ??
                (id === "vmware"
                  ? "VMware Workstation"
                  : id === "linux"
                  ? "Linux Workstation"
                  : null);
              if (!label) return null;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => openModule(id)}
                  className="group flex flex-col items-center gap-2 p-3 rounded-xl hover:bg-slate-900/55 border border-transparent hover:border-slate-400/20 transition-all text-center"
                >
                  <div className="w-12 h-12 rounded-2xl books-glass flex items-center justify-center text-blue-300 group-hover:text-cyan-300 group-hover:border-blue-400/40 transition-colors shadow-lg">
                    <ModuleIcon id={id} className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-200 group-hover:text-white leading-snug">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Desktop Widgets Column */}
          <div className="lg:col-span-5 space-y-4 max-w-md lg:ml-auto w-full">
            {/* Quick AI Command Widget */}
            <form
              onSubmit={handleQuickAsk}
              className="books-glass rounded-2xl p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-100 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  BooksOS AI Assistant
                </span>
                <span className="text-slate-400">Gemini</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={quickPrompt}
                  onChange={(e) => setQuickPrompt(e.target.value)}
                  placeholder='Ask "Open Gaming Center" or "Set 80/20 split"'
                  className="flex-1 bg-slate-950/70 border border-slate-700/70 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-400"
                />
                <button
                  type="submit"
                  aria-label="Send to BooksOS AI"
                  className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium flex items-center gap-1 shrink-0"
                >
                  <span>Ask</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>

            {/* BOOKS Engine Live Policy Widget */}
            <div className="books-glass rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                  <Cpu className="w-4 h-4 text-blue-400" />
                  <span>BOOKS Engine Allocation Policy</span>
                </div>
                <button
                  type="button"
                  onClick={() => openModule("engine")}
                  className="text-xs text-cyan-300 hover:text-cyan-200 font-medium"
                >
                  Configure
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-700/40">
                  <div className="text-slate-400">Gaming / Emulation</div>
                  <div className="text-xl font-mono tabular-nums font-bold text-blue-300 mt-0.5">
                    {enginePolicy.gamingPercent}%
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-700/40">
                  <div className="text-slate-400">Compute / Mining</div>
                  <div className="text-xl font-mono tabular-nums font-bold text-violet-300 mt-0.5">
                    {enginePolicy.miningPercent}%
                  </div>
                </div>
              </div>

              <div className="h-2 w-full rounded-full bg-slate-900 overflow-hidden flex">
                <div
                  style={{ width: `${enginePolicy.gamingPercent}%` }}
                  className="bg-blue-500 h-full transition-all"
                />
                <div
                  style={{ width: `${enginePolicy.miningPercent}%` }}
                  className="bg-violet-500 h-full transition-all"
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  Profile: <strong className="text-slate-200 capitalize">{enginePolicy.performanceProfile.replace("_", " ")}</strong>
                </span>
                <span className="font-mono tabular-nums">
                  Thermal Cap {enginePolicy.thermalLimitC}°C
                </span>
              </div>
            </div>

            {/* Interface Mode, Sync Queue & Mobile Handoff Widget */}
            <div className="books-glass rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <HardDrive className="w-4 h-4 text-cyan-300 shrink-0" />
                  <div className="text-xs min-w-0">
                    <div className="font-semibold text-slate-100 truncate">
                      {!isOnline
                        ? "Offline Queue Active (Local Cache)"
                        : cloudSynced && user
                        ? "Firestore Cloud Synced"
                        : "Local Persistence Active"}
                    </div>
                    <div className="text-slate-400 font-mono text-[10px] tabular-nums truncate">
                      {lastSnapshotSyncAt
                        ? `Last snapshot ${new Date(lastSnapshotSyncAt).toLocaleTimeString()}`
                        : "Btrfs Policy · Prototype Shell"}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openModule("mobile")}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600/25 hover:bg-blue-600/40 border border-blue-400/35 text-[11px] font-medium text-blue-100"
                  >
                    Phone Handoff
                  </button>
                  <button
                    type="button"
                    onClick={() => void createSnapshot("Quick Desktop/Phone Checkpoint", "manual")}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-cyan-300"
                  >
                    Snapshot
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-700/40">
                <span className="text-[11px] text-slate-400">Mode</span>
                <div className="flex items-center gap-1">
                  {(["desktop", "gaming", "reading"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setActiveMode(m)}
                      className={`px-2 py-1 rounded-md text-[11px] capitalize font-medium ${
                        activeMode === m
                          ? "bg-blue-600 text-white"
                          : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="text-[11px] text-slate-500">
          BOOKS OS Linux Gaming Edition · Prototype Environment · Hardware telemetry shown is illustrative policy simulation
        </div>
      </div>
    </div>
  );
}
