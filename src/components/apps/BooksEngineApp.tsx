import React from "react";
import {
  Activity,
  BatteryCharging,
  Cpu,
  Flame,
  Gamepad2,
  HardDrive,
  Shield,
  Sliders,
  Zap,
} from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import type { PerformanceProfile } from "../../types/booksos";

export function BooksEngineApp() {
  const { enginePolicy, updateEnginePolicy, openModule, createSnapshot } = useBooksOS();

  const applyPreset = (gamingPercent: number, profile: PerformanceProfile) => {
    updateEnginePolicy({
      gamingPercent,
      miningPercent: 100 - gamingPercent,
      performanceProfile: profile,
    });
  };

  // Illustrative telemetry derived transparently from current policy
  const activeCpuLoad = enginePolicy.computeAuthorized
    ? Math.min(92, Math.round(enginePolicy.gamingPercent * 0.42 + enginePolicy.miningPercent * 0.78))
    : Math.round(enginePolicy.gamingPercent * 0.34);
  const estimatedTempC = Math.min(
    enginePolicy.thermalLimitC,
    Math.round(44 + activeCpuLoad * 0.42)
  );
  const estimatedPowerW = Math.round(28 + activeCpuLoad * 0.95);

  return (
    <div className="p-5 md:p-6 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-400/15 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white">BOOKS Engine Control Center</h3>
          <p className="text-xs text-slate-400 mt-1">
            Central resource policy, performance profiles, and Gaming / Compute workload arbiter.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => createSnapshot("Policy Checkpoint", "policy_change")}
            className="px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-600/40 text-xs font-medium text-slate-200 whitespace-nowrap"
          >
            Save Snapshot
          </button>
          <button
            type="button"
            onClick={() => openModule("assistant")}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white whitespace-nowrap"
          >
            Ask AI Copilot
          </button>
        </div>
      </div>

      {/* Illustrative Telemetry Disclosure & Overview Metrics */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span className="font-semibold text-slate-200">System Overview</span>
          <span>
            Illustrative web policy simulation — native Linux reads `/proc`, sysfs, and GPU sensors directly
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>CPU Allocation Load</span>
              <Cpu className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-2xl font-mono tabular-nums font-bold text-white mt-2">
              {activeCpuLoad}%
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {navigator.hardwareConcurrency || 8} logical threads detected
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Thermal Headroom</span>
              <Flame className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-mono tabular-nums font-bold text-white mt-2">
              {estimatedTempC}°C
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Ceiling capped at {enginePolicy.thermalLimitC}°C
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Estimated Package Power</span>
              <Zap className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-2xl font-mono tabular-nums font-bold text-white mt-2">
              {estimatedPowerW} W
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Profile: <span className="capitalize">{enginePolicy.performanceProfile.replace("_", " ")}</span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Btrfs Root Pool</span>
              <HardDrive className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-mono tabular-nums font-bold text-white mt-2">
              64% Free
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              zstd compression policy ready
            </div>
          </div>
        </div>
      </div>

      {/* CORE REQUIREMENT: User-Controlled Gaming + Mining Allocation */}
      <div className="p-5 rounded-2xl bg-slate-900/70 border border-blue-400/25 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Sliders className="w-4 h-4 text-cyan-400" />
              <span>Gaming + Mining Shared CPU Allocation Policy</span>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              You control the CPU scheduling priority split between active Gaming/Emulation and background Compute/Mining. Gaming yield rules always freeze compute workers immediately when an emulator or game launches.
            </p>
          </div>
          <label className="flex items-center gap-2.5 cursor-pointer px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-700/60">
            <input
              type="checkbox"
              checked={enginePolicy.computeAuthorized}
              onChange={(e) => updateEnginePolicy({ computeAuthorized: e.target.checked })}
              className="accent-blue-500 w-4 h-4"
            />
            <span className="text-xs font-medium text-slate-200 whitespace-nowrap">
              Authorize Compute Worker
            </span>
          </label>
        </div>

        {/* Big Split Visualization */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-400/25 flex items-center justify-between">
            <div>
              <div className="text-xs text-blue-200 font-medium">Gaming / Emulation Priority</div>
              <div className="text-3xl font-mono tabular-nums font-bold text-white mt-1">
                {enginePolicy.gamingPercent}%
              </div>
            </div>
            <Gamepad2 className="w-8 h-8 text-blue-400" />
          </div>

          <div className="p-4 rounded-xl bg-violet-500/10 border border-violet-400/25 flex items-center justify-between">
            <div>
              <div className="text-xs text-violet-200 font-medium">Compute / Mining Allocation</div>
              <div className="text-3xl font-mono tabular-nums font-bold text-white mt-1">
                {enginePolicy.miningPercent}%
              </div>
            </div>
            <Activity className="w-8 h-8 text-violet-400" />
          </div>
        </div>

        {/* Slider & Progress Bar */}
        <div className="space-y-2.5">
          <div className="h-3 w-full rounded-full bg-slate-950 overflow-hidden flex border border-slate-700/50">
            <div
              style={{ width: `${enginePolicy.gamingPercent}%` }}
              className="bg-gradient-to-r from-blue-600 to-cyan-400 h-full transition-all"
            />
            <div
              style={{ width: `${enginePolicy.miningPercent}%` }}
              className="bg-gradient-to-r from-violet-500 to-purple-500 h-full transition-all"
            />
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            aria-label="Gaming versus Mining CPU allocation slider"
            value={enginePolicy.gamingPercent}
            onChange={(e) =>
              updateEnginePolicy({
                gamingPercent: Number(e.target.value),
                performanceProfile: "custom",
              })
            }
            className="w-full accent-cyan-400 cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-400 font-mono">
            <span>0% Gaming / 100% Compute</span>
            <span>50% / 50%</span>
            <span>100% Gaming / 0% Compute</span>
          </div>
        </div>

        {/* Preset Profiles */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => applyPreset(100, "gaming")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              enginePolicy.gamingPercent === 100
                ? "bg-blue-600 border-blue-500 text-white"
                : "bg-slate-950/60 border-slate-700/60 text-slate-300 hover:text-white"
            }`}
          >
            Pure Gaming (100 / 0)
          </button>
          <button
            type="button"
            onClick={() => applyPreset(70, "balanced")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              enginePolicy.gamingPercent === 70
                ? "bg-blue-600 border-blue-500 text-white"
                : "bg-slate-950/60 border-slate-700/60 text-slate-300 hover:text-white"
            }`}
          >
            Balanced Play-Compute (70 / 30)
          </button>
          <button
            type="button"
            onClick={() => applyPreset(30, "power_saver")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              enginePolicy.gamingPercent === 30
                ? "bg-blue-600 border-blue-500 text-white"
                : "bg-slate-950/60 border-slate-700/60 text-slate-300 hover:text-white"
            }`}
          >
            Idle Compute Priority (30 / 70)
          </button>
        </div>

        {/* Thermal & Battery Safeguards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-700/40">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                Thermal Throttle Safety Ceiling
              </span>
              <span className="font-mono tabular-nums text-white">{enginePolicy.thermalLimitC}°C</span>
            </div>
            <input
              type="range"
              min={65}
              max={95}
              value={enginePolicy.thermalLimitC}
              onChange={(e) => updateEnginePolicy({ thermalLimitC: Number(e.target.value) })}
              className="w-full accent-amber-400"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300 flex items-center gap-1.5">
                <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
                Pause Compute Below Battery
              </span>
              <span className="font-mono tabular-nums text-white">{enginePolicy.batteryGuardMin}%</span>
            </div>
            <input
              type="range"
              min={15}
              max={80}
              step={5}
              value={enginePolicy.batteryGuardMin}
              onChange={(e) => updateEnginePolicy({ batteryGuardMin: Number(e.target.value) })}
              className="w-full accent-emerald-400"
            />
          </div>
        </div>
      </div>

      {/* Quick Module Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => openModule("gaming")}
          className="p-4 rounded-xl bg-slate-900/55 hover:bg-blue-600/15 border border-slate-700/45 hover:border-blue-400/40 text-left transition-colors"
        >
          <div className="text-sm font-semibold text-white">Gaming & Emulators</div>
          <p className="text-xs text-slate-400 mt-1">Manage titles, cores, and MangoHud benchmarks</p>
        </button>
        <button
          type="button"
          onClick={() => openModule("mining")}
          className="p-4 rounded-xl bg-slate-900/55 hover:bg-blue-600/15 border border-slate-700/45 hover:border-blue-400/40 text-left transition-colors"
        >
          <div className="text-sm font-semibold text-white">Compute & Mining</div>
          <p className="text-xs text-slate-400 mt-1">Inspect Play-Compute worker schedule & rules</p>
        </button>
        <button
          type="button"
          onClick={() => openModule("recovery")}
          className="p-4 rounded-xl bg-slate-900/55 hover:bg-blue-600/15 border border-slate-700/45 hover:border-blue-400/40 text-left transition-colors"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Shield className="w-4 h-4 text-cyan-400" />
            <span>Recovery & Security</span>
          </div>
          <p className="text-xs text-slate-400 mt-1">Btrfs snapshots, rollback, and Firestore sync</p>
        </button>
      </div>
    </div>
  );
}
