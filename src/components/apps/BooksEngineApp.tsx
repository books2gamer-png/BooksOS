import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Cpu,
  Flame,
  Gamepad2,
  HardDrive,
  Moon,
  Shield,
  Sliders,
  Trophy,
  Zap,
} from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import type { EnginePolicy, PerformanceProfile } from "../../types/booksos";

const BATTERY_GUARD_STORAGE_KEY = "booksos_auto_battery_guard";

export function BooksEngineApp() {
  const { enginePolicy, updateEnginePolicy, openModule, createSnapshot, pushNotification } = useBooksOS();

  const [autoGuardEnabled, setAutoGuardEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(BATTERY_GUARD_STORAGE_KEY) !== "false";
    } catch {
      return true;
    }
  });
  const [batteryInfo, setBatteryInfo] = useState<{
    supported: boolean;
    levelPct: number | null;
    charging: boolean;
  }>({ supported: false, levelPct: null, charging: true });
  const [guardTriggeredReason, setGuardTriggeredReason] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(BATTERY_GUARD_STORAGE_KEY, String(autoGuardEnabled));
    } catch {
      // Ignore storage quota errors
    }
  }, [autoGuardEnabled]);

  useEffect(() => {
    let mounted = true;
    let cleanup: (() => void) | undefined;

    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener: (ev: string, fn: () => void) => void;
        removeEventListener: (ev: string, fn: () => void) => void;
      }>;
    };

    if (typeof nav.getBattery === "function") {
      nav
        .getBattery()
        .then((bat) => {
          if (!mounted) return;
          const sync = () => {
            if (!mounted) return;
            const pct = Math.round(bat.level * 100);
            setBatteryInfo({ supported: true, levelPct: pct, charging: bat.charging });
            if (autoGuardEnabled && !bat.charging && pct < enginePolicy.batteryGuardMin && enginePolicy.computeAuthorized) {
              updateEnginePolicy({ computeAuthorized: false });
              setGuardTriggeredReason(
                `Battery ${pct}% on DC power fell below ${enginePolicy.batteryGuardMin}% guard — compute suspended.`
              );
            }
          };
          sync();
          bat.addEventListener("levelchange", sync);
          bat.addEventListener("chargingchange", sync);
          cleanup = () => {
            bat.removeEventListener("levelchange", sync);
            bat.removeEventListener("chargingchange", sync);
          };
        })
        .catch(() => {
          if (mounted) setBatteryInfo({ supported: false, levelPct: null, charging: true });
        });
    }

    return () => {
      mounted = false;
      cleanup?.();
    };
  }, [autoGuardEnabled, enginePolicy.batteryGuardMin, enginePolicy.computeAuthorized, updateEnginePolicy]);

  const applyPreset = (gamingPercent: number, profile: PerformanceProfile) => {
    setGuardTriggeredReason(null);
    updateEnginePolicy({
      gamingPercent,
      miningPercent: 100 - gamingPercent,
      performanceProfile: profile,
    });
  };

  const applyScenarioRule = (
    name: string,
    patch: Partial<EnginePolicy>
  ) => {
    setGuardTriggeredReason(null);
    updateEnginePolicy(patch);
    pushNotification("Scenario Rule Applied", `${name} policy activated.`);
  };

  const simulateGuardBreach = () => {
    const simulatedBattery = Math.max(10, enginePolicy.batteryGuardMin - 10);
    updateEnginePolicy({
      computeAuthorized: false,
      gamingPercent: 90,
      miningPercent: 10,
      performanceProfile: "power_saver",
    });
    const msg = `Guard drill triggered at ${simulatedBattery}% battery / ${enginePolicy.thermalLimitC}°C cap — compute workers paused and profile shifted to Power Saver.`;
    setGuardTriggeredReason(msg);
    pushNotification("Auto-Guard Engaged", msg);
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
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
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
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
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
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
              enginePolicy.gamingPercent === 30
                ? "bg-blue-600 border-blue-500 text-white"
                : "bg-slate-950/60 border-slate-700/60 text-slate-300 hover:text-white"
            }`}
          >
            Idle Compute Priority (30 / 70)
          </button>
        </div>

        {/* Scenario Automation Presets */}
        <div className="pt-3 border-t border-slate-700/40 space-y-2.5">
          <div className="text-xs font-semibold text-slate-200">
            Scenario Automation Rules (Allocation + Thermal + Compute Gate)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() =>
                applyScenarioRule("Tournament Mode", {
                  gamingPercent: 95,
                  performanceProfile: "gaming",
                  thermalLimitC: 88,
                  batteryGuardMin: 25,
                  computeAuthorized: false,
                })
              }
              className="p-3 rounded-xl bg-slate-950/65 hover:bg-blue-600/15 border border-slate-700/60 hover:border-blue-400/40 text-left transition-colors"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                <span>Tournament Mode</span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-1">
                95/5 split · 88°C cap · Compute OFF
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                applyScenarioRule("Night Reader", {
                  gamingPercent: 80,
                  performanceProfile: "power_saver",
                  thermalLimitC: 72,
                  batteryGuardMin: 40,
                  computeAuthorized: false,
                })
              }
              className="p-3 rounded-xl bg-slate-950/65 hover:bg-blue-600/15 border border-slate-700/60 hover:border-blue-400/40 text-left transition-colors"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <Moon className="w-3.5 h-3.5 text-cyan-300" />
                <span>Night Reader</span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-1">
                80/20 quiet · 72°C cap · Compute OFF
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                applyScenarioRule("Idle Play-Compute", {
                  gamingPercent: 20,
                  performanceProfile: "balanced",
                  thermalLimitC: 80,
                  batteryGuardMin: 35,
                  computeAuthorized: true,
                })
              }
              className="p-3 rounded-xl bg-slate-950/65 hover:bg-blue-600/15 border border-slate-700/60 hover:border-blue-400/40 text-left transition-colors"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <Cpu className="w-3.5 h-3.5 text-violet-400" />
                <span>Idle Play-Compute</span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-1">
                20/80 split · 80°C cap · Compute ON
              </div>
            </button>
          </div>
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

        {/* Auto-Guard Rule Engine */}
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs space-y-0.5">
              <div className="font-semibold text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Auto-Guard Rule Engine</span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-400">
                {batteryInfo.supported
                  ? `Host Battery: ${batteryInfo.levelPct}% (${batteryInfo.charging ? "AC Charging" : "DC Battery"}) · Guard < ${enginePolicy.batteryGuardMin}%`
                  : `Browser Battery API unavailable on this host · Enforces < ${enginePolicy.batteryGuardMin}% & > ${enginePolicy.thermalLimitC}°C rules on Linux sysfs`}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoGuardEnabled}
                  onChange={(e) => setAutoGuardEnabled(e.target.checked)}
                  className="accent-cyan-400"
                />
                <span className="whitespace-nowrap">Auto-Suspend Compute</span>
              </label>
              <button
                type="button"
                onClick={simulateGuardBreach}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-amber-300 whitespace-nowrap shrink-0"
              >
                Test Guard Rule
              </button>
            </div>
          </div>

          {guardTriggeredReason && (
            <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-400/30 text-[11px] text-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{guardTriggeredReason}</span>
            </div>
          )}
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
