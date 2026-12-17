import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  HardDrive,
  MonitorPlay,
  Network,
  Pause,
  Play,
  Plus,
  Power,
  RotateCcw,
  Smartphone,
  Terminal,
  Trash2,
  Upload,
} from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import { buildAndroidKvmLauncherScript } from "../../data/androidDeploySpec";
import { sanitizeIsoFilename } from "../../lib/validation";

type VmPowerState = "off" | "booting" | "running" | "suspended";
type VmGuestOs = "other6xlinux-64" | "ubuntu-64" | "windows11-64";
type VmNetworkMode = "nat" | "bridged" | "hostonly";

interface VmwareProfile {
  id: string;
  name: string;
  guestOs: VmGuestOs;
  isoFile: string;
  vcpus: number;
  memoryMb: number;
  vramMb: number;
  firmware: "efi" | "bios";
  enable3d: boolean;
  nestedVirt: boolean;
  networkMode: VmNetworkMode;
  sharedClipboard: boolean;
  powerState: VmPowerState;
  resolution: string;
  notes: string;
  isDefault?: boolean;
}

const VMWARE_STORAGE_KEY = "booksos_vmware_vms";

function buildDefaultVms(garudaIsoName: string): VmwareProfile[] {
  return [
    {
      id: "vm_booksos_garuda",
      name: "BOOKS OS — Garuda Gaming 1.0",
      guestOs: "other6xlinux-64",
      isoFile: garudaIsoName || "booksos-garuda-gaming-1.0-x86_64.iso",
      vcpus: 4,
      memoryMb: 8192,
      vramMb: 256,
      firmware: "efi",
      enable3d: true,
      nestedVirt: true,
      networkMode: "nat",
      sharedClipboard: true,
      powerState: "off",
      resolution: "1920x1080",
      notes: "UEFI + Btrfs Snapper + Midnight Blue Plasma with open-vm-tools auto-enabled via booksos-rewire.sh.",
      isDefault: true,
    },
    {
      id: "vm_bliss_android",
      name: "Bliss OS / Android-x86",
      guestOs: "other6xlinux-64",
      isoFile: "bliss-os.iso",
      vcpus: 4,
      memoryMb: 4096,
      vramMb: 256,
      firmware: "efi",
      enable3d: true,
      nestedVirt: false,
      networkMode: "nat",
      sharedClipboard: true,
      powerState: "off",
      resolution: "1920x1080",
      notes: "OS-level Android x86_64 test guest configured with SVGA 3D acceleration and vmxnet3 networking.",
      isDefault: true,
    },
    {
      id: "vm_arch_builder",
      name: "Archiso ISO Build Workstation",
      guestOs: "other6xlinux-64",
      isoFile: "archlinux-x86_64.iso",
      vcpus: 8,
      memoryMb: 16384,
      vramMb: 128,
      firmware: "efi",
      enable3d: false,
      nestedVirt: true,
      networkMode: "bridged",
      sharedClipboard: true,
      powerState: "off",
      resolution: "1920x1080",
      notes: "Clean 64-bit Arch/Garuda host for compiling booksos-garuda-iso-kit.tar via mkarchiso.",
      isDefault: true,
    },
  ];
}

function generateCustomVmx(vm: VmwareProfile): string {
  const safeIso = sanitizeIsoFilename(vm.isoFile || "booksos-garuda-gaming-1.0-x86_64.iso");
  const safeTitle = vm.name.replace(/[\r\n"]/g, " ").trim().slice(0, 80) || "BOOKS OS VM";
  return [
    `.encoding = "UTF-8"`,
    `config.version = "8"`,
    `virtualHW.version = "21"`,
    `displayName = "${safeTitle}"`,
    `guestOS = "${vm.guestOs}"`,
    ...(vm.firmware === "efi" ? [`firmware = "efi"`] : []),
    `numvcpus = "${vm.vcpus}"`,
    `cpuid.coresPerSocket = "${Math.min(vm.vcpus, 4)}"`,
    `memsize = "${vm.memoryMb}"`,
    `mks.enable3d = "${vm.enable3d ? "TRUE" : "FALSE"}"`,
    `svga.present = "TRUE"`,
    `svga.vramSize = "${vm.vramMb * 1024 * 1024}"`,
    `vhv.enable = "${vm.nestedVirt ? "TRUE" : "FALSE"}"`,
    `scsi0.present = "TRUE"`,
    `scsi0.virtualDev = "pvscsi"`,
    `sata0.present = "TRUE"`,
    `sata0:1.present = "TRUE"`,
    `sata0:1.deviceType = "cdrom-image"`,
    `sata0:1.fileName = "./BooksOS-Linux-ISO/out/${safeIso}"`,
    `sata0:1.startConnected = "TRUE"`,
    `ethernet0.present = "TRUE"`,
    `ethernet0.connectionType = "${vm.networkMode}"`,
    `ethernet0.virtualDev = "vmxnet3"`,
    `usb_xhci.present = "TRUE"`,
    `sound.present = "TRUE"`,
    `sound.autoDetect = "TRUE"`,
    `isolation.tools.copy.disable = "${vm.sharedClipboard ? "FALSE" : "TRUE"}"`,
    `isolation.tools.paste.disable = "${vm.sharedClipboard ? "FALSE" : "TRUE"}"`,
  ].join("\n");
}

function buildGuestShellOutput(command: string, vm: VmwareProfile): string[] {
  const cmd = command.trim();
  if (!cmd) return [];
  if (cmd === "systemd-detect-virt") {
    return ["vmware"];
  }
  if (cmd.startsWith("systemctl status vmtoolsd")) {
    return [
      "● vmtoolsd.service - Open Virtual Machine Tools (VMware)",
      "     Loaded: loaded (/usr/lib/systemd/system/vmtoolsd.service; enabled)",
      "     Active: active (running) — guest tools synchronized",
      `     Guest: ${vm.name} (${vm.vcpus} vCPUs · ${vm.memoryMb} MB RAM)`,
    ];
  }
  if (cmd.startsWith("glxinfo")) {
    return [
      vm.enable3d
        ? `OpenGL renderer string: SVGA3D; build: RELEASE; LLVM (VRAM ${vm.vramMb} MB)`
        : "OpenGL renderer string: llvmpipe (SVGA 3D disabled in VM hardware)",
      "Direct rendering: Yes",
    ];
  }
  if (cmd.startsWith("lsblk")) {
    return [
      "NAME        SIZE FSTYPE LABEL        MOUNTPOINTS",
      "sda          64G btrfs  BOOKS_OS     /",
      "├─sda1      512M vfat   EFI          /boot/efi",
      "└─sda2     63.5G btrfs  @,@home,@snapshots /home",
      `sr0         2.9G iso9660 ${vm.isoFile} /run/archiso/bootmnt`,
    ];
  }
  if (cmd.includes("booksos-desktop.conf")) {
    return [
      "[BOOKS_OS]",
      "Edition=Linux Gaming Edition 1.0",
      "Theme=MidnightBlue",
      "TaskbarPosition=Left",
      "Filesystem=Btrfs",
      "Base=GarudaLinux",
    ];
  }
  if (cmd === "uname -a") {
    return [
      "Linux booksos-vm 6.12.4-zen1-1-zen #1 ZEN SMP PREEMPT_DYNAMIC x86_64 GNU/Linux",
    ];
  }
  return [`$ ${cmd}`, `Executed inside ${vm.name} (simulated console preview).`];
}

export function VmwareApp() {
  const { garudaIsoConfig, enginePolicy, openModule, pushNotification } = useBooksOS();

  const [vms, setVms] = useState<VmwareProfile[]>(() => {
    try {
      const raw = localStorage.getItem(VMWARE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as VmwareProfile[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return buildDefaultVms(garudaIsoConfig.isoName);
  });

  const [selectedVmId, setSelectedVmId] = useState<string>(() => vms[0]?.id ?? "vm_booksos_garuda");
  const [viewTab, setViewTab] = useState<"console" | "terminal" | "hardware" | "tools">("console");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newVmName, setNewVmName] = useState("");
  const [newVmIso, setNewVmIso] = useState(garudaIsoConfig.isoName);
  const [newVmVcpus, setNewVmVcpus] = useState(4);
  const [newVmRam, setNewVmRam] = useState(8192);
  const [attachedIsoInfo, setAttachedIsoInfo] = useState<{ name: string; sizeMb: string; sha256: string } | null>(null);
  const [clipboardBuffer, setClipboardBuffer] = useState("gamemoderun mangohud %command%");
  const [shellInput, setShellInput] = useState("");
  const [shellLines, setShellLines] = useState<string[]>([
    "OVMF UEFI Firmware initialized · VMware Virtual Platform",
    "systemd-detect-virt -> vmware",
    "booksos-rewire.sh: Enabling vmtoolsd.service & vmware-vmblock-fuse.service",
    "Type a command below (e.g. systemd-detect-virt, systemctl status vmtoolsd, lsblk -f)",
  ]);

  const bootTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(VMWARE_STORAGE_KEY, JSON.stringify(vms));
    } catch {
      // Ignore quota errors
    }
  }, [vms]);

  useEffect(() => {
    return () => {
      if (bootTimerRef.current !== null) {
        window.clearTimeout(bootTimerRef.current);
      }
    };
  }, []);

  const activeVm = useMemo(
    () => vms.find((v) => v.id === selectedVmId) ?? vms[0],
    [selectedVmId, vms]
  );

  const updateActiveVm = (patch: Partial<VmwareProfile>) => {
    setVms((prev) => prev.map((v) => (v.id === activeVm.id ? { ...v, ...patch } : v)));
  };

  const handlePowerOn = () => {
    if (activeVm.powerState === "running" || activeVm.powerState === "booting") return;
    if (activeVm.powerState === "suspended") {
      updateActiveVm({ powerState: "running" });
      pushNotification("VMware VM Resumed", `Resumed ${activeVm.name} from suspended checkpoint.`);
      return;
    }
    updateActiveVm({ powerState: "booting" });
    setShellLines((prev) => [
      ...prev,
      `[POST] Powering on ${activeVm.name} (${activeVm.firmware.toUpperCase()} · ${activeVm.vcpus} vCPU · ${activeVm.memoryMb} MB)`,
      `[ISO] Mounting ${activeVm.isoFile}...`,
    ]);
    if (bootTimerRef.current !== null) window.clearTimeout(bootTimerRef.current);
    bootTimerRef.current = window.setTimeout(() => {
      setVms((prev) =>
        prev.map((v) => (v.id === activeVm.id ? { ...v, powerState: "running" } : v))
      );
      setShellLines((prev) => [
        ...prev,
        `[OK] systemd-detect-virt: vmware — vmtoolsd.service active`,
        `[OK] ${activeVm.name} guest session ready (${activeVm.resolution})`,
      ]);
    }, 850);
  };

  const handleSuspend = () => {
    if (activeVm.powerState !== "running") return;
    updateActiveVm({ powerState: "suspended" });
    pushNotification("VMware VM Suspended", `Saved virtual memory state for ${activeVm.name}.`);
  };

  const handlePowerOff = () => {
    if (bootTimerRef.current !== null) window.clearTimeout(bootTimerRef.current);
    updateActiveVm({ powerState: "off" });
  };

  const handleReboot = () => {
    if (bootTimerRef.current !== null) window.clearTimeout(bootTimerRef.current);
    updateActiveVm({ powerState: "booting" });
    bootTimerRef.current = window.setTimeout(() => {
      setVms((prev) =>
        prev.map((v) => (v.id === activeVm.id ? { ...v, powerState: "running" } : v))
      );
    }, 750);
  };

  const vmxContent = useMemo(() => generateCustomVmx(activeVm), [activeVm]);

  const handleDownloadVmx = () => {
    const slug = activeVm.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "booksos-garuda";
    const filename = `${slug}.vmx`;
    const blob = new Blob([vmxContent + "\n"], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    pushNotification("VMware .vmx Exported", `Saved ${filename} (${activeVm.firmware.toUpperCase()} · ${activeVm.vcpus} vCPU · ${activeVm.memoryMb} MB).`);
  };

  const handleDownloadKvmScript = () => {
    const slug = activeVm.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "booksos-vm";
    const isAndroidVm =
      activeVm.id === "vm_bliss_android" ||
      /android|bliss/i.test(activeVm.name) ||
      /android|bliss/i.test(activeVm.isoFile);

    const script = isAndroidVm
      ? buildAndroidKvmLauncherScript({
          androidIsoName: activeVm.isoFile,
          vcpus: activeVm.vcpus,
          memoryMb: activeVm.memoryMb,
          adbPort: 5555,
        })
      : [
          "#!/usr/bin/env bash",
          "set -euo pipefail",
          `# BOOKS OS — VMware-Free QEMU/KVM Launcher (${activeVm.name})`,
          `ISO_PATH="\${1:-./BooksOS-Linux-ISO/out/${sanitizeIsoFilename(activeVm.isoFile)}}"`,
          `exec qemu-system-x86_64 -enable-kvm -m ${activeVm.memoryMb} -smp ${activeVm.vcpus} -cpu host -vga virtio -display gtk,gl=on -bios /usr/share/edk2/x64/OVMF.4m.fd -cdrom "$ISO_PATH"`,
          "",
        ].join("\n");

    const filename = isAndroidVm ? "launch_android_kvm.sh" : `launch-${slug}-kvm.sh`;
    const blob = new Blob([script], { type: "text/x-shellscript" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    pushNotification(
      "VMware-Free KVM Script Exported",
      `Saved ${filename} (${activeVm.vcpus} vCPU · ${activeVm.memoryMb} MB, no VMware required).`
    );
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      pushNotification(`${label} Copied`, `${text.slice(0, 64)}${text.length > 64 ? "..." : ""}`);
    } catch {
      // Ignore clipboard permissions
    }
  };

  const handleCreateVm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newVmName.trim();
    if (!trimmed) return;
    const created: VmwareProfile = {
      id: `vm_${Date.now()}`,
      name: trimmed.slice(0, 64),
      guestOs: "other6xlinux-64",
      isoFile: sanitizeIsoFilename(newVmIso || garudaIsoConfig.isoName),
      vcpus: newVmVcpus,
      memoryMb: newVmRam,
      vramMb: 256,
      firmware: "efi",
      enable3d: true,
      nestedVirt: false,
      networkMode: "nat",
      sharedClipboard: true,
      powerState: "off",
      resolution: "1920x1080",
      notes: "Custom VMware Workstation guest profile.",
    };
    setVms((prev) => [...prev, created]);
    setSelectedVmId(created.id);
    setNewVmName("");
    setShowCreateForm(false);
    pushNotification("Virtual Machine Created", `Added ${created.name} to VMware Workstation library.`);
  };

  const handleDeleteVm = (id: string) => {
    const remaining = vms.filter((v) => v.id !== id);
    if (remaining.length === 0) return;
    setVms(remaining);
    if (selectedVmId === id) {
      setSelectedVmId(remaining[0].id);
    }
  };

  const handleAttachLocalIso = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const slice = file.slice(0, Math.min(file.size, 8 * 1024 * 1024));
    const buf = await slice.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buf);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    setAttachedIsoInfo({
      name: file.name,
      sizeMb: (file.size / (1024 * 1024)).toFixed(1),
      sha256: hex,
    });
    updateActiveVm({ isoFile: sanitizeIsoFilename(file.name) });
    pushNotification("ISO Mounted to Virtual Drive", `${file.name} attached to sata0:1.`);
  };

  const handleRunShell = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = shellInput.trim();
    if (!cmd) return;
    const output = buildGuestShellOutput(cmd, activeVm);
    setShellLines((prev) => [...prev, `booksuser@booksos-vm:~$ ${cmd}`, ...output]);
    setShellInput("");
  };

  const powerLabel =
    activeVm.powerState === "running"
      ? "Running"
      : activeVm.powerState === "booting"
      ? "UEFI Booting"
      : activeVm.powerState === "suspended"
      ? "Suspended"
      : "Powered Off";

  return (
    <div className="h-full flex flex-col md:flex-row min-h-[540px]">
      {/* Left Sidebar: VMware Library Inventory */}
      <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-slate-700/50 bg-slate-950/60 p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-slate-200">VM Library</h3>
            <p className="text-[11px] text-slate-400 font-mono tabular-nums">
              {vms.length} virtual machines
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New VM</span>
          </button>
        </div>

        {showCreateForm && (
          <form onSubmit={handleCreateVm} className="p-3 rounded-xl bg-slate-900/90 border border-slate-700/60 space-y-2.5 text-xs">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">VM Name</label>
              <input
                type="text"
                required
                value={newVmName}
                onChange={(e) => setNewVmName(e.target.value)}
                placeholder="e.g. Garuda Steam Test"
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">ISO Image</label>
              <input
                type="text"
                value={newVmIso}
                onChange={(e) => setNewVmIso(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-cyan-200"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">vCPUs</label>
                <select
                  value={newVmVcpus}
                  onChange={(e) => setNewVmVcpus(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                >
                  <option value={2}>2 vCPU</option>
                  <option value={4}>4 vCPU</option>
                  <option value={8}>8 vCPU</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">RAM</label>
                <select
                  value={newVmRam}
                  onChange={(e) => setNewVmRam(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                >
                  <option value={4096}>4 GB</option>
                  <option value={8192}>8 GB</option>
                  <option value={16384}>16 GB</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs"
              >
                Create VM
              </button>
            </div>
          </form>
        )}

        <div className="space-y-1.5">
          {vms.map((vm) => {
            const selected = vm.id === activeVm.id;
            return (
              <div
                key={vm.id}
                className={`rounded-xl border transition-colors ${
                  selected
                    ? "bg-blue-600/20 border-blue-400/50"
                    : "bg-slate-900/50 border-slate-800 hover:border-slate-700"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedVmId(vm.id)}
                  className="w-full text-left p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white truncate">{vm.name}</span>
                    {!vm.isDefault && (
                      <span
                        role="button"
                        tabIndex={0}
                        aria-label={`Delete ${vm.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteVm(vm.id);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.stopPropagation();
                            handleDeleteVm(vm.id);
                          }
                        }}
                        className="text-slate-500 hover:text-rose-300 p-0.5"
                      >
                        <Trash2 className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-400 truncate">
                    {vm.powerState === "running"
                      ? "Running"
                      : vm.powerState === "booting"
                      ? "Booting"
                      : vm.powerState === "suspended"
                      ? "Suspended"
                      : "Powered Off"}{" "}
                    · {vm.vcpus}c · {Math.round(vm.memoryMb / 1024)} GB
                  </div>
                </button>
              </div>
            );
          })}
        </div>

        <div className="pt-3 border-t border-slate-800 space-y-1.5 text-[11px] text-slate-400">
          <div className="font-semibold text-slate-300">Host Hypervisor Note</div>
          <p className="leading-relaxed">
            This window provides a simulated guest console plus genuine <span className="font-mono text-cyan-300">.vmx</span> export for VMware Workstation, Fusion, and ESXi.
          </p>
        </div>
      </aside>

      {/* Main VM Workspace */}
      <div className="flex-1 min-w-0 p-4 md:p-5 space-y-4 overflow-y-auto">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-400/15 pb-3.5">
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-white truncate">{activeVm.name}</h3>
            <p className="text-xs text-slate-400 font-mono tabular-nums truncate">
              {powerLabel} · {activeVm.firmware.toUpperCase()} · {activeVm.vcpus} vCPU · {activeVm.memoryMb} MB RAM · {activeVm.isoFile}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeVm.powerState === "running" ? (
              <>
                <button
                  type="button"
                  onClick={handleSuspend}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600/25 hover:bg-amber-600/40 border border-amber-500/35 text-xs font-medium text-amber-200 whitespace-nowrap shrink-0"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>Suspend</span>
                </button>
                <button
                  type="button"
                  onClick={handleReboot}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart</span>
                </button>
                <button
                  type="button"
                  onClick={handlePowerOff}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/35 text-xs font-medium text-rose-200 whitespace-nowrap shrink-0"
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>Shut Down</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handlePowerOn}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{activeVm.powerState === "suspended" ? "Resume VM" : "Power On"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadVmx}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export .vmx</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadKvmScript}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              title="Export a free open-source QEMU/KVM launcher script requiring zero VMware"
            >
              <Download className="w-3.5 h-3.5" />
              <span>VMware-Free KVM (.sh)</span>
            </button>

            <button
              type="button"
              onClick={() => openModule("mobile")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-emerald-300 whitespace-nowrap shrink-0"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Android Deploy Kit</span>
            </button>

            <button
              type="button"
              onClick={() => openModule("installer")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-cyan-300 whitespace-nowrap shrink-0"
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span>ISO Studio</span>
            </button>
          </div>
        </div>

        {/* Segmented Sub-Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-700/50">
            {(
              [
                ["console", "Console Display"],
                ["terminal", "Boot Log & Guest Shell"],
                ["hardware", "Hardware & .vmx"],
                ["tools", "Open VM Tools"],
              ] as const
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setViewTab(tabId)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  viewTab === tabId ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/60 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0">
            <Upload className="w-3.5 h-3.5 text-cyan-300" />
            <span>Attach Local ISO</span>
            <input type="file" accept=".iso,.img" onChange={handleAttachLocalIso} className="hidden" />
          </label>
        </div>

        {attachedIsoInfo && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs flex flex-wrap items-center justify-between gap-2">
            <span className="text-emerald-200 font-medium flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Mounted {attachedIsoInfo.name} ({attachedIsoInfo.sizeMb} MB)
            </span>
            <span className="font-mono text-[11px] text-slate-300 break-all">
              Header SHA-256: {attachedIsoInfo.sha256.slice(0, 32)}...
            </span>
          </div>
        )}

        {viewTab === "console" && (
          <div className="space-y-4">
            {/* Virtual Display Bezel */}
            <div className="rounded-2xl border border-slate-700/70 bg-[#040812] overflow-hidden shadow-2xl">
              <div className="px-4 py-2 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                <span>
                  Simulated VM Display · {activeVm.enable3d ? "SVGA 3D" : "SVGA 2D"} ·{" "}
                  <span className="tabular-nums">{activeVm.resolution}</span>
                </span>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Guest display resolution"
                    value={activeVm.resolution}
                    onChange={(e) => updateActiveVm({ resolution: e.target.value })}
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-[11px] text-cyan-200"
                  >
                    <option value="1280x720">1280x720</option>
                    <option value="1920x1080">1920x1080</option>
                    <option value="2560x1440">2560x1440</option>
                    <option value="3840x2160">3840x2160</option>
                  </select>
                </div>
              </div>

              <div className="aspect-video w-full p-6 flex flex-col justify-between bg-gradient-to-br from-[#060c1b] via-[#09152c] to-[#050811]">
                {activeVm.powerState === "off" && (
                  <div className="my-auto max-w-lg mx-auto text-center space-y-4">
                    <MonitorPlay className="w-12 h-12 text-blue-400 mx-auto" />
                    <div className="space-y-1.5">
                      <h4 className="text-base font-bold text-white">{activeVm.name}</h4>
                      <p className="text-xs text-slate-300 leading-relaxed">{activeVm.notes}</p>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-400">
                      {activeVm.firmware.toUpperCase()} · {activeVm.vcpus} vCPU · {activeVm.memoryMb} MB · {activeVm.vramMb} MB VRAM · {activeVm.networkMode.toUpperCase()}
                    </div>
                    <button
                      type="button"
                      onClick={handlePowerOn}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
                    >
                      <Play className="w-4 h-4" />
                      <span>Power On This Virtual Machine</span>
                    </button>
                  </div>
                )}

                {activeVm.powerState === "booting" && (
                  <div className="my-auto max-w-xl mx-auto w-full font-mono text-xs text-cyan-200 space-y-1.5 bg-black/50 border border-slate-800 rounded-xl p-4">
                    <div>VMware EFI Virtual Firmware v21</div>
                    <div>Probing SATA0:1 ({activeVm.isoFile}) ... OK</div>
                    <div>systemd-detect-virt: vmware</div>
                    <div>Starting vmtoolsd.service &amp; vmware-vmblock-fuse.service ...</div>
                    <div>Applying Midnight Blue KDE Plasma + BOOKS Engine ({enginePolicy.gamingPercent}/{enginePolicy.miningPercent}) ...</div>
                  </div>
                )}

                {activeVm.powerState === "suspended" && (
                  <div className="my-auto max-w-md mx-auto text-center space-y-3">
                    <Pause className="w-10 h-10 text-amber-400 mx-auto" />
                    <h4 className="text-base font-bold text-white">Virtual Machine Suspended</h4>
                    <p className="text-xs text-slate-300">
                      Guest RAM ({activeVm.memoryMb} MB) and display state are preserved cleanly.
                    </p>
                    <button
                      type="button"
                      onClick={handlePowerOn}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                    >
                      <Play className="w-4 h-4" />
                      <span>Resume Virtual Machine</span>
                    </button>
                  </div>
                )}

                {activeVm.powerState === "running" && (
                  <div className="h-full flex flex-col justify-between gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                      <span className="font-semibold text-white">
                        {activeVm.name} — Live Guest Preview
                      </span>
                      <span className="font-mono text-emerald-300">
                        vmtoolsd: Connected · Copy/Paste: {activeVm.sharedClipboard ? "Bidirectional" : "Disabled"}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-auto">
                      <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-700/60 space-y-1">
                        <div className="text-xs font-semibold text-white">Hypervisor Integration</div>
                        <div className="text-[11px] font-mono text-cyan-300">systemd-detect-virt = vmware</div>
                        <p className="text-[11px] text-slate-400">
                          `vmtoolsd.service` and `vmware-vmblock-fuse.service` active on Garuda `linux-zen`.
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-700/60 space-y-1">
                        <div className="text-xs font-semibold text-white">Graphics &amp; Engine Split</div>
                        <div className="text-[11px] font-mono tabular-nums text-blue-300">
                          {activeVm.enable3d ? `SVGA3D (${activeVm.vramMb} MB)` : "SVGA 2D"} · {enginePolicy.gamingPercent}/{enginePolicy.miningPercent}
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Host Gaming Arbiter ready; MangoHud &amp; GameMode active inside guest profile.
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-700/60 space-y-1.5">
                        <div className="text-xs font-semibold text-white">Guest Shared Clipboard</div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={clipboardBuffer}
                            onChange={(e) => setClipboardBuffer(e.target.value)}
                            aria-label="Guest shared clipboard buffer"
                            className="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] font-mono text-cyan-200"
                          />
                          <button
                            type="button"
                            onClick={() => void handleCopyText(clipboardBuffer, "Guest Clipboard")}
                            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 shrink-0"
                            title="Copy guest clipboard text"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 border-t border-slate-800/80 pt-2.5">
                      <span>ISO: {activeVm.isoFile}</span>
                      <button
                        type="button"
                        onClick={() => setViewTab("terminal")}
                        className="text-cyan-300 hover:text-cyan-200 hover:underline font-medium"
                      >
                        Open Guest Shell &amp; Boot Log
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {viewTab === "terminal" && (
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Terminal className="w-4 h-4 text-cyan-400" />
                <span>Guest Console &amp; Boot Verification Log</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  "systemd-detect-virt",
                  "systemctl status vmtoolsd",
                  "glxinfo -B",
                  "lsblk -f",
                ].map((quickCmd) => (
                  <button
                    key={quickCmd}
                    type="button"
                    onClick={() => {
                      const out = buildGuestShellOutput(quickCmd, activeVm);
                      setShellLines((prev) => [...prev, `booksuser@booksos-vm:~$ ${quickCmd}`, ...out]);
                    }}
                    className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700/60 text-[11px] font-mono text-cyan-300 whitespace-nowrap"
                  >
                    {quickCmd}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-64 overflow-y-auto rounded-xl bg-black/70 border border-slate-800 p-3 font-mono text-xs text-slate-200 space-y-1">
              {shellLines.map((line, i) => (
                <div key={i} className={line.startsWith("booksuser@") ? "text-cyan-300" : ""}>
                  {line}
                </div>
              ))}
            </div>

            <form onSubmit={handleRunShell} className="flex items-center gap-2">
              <input
                type="text"
                value={shellInput}
                onChange={(e) => setShellInput(e.target.value)}
                placeholder="Enter guest command (e.g. uname -a or cat /etc/booksos/booksos-desktop.conf)"
                className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder:text-slate-500"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              >
                Run Command
              </button>
            </form>
          </div>
        )}

        {viewTab === "hardware" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-900/65 border border-slate-700/50 space-y-4 text-xs">
              <div className="flex items-center gap-2 font-semibold text-white">
                <Cpu className="w-4 h-4 text-blue-400" />
                <span>Virtual Hardware Profile</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Processors (vCPUs)</label>
                  <select
                    value={activeVm.vcpus}
                    onChange={(e) => updateActiveVm({ vcpus: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white tabular-nums"
                  >
                    <option value={2}>2 vCPUs</option>
                    <option value={4}>4 vCPUs</option>
                    <option value={8}>8 vCPUs</option>
                    <option value={16}>16 vCPUs</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Memory (RAM)</label>
                  <select
                    value={activeVm.memoryMb}
                    onChange={(e) => updateActiveVm({ memoryMb: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white tabular-nums"
                  >
                    <option value={4096}>4,096 MB (4 GB)</option>
                    <option value={8192}>8,192 MB (8 GB)</option>
                    <option value={16384}>16,384 MB (16 GB)</option>
                    <option value={32768}>32,768 MB (32 GB)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Graphics VRAM</label>
                  <select
                    value={activeVm.vramMb}
                    onChange={(e) => updateActiveVm({ vramMb: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white tabular-nums"
                  >
                    <option value={128}>128 MB</option>
                    <option value={256}>256 MB</option>
                    <option value={512}>512 MB</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Network Adapter (vmxnet3)</label>
                  <select
                    value={activeVm.networkMode}
                    onChange={(e) => updateActiveVm({ networkMode: e.target.value as VmNetworkMode })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                  >
                    <option value="nat">NAT (Shared Host IP)</option>
                    <option value="bridged">Bridged (Direct LAN)</option>
                    <option value="hostonly">Host-Only</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-800">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-200">UEFI Boot Firmware (`firmware = "efi"`)</span>
                  <input
                    type="checkbox"
                    checked={activeVm.firmware === "efi"}
                    onChange={(e) => updateActiveVm({ firmware: e.target.checked ? "efi" : "bios" })}
                    className="accent-blue-500 w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-200">Accelerate 3D Graphics (`mks.enable3d`)</span>
                  <input
                    type="checkbox"
                    checked={activeVm.enable3d}
                    onChange={(e) => updateActiveVm({ enable3d: e.target.checked })}
                    className="accent-blue-500 w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-200">Nested VT-x / AMD-V (`vhv.enable`)</span>
                  <input
                    type="checkbox"
                    checked={activeVm.nestedVirt}
                    onChange={(e) => updateActiveVm({ nestedVirt: e.target.checked })}
                    className="accent-blue-500 w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-200">Shared Guest/Host Clipboard</span>
                  <input
                    type="checkbox"
                    checked={activeVm.sharedClipboard}
                    onChange={(e) => updateActiveVm({ sharedClipboard: e.target.checked })}
                    className="accent-blue-500 w-4 h-4"
                  />
                </label>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/65 border border-slate-700/50 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Network className="w-4 h-4 text-cyan-400" />
                  <span>Live Generated .vmx Definition</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyText(vmxContent, ".vmx Config")}
                    className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-cyan-200"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadVmx}
                    className="inline-flex items-center gap-1 text-[11px] text-emerald-300 hover:text-emerald-200"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download</span>
                  </button>
                </div>
              </div>
              <pre className="h-72 overflow-y-auto rounded-xl bg-slate-950 border border-slate-800 p-3 text-[11px] font-mono text-cyan-200 leading-relaxed">
                {vmxContent}
              </pre>
            </div>
          </div>
        )}

        {viewTab === "tools" && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-slate-900/65 border border-slate-700/50 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-white">Garuda / Arch Linux Open VM Tools Integration</h4>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                  <a
                    href="https://www.vmware.com/products/desktop-hypervisor/workstation-and-fusion"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 hover:underline whitespace-nowrap"
                  >
                    <span>VMware Workstation / Fusion</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                  <a
                    href="https://github.com/vmware/open-vm-tools"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 hover:underline whitespace-nowrap"
                  >
                    <span>open-vm-tools</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                  <a
                    href="https://wiki.archlinux.org/title/VMware/Install_Arch_Linux_as_a_guest"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 hover:underline whitespace-nowrap"
                  >
                    <span>Arch Wiki: VMware Guest</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {[
                  {
                    title: "1. Install Guest Drivers & Open VM Tools",
                    cmd: "sudo pacman -S open-vm-tools xf86-video-vmware xf86-input-vmmouse gtkmm3",
                    note: "Included automatically in BooksOS-Linux-ISO/packages.x86_64 and vmware_guest bundle.",
                  },
                  {
                    title: "2. Enable VMware Services",
                    cmd: "sudo systemctl enable --now vmtoolsd.service vmware-vmblock-fuse.service",
                    note: "Auto-enabled at boot when booksos-rewire.sh detects systemd-detect-virt = vmware.",
                  },
                  {
                    title: "3. Mount VMware Shared Folders (HGFS)",
                    cmd: "sudo mkdir -p /mnt/hgfs && sudo vmhgfs-fuse .host:/ /mnt/hgfs -o allow_other",
                    note: "Bridges host directories directly into Garuda Plasma / Dolphin file manager.",
                  },
                  {
                    title: "4. Verify Guest Kernel & Clipboard Sync",
                    cmd: "systemd-detect-virt && systemctl is-active vmtoolsd.service",
                    note: "Should print `vmware` followed by `active`.",
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">{item.title}</span>
                      <button
                        type="button"
                        onClick={() => void handleCopyText(item.cmd, "VMware Command")}
                        className="inline-flex items-center gap-1 text-[10px] text-cyan-300 hover:text-cyan-200 shrink-0"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </button>
                    </div>
                    <div className="font-mono text-[11px] text-cyan-200 bg-slate-900 rounded px-2.5 py-1.5 break-all">
                      {item.cmd}
                    </div>
                    <p className="text-[11px] text-slate-400">{item.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
