import React, { useState } from "react";
import { CheckCircle2, Clock, FolderGit2, Layers, ShieldAlert } from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import { MODULE_REGISTRY } from "../../data/seedData";
import { ModuleIcon } from "../shell/ModuleIcon";

const AOSP_MILESTONES = [
  {
    id: "Phase 0",
    title: "Foundation",
    status: "Defined",
    detail: "BooksOS-Firmware/ directory structure, android17-qpr2-release branch selection, modular layout, and engineering governance.",
  },
  {
    id: "Phase 1",
    title: "Generic AOSP",
    status: "Ready to execute",
    detail: "init_aosp.sh and manifest pinning prepared; ready to sync android17-qpr2-release on a 64-bit Linux AOSP build host.",
  },
  {
    id: "Phase 2",
    title: "Cuttlefish",
    status: "Pending build",
    detail: "Unmodified aosp_cf_x86_64_only_phone baseline build and KVM boot check (sys.boot_completed=1) ready for external build host execution.",
  },
  {
    id: "Phase 3",
    title: "BooksOS integration",
    status: "Pending",
    detail: "device/booksos/generic/booksos_cf_x86_64.mk, BooksOSLauncher Kotlin/Compose stub, and SystemUIOverlay scaffolded for first product build.",
  },
  {
    id: "Phase 4",
    title: "Ecosystem services",
    status: "Pending",
    detail: "Modular user-space integration for BooksOS AI, Gaming, Emulators, Library, Productivity, and Compute services.",
  },
  {
    id: "Phase 5",
    title: "Physical phone qualification",
    status: "Waiting for device selection",
    detail: "Hardware target is intentionally undecided. Blocked until a candidate device passes docs/DEVICE_QUALIFICATION_TEMPLATE.md.",
  },
  {
    id: "Phase 6–8",
    title: "Firmware release",
    status: "Pending",
    detail: "Device bring-up, strict SELinux/AVB 2.0 release signing, OTA validation, and staged public firmware release.",
  },
];

export function BooksHubApp() {
  const { openModule } = useBooksOS();
  const [tab, setTab] = useState<"modules" | "aosp">("modules");

  return (
    <div className="p-5 md:p-6 space-y-5 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-400/15 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white">BooksOS Hub & Firmware Foundation</h3>
          <p className="text-xs text-slate-400 mt-1">
            Ecosystem module catalog, implementation status, and AOSP Cuttlefish firmware engineering progress.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-700/50">
          <button
            type="button"
            onClick={() => setTab("modules")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              tab === "modules" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            OS Modules ({MODULE_REGISTRY.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("aosp")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              tab === "aosp" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            AOSP Foundation
          </button>
        </div>
      </div>

      {tab === "modules" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {MODULE_REGISTRY.map((mod) => (
            <div
              key={mod.id}
              className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="text-blue-300">
                      <ModuleIcon id={mod.id} className="w-4 h-4" />
                    </span>
                    <span className="text-sm font-bold text-white">{mod.name}</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">v{mod.version}</span>
                </div>
                <p className="text-xs text-slate-400">{mod.description}</p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs">
                <span
                  className={
                    mod.status === "Implemented"
                      ? "text-emerald-400"
                      : mod.status === "Prototype"
                      ? "text-cyan-300"
                      : "text-amber-300"
                  }
                >
                  {mod.status}
                </span>
                <button
                  type="button"
                  onClick={() => openModule(mod.id)}
                  className="px-3 py-1 rounded-lg bg-blue-600/25 hover:bg-blue-600 text-blue-200 hover:text-white transition-colors font-medium"
                >
                  Open
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "aosp" && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900/70 border border-blue-400/25 flex items-start gap-3">
            <FolderGit2 className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-300 space-y-1">
              <div className="font-bold text-white">
                Target Branch: android17-qpr2-release · Virtual Target: aosp_cf_x86_64_only_phone
              </div>
              <p>
                Hardware target is intentionally undecided. Repository files are scaffolded under <span className="font-mono text-cyan-300">BooksOS-Firmware/</span> with build scripts, Soong/product makefiles, Cuttlefish boot verification, and security documentation. Compilation requires an external 64-bit Linux AOSP workstation with KVM.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {AOSP_MILESTONES.map((ms) => (
              <div
                key={ms.id}
                className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 flex flex-wrap items-start justify-between gap-3"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    <Layers className="w-4 h-4 text-blue-400" />
                    <span>
                      {ms.id}: {ms.title}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{ms.detail}</p>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-mono shrink-0">
                  {ms.status.includes("Blocked") ? (
                    <ShieldAlert className="w-4 h-4 text-amber-400" />
                  ) : ms.status.includes("Created") ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Clock className="w-4 h-4 text-cyan-400" />
                  )}
                  <span className="text-slate-200">{ms.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
