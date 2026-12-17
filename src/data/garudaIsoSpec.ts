import {
  isValidIsoMountPath,
  isValidSystemdUnit,
  PROTECTED_CORE_MODULE_IDS,
  sanitizeIsoFilename,
  sanitizePackageList,
} from "../lib/validation.ts";
import type { ModuleId } from "../types/booksos.ts";

export interface GarudaAppRewiring {
  moduleId: ModuleId;
  moduleName: string;
  isoLayer: "Core Runtime" | "Gaming & Compute" | "Workspace & Media" | "System & Recovery";
  systemdUnit: string;
  packages: string[];
  rewiredBehavior: string;
  isoMountPath: string;
  instructions: string;
}

export interface GarudaPackageBundle {
  id: string;
  label: string;
  description: string;
  packages: string[];
  required?: boolean;
}

export interface GarudaIsoAdminConfig {
  isoName: string;
  baseKernel: string;
  rewireCommand: string;
  buildInstructions: string;
  selectedBundles: string[];
  enabledModules: ModuleId[];
  updatedAt?: string;
}

export interface GarudaModuleOverride {
  moduleId: ModuleId;
  enabled: boolean;
  systemdUnit: string;
  packagesText: string;
  rewiredBehavior: string;
  instructions: string;
  isoMountPath: string;
}

export interface GarudaIsoRevision {
  id: string;
  label: string;
  summary: string;
  configSnapshot: GarudaIsoAdminConfig;
  overridesSnapshot: Record<string, GarudaModuleOverride>;
  updatedByUid: string;
  createdAt: string;
}

export interface AdminDelegateRecord {
  uid: string;
  role: "admin";
  label?: string;
  createdAt: string;
}

export const DEFAULT_GARUDA_BUILD_INSTRUCTIONS = [
  "# BOOKS OS — Garuda Linux ISO Build, VirtualBox & Rewiring Instructions",
  "1. Prepare a 64-bit Arch or Garuda Linux host with archiso, squashfs-tools, and dosfstools installed.",
  "2. Optional: Export `booksos-garuda-iso-profile.json` from OS Installer to pass your Admin app/instruction overrides directly into the ISO.",
  "3. Run `sudo ./BooksOS-Linux-ISO/build_iso.sh [path/to/booksos-garuda-iso-profile.json]` to assemble the squashfs root and generate `out/booksos-garuda-gaming-1.0-x86_64.iso` + `SHA256SUMS.txt`.",
  "4. Test in VirtualBox with `./BooksOS-Linux-ISO/virtualbox/setup_vbox_vm.sh` (UEFI, VMSVGA 3D, Guest Additions auto-enabled) or QEMU KVM before flashing to USB-C OTG media.",
  "5. Verify the SHA-256 digest in BOOKS Mobile, then boot in UEFI mode and complete the 10-step Calamares Btrfs (@, @home, @snapshots) installer (`booksos-rewire.sh --apply`).",
].join("\n");

export const GARUDA_PACKAGE_BUNDLES: GarudaPackageBundle[] = [
  {
    id: "core_zen",
    label: "Garuda / Arch Base + linux-zen + Btrfs",
    description: "linux-zen low-latency kernel, btrfs-progs, Snapper, grub-btrfs, and Calamares UEFI installer.",
    packages: ["base", "linux-zen", "linux-zen-headers", "btrfs-progs", "snapper", "grub-btrfs", "calamares"],
    required: true,
  },
  {
    id: "plasma_midnight",
    label: "Midnight Blue KDE Plasma + Left Taskbar",
    description: "Hybrid Windows 7/11 Plasma shell, SDDM login, Dolphin file bridge, and Chromium PWA kiosk host.",
    packages: ["xorg", "wayland", "plasma-meta", "sddm", "konsole", "dolphin", "kate", "chromium"],
    required: true,
  },
  {
    id: "gaming_stack",
    label: "Gaming & Emulation Stack",
    description: "Steam, RetroArch, GameMode, MangoHud frame-time overlay, Gamescope compositor, and PipeWire audio.",
    packages: ["steam", "gamemode", "lib32-gamemode", "mangohud", "gamescope", "retroarch", "pipewire"],
  },
  {
    id: "emulators_suite",
    label: "Console & Classic Mac Emulators (Dolphin, PCSX2, RPCS3, GBA, C64/Mac)",
    description: "Dolphin (GC/Wii), PCSX2 (PS2), RPCS3 (PS3), NanoBoyAdvance (GBA), Denise (C64/Amiga), SheepShaver, and Mini vMac hooks.",
    packages: ["dolphin-emu", "pcsx2", "libretro-core-info", "sdl2", "qt6-base"],
  },
  {
    id: "android_containers",
    label: "Android Runtime & Virtualization Tooling (Waydroid / QEMU)",
    description: "Containerized Android apps on Garuda Wayland (Waydroid) plus QEMU/KVM virtualization for Android-x86 / Bliss OS.",
    packages: ["waydroid", "lxc", "python-gbinder", "qemu-full"],
  },
  {
    id: "play_compute",
    label: "Garuda Play-Compute & Idle Daemon",
    description: "Python idle-compute worker daemon yielding immediately on emulator/game PID detection.",
    packages: ["python", "nodejs", "npm", "usbutils"],
  },
  {
    id: "security_net",
    label: "Firewall, Network & Android ADB Bridge",
    description: "UFW stateful firewall, NetworkManager, BlueZ Bluetooth, and Android USB-C OTG / ADB tooling.",
    packages: ["ufw", "networkmanager", "bluez", "bluez-utils", "android-tools"],
  },
  {
    id: "garuda_comfort",
    label: "Garuda Comfort Pack (Apps, Phone Sync, ZRAM & Snapshot UI)",
    description:
      "Flatpak/Discover GUI apps, KDE Connect phone sync, Avahi .local discovery, ZRAM + ananicy-cpp smoothness, fonts/emoji, archives, media, printing, and power slider.",
    packages: [
      "flatpak",
      "discover",
      "packagekit-qt6",
      "kdeconnect",
      "avahi",
      "nss-mdns",
      "ark",
      "gwenview",
      "okular",
      "vlc",
      "spectacle",
      "noto-fonts",
      "noto-fonts-emoji",
      "ttf-jetbrains-mono-nerd",
      "papirus-icon-theme",
      "kvantum",
      "zram-generator",
      "ananicy-cpp",
      "power-profiles-daemon",
      "reflector",
      "cups",
      "system-config-printer",
    ],
  },
  {
    id: "gpu_controllers",
    label: "Plug-and-Play GPUs, 32-bit Vulkan & Controllers",
    description:
      "Mesa & 32-bit Vulkan ICD loaders for Steam/Proton, Lutris launcher, and game-devices-udev controller rules.",
    packages: [
      "mesa",
      "lib32-mesa",
      "vulkan-radeon",
      "vulkan-intel",
      "vulkan-icd-loader",
      "lib32-vulkan-icd-loader",
      "lutris",
      "game-devices-udev",
    ],
  },
  {
    id: "linux_devtools",
    label: "Full Linux Dev, Containers & CLI Suite",
    description:
      "Podman + Distrobox rootless containers, OpenSSH, tmux, Neovim, btop, fastfetch, WireGuard, base-devel & CLI utilities.",
    packages: [
      "base-devel",
      "podman",
      "distrobox",
      "openssh",
      "tmux",
      "neovim",
      "htop",
      "btop",
      "fastfetch",
      "curl",
      "wget",
      "unzip",
      "p7zip",
      "rsync",
      "wireguard-tools",
      "man-db",
    ],
  },
  {
    id: "vbox_guest",
    label: "VirtualBox Guest & VM Integration",
    description: "VirtualBox Guest Additions (shared clipboard, VMSVGA auto-resize, shared folders) and QEMU guest agent.",
    packages: ["virtualbox-guest-utils", "xf86-video-vmware", "qemu-guest-agent"],
  },
  {
    id: "vmware_guest",
    label: "VMware Workstation / Fusion / ESXi (Open VM Tools)",
    description: "Full open-vm-tools guest daemon (vmtoolsd, vmblock-fuse drag/drop, SVGA 3D, and mouse sync) for VMware hypervisors.",
    packages: ["open-vm-tools", "xf86-video-vmware", "xf86-input-vmmouse", "gtkmm3"],
  },
];

export const GARUDA_APP_REWIRING: GarudaAppRewiring[] = [
  {
    moduleId: "engine",
    moduleName: "BOOKS Engine",
    isoLayer: "Core Runtime",
    systemdUnit: "booksos-engine.service",
    packages: ["gamemode", "cpupower", "lm_sensors"],
    rewiredBehavior: "Drives cgroup CPU slice split (Gaming vs Compute) and thermal floor enforcement.",
    isoMountPath: "/usr/local/bin/booksos-rewire.sh",
    instructions: "Use CPUWeight and lm-sensors thermal floor limits to enforce user Gaming vs Compute slice ratios.",
  },
  {
    moduleId: "assistant",
    moduleName: "BooksOS AI",
    isoLayer: "Core Runtime",
    systemdUnit: "booksos-shell.service",
    packages: ["nodejs", "chromium"],
    rewiredBehavior: "Runs local Express Gemini proxy (:3000) with confirmation-gated OS tool calls.",
    isoMountPath: "/opt/booksos/server.ts",
    instructions: "Inject GEMINI_API_KEY via systemd EnvironmentFile; never ship secrets inside squashfs.",
  },
  {
    moduleId: "gaming",
    moduleName: "Gaming Center",
    isoLayer: "Gaming & Compute",
    systemdUnit: "gamemoded.service",
    packages: ["steam", "retroarch", "mangohud", "gamescope"],
    rewiredBehavior: "Launches native Steam/Proton games, RetroArch cores, and MangoHud telemetry.",
    isoMountPath: "/etc/xdg/MangoHud/MangoHud.conf",
    instructions: "Enable [multilib] in pacman.conf for Steam and lib32-gamemode; verify Vulkan ICD before launch.",
  },
  {
    moduleId: "mining",
    moduleName: "Compute & Mining",
    isoLayer: "Gaming & Compute",
    systemdUnit: "garuda-play-compute.service",
    packages: ["python"],
    rewiredBehavior: "Runs Nice=15 / CPUWeight=20 idle compute worker; pauses on active emulator PID.",
    isoMountPath: "/etc/systemd/user/garuda-play-compute.service",
    instructions: "Always run behind active-game PID arbitration so gaming frame-times take strict priority.",
  },
  {
    moduleId: "library",
    moduleName: "BooksOS Library",
    isoLayer: "Workspace & Media",
    systemdUnit: "booksos-shell.service",
    packages: ["chromium", "okular"],
    rewiredBehavior: "Mounts ~/Books Btrfs subvolume with offline IndexedDB cache and Gemini study tools.",
    isoMountPath: "/home/booksuser/Books",
    instructions: "Store EPUB/PDF assets in ~/Books with Btrfs zstd compression and offline service worker cache.",
  },
  {
    moduleId: "productivity",
    moduleName: "Workspace",
    isoLayer: "Workspace & Media",
    systemdUnit: "booksos-shell.service",
    packages: ["kate", "chromium"],
    rewiredBehavior: "Syncs Notes & Tasks to Cloud Firestore and local Markdown files under ~/Documents.",
    isoMountPath: "/home/booksuser/Documents",
    instructions: "Keep Notes and Tasks synced to Cloud Firestore with local Markdown backup.",
  },
  {
    moduleId: "files",
    moduleName: "Files & Storage",
    isoLayer: "System & Recovery",
    systemdUnit: "udisks2.service",
    packages: ["dolphin", "btrfs-progs"],
    rewiredBehavior: "Inspects Btrfs subvolumes, computes local SHA-256 digests, and opens Dolphin.",
    isoMountPath: "/etc/fstab",
    instructions: "Use lsblk and btrfs subvolume list to inspect mounted partitions and local file hashes.",
  },
  {
    moduleId: "connectivity",
    moduleName: "Connectivity",
    isoLayer: "System & Recovery",
    systemdUnit: "NetworkManager.service",
    packages: ["networkmanager", "bluez", "usbutils"],
    rewiredBehavior: "Bridges Wi-Fi, Bluetooth, evdev Gamepads, and USB-C OTG hardware probing.",
    isoMountPath: "/etc/NetworkManager/NetworkManager.conf",
    instructions: "Enable NetworkManager and bluetooth.service; inspect USB controllers via lsusb.",
  },
  {
    moduleId: "mobile",
    moduleName: "BOOKS Mobile",
    isoLayer: "System & Recovery",
    systemdUnit: "adb.service",
    packages: ["android-tools", "dosfstools"],
    rewiredBehavior: "Stages booksos-garuda-gaming-x86_64.iso for Android USB-C OTG / EtchDroid & ADB.",
    isoMountPath: "/BooksOS-Android-App",
    instructions: "Verify SHA-256 checksum on Android before staging ISO to USB-C flash drive or launching BooksOS PWA.",
  },
  {
    moduleId: "installer",
    moduleName: "OS Installer",
    isoLayer: "System & Recovery",
    systemdUnit: "calamares.service",
    packages: ["calamares", "grub", "efibootmgr"],
    rewiredBehavior: "Executes 10-step Calamares UEFI + Btrfs (@, @home, @snapshots) install + chroot rewire.",
    isoMountPath: "/etc/calamares/settings.conf",
    instructions: "Calamares runs shellprocess@booksos_rewire in target chroot to configure UFW, SDDM, and Snapper.",
  },
  {
    moduleId: "security",
    moduleName: "Security Center",
    isoLayer: "System & Recovery",
    systemdUnit: "ufw.service",
    packages: ["ufw", "pacman"],
    rewiredBehavior: "Enforces default-deny incoming UFW policy, Pacman updates, and Google Auth identity.",
    isoMountPath: "/etc/ufw/ufw.conf",
    instructions: "Enable ufw default deny incoming and restrict systemConfig/garudaIso writes to verified admin.",
  },
  {
    moduleId: "recovery",
    moduleName: "Recovery Manager",
    isoLayer: "System & Recovery",
    systemdUnit: "snapper-timeline.timer",
    packages: ["snapper", "snap-pac", "grub-btrfs"],
    rewiredBehavior: "Takes pre/post Pacman Btrfs snapshots and regenerates GRUB rollback boot entries.",
    isoMountPath: "/etc/snapper/configs/root",
    instructions: "Verify snap-pac and grub-btrfsd.service are enabled so every update gets a bootable rollback.",
  },
  {
    moduleId: "hub",
    moduleName: "BooksOS Hub",
    isoLayer: "Core Runtime",
    systemdUnit: "booksos-shell.service",
    packages: ["pacman"],
    rewiredBehavior: "Coordinates Garuda Linux ISO options, AOSP Cuttlefish phase tracker, and Android companion.",
    isoMountPath: "/etc/booksos/rewire-manifest.json",
    instructions: "Use BooksOS Hub to audit active module wiring, AOSP foundation gates, and Garuda ISO state.",
  },
];

export const DEFAULT_GARUDA_ISO_CONFIG: GarudaIsoAdminConfig = {
  isoName: "booksos-garuda-gaming-1.0-x86_64.iso",
  baseKernel: "linux-zen",
  rewireCommand: "sudo ./BooksOS-Linux-ISO/build_iso.sh",
  buildInstructions: DEFAULT_GARUDA_BUILD_INSTRUCTIONS,
  selectedBundles: [
    "core_zen",
    "plasma_midnight",
    "gaming_stack",
    "play_compute",
    "security_net",
    "garuda_comfort",
    "gpu_controllers",
    "linux_devtools",
    "vbox_guest",
  ],
  enabledModules: GARUDA_APP_REWIRING.map((item) => item.moduleId),
};

export function buildIsoConfigExport(
  config: GarudaIsoAdminConfig,
  overrides: Record<string, GarudaModuleOverride>,
  targetDisk: string,
  username: string,
  hostname: string
) {
  const effectiveModules = GARUDA_APP_REWIRING.map((base) => {
    const ov = overrides[base.moduleId];
    const enabled = PROTECTED_CORE_MODULE_IDS.includes(base.moduleId)
      ? true
      : ov
      ? ov.enabled
      : config.enabledModules.includes(base.moduleId);
    const systemdUnit =
      ov?.systemdUnit && isValidSystemdUnit(ov.systemdUnit) ? ov.systemdUnit.trim() : base.systemdUnit;
    const isoMountPath =
      ov?.isoMountPath && isValidIsoMountPath(ov.isoMountPath) ? ov.isoMountPath.trim() : base.isoMountPath;
    const packages = ov?.packagesText
      ? sanitizePackageList(ov.packagesText).valid
      : base.packages;

    return {
      moduleId: base.moduleId,
      moduleName: base.moduleName,
      enabled,
      systemdUnit,
      packages,
      rewiredBehavior: ov?.rewiredBehavior || base.rewiredBehavior,
      instructions: ov?.instructions || base.instructions,
      isoMountPath,
    };
  });

  const bundlePackages = GARUDA_PACKAGE_BUNDLES.filter(
    (b) => b.required || config.selectedBundles.includes(b.id)
  ).flatMap((b) => b.packages);

  const overridePackages = effectiveModules
    .filter((m) => m.enabled)
    .flatMap((m) => m.packages);

  return {
    isoName: sanitizeIsoFilename(config.isoName || DEFAULT_GARUDA_ISO_CONFIG.isoName),
    base: `Garuda Linux / Arch Linux (${config.baseKernel})`,
    rewireCommand: config.rewireCommand,
    buildInstructions: config.buildInstructions,
    targetDisk,
    username,
    hostname,
    btrfsSubvolumes: ["@", "@home", "@snapshots", "@var_cache"],
    selectedBundles: config.selectedBundles,
    packages: Array.from(new Set([...bundlePackages, ...overridePackages])),
    rewiredModules: effectiveModules,
    generatedAt: new Date().toISOString(),
  };
}

export function buildVirtualBoxScript(config: GarudaIsoAdminConfig): string {
  const isoFile = sanitizeIsoFilename(config.isoName || DEFAULT_GARUDA_ISO_CONFIG.isoName);
  return [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    "",
    "# BOOKS OS — VirtualBox UEFI VM Provisioner",
    `VM_NAME="\${VM_NAME:-BooksOS-Garuda-VM}"`,
    `ISO_PATH="\${1:-./BooksOS-Linux-ISO/out/${isoFile}}"`,
    `DISK_PATH="\${DISK_PATH:-$HOME/VirtualBox VMs/$VM_NAME/$VM_NAME.vdi}"`,
    "",
    "if [[ ! -f \"$ISO_PATH\" ]]; then",
    "  echo \"ERROR: ISO not found at $ISO_PATH\" >&2",
    "  exit 1",
    "fi",
    "",
    "VBoxManage createvm --name \"$VM_NAME\" --ostype ArchLinux_64 --register",
    "VBoxManage modifyvm \"$VM_NAME\" --firmware efi --cpus 4 --memory 8192 --vram 128 \\",
    "  --graphicscontroller vmsvga --accelerate3d on --clipboard-mode bidirectional \\",
    "  --draganddrop bidirectional --audio-driver pulse --audio-out on --usbehci on --usbxhci on \\",
    "  --nic1 nat --boot1 dvd --boot2 disk",
    "VBoxManage createmedium disk --filename \"$DISK_PATH\" --size 65536 --format VDI",
    "VBoxManage storagectl \"$VM_NAME\" --name \"SATA\" --add sata --controller IntelAhci",
    "VBoxManage storageattach \"$VM_NAME\" --storagectl \"SATA\" --port 0 --device 0 --type hdd --medium \"$DISK_PATH\"",
    "VBoxManage storageattach \"$VM_NAME\" --storagectl \"SATA\" --port 1 --device 0 --type dvddrive --medium \"$ISO_PATH\"",
    "echo \"OK: Launching $VM_NAME with $ISO_PATH...\"",
    "VBoxManage startvm \"$VM_NAME\"",
  ].join("\n");
}

export function buildQemuCommand(config: GarudaIsoAdminConfig): string {
  const isoFile = sanitizeIsoFilename(config.isoName || DEFAULT_GARUDA_ISO_CONFIG.isoName);
  return `qemu-system-x86_64 -enable-kvm -m 8192 -smp 4 -cpu host -vga virtio -display gtk,gl=on -bios /usr/share/edk2/x64/OVMF.4m.fd -cdrom ./BooksOS-Linux-ISO/out/${isoFile}`;
}

export function buildVmwareVmxConfig(config: GarudaIsoAdminConfig): string {
  const isoFile = sanitizeIsoFilename(config.isoName || DEFAULT_GARUDA_ISO_CONFIG.isoName);
  return [
    `.encoding = "UTF-8"`,
    `config.version = "8"`,
    `virtualHW.version = "21"`,
    `displayName = "BOOKS OS — Garuda Linux Gaming"`,
    `guestOS = "other6xlinux-64"`,
    `firmware = "efi"`,
    `numvcpus = "4"`,
    `cpuid.coresPerSocket = "4"`,
    `memsize = "8192"`,
    `mks.enable3d = "TRUE"`,
    `svga.present = "TRUE"`,
    `svga.vramSize = "268435456"`,
    `vhv.enable = "TRUE"`,
    `scsi0.present = "TRUE"`,
    `scsi0.virtualDev = "pvscsi"`,
    `sata0.present = "TRUE"`,
    `sata0:1.present = "TRUE"`,
    `sata0:1.deviceType = "cdrom-image"`,
    `sata0:1.fileName = "./BooksOS-Linux-ISO/out/${isoFile}"`,
    `sata0:1.startConnected = "TRUE"`,
    `ethernet0.present = "TRUE"`,
    `ethernet0.connectionType = "nat"`,
    `ethernet0.virtualDev = "vmxnet3"`,
    `usb_xhci.present = "TRUE"`,
    `sound.present = "TRUE"`,
    `sound.autoDetect = "TRUE"`,
    `isolation.tools.copy.disable = "FALSE"`,
    `isolation.tools.paste.disable = "FALSE"`,
  ].join("\n");
}

export interface GarudaIsoDiffSummary {
  globalChanges: Array<{ field: string; from: string; to: string }>;
  addedBundles: string[];
  removedBundles: string[];
  moduleChanges: Array<{
    moduleId: ModuleId;
    moduleName: string;
    changes: string[];
  }>;
  totalChanges: number;
}

export function computeGarudaIsoDiff(
  config: GarudaIsoAdminConfig,
  overrides: Record<string, GarudaModuleOverride>
): GarudaIsoDiffSummary {
  const globalChanges: GarudaIsoDiffSummary["globalChanges"] = [];
  if (config.isoName !== DEFAULT_GARUDA_ISO_CONFIG.isoName) {
    globalChanges.push({ field: "isoName", from: DEFAULT_GARUDA_ISO_CONFIG.isoName, to: config.isoName });
  }
  if (config.baseKernel !== DEFAULT_GARUDA_ISO_CONFIG.baseKernel) {
    globalChanges.push({ field: "baseKernel", from: DEFAULT_GARUDA_ISO_CONFIG.baseKernel, to: config.baseKernel });
  }
  if (config.rewireCommand !== DEFAULT_GARUDA_ISO_CONFIG.rewireCommand) {
    globalChanges.push({ field: "rewireCommand", from: DEFAULT_GARUDA_ISO_CONFIG.rewireCommand, to: config.rewireCommand });
  }
  if (config.buildInstructions !== DEFAULT_GARUDA_ISO_CONFIG.buildInstructions) {
    globalChanges.push({
      field: "buildInstructions",
      from: `${DEFAULT_GARUDA_ISO_CONFIG.buildInstructions.length} chars`,
      to: `${config.buildInstructions.length} chars (custom)`,
    });
  }

  const baseBundles = new Set(DEFAULT_GARUDA_ISO_CONFIG.selectedBundles);
  const nextBundles = new Set(config.selectedBundles);
  const addedBundles = config.selectedBundles.filter((b) => !baseBundles.has(b));
  const removedBundles = DEFAULT_GARUDA_ISO_CONFIG.selectedBundles.filter((b) => !nextBundles.has(b));

  const moduleChanges: GarudaIsoDiffSummary["moduleChanges"] = [];
  for (const base of GARUDA_APP_REWIRING) {
    const ov = overrides[base.moduleId];
    const effectiveEnabled = ov ? ov.enabled : config.enabledModules.includes(base.moduleId);
    const changes: string[] = [];
    if (!effectiveEnabled) changes.push("Disabled in ISO");
    if (ov) {
      if (ov.systemdUnit !== base.systemdUnit) changes.push(`unit: ${base.systemdUnit} -> ${ov.systemdUnit}`);
      if (ov.isoMountPath !== base.isoMountPath) changes.push(`mount: ${base.isoMountPath} -> ${ov.isoMountPath}`);
      if (ov.packagesText.trim() !== base.packages.join(", ")) changes.push(`packages: ${ov.packagesText || "(none)"}`);
      if (ov.rewiredBehavior !== base.rewiredBehavior) changes.push("behavior modified");
      if (ov.instructions !== base.instructions) changes.push("instructions customized");
    }
    if (changes.length > 0) {
      moduleChanges.push({ moduleId: base.moduleId, moduleName: base.moduleName, changes });
    }
  }

  const totalChanges =
    globalChanges.length + addedBundles.length + removedBundles.length + moduleChanges.length;
  return { globalChanges, addedBundles, removedBundles, moduleChanges, totalChanges };
}

export interface GarudaPreflightCheck {
  id: string;
  label: string;
  severity: "pass" | "warn" | "error";
  detail: string;
}

export function validateGarudaManifestPreflight(
  config: GarudaIsoAdminConfig,
  overrides: Record<string, GarudaModuleOverride>
): { ok: boolean; checks: GarudaPreflightCheck[]; packageCount: number; enabledCount: number } {
  const checks: GarudaPreflightCheck[] = [];

  const isoValid = /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,115}$/.test(config.isoName.trim()) && !config.isoName.includes("..");
  checks.push({
    id: "iso_name",
    label: "ISO Filename & Path Safety",
    severity: isoValid ? "pass" : "error",
    detail: isoValid ? `${config.isoName.trim()} matches safe archiso naming.` : "ISO name contains invalid characters or traversal.",
  });

  const kernelValid = /^[a-z0-9][a-z0-9._-]{1,40}$/.test(config.baseKernel.trim());
  checks.push({
    id: "kernel",
    label: "Kernel Target Validation",
    severity: kernelValid ? "pass" : "error",
    detail: kernelValid ? `Target kernel "${config.baseKernel.trim()}" is valid.` : "Kernel identifier is invalid.",
  });

  const hasCoreBundles =
    config.selectedBundles.includes("core_zen") && config.selectedBundles.includes("plasma_midnight");
  checks.push({
    id: "core_bundles",
    label: "Required Base Bundles (core_zen + plasma_midnight)",
    severity: hasCoreBundles ? "pass" : "warn",
    detail: hasCoreBundles
      ? "Required base kernel and Midnight Blue Plasma bundles are included."
      : "Required base bundles will be auto-enforced during export.",
  });

  const hasVbox = config.selectedBundles.includes("vbox_guest");
  checks.push({
    id: "vbox_guest",
    label: "VirtualBox Guest Additions Readiness",
    severity: hasVbox ? "pass" : "warn",
    detail: hasVbox
      ? "vbox_guest bundle enabled (VMSVGA 3D + shared clipboard + vboxservice)."
      : "vbox_guest disabled — enable if testing ISO inside VirtualBox.",
  });

  const hasComfort = config.selectedBundles.includes("garuda_comfort");
  checks.push({
    id: "garuda_comfort",
    label: "Garuda Desktop Comfort & Phone Sync",
    severity: hasComfort ? "pass" : "warn",
    detail: hasComfort
      ? "garuda_comfort enabled (Flatpak/Discover, KDE Connect, ZRAM, ananicy-cpp, fonts & archives)."
      : "garuda_comfort disabled — enable for plug-and-play apps, phone sync, and ZRAM smoothness.",
  });

  const badUnits: string[] = [];
  const badMounts: string[] = [];
  const rejectedPkgs: string[] = [];
  for (const base of GARUDA_APP_REWIRING) {
    const ov = overrides[base.moduleId];
    if (!ov) continue;
    if (!isValidSystemdUnit(ov.systemdUnit)) badUnits.push(`${base.moduleId}:${ov.systemdUnit}`);
    if (!isValidIsoMountPath(ov.isoMountPath)) badMounts.push(`${base.moduleId}:${ov.isoMountPath}`);
    const { rejected } = sanitizePackageList(ov.packagesText);
    if (rejected.length > 0) rejectedPkgs.push(...rejected);
  }

  checks.push({
    id: "module_units",
    label: "systemd Unit & Mount Path Integrity",
    severity: badUnits.length === 0 && badMounts.length === 0 ? "pass" : "error",
    detail:
      badUnits.length === 0 && badMounts.length === 0
        ? "All 13 module systemd units and ISO mount paths pass strict schema validation."
        : `Invalid entries: ${[...badUnits, ...badMounts].join(", ")}`,
  });

  checks.push({
    id: "pacman_tokens",
    label: "Pacman Package Token Sanitization",
    severity: rejectedPkgs.length === 0 ? "pass" : "error",
    detail:
      rejectedPkgs.length === 0
        ? "All Arch/Garuda package tokens are clean."
        : `Rejected unsafe package tokens: ${rejectedPkgs.join(", ")}`,
  });

  const manifest = buildIsoConfigExport(config, overrides, "/dev/nvme0n1", "booksuser", "booksos-station");
  const enabledCount = manifest.rewiredModules.filter((m) => m.enabled).length;
  const ok = checks.every((c) => c.severity !== "error");

  return {
    ok,
    checks,
    packageCount: manifest.packages.length,
    enabledCount,
  };
}

