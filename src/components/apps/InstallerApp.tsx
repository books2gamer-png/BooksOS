import React, { useEffect, useState } from "react";
import {
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Cpu,
  Disc,
  Download,
  ExternalLink,
  FileText,
  HardDriveDownload,
  History,
  Lock,
  MonitorPlay,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Trash2,
} from "lucide-react";
import { CONSOLE_HERO_URL } from "../../data/seedData";
import {
  buildIsoConfigExport,
  buildQemuCommand,
  buildVirtualBoxScript,
  buildVmwareVmxConfig,
  computeGarudaIsoDiff,
  GARUDA_APP_REWIRING,
  GARUDA_PACKAGE_BUNDLES,
  validateGarudaManifestPreflight,
  type GarudaAppRewiring,
  type GarudaIsoAdminConfig,
  type GarudaModuleOverride,
} from "../../data/garudaIsoSpec";
import { useBooksOS } from "../../context/BooksOSContext";
import { buildTarArchive } from "../../utils/tarExport";
import { buildBooksOsCompleteManual } from "../../utils/manualExport";
import type { ModuleId } from "../../types/booksos";

const STEPS = [
  "Welcome",
  "Language",
  "Keyboard",
  "Destination",
  "Partitioning",
  "Filesystem",
  "Account",
  "Installing",
  "Complete",
  "Restart",
] as const;

const PROTECTED_CORE_MODULES: ModuleId[] = ["installer", "security"];

function triggerTextDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function InstallerApp() {
  const {
    isAdmin,
    user,
    signIn,
    garudaIsoConfig,
    moduleOverrides,
    isoRevisions,
    saveGarudaIsoConfig,
    saveModuleOverride,
    resetGarudaAdminOverrides,
    createIsoRevision,
    restoreIsoRevision,
    deleteIsoRevision,
    pushNotification,
    openModule,
    enginePolicy,
    activeMode,
    activeWorkspace,
    releaseChannels,
    manualChangeLog,
    manualRevision,
    manualLastUpdatedAt,
    setUnsavedWork,
  } = useBooksOS();

  const [viewTab, setViewTab] = useState<"rewire" | "wizard">("rewire");
  const [draftConfig, setDraftConfig] = useState<GarudaIsoAdminConfig>(garudaIsoConfig);
  const [savingGlobal, setSavingGlobal] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [revisionLabel, setRevisionLabel] = useState("");
  const [savingRevision, setSavingRevision] = useState(false);

  const [editingModuleId, setEditingModuleId] = useState<ModuleId | null>(null);
  const [moduleDraft, setModuleDraft] = useState<GarudaModuleOverride | null>(null);
  const [savingModule, setSavingModule] = useState(false);

  const [stepIndex, setStepIndex] = useState(0);
  const [language, setLanguage] = useState("English (US)");
  const [keyboard, setKeyboard] = useState("US International");
  const [targetDisk, setTargetDisk] = useState("/dev/nvme0n1 — 1 TB NVMe PCIe 4.0");
  const [partMode, setPartMode] = useState<"auto_btrfs" | "manual">("auto_btrfs");
  const [subvolumes, setSubvolumes] = useState(true);
  const [username, setUsername] = useState("booksuser");
  const [hostname, setHostname] = useState("booksos-station");
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    setDraftConfig(garudaIsoConfig);
  }, [garudaIsoConfig]);

  useEffect(() => {
    const globalDirty =
      isAdmin &&
      (draftConfig.isoName !== garudaIsoConfig.isoName ||
        draftConfig.baseKernel !== garudaIsoConfig.baseKernel ||
        draftConfig.rewireCommand !== garudaIsoConfig.rewireCommand ||
        draftConfig.buildInstructions !== garudaIsoConfig.buildInstructions ||
        draftConfig.selectedBundles.join(",") !== garudaIsoConfig.selectedBundles.join(","));
    const modDirty = Boolean(isAdmin && editingModuleId && moduleDraft);
    setUnsavedWork("installer", Boolean(globalDirty || modDirty));
    return () => setUnsavedWork("installer", false);
  }, [draftConfig, editingModuleId, garudaIsoConfig, isAdmin, moduleDraft, setUnsavedWork]);

  useEffect(() => {
    if (stepIndex !== 7) return;
    setProgress(0);
    const id = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          window.clearInterval(id);
          setStepIndex(8);
          return 100;
        }
        return prev + 10;
      });
    }, 350);
    return () => window.clearInterval(id);
  }, [stepIndex]);

  const toggleBundle = (id: string, required?: boolean) => {
    if (required || !isAdmin) return;
    setDraftConfig((prev) => {
      const exists = prev.selectedBundles.includes(id);
      return {
        ...prev,
        selectedBundles: exists
          ? prev.selectedBundles.filter((item) => item !== id)
          : [...prev.selectedBundles, id],
      };
    });
  };

  const getEffectiveModule = (base: GarudaAppRewiring) => {
    const ov = moduleOverrides[base.moduleId];
    const enabled = ov ? ov.enabled : draftConfig.enabledModules.includes(base.moduleId);
    return {
      moduleId: base.moduleId,
      moduleName: base.moduleName,
      isoLayer: base.isoLayer,
      enabled,
      isOverridden: Boolean(ov),
      systemdUnit: ov?.systemdUnit || base.systemdUnit,
      packagesText: ov?.packagesText ?? base.packages.join(", "),
      rewiredBehavior: ov?.rewiredBehavior || base.rewiredBehavior,
      instructions: ov?.instructions || base.instructions,
      isoMountPath: ov?.isoMountPath || base.isoMountPath,
    };
  };

  const openModuleEditor = (base: GarudaAppRewiring) => {
    if (editingModuleId === base.moduleId) {
      setEditingModuleId(null);
      setModuleDraft(null);
      return;
    }
    const eff = getEffectiveModule(base);
    setEditingModuleId(base.moduleId);
    setModuleDraft({
      moduleId: base.moduleId,
      enabled: eff.enabled,
      systemdUnit: eff.systemdUnit,
      packagesText: eff.packagesText,
      rewiredBehavior: eff.rewiredBehavior,
      instructions: eff.instructions,
      isoMountPath: eff.isoMountPath,
    });
  };

  const handleSaveGlobalConfig = async () => {
    if (!isAdmin) return;
    setSavingGlobal(true);
    try {
      await saveGarudaIsoConfig(draftConfig);
    } finally {
      setSavingGlobal(false);
    }
  };

  const handleSaveModuleOverride = async () => {
    if (!isAdmin || !moduleDraft) return;
    setSavingModule(true);
    try {
      const enforcedEnabled = PROTECTED_CORE_MODULES.includes(moduleDraft.moduleId)
        ? true
        : moduleDraft.enabled;
      await saveModuleOverride({ ...moduleDraft, enabled: enforcedEnabled });
      setEditingModuleId(null);
      setModuleDraft(null);
    } finally {
      setSavingModule(false);
    }
  };

  const handleResetDefaults = async () => {
    if (!isAdmin) return;
    setResetting(true);
    try {
      await resetGarudaAdminOverrides();
      setEditingModuleId(null);
      setModuleDraft(null);
    } finally {
      setResetting(false);
    }
  };

  const handleCreateManualRevision = async () => {
    if (!isAdmin) return;
    setSavingRevision(true);
    try {
      const label = revisionLabel.trim() || `Manual Snapshot (${draftConfig.isoName})`;
      await createIsoRevision(label);
      setRevisionLabel("");
    } finally {
      setSavingRevision(false);
    }
  };

  const handleDownloadIsoProfile = () => {
    const payload = buildIsoConfigExport(draftConfig, moduleOverrides, targetDisk, username, hostname);
    triggerTextDownload(
      "booksos-garuda-iso-profile.json",
      JSON.stringify(payload, null, 2),
      "application/json"
    );
    pushNotification(
      "Garuda ISO Profile Exported",
      `Saved booksos-garuda-iso-profile.json (${payload.packages.length} packages, ${payload.rewiredModules.filter((m) => m.enabled).length} enabled modules).`
    );
  };

  const handleDownloadPackagesList = () => {
    const payload = buildIsoConfigExport(draftConfig, moduleOverrides, targetDisk, username, hostname);
    const header = `# Generated by BOOKS OS Garuda ISO Studio (${payload.isoName})\n`;
    triggerTextDownload("packages.x86_64", header + payload.packages.join("\n") + "\n", "text/plain");
    pushNotification("packages.x86_64 Exported", `${payload.packages.length} Arch/Garuda packages saved.`);
  };

  const handleDownloadInstructionsMd = () => {
    const payload = buildIsoConfigExport(draftConfig, moduleOverrides, targetDisk, username, hostname);
    const lines: string[] = [
      payload.buildInstructions,
      "",
      `## Target ISO: ${payload.isoName}`,
      `- Kernel: ${payload.base}`,
      `- Build Command: \`${payload.rewireCommand}\``,
      "",
      "## Per-App Garuda ISO Instructions",
      ...payload.rewiredModules.map(
        (m) =>
          `### ${m.moduleName} (${m.enabled ? "Enabled" : "Disabled"})\n- Unit: \`${m.systemdUnit}\`\n- Mount: \`${m.isoMountPath}\`\n- Packages: ${m.packages.join(", ")}\n- Behavior: ${m.rewiredBehavior}\n- Instructions: ${m.instructions}\n`
      ),
    ];
    triggerTextDownload("GARUDA_ISO_INSTRUCTIONS.md", lines.join("\n"), "text/markdown");
    pushNotification("Instructions Exported", "Saved GARUDA_ISO_INSTRUCTIONS.md with all app directives.");
  };

  const handleDownloadVBoxScript = () => {
    const script = buildVirtualBoxScript(draftConfig);
    triggerTextDownload("setup_vbox_vm.sh", script, "text/x-shellscript");
    pushNotification("VirtualBox Script Exported", "Saved setup_vbox_vm.sh for UEFI VirtualBox provisioning.");
  };

  const handleDownloadVmwareVmx = () => {
    const vmx = buildVmwareVmxConfig(draftConfig);
    triggerTextDownload("booksos-garuda.vmx", vmx + "\n", "text/plain");
    pushNotification("VMware Config Exported", "Saved booksos-garuda.vmx for VMware Workstation / Fusion / ESXi (UEFI + 3D).");
  };

  const handleDownloadIsoKitTar = () => {
    const payload = buildIsoConfigExport(draftConfig, moduleOverrides, targetDisk, username, hostname);
    const instructionsMd = [
      payload.buildInstructions,
      "",
      `## Target ISO: ${payload.isoName}`,
      `- Kernel: ${payload.base}`,
      `- Build Command: \`${payload.rewireCommand}\``,
      "",
      "## Per-App Garuda ISO Instructions",
      ...payload.rewiredModules.map(
        (m) =>
          `### ${m.moduleName} (${m.enabled ? "Enabled" : "Disabled"})\n- Unit: \`${m.systemdUnit}\`\n- Mount: \`${m.isoMountPath}\`\n- Packages: ${m.packages.join(", ")}\n- Behavior: ${m.rewiredBehavior}\n- Instructions: ${m.instructions}\n`
      ),
    ].join("\n");

    const readme = [
      `BOOKS OS Garuda Linux ISO Kit (${payload.isoName})`,
      "=======================================================",
      "1. Extract this archive inside your Arch/Garuda Linux host:",
      "   tar -xf booksos-garuda-iso-kit.tar",
      "",
      "2. Build the bootable ISO with your live Admin options:",
      "   sudo ./BooksOS-Linux-ISO/build_iso.sh ./booksos-garuda-iso-profile.json",
      "",
      "3. Provision & boot directly in VirtualBox (UEFI + VMSVGA 3D):",
      "   ./setup_vbox_vm.sh ./BooksOS-Linux-ISO/out/" + payload.isoName,
      "",
      "4. Or open booksos-garuda.vmx directly in VMware Workstation / Fusion.",
      "",
    ].join("\n");

    const tarBytes = buildTarArchive([
      {
        name: "booksos-garuda-iso-profile.json",
        content: JSON.stringify(payload, null, 2) + "\n",
      },
      {
        name: "packages.x86_64",
        content: `# Generated by BOOKS OS Garuda ISO Studio (${payload.isoName})\n` + payload.packages.join("\n") + "\n",
      },
      {
        name: "GARUDA_ISO_INSTRUCTIONS.md",
        content: instructionsMd + "\n",
      },
      {
        name: "setup_vbox_vm.sh",
        content: buildVirtualBoxScript(draftConfig),
        executable: true,
      },
      {
        name: "booksos-garuda.vmx",
        content: buildVmwareVmxConfig(draftConfig) + "\n",
      },
      {
        name: "BOOKSOS_COMPLETE_MANUAL.md",
        content: buildBooksOsCompleteManual({
          isoConfig: draftConfig,
          moduleOverrides,
          enginePolicy,
          activeMode,
          activeWorkspace,
          releaseChannels,
          isoRevisions,
          recentChanges: manualChangeLog,
        }),
      },
      {
        name: "README_RUN_FIRST.txt",
        content: readme,
      },
    ]);

    const blob = new Blob([new Uint8Array(tarBytes)], { type: "application/x-tar" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "booksos-garuda-iso-kit.tar";
    link.click();
    URL.revokeObjectURL(url);
    pushNotification("ISO Build Kit Exported", "Saved booksos-garuda-iso-kit.tar (manifest, packages, instructions, manual, VirtualBox script, and VMware .vmx).");
  };

  const handleDownloadCompleteManual = () => {
    const md = buildBooksOsCompleteManual({
      isoConfig: draftConfig,
      moduleOverrides,
      enginePolicy,
      activeMode,
      activeWorkspace,
      releaseChannels,
      isoRevisions,
      recentChanges: manualChangeLog,
      revisionDigest: manualRevision,
      generatedAt: manualLastUpdatedAt,
    });
    triggerTextDownload("BOOKSOS_COMPLETE_MANUAL.md", md, "text/markdown");
    pushNotification("Complete Manual Exported", `Saved BOOKSOS_COMPLETE_MANUAL.md (${manualRevision}) with all system & ISO docs.`);
  };

  const handleCopyCommand = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      pushNotification("Command Copied", `Copied ${label} to clipboard.`);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleAskAiEdit = () => {
    sessionStorage.setItem(
      "booksos_pending_prompt",
      `Review my current Garuda ISO (${draftConfig.isoName}) and help me edit its app options or VirtualBox instructions live.`
    );
    openModule("assistant");
  };

  const enabledCount = GARUDA_APP_REWIRING.filter((item) => getEffectiveModule(item).enabled).length;
  const qemuCmd = buildQemuCommand(draftConfig);
  const preflight = validateGarudaManifestPreflight(draftConfig, moduleOverrides);
  const isoDiff = computeGarudaIsoDiff(draftConfig, moduleOverrides);

  return (
    <div className="p-5 md:p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-400/15 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white">BOOKS OS — Garuda Linux ISO & Installer</h3>
          <p className="text-xs text-slate-400 mt-1">
            Rewire all 13 BooksOS app modules into a bootable Garuda / Arch Linux ISO (`mkarchiso` + Calamares UEFI + Btrfs).
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-700/50">
          <button
            type="button"
            onClick={() => setViewTab("rewire")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              viewTab === "rewire" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Garuda ISO Rewiring
          </button>
          <button
            type="button"
            onClick={() => setViewTab("wizard")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              viewTab === "wizard" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            10-Step Calamares Disk Wizard
          </button>
        </div>
      </div>

      {viewTab === "rewire" && (
        <div className="space-y-5">
          {/* Admin Authorization Banner */}
          <div
            className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
              isAdmin
                ? "bg-emerald-950/35 border-emerald-500/40"
                : "bg-slate-900/80 border-amber-400/35"
            }`}
          >
            <div className="flex items-start gap-3">
              {isAdmin ? (
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <Lock className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-white">
                  {isAdmin
                    ? "Admin Unlocked (administrator112326@gmail.com)"
                    : "Read-Only View — Admin Authorization Required to Edit"}
                </div>
                <p className="text-xs text-slate-300">
                  {isAdmin
                    ? "Changes to BooksOS app options, packages, systemd units, and Garuda Linux ISO instructions sync to Cloud Firestore."
                    : user
                    ? `Signed in as ${user.email || "operator"}. Sign in with administrator112326@gmail.com to modify app options and Garuda ISO instructions.`
                    : "Sign in with administrator112326@gmail.com to edit BooksOS app options and Garuda Linux ISO instructions."}
                </p>
              </div>
            </div>

            {isAdmin ? (
              <button
                type="button"
                disabled={resetting}
                onClick={handleResetDefaults}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-semibold text-slate-100 border border-slate-600/50 shrink-0"
              >
                {resetting ? "Resetting..." : "Reset Defaults"}
              </button>
            ) : (
              <button
                type="button"
                onClick={signIn}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white shrink-0"
              >
                Sign In as Admin
              </button>
            )}
          </div>

          {/* Global Garuda ISO Disk & Instructions Panel */}
          <div className="p-5 rounded-2xl bg-slate-900/70 border border-blue-400/25 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Disc className="w-4 h-4 text-cyan-400" />
                  <span>Target Image: {draftConfig.isoName}</span>
                </div>
                <p className="text-xs text-slate-300">
                  Built from <span className="font-mono text-cyan-300">BooksOS-Linux-ISO/</span> on an Arch/Garuda host. Binary `.iso` builds are not generated inside the web browser.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAskAiEdit}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-600/80 hover:bg-violet-500 text-xs font-semibold text-white shrink-0"
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>Ask AI to Edit</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadIsoKitTar}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white shrink-0 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download ISO Kit (.tar)</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadIsoProfile}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white shrink-0 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Manifest</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPackagesList}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700 shrink-0 whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>packages.x86_64</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadInstructionsMd}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700 shrink-0 whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Instructions (.md)</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCompleteManual}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-cyan-200 border border-cyan-500/35 shrink-0 whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Complete Manual (.md)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-800">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                  ISO Filename
                </label>
                <input
                  type="text"
                  value={draftConfig.isoName}
                  disabled={!isAdmin}
                  onChange={(e) => setDraftConfig((prev) => ({ ...prev, isoName: e.target.value }))}
                  className="w-full bg-slate-950 border border-slate-700/80 disabled:opacity-70 rounded-xl px-3 py-2 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                  Base Kernel
                </label>
                <input
                  type="text"
                  value={draftConfig.baseKernel}
                  disabled={!isAdmin}
                  onChange={(e) => setDraftConfig((prev) => ({ ...prev, baseKernel: e.target.value }))}
                  className="w-full bg-slate-950 border border-slate-700/80 disabled:opacity-70 rounded-xl px-3 py-2 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                  ISO Build Command
                </label>
                <input
                  type="text"
                  value={draftConfig.rewireCommand}
                  disabled={!isAdmin}
                  onChange={(e) => setDraftConfig((prev) => ({ ...prev, rewireCommand: e.target.value }))}
                  className="w-full bg-slate-950 border border-slate-700/80 disabled:opacity-70 rounded-xl px-3 py-2 text-xs font-mono text-cyan-200"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                BooksOS Garuda Linux ISO Build & Rewiring Instructions
              </label>
              <textarea
                rows={5}
                value={draftConfig.buildInstructions}
                disabled={!isAdmin}
                onChange={(e) => setDraftConfig((prev) => ({ ...prev, buildInstructions: e.target.value }))}
                className="w-full bg-slate-950 border border-slate-700/80 disabled:opacity-75 rounded-xl px-3 py-2.5 text-xs font-mono text-slate-200 leading-relaxed"
              />
            </div>

            {isAdmin && (
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingGlobal}
                  onClick={handleSaveGlobalConfig}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingGlobal ? "Saving to Firestore..." : "Save ISO Settings & Instructions"}</span>
                </button>
              </div>
            )}
          </div>

          {/* Pre-Flight Validator & Baseline Profile Diff */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-900/65 border border-slate-700/50 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs uppercase tracking-wider text-slate-300 font-semibold">
                  Pre-Flight Manifest Validator
                </h4>
                <span
                  className={`text-[11px] font-mono ${
                    preflight.ok ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  {preflight.ok ? "Ready to Export" : "Needs Attention"} · {preflight.packageCount} pkgs
                </span>
              </div>
              <div className="space-y-1.5">
                {preflight.checks.map((chk) => (
                  <div
                    key={chk.id}
                    className="p-2.5 rounded-xl bg-slate-950/75 border border-slate-800 flex items-start justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">{chk.label}</div>
                      <div className="text-[11px] text-slate-400">{chk.detail}</div>
                    </div>
                    <span
                      className={`text-[10px] font-mono shrink-0 ${
                        chk.severity === "pass"
                          ? "text-emerald-300"
                          : chk.severity === "warn"
                          ? "text-amber-300"
                          : "text-rose-300"
                      }`}
                    >
                      {chk.severity.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/65 border border-slate-700/50 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs uppercase tracking-wider text-slate-300 font-semibold">
                  Live Diff vs Default Garuda Profile
                </h4>
                <span className="text-[11px] font-mono text-cyan-300 tabular-nums">
                  {isoDiff.totalChanges} customization{isoDiff.totalChanges === 1 ? "" : "s"}
                </span>
              </div>
              {isoDiff.totalChanges === 0 ? (
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-400">
                  Matches the default BooksOS Garuda Gaming 1.0 baseline (all 6 bundles and 13 modules at default wiring).
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1 text-xs">
                  {isoDiff.globalChanges.map((g) => (
                    <div
                      key={g.field}
                      className="p-2.5 rounded-xl bg-slate-950/75 border border-slate-800 space-y-0.5"
                    >
                      <div className="font-mono text-cyan-300 text-[11px]">{g.field}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {g.from} &rarr; <span className="text-white">{g.to}</span>
                      </div>
                    </div>
                  ))}
                  {isoDiff.addedBundles.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-[11px] text-emerald-200 font-mono">
                      + Bundles: {isoDiff.addedBundles.join(", ")}
                    </div>
                  )}
                  {isoDiff.removedBundles.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-amber-950/30 border border-amber-500/30 text-[11px] text-amber-200 font-mono">
                      - Bundles: {isoDiff.removedBundles.join(", ")}
                    </div>
                  )}
                  {isoDiff.moduleChanges.map((m) => (
                    <div
                      key={m.moduleId}
                      className="p-2.5 rounded-xl bg-slate-950/75 border border-slate-800 space-y-0.5"
                    >
                      <div className="font-semibold text-white">{m.moduleName}</div>
                      <div className="text-[11px] text-cyan-300 font-mono">
                        {m.changes.join(" · ")}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Selectable Garuda Package Bundles */}
          <div className="space-y-2">
            <h4 className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
              1. Garuda ISO Disk Package Bundles
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {GARUDA_PACKAGE_BUNDLES.map((bundle) => {
                const active = bundle.required || draftConfig.selectedBundles.includes(bundle.id);
                return (
                  <button
                    key={bundle.id}
                    type="button"
                    disabled={bundle.required || !isAdmin}
                    onClick={() => toggleBundle(bundle.id, bundle.required)}
                    className={`p-4 rounded-xl border text-left transition-colors ${
                      active
                        ? "bg-blue-600/15 border-blue-400/45 text-white"
                        : "bg-slate-900/60 border-slate-700/50 text-slate-400"
                    } ${!isAdmin && !bundle.required ? "cursor-default" : ""}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">{bundle.label}</span>
                      <span className="text-[11px] font-mono text-cyan-300">
                        {bundle.required ? "Required" : active ? "Included" : "Excluded"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1">{bundle.description}</p>
                    <div className="text-[11px] font-mono text-slate-400 mt-2 truncate">
                      {bundle.packages.join(" · ")}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Complete 13-Module Garuda Linux ISO Rewiring Matrix & Admin Editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                2. All 13 BooksOS App Options & Garuda Linux ISO Instructions
              </h4>
              <span className="text-xs font-mono text-emerald-300 tabular-nums">
                {enabledCount} / {GARUDA_APP_REWIRING.length} Enabled
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {GARUDA_APP_REWIRING.map((base) => {
                const eff = getEffectiveModule(base);
                const isExpanded = editingModuleId === base.moduleId;
                const isProtected = PROTECTED_CORE_MODULES.includes(base.moduleId);

                return (
                  <div
                    key={base.moduleId}
                    className={`p-4 rounded-xl border flex flex-col justify-between gap-2.5 ${
                      eff.enabled
                        ? "bg-slate-900/65 border-slate-700/50"
                        : "bg-slate-950/60 border-slate-800/80 opacity-80"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Cpu className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <span className="text-xs font-bold text-white truncate">{eff.moduleName}</span>
                        {!eff.enabled && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono">
                            Disabled
                          </span>
                        )}
                        {eff.isOverridden && (
                          <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[10px] font-mono">
                            Admin Edited
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openModuleEditor(base)}
                          className="flex items-center gap-1 text-[11px] font-medium text-slate-300 hover:text-white px-2 py-1 rounded-lg bg-slate-800/80 border border-slate-700/60"
                        >
                          <Sliders className="w-3 h-3" />
                          <span>{isAdmin ? "Edit" : "Inspect"}</span>
                          {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => openModule(base.moduleId)}
                          className="text-[11px] font-medium text-cyan-300 hover:text-cyan-200"
                        >
                          Launch
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300">{eff.rewiredBehavior}</p>
                    <div className="text-[11px] text-slate-400 bg-slate-950/60 rounded-lg px-2.5 py-1.5 border border-slate-800/80">
                      <span className="text-slate-500 font-semibold">Instructions: </span>
                      {eff.instructions}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800 text-[11px] font-mono text-slate-400">
                      <span className="text-blue-300">{eff.systemdUnit}</span>
                      <span>{eff.isoMountPath}</span>
                    </div>

                    {isExpanded && moduleDraft && (
                      <div className="mt-2 pt-3 border-t border-slate-700/60 space-y-3">
                        <label className="flex items-center justify-between gap-2 text-xs text-slate-200">
                          <span>
                            Include {eff.moduleName} in Garuda ISO build
                            {isProtected ? " (required core module)" : ""}
                          </span>
                          <input
                            type="checkbox"
                            disabled={!isAdmin || isProtected}
                            checked={isProtected ? true : moduleDraft.enabled}
                            onChange={(e) =>
                              setModuleDraft((prev) => (prev ? { ...prev, enabled: e.target.checked } : prev))
                            }
                            className="accent-blue-500 w-4 h-4"
                          />
                        </label>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                              systemd Unit
                            </label>
                            <input
                              type="text"
                              disabled={!isAdmin}
                              value={moduleDraft.systemdUnit}
                              onChange={(e) =>
                                setModuleDraft((prev) =>
                                  prev ? { ...prev, systemdUnit: e.target.value } : prev
                                )
                              }
                              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                              ISO Mount Path
                            </label>
                            <input
                              type="text"
                              disabled={!isAdmin}
                              value={moduleDraft.isoMountPath}
                              onChange={(e) =>
                                setModuleDraft((prev) =>
                                  prev ? { ...prev, isoMountPath: e.target.value } : prev
                                )
                              }
                              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                            Pacman Packages (comma-separated)
                          </label>
                          <input
                            type="text"
                            disabled={!isAdmin}
                            value={moduleDraft.packagesText}
                            onChange={(e) =>
                              setModuleDraft((prev) =>
                                prev ? { ...prev, packagesText: e.target.value } : prev
                              )
                            }
                            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                            Rewired Behavior
                          </label>
                          <input
                            type="text"
                            disabled={!isAdmin}
                            value={moduleDraft.rewiredBehavior}
                            onChange={(e) =>
                              setModuleDraft((prev) =>
                                prev ? { ...prev, rewiredBehavior: e.target.value } : prev
                              )
                            }
                            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                            App-Specific Garuda ISO Instructions
                          </label>
                          <textarea
                            rows={3}
                            disabled={!isAdmin}
                            value={moduleDraft.instructions}
                            onChange={(e) =>
                              setModuleDraft((prev) =>
                                prev ? { ...prev, instructions: e.target.value } : prev
                              )
                            }
                            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                          />
                        </div>

                        {isAdmin && (
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingModuleId(null);
                                setModuleDraft(null);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={savingModule}
                              onClick={handleSaveModuleOverride}
                              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>{savingModule ? "Saving..." : "Save App Override"}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. VirtualBox, VMware & QEMU VM Test Bench */}
          <div className="p-5 rounded-2xl bg-slate-900/70 border border-cyan-400/25 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <MonitorPlay className="w-4 h-4 text-cyan-400" />
                  <span>3. VirtualBox, VMware &amp; QEMU VM Test Bench</span>
                </div>
                <p className="text-xs text-slate-300">
                  Keep your NUU N21 on the BooksOS Chrome PWA / Android companion, and test <span className="font-mono text-cyan-300">{draftConfig.isoName}</span> in VirtualBox, VMware Workstation/Fusion/ESXi (<span className="font-mono text-cyan-200">open-vm-tools</span>), or QEMU KVM first.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openModule("vmware")}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-cyan-200 whitespace-nowrap"
                >
                  <MonitorPlay className="w-3.5 h-3.5" />
                  <span>Open VMware Window</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadVBoxScript}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download setup_vbox_vm.sh</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadVmwareVmx}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download booksos-garuda.vmx</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs pt-1 border-t border-slate-800/80">
              <span className="text-[11px] font-semibold text-slate-400">
                Windows Direct Downloads
              </span>
              <a
                href={`/api/downloads/Setup-VirtualBox-Windows.ps1?iso=${encodeURIComponent(draftConfig.isoName)}`}
                download="Setup-VirtualBox-Windows.ps1"
                className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 hover:underline whitespace-nowrap"
              >
                <Download className="w-3 h-3 shrink-0" />
                <span>Setup-VirtualBox-Windows.ps1</span>
              </a>
              <a
                href={`/api/downloads/Launch-QEMU-Windows.ps1?iso=${encodeURIComponent(draftConfig.isoName)}`}
                download="Launch-QEMU-Windows.ps1"
                className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 hover:underline whitespace-nowrap"
              >
                <Download className="w-3 h-3 shrink-0" />
                <span>Launch-QEMU-Windows.ps1</span>
              </a>
              <a
                href={`/api/downloads/booksos-windows-software-suite.tar?iso=${encodeURIComponent(draftConfig.isoName)}`}
                download="booksos-windows-software-suite.tar"
                className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 hover:underline whitespace-nowrap"
              >
                <Download className="w-3 h-3 shrink-0" />
                <span>Windows Software Suite (.tar)</span>
              </a>
              <a
                href="https://www.virtualbox.org/wiki/Downloads"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 hover:underline whitespace-nowrap"
              >
                <span>VirtualBox (Windows)</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <a
                href="https://qemu.weilnetz.de/w64/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 hover:underline whitespace-nowrap"
              >
                <span>QEMU (Windows x64)</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <a
                href="https://www.vmware.com/products/desktop-hypervisor/workstation-and-fusion"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 hover:underline whitespace-nowrap"
              >
                <span>VMware Workstation (Windows)</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <a
                href="https://garudalinux.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 hover:underline whitespace-nowrap"
              >
                <span>Garuda Linux</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <a
                href="https://wiki.archlinux.org/title/Archiso"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 hover:underline whitespace-nowrap"
              >
                <span>Archiso Wiki</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Auto-Apply Exported Manifest in Build</span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyCommand(
                        "sudo ./BooksOS-Linux-ISO/build_iso.sh ~/Downloads/booksos-garuda-iso-profile.json",
                        "ISO build command"
                      )
                    }
                    className="inline-flex items-center gap-1 text-[10px] text-cyan-300 hover:text-cyan-200"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                </div>
                <pre className="text-[11px] font-mono text-cyan-200 overflow-x-auto">
                  sudo ./BooksOS-Linux-ISO/build_iso.sh ~/Downloads/booksos-garuda-iso-profile.json
                </pre>
                <p className="text-[11px] text-slate-400">
                  Merges admin packages and auto-enables <span className="font-mono">vboxservice.service</span> (VirtualBox), <span className="font-mono">vmtoolsd.service</span> + <span className="font-mono">vmware-vmblock-fuse.service</span> (VMware), or <span className="font-mono">qemu-guest-agent.service</span> (KVM).
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">QEMU KVM Quick Boot (UEFI)</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyCommand(qemuCmd, "QEMU command")}
                    className="inline-flex items-center gap-1 text-[10px] text-cyan-300 hover:text-cyan-200"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                </div>
                <pre className="text-[11px] font-mono text-slate-300 whitespace-pre-wrap break-all">
                  {qemuCmd}
                </pre>
                <p className="text-[11px] text-slate-400">
                  For VMware Workstation/Fusion/ESXi: open <span className="font-mono">booksos-garuda.vmx</span> (UEFI + <span className="font-mono">svga.present</span> + <span className="font-mono">mks.enable3d</span> + <span className="font-mono">vmxnet3</span>).
                </p>
              </div>
            </div>
          </div>

          {/* 4. Admin Revision History & Rollback */}
          <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-700/50 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-blue-400" />
                <div>
                  <h4 className="text-sm font-bold text-white">4. Garuda ISO Revision History & Rollback</h4>
                  <p className="text-xs text-slate-400">
                    Automatic and manual configuration snapshots stored in Cloud Firestore for instant one-click rollback.
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {isoRevisions.length} snapshots
              </span>
            </div>

            {isAdmin && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={revisionLabel}
                  onChange={(e) => setRevisionLabel(e.target.value)}
                  placeholder="Optional snapshot label (e.g. VirtualBox Tested v1.1)"
                  className="flex-1 min-w-[220px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500"
                />
                <button
                  type="button"
                  disabled={savingRevision}
                  onClick={handleCreateManualRevision}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-semibold text-white"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingRevision ? "Saving..." : "Save Revision Snapshot"}</span>
                </button>
              </div>
            )}

            {isoRevisions.length > 0 ? (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {isoRevisions.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-3 rounded-xl bg-slate-950/75 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-semibold text-white truncate">{rev.label}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {rev.summary} · {new Date(rev.createdAt).toLocaleString()}
                      </div>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void restoreIsoRevision(rev.id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600 text-emerald-200 hover:text-white text-[11px] font-medium"
                        >
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteIsoRevision(rev.id)}
                          aria-label={`Delete revision ${rev.label}`}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600/30 text-slate-400 hover:text-rose-200"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-slate-400 bg-slate-950/50 rounded-xl px-3 py-2.5 border border-slate-800">
                {isAdmin
                  ? "No revision snapshots yet. Saving any ISO config, module override, or clicking Save Revision Snapshot creates a rollback point."
                  : "Revision history is visible to verified BooksOS admins."}
              </div>
            )}
          </div>
        </div>
      )}

      {viewTab === "wizard" && (
        <>
          {/* Stepper Bar */}
          <div className="grid grid-cols-5 md:grid-cols-10 gap-1">
            {STEPS.map((label, i) => (
              <button
                key={label}
                type="button"
                onClick={() => i !== 7 && setStepIndex(i)}
                className={`py-1.5 px-1 rounded text-[10px] font-medium truncate transition-colors ${
                  i === stepIndex
                    ? "bg-blue-600 text-white"
                    : i < stepIndex
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-slate-900/70 text-slate-500"
                }`}
              >
                {i + 1}. {label}
              </button>
            ))}
          </div>

          {/* Step Body */}
          <div className="p-6 rounded-2xl bg-slate-900/65 border border-slate-700/45 min-h-[300px] flex flex-col justify-between">
            {stepIndex === 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="space-y-3">
                  <h4 className="text-lg font-bold text-white">Welcome to BOOKS OS 1.0 (Garuda ISO)</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Walk through the Calamares UEFI graphical installer configured in{" "}
                    <span className="font-mono text-cyan-300">BooksOS-Linux-ISO/airootfs/etc/calamares/settings.conf</span>.
                  </p>
                  <div className="text-xs text-slate-400 space-y-1">
                    <div>Base: Garuda / Arch Linux (`{draftConfig.baseKernel}`)</div>
                    <div>Filesystem: Btrfs with Snapper snapshots</div>
                    <div>Desktop: Midnight Blue Hybrid KDE Plasma</div>
                  </div>
                </div>
                <div className="rounded-xl overflow-hidden border border-slate-700/50 bg-slate-950 aspect-video">
                  <img
                    src={CONSOLE_HERO_URL}
                    alt="BOOKS OS workstation hardware architecture"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}

            {stepIndex === 1 && (
              <div className="space-y-3">
                <h4 className="text-base font-bold text-white">Select System Language</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {["English (US)", "English (UK)", "Spanish", "German", "Japanese", "French"].map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setLanguage(lang)}
                      className={`p-3 rounded-xl text-xs font-medium border text-left ${
                        language === lang
                          ? "bg-blue-600/25 border-blue-400 text-white"
                          : "bg-slate-950/60 border-slate-700/60 text-slate-300"
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {stepIndex === 2 && (
              <div className="space-y-3">
                <h4 className="text-base font-bold text-white">Keyboard Layout</h4>
                <div className="grid grid-cols-2 gap-2.5">
                  {["US International", "UK QWERTY", "Dvorak", "Colemak"].map((kb) => (
                    <button
                      key={kb}
                      type="button"
                      onClick={() => setKeyboard(kb)}
                      className={`p-3 rounded-xl text-xs font-medium border text-left ${
                        keyboard === kb
                          ? "bg-blue-600/25 border-blue-400 text-white"
                          : "bg-slate-950/60 border-slate-700/60 text-slate-300"
                      }`}
                    >
                      {kb}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {stepIndex === 3 && (
              <div className="space-y-3">
                <h4 className="text-base font-bold text-white">Installation Destination (Simulated)</h4>
                <div className="space-y-2">
                  {[
                    "/dev/nvme0n1 — 1 TB NVMe PCIe 4.0",
                    "/dev/sda — 512 GB SATA SSD",
                    "/dev/sdb — 128 GB USB-C External Drive",
                  ].map((disk) => (
                    <button
                      key={disk}
                      type="button"
                      onClick={() => setTargetDisk(disk)}
                      className={`w-full p-3.5 rounded-xl text-xs font-mono border text-left ${
                        targetDisk === disk
                          ? "bg-blue-600/25 border-blue-400 text-white"
                          : "bg-slate-950/60 border-slate-700/60 text-slate-300"
                      }`}
                    >
                      {disk}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {stepIndex === 4 && (
              <div className="space-y-3">
                <h4 className="text-base font-bold text-white">Disk Partitioning</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPartMode("auto_btrfs")}
                    className={`p-4 rounded-xl border text-left ${
                      partMode === "auto_btrfs"
                        ? "bg-blue-600/20 border-blue-400 text-white"
                        : "bg-slate-950/60 border-slate-700/60 text-slate-300"
                    }`}
                  >
                    <div className="text-sm font-semibold">Guided UEFI + Btrfs</div>
                    <p className="text-xs text-slate-400 mt-1">
                      Creates 512 MB FAT32 EFI System Partition + Garuda Btrfs root.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPartMode("manual")}
                    className={`p-4 rounded-xl border text-left ${
                      partMode === "manual"
                        ? "bg-blue-600/20 border-blue-400 text-white"
                        : "bg-slate-950/60 border-slate-700/60 text-slate-300"
                    }`}
                  >
                    <div className="text-sm font-semibold">Manual Partition Table</div>
                    <p className="text-xs text-slate-400 mt-1">
                      Configure custom mount points and dual-boot EFI preservation.
                    </p>
                  </button>
                </div>
              </div>
            )}

            {stepIndex === 5 && (
              <div className="space-y-3">
                <h4 className="text-base font-bold text-white">Btrfs Filesystem Configuration</h4>
                <label className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-950/60 border border-slate-700/60 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={subvolumes}
                    onChange={(e) => setSubvolumes(e.target.checked)}
                    className="accent-blue-500 w-4 h-4"
                  />
                  <div className="text-xs">
                    <div className="font-semibold text-white">Enable Snapper Subvolumes (@, @home, @snapshots)</div>
                    <div className="text-slate-400">Mounts with compress=zstd:1 and GRUB snapshot boot entries</div>
                  </div>
                </label>
              </div>
            )}

            {stepIndex === 6 && (
              <div className="space-y-4 max-w-md">
                <h4 className="text-base font-bold text-white">Create Operator Account</h4>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Username</label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Hostname</label>
                    <input
                      type="text"
                      value={hostname}
                      onChange={(e) => setHostname(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {stepIndex === 7 && (
              <div className="space-y-4 my-auto">
                <div className="flex items-center justify-between text-sm font-semibold text-white">
                  <span className="flex items-center gap-2">
                    <HardDriveDownload className="w-4 h-4 text-cyan-400" />
                    Deploying Garuda ISO Image (Simulated Preview)...
                  </span>
                  <span className="font-mono tabular-nums">{progress}%</span>
                </div>
                <div className="h-3 w-full rounded-full bg-slate-950 overflow-hidden border border-slate-700/60">
                  <div
                    style={{ width: `${progress}%` }}
                    className="h-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all"
                  />
                </div>
                <p className="text-xs font-mono text-slate-400">
                  {progress < 35
                    ? `Creating Btrfs subvolumes on ${targetDisk}...`
                    : progress < 70
                    ? "Running booksos-rewire.sh & installing Midnight Blue Plasma..."
                    : "Installing GRUB UEFI bootloader & Snapper hooks..."}
                </p>
              </div>
            )}

            {stepIndex === 8 && (
              <div className="space-y-3 my-auto text-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                <h4 className="text-lg font-bold text-white">Installation Simulation Complete</h4>
                <p className="text-xs text-slate-300 max-w-md mx-auto">
                  Configuration summary: {language} · {keyboard} · {targetDisk} · User @{username} ({hostname})
                </p>
              </div>
            )}

            {stepIndex === 9 && (
              <div className="space-y-4 my-auto text-center">
                <RotateCcw className="w-9 h-9 text-blue-400 mx-auto" />
                <h4 className="text-lg font-bold text-white">Ready to Restart</h4>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  In a live UEFI ISO session, removing the USB-C installation media and rebooting boots directly into BOOKS OS Garuda Edition.
                </p>
                <button
                  type="button"
                  onClick={() => setStepIndex(0)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
                >
                  Restart Installer Walkthrough
                </button>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="flex items-center justify-between pt-6 mt-6 border-t border-slate-700/40">
              <button
                type="button"
                disabled={stepIndex === 0 || stepIndex === 7}
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-medium text-slate-200"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>

              {stepIndex < 7 && (
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => i + 1)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
                >
                  <span>{stepIndex === 6 ? "Begin Install" : "Continue"}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
              {stepIndex === 8 && (
                <button
                  type="button"
                  onClick={() => setStepIndex(9)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
                >
                  <span>Finish</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
