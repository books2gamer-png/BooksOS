import React from "react";
import { AlertTriangle, CheckCircle2, Cpu, ShieldCheck, Sliders } from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";

export function MiningCenterApp() {
  const { enginePolicy, updateEnginePolicy, openModule } = useBooksOS();

  const workerState = !enginePolicy.computeAuthorized
    ? "Stopped (User Authorization Required)"
    : enginePolicy.gamingPercent === 100
    ? "Paused (100% Gaming Priority)"
    : `Ready — Capped at ${enginePolicy.miningPercent}% Idle Policy`;

  return (
    <div className="p-5 md:p-6 space-y-5 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-400/15 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white">Compute & Mining Center</h3>
          <p className="text-xs text-slate-400 mt-1">
            Opt-in idle-compute orchestration & Play-Compute policy monitor. No hidden background workloads.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openModule("engine")}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Adjust {enginePolicy.gamingPercent}/{enginePolicy.miningPercent} Split</span>
        </button>
      </div>

      {/* Explicit Authorization Card */}
      <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-700/50 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Cpu className="w-4 h-4 text-violet-400" />
            <span>Worker Status: {workerState}</span>
          </div>
          <p className="text-xs text-slate-400">
            Explicit consent is mandatory before any compute task runs. Web browsers do not run native daemon mining; this module configures the BOOKS Engine policy and safeguards.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            updateEnginePolicy({ computeAuthorized: !enginePolicy.computeAuthorized })
          }
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
            enginePolicy.computeAuthorized
              ? "bg-emerald-600 hover:bg-emerald-500 text-white"
              : "bg-blue-600 hover:bg-blue-500 text-white"
          }`}
        >
          {enginePolicy.computeAuthorized ? "Revoke Authorization" : "Authorize Idle Compute"}
        </button>
      </div>

      {/* Safeguard Policies */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            <span>Immediate Game Yield</span>
          </div>
          <p className="text-xs text-slate-400">
            Worker receives SIGSTOP / cgroup freeze within 1,000 ms p95 whenever an active game or emulator process starts.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span>Thermal & Battery Cutoff</span>
          </div>
          <p className="text-xs text-slate-400">
            Suspends compute automatically above <span className="font-mono text-slate-200">{enginePolicy.thermalLimitC}°C</span> or below <span className="font-mono text-slate-200">{enginePolicy.batteryGuardMin}%</span> battery.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Play-Compute Guardrails</span>
          </div>
          <p className="text-xs text-slate-400">
            Blockchain settlement remains undecided; reward prototypes enforce peer corroboration and rate caps rather than unverified local idle payouts.
          </p>
        </div>
      </div>

      {/* Policy Job Log */}
      <div className="rounded-xl bg-slate-900/55 border border-slate-700/45 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-700/40 text-xs font-semibold text-slate-200">
          Policy & Safeguard Audit Log
        </div>
        <div className="divide-y divide-slate-800 text-xs">
          {[
            [
              "Workload Policy",
              `Gaming ${enginePolicy.gamingPercent}% / Compute ${enginePolicy.miningPercent}%`,
              enginePolicy.computeAuthorized ? "Authorized" : "Standby",
            ],
            [
              "Thermal Protection",
              `Hardware ceiling ${enginePolicy.thermalLimitC}°C enforced`,
              "Active",
            ],
            [
              "Orphan Process Guard",
              "systemd KillMode=control-group configured",
              "Verified (M0)",
            ],
          ].map(([item, detail, status]) => (
            <div key={item} className="px-4 py-3 flex items-center justify-between gap-4">
              <div>
                <div className="font-medium text-slate-100">{item}</div>
                <div className="text-slate-400">{detail}</div>
              </div>
              <span className="font-mono text-cyan-300 shrink-0">{status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
