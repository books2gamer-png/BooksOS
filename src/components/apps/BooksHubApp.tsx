import React, { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Copy,
  Cpu,
  Disc,
  Download,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Layers,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import { MODULE_REGISTRY } from "../../data/seedData";
import { GARUDA_APP_REWIRING } from "../../data/garudaIsoSpec";
import { DEV_APP_URL, PUBLISHED_APP_URL } from "../../utils/ecosystemControl";
import { getWindowsSoftwareCatalog } from "../../data/windowsSoftwareSpec";
import { splitManualSections } from "../../utils/manualExport";
import { ModuleIcon } from "../shell/ModuleIcon";

const CUTTLEFISH_CHECKLIST_KEY = "booksos_cuttlefish_checklist";

const CUTTLEFISH_STEPS = [
  {
    id: "repo_init",
    title: "1. Sync android17-qpr2-release Source",
    command:
      "repo init -u https://android.googlesource.com/platform/manifest -b android17-qpr2-release && repo sync -c -j8",
    note: "Run on a 64-bit Ubuntu/Arch Linux build host with at least 350 GB free SSD space.",
  },
  {
    id: "lunch_cf",
    title: "2. Select Cuttlefish Virtual Target",
    command: "source build/envsetup.sh && lunch aosp_cf_x86_64_only_phone-trunk_staging-userdebug",
    note: "Targets generic AOSP Cuttlefish x86_64 without unverified proprietary blobs.",
  },
  {
    id: "launch_cvd",
    title: "3. Build & Launch KVM Virtual Device",
    command: "m -j$(nproc) && launch_cvd --daemon",
    note: "Requires /dev/kvm virtualization enabled on the build workstation.",
  },
  {
    id: "boot_prop",
    title: "4. Verify Clean Boot Completion",
    command: "adb wait-for-device shell getprop sys.boot_completed",
    note: "Must return `1` before progressing to BooksOSLauncher integration.",
  },
  {
    id: "selinux",
    title: "5. Audit SELinux Enforcing Posture",
    command: "adb shell getenforce",
    note: "Must report `Enforcing` cleanly with zero fatal init denials.",
  },
];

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
  const {
    openModule,
    isAdmin,
    isPrimaryAdmin,
    garudaIsoConfig,
    moduleOverrides,
    pushNotification,
    ecosystemProbes,
    probingEcosystem,
    refreshEcosystemProbes,
    releaseChannels,
    saveReleaseRecord,
    promoteReleaseRecord,
    manualRevision,
    manualLastUpdatedAt,
    manualChangeLog,
    liveManualMarkdown,
    syncManualNow,
  } = useBooksOS();
  const [tab, setTab] = useState<"ecosystem" | "modules" | "garuda" | "aosp" | "windows" | "manual" | "releases">("ecosystem");
  const [manualQuery, setManualQuery] = useState("");
  const [manualSectionId, setManualSectionId] = useState<string>("all");
  const [winCategory, setWinCategory] = useState<"all" | "Desktop App" | "Android & USB" | "Hypervisors" | "Gaming & Emulators">("all");
  const windowsCatalog = getWindowsSoftwareCatalog(garudaIsoConfig.isoName);
  const manualSections = useMemo(
    () => splitManualSections(liveManualMarkdown),
    [liveManualMarkdown]
  );
  const [promoFeedback, setPromoFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [editingReleaseId, setEditingReleaseId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [issuesDraft, setIssuesDraft] = useState("");
  const [rollbackDraft, setRollbackDraft] = useState("");
  const [cfChecks, setCfChecks] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(CUTTLEFISH_CHECKLIST_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  const toggleCfStep = (id: string) => {
    setCfChecks((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(CUTTLEFISH_CHECKLIST_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const cfCompletedCount = CUTTLEFISH_STEPS.filter((s) => cfChecks[s.id]).length;

  const getModuleEnabled = (id: string) => {
    const ov = moduleOverrides[id];
    return ov ? ov.enabled : garudaIsoConfig.enabledModules.includes(id as typeof garudaIsoConfig.enabledModules[number]);
  };

  const handleDownloadManual = () => {
    const blob = new Blob([liveManualMarkdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "BOOKSOS_COMPLETE_MANUAL.md";
    link.click();
    URL.revokeObjectURL(url);
    pushNotification(
      "Live Manual Downloaded",
      `Saved BOOKSOS_COMPLETE_MANUAL.md (${manualRevision}).`
    );
  };

  const connectedCount = ecosystemProbes.filter((p) => p.status === "connected").length;
  const externalCount = ecosystemProbes.filter((p) => p.status === "external_host_required").length;

  return (
    <div className="p-5 md:p-6 space-y-5 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-400/15 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white">BooksOS Hub, Ecosystem & Release Control</h3>
          <p className="text-xs text-slate-400 mt-1">
            Evidence-based subsystem probes, 13-module registry, Garuda ISO rewiring, AOSP Cuttlefish status, and release channels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadManual}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Manual (.md)</span>
          </button>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-700/50">
            <button
              type="button"
              onClick={() => setTab("ecosystem")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                tab === "ecosystem" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Ecosystem Status
            </button>
            <button
              type="button"
              onClick={() => setTab("modules")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                tab === "modules" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              OS Modules ({MODULE_REGISTRY.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("garuda")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                tab === "garuda" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Garuda ISO
            </button>
            <button
              type="button"
              onClick={() => setTab("aosp")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                tab === "aosp" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              AOSP Firmware
            </button>
            <button
              type="button"
              onClick={() => setTab("windows")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                tab === "windows" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Windows Downloads
            </button>
            <button
              type="button"
              onClick={() => setTab("manual")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                tab === "manual" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Instruction Manual
            </button>
            <button
              type="button"
              onClick={() => setTab("releases")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                tab === "releases" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Release Channels
            </button>
          </div>
        </div>
      </div>

      {tab === "ecosystem" && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900/70 border border-cyan-400/25 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Activity className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-300 space-y-1">
                <div className="font-bold text-white">
                  Live Verification Summary · {connectedCount} Connected · {externalCount} External Build Targets
                </div>
                <p>
                  Statuses are verified at runtime against `/api/health`, Workbox registration, Firebase Auth/Firestore, and `booksos-garuda-iso-profile.json` schema validation.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={probingEcosystem}
              onClick={() => void refreshEcosystemProbes()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-semibold text-white shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${probingEcosystem ? "animate-spin" : ""}`} />
              <span>{probingEcosystem ? "Probing..." : "Re-run Live Probes"}</span>
            </button>
          </div>

          {/* Live Environment & Endpoints */}
          <div className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Live Environments &amp; Endpoints
            </span>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
              <a
                href={PUBLISHED_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 hover:underline whitespace-nowrap"
              >
                <span>Shared Published App</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <a
                href={DEV_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 hover:underline whitespace-nowrap"
              >
                <span>Development App</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <a
                href="/api/health"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-blue-300 hover:text-blue-200 hover:underline whitespace-nowrap font-mono"
              >
                <span>/api/health</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <a
                href="/manifest.webmanifest"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-blue-300 hover:text-blue-200 hover:underline whitespace-nowrap font-mono"
              >
                <span>/manifest.webmanifest</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {ecosystemProbes.map((probe) => {
              const statusMeta =
                probe.status === "connected"
                  ? { label: "Verified Connected", cls: "text-emerald-300 bg-emerald-500/15 border-emerald-500/35" }
                  : probe.status === "external_host_required"
                  ? { label: "External Host Required", cls: "text-amber-300 bg-amber-500/15 border-amber-500/35" }
                  : probe.status === "pending"
                  ? { label: "Standby / Pending", cls: "text-cyan-300 bg-cyan-500/15 border-cyan-500/35" }
                  : probe.status === "degraded"
                  ? { label: "Degraded", cls: "text-rose-300 bg-rose-500/15 border-rose-500/35" }
                  : { label: "Not Connected", cls: "text-slate-300 bg-slate-800 border-slate-700" };

              return (
                <div
                  key={probe.componentId}
                  className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                        {probe.layer}
                      </div>
                      <div className="text-sm font-bold text-white truncate">{probe.label}</div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-mono shrink-0 ${statusMeta.cls}`}>
                      {statusMeta.label}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{probe.evidence}</p>
                  <div className="text-[10px] font-mono text-slate-500">
                    Probed {new Date(probe.verifiedAt).toLocaleTimeString()}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "modules" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {MODULE_REGISTRY.map((mod) => {
            const isoEnabled = getModuleEnabled(mod.id);
            const ov = moduleOverrides[mod.id];
            return (
              <div
                key={mod.id}
                className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-blue-300 shrink-0">
                        <ModuleIcon id={mod.id} className="w-4 h-4" />
                      </span>
                      <span className="text-sm font-bold text-white truncate">{mod.name}</span>
                      {!isoEnabled && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono shrink-0">
                          Admin Disabled
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">v{mod.version}</span>
                  </div>
                  <p className="text-xs text-slate-400">{ov?.rewiredBehavior || mod.description}</p>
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
                  <div className="flex items-center gap-2">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => openModule("installer")}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium"
                      >
                        Edit in ISO Studio
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openModule(mod.id)}
                      className="px-3 py-1 rounded-lg bg-blue-600/25 hover:bg-blue-600 text-blue-200 hover:text-white transition-colors font-medium"
                    >
                      Open
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "garuda" && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900/70 border border-cyan-400/25 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Disc className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-300 space-y-1">
                  <div className="font-bold text-white">
                    {garudaIsoConfig.isoName} · Kernel: <span className="font-mono text-cyan-300">{garudaIsoConfig.baseKernel}</span>
                  </div>
                  <p>
                    Build Command: <span className="font-mono text-cyan-200">{garudaIsoConfig.rewireCommand}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openModule("installer")}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white shrink-0"
              >
                {isAdmin ? "Edit in ISO Studio" : "Open ISO Studio"}
              </button>
            </div>
            <pre className="text-[11px] font-mono text-slate-300 bg-slate-950/70 border border-slate-800 rounded-xl p-3 whitespace-pre-wrap leading-relaxed">
              {garudaIsoConfig.buildInstructions}
            </pre>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {GARUDA_APP_REWIRING.map((item) => {
              const ov = moduleOverrides[item.moduleId];
              const enabled = getModuleEnabled(item.moduleId);
              const systemdUnit = ov?.systemdUnit || item.systemdUnit;
              const behavior = ov?.rewiredBehavior || item.rewiredBehavior;
              const instructions = ov?.instructions || item.instructions;
              const packages = ov?.packagesText
                ? ov.packagesText.split(",").map((s) => s.trim()).filter(Boolean)
                : item.packages;

              return (
                <div
                  key={item.moduleId}
                  className={`p-4 rounded-xl border space-y-2 ${
                    enabled
                      ? "bg-slate-900/60 border-slate-700/45"
                      : "bg-slate-950/60 border-slate-800/80 opacity-80"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Cpu className="w-4 h-4 text-blue-400 shrink-0" />
                      <span className="text-sm font-bold text-white truncate">{item.moduleName}</span>
                      {!enabled && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono">
                          Disabled
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-cyan-300 shrink-0">{systemdUnit}</span>
                  </div>
                  <p className="text-xs text-slate-300">{behavior}</p>
                  <p className="text-[11px] text-slate-400 bg-slate-950/60 rounded-lg px-2.5 py-1.5 border border-slate-800/70">
                    {instructions}
                  </p>
                  <div className="text-[11px] font-mono text-slate-400 pt-1.5 border-t border-slate-800">
                    Packages: {packages.join(", ")}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "aosp" && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900/70 border border-blue-400/25 flex items-start gap-3">
            <FolderGit2 className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-300 space-y-2 flex-1">
              <div className="font-bold text-white">
                Target Branch: android17-qpr2-release · Virtual Target: aosp_cf_x86_64_only_phone
              </div>
              <p>
                Hardware target is undecided — physical device flashing requires passing the formal qualification gate in <span className="font-mono text-cyan-300">docs/DEVICE_QUALIFICATION_TEMPLATE.md</span>. Repository files live under <span className="font-mono text-cyan-300">BooksOS-Firmware/</span> for 64-bit Linux KVM build hosts.
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5">
                <a
                  href="https://android.googlesource.com/platform/manifest"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 hover:underline whitespace-nowrap"
                >
                  <span>AOSP Platform Manifest</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
                <a
                  href="https://source.android.com/docs/devices/cuttlefish"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 hover:underline whitespace-nowrap"
                >
                  <span>Android Cuttlefish Docs</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>
            </div>
          </div>

          {/* Interactive Cuttlefish Build & Boot Verification Checklist */}
          <div className="p-4 rounded-xl bg-slate-950/75 border border-cyan-400/25 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Terminal className="w-4 h-4 text-cyan-400" />
                <span>Cuttlefish AOSP 17 Verification Checklist</span>
              </div>
              <span className="text-xs font-mono tabular-nums text-cyan-300">
                {cfCompletedCount} / {CUTTLEFISH_STEPS.length} verified
              </span>
            </div>

            <div className="space-y-2">
              {CUTTLEFISH_STEPS.map((step) => {
                const done = Boolean(cfChecks[step.id]);
                return (
                  <div
                    key={step.id}
                    className={`p-3 rounded-lg border space-y-1.5 transition-colors ${
                      done
                        ? "bg-emerald-500/10 border-emerald-500/35"
                        : "bg-slate-900/70 border-slate-800"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-xs font-semibold text-white cursor-pointer">
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => toggleCfStep(step.id)}
                          className="accent-emerald-500 w-4 h-4"
                        />
                        <span>{step.title}</span>
                      </label>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(step.command);
                            pushNotification("Command Copied", step.title);
                          } catch {
                            // Ignore clipboard errors
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-cyan-300"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </button>
                    </div>
                    <div className="font-mono text-[11px] text-cyan-200 bg-slate-950 rounded px-2.5 py-1 break-all">
                      {step.command}
                    </div>
                    <p className="text-[11px] text-slate-400">{step.note}</p>
                  </div>
                );
              })}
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
                  {ms.status.includes("Blocked") || ms.status.includes("Waiting") ? (
                    <ShieldAlert className="w-4 h-4 text-amber-400" />
                  ) : ms.status.includes("Defined") || ms.status.includes("Ready") ? (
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
      {tab === "releases" && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900/70 border border-blue-400/25 flex items-start gap-3">
            <GitBranch className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-300 space-y-1">
              <div className="font-bold text-white">
                Separated Release Channels (DEVELOPMENT &rarr; PRE-RELEASE &rarr; PUBLISHED)
              </div>
              <p>
                Development builds can never auto-promote directly to PUBLISHED. Candidates must pass regression &amp; security reviews in PRE-RELEASE before Primary Admin approval.
              </p>
            </div>
          </div>

          {promoFeedback && (
            <div
              className={`p-3 rounded-xl border text-xs ${
                promoFeedback.ok
                  ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-200"
                  : "bg-rose-500/15 border-rose-500/35 text-rose-200"
              }`}
            >
              {promoFeedback.msg}
            </div>
          )}

          <div className="space-y-3">
            {releaseChannels.map((rel) => {
              const isEditing = editingReleaseId === rel.id;
              return (
                <div
                  key={rel.id}
                  className="p-4 rounded-xl bg-slate-900/65 border border-slate-700/50 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                          rel.channel === "PUBLISHED"
                            ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-300"
                            : rel.channel === "PRE-RELEASE"
                            ? "bg-amber-500/20 border-amber-400/40 text-amber-300"
                            : "bg-blue-500/20 border-blue-400/40 text-cyan-300"
                        }`}
                      >
                        {rel.channel}
                      </span>
                      <span className="text-sm font-bold text-white">v{rel.version}</span>
                    </div>
                    <a
                      href={rel.environmentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-cyan-300 hover:text-cyan-200 hover:underline break-all"
                    >
                      <span>{rel.environmentUrl}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px]">
                    <span className="inline-flex items-center gap-1 text-slate-200">
                      {rel.regressionPassed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                      )}
                      Regression: {rel.regressionPassed ? "Passed" : "Pending"}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-200">
                      {rel.securityReviewed ? (
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                      )}
                      Security Review: {rel.securityReviewed ? "Approved" : "Pending"}
                    </span>
                    <span className="text-slate-500 font-mono">
                      Updated {new Date(rel.updatedAt).toLocaleDateString()}
                    </span>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2 text-xs pt-2 border-t border-slate-800">
                      <div>
                        <label className="block text-slate-400 mb-1">Release Notes</label>
                        <textarea
                          rows={2}
                          value={notesDraft}
                          onChange={(e) => setNotesDraft(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1">Known Issues</label>
                        <input
                          type="text"
                          value={issuesDraft}
                          onChange={(e) => setIssuesDraft(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1">Recovery / Rollback Procedure</label>
                        <input
                          type="text"
                          value={rollbackDraft}
                          onChange={(e) => setRollbackDraft(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingReleaseId(null)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await saveReleaseRecord({
                              ...rel,
                              releaseNotes: notesDraft,
                              knownIssues: issuesDraft,
                              rollbackProcedure: rollbackDraft,
                            });
                            setEditingReleaseId(null);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                        >
                          Save Release Notes
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5 text-xs text-slate-300">
                      <p>
                        <span className="text-slate-500 font-semibold">Release Notes: </span>
                        {rel.releaseNotes}
                      </p>
                      {rel.knownIssues && (
                        <p>
                          <span className="text-slate-500 font-semibold">Known Issues: </span>
                          {rel.knownIssues}
                        </p>
                      )}
                      <p>
                        <span className="text-slate-500 font-semibold">Recovery Procedure: </span>
                        {rel.rollbackProcedure}
                      </p>
                    </div>
                  )}

                  {isAdmin && !isEditing && (
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReleaseId(rel.id);
                          setNotesDraft(rel.releaseNotes);
                          setIssuesDraft(rel.knownIssues);
                          setRollbackDraft(rel.rollbackProcedure);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200"
                      >
                        Edit Notes
                      </button>
                      {rel.channel === "DEVELOPMENT" && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await promoteReleaseRecord(rel.id, "PRE-RELEASE");
                            setPromoFeedback({
                              ok: res.ok,
                              msg: res.ok
                                ? `Promoted v${rel.version} to PRE-RELEASE.`
                                : res.error || "Promotion blocked.",
                            });
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-[11px] font-semibold text-white"
                        >
                          <span>Promote to PRE-RELEASE</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                      {rel.channel === "PRE-RELEASE" && isPrimaryAdmin && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await promoteReleaseRecord(rel.id, "PUBLISHED");
                            setPromoFeedback({
                              ok: res.ok,
                              msg: res.ok
                                ? `Promoted v${rel.version} to PUBLISHED.`
                                : res.error || "Promotion blocked.",
                            });
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] font-semibold text-white"
                        >
                          <span>Approve PUBLISHED</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      {tab === "windows" && (
        <div className="space-y-5">
          <div className="p-5 rounded-2xl bg-slate-900/70 border border-blue-400/30 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <h4 className="text-base font-bold text-white">
                Windows 10/11 Downloadable App &amp; Software Center
              </h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Every Windows-related app, desktop launcher, Android USB deployer, hypervisor script, and emulator package in BOOKS OS is a direct downloadable link below.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={`/api/downloads/Install-BooksOS-Windows-App.ps1`}
                download="Install-BooksOS-Windows-App.ps1"
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Windows App (.ps1)</span>
              </a>
              <a
                href={`/api/downloads/booksos-windows-software-suite.tar?iso=${encodeURIComponent(garudaIsoConfig.isoName)}`}
                download="booksos-windows-software-suite.tar"
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Full Windows Suite (.tar)</span>
              </a>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-700/50 w-fit">
            {(
              ["all", "Desktop App", "Android & USB", "Hypervisors", "Gaming & Emulators"] as const
            ).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setWinCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  winCategory === cat ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {cat === "all" ? `All Software (${windowsCatalog.length})` : cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {windowsCatalog
              .filter((item) => winCategory === "all" || item.category === winCategory)
              .map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-slate-900/65 border border-slate-700/45 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h5 className="text-sm font-bold text-white">{item.name}</h5>
                      <span className="text-[11px] text-cyan-300 shrink-0">{item.category}</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{item.summary}</p>
                    {item.filename && (
                      <div className="text-[11px] font-mono text-slate-400 truncate">
                        {item.downloadUrl}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">
                      {item.external ? "Official Windows Installer" : "Direct Server Download"}
                    </span>
                    {item.external ? (
                      <a
                        href={item.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-cyan-300 whitespace-nowrap shrink-0"
                      >
                        <span>Download Link</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <a
                        href={item.downloadUrl}
                        download={item.filename}
                        className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download {item.filename}</span>
                      </a>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
      {tab === "manual" && (
        <div className="space-y-5">
          <div className="p-5 rounded-2xl bg-slate-900/70 border border-blue-400/25 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-cyan-400 shrink-0" />
                <h4 className="text-base font-bold text-white">
                  Auto-Updated System Instruction Manual
                </h4>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Updates automatically whenever Garuda ISO configs, module rewiring overrides, workload policies, release channels, interface modes, or VMware/Phone bridge profiles change.
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[11px] font-mono text-slate-400">
                <span>
                  Revision: <strong className="text-cyan-300">{manualRevision}</strong>
                </span>
                <span>
                  Last Auto-Sync: <strong className="text-slate-200">{new Date(manualLastUpdatedAt).toLocaleString()}</strong>
                </span>
                <span>
                  Sections: <strong className="text-slate-200">{manualSections.length}</strong>
                </span>
                <span>
                  Logged Changes: <strong className="text-slate-200">{manualChangeLog.length}</strong>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  syncManualNow("Manual sync triggered from BooksOS Hub");
                  pushNotification("Instruction Manual Synced", `Verified manual revision ${manualRevision}.`);
                }}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sync Now</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(liveManualMarkdown);
                    pushNotification("Manual Copied", `Copied live BOOKSOS_COMPLETE_MANUAL.md (${manualRevision}).`);
                  } catch {
                    // Ignore clipboard permission errors
                  }
                }}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-cyan-300 whitespace-nowrap shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Markdown</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadManual}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Live (.md)</span>
              </button>
              <a
                href="/api/downloads/BOOKSOS_COMPLETE_MANUAL.md"
                download="BOOKSOS_COMPLETE_MANUAL.md"
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Server Manual (.md)</span>
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-4 space-y-4">
              <div className="p-4 rounded-xl bg-slate-900/65 border border-slate-700/45 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Sections ({manualSections.length})
                  </h5>
                  {manualSectionId !== "all" && (
                    <button
                      type="button"
                      onClick={() => setManualSectionId("all")}
                      className="text-[11px] text-cyan-300 hover:underline whitespace-nowrap shrink-0"
                    >
                      Show All
                    </button>
                  )}
                </div>
                <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
                  <button
                    type="button"
                    onClick={() => setManualSectionId("all")}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                      manualSectionId === "all"
                        ? "bg-blue-600 text-white font-semibold"
                        : "text-slate-300 hover:bg-slate-800/80"
                    }`}
                  >
                    All Sections (Full Document)
                  </button>
                  {manualSections.map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setManualSectionId(sec.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors truncate ${
                        manualSectionId === sec.id
                          ? "bg-blue-600 text-white font-semibold"
                          : "text-slate-300 hover:bg-slate-800/80"
                      }`}
                    >
                      {sec.heading}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/65 border border-slate-700/45 space-y-3">
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Automatic Change Feed
                </h5>
                {manualChangeLog.length === 0 ? (
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Baseline manual synchronized at revision <span className="font-mono text-cyan-300">{manualRevision}</span>. Any system edit will automatically append a timestamped entry here.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-800 max-h-64 overflow-y-auto pr-1">
                    {manualChangeLog.slice(0, 12).map((entry) => (
                      <div key={entry.id} className="py-2 first:pt-0 last:pb-0 space-y-0.5">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                          <span className="text-cyan-300 uppercase">{entry.source}</span>
                          <span className="text-slate-500">{entry.revision}</span>
                        </div>
                        <p className="text-xs text-slate-200 leading-snug">{entry.summary}</p>
                        <div className="text-[10px] font-mono text-slate-500">
                          {new Date(entry.updatedAt).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-8 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={manualQuery}
                  onChange={(e) => setManualQuery(e.target.value)}
                  placeholder="Filter manual sections by keyword (e.g. VMware, Windows, Garuda, Phone, AOSP)..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700/60 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>

              <pre className="text-xs font-mono text-slate-200 bg-slate-950/85 border border-slate-800 rounded-xl p-4 whitespace-pre-wrap leading-relaxed max-h-[540px] overflow-y-auto">
                {(() => {
                  const q = manualQuery.trim().toLowerCase();
                  const activeSections = manualSections.filter((sec) => {
                    if (manualSectionId !== "all" && sec.id !== manualSectionId) return false;
                    if (!q) return true;
                    return (
                      sec.heading.toLowerCase().includes(q) ||
                      sec.markdown.toLowerCase().includes(q)
                    );
                  });
                  if (activeSections.length === 0) {
                    return `No manual sections matched "${manualQuery.trim()}".`;
                  }
                  if (manualSectionId === "all" && !q) {
                    return liveManualMarkdown;
                  }
                  return activeSections.map((s) => s.markdown).join("\n\n---\n\n");
                })()}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
