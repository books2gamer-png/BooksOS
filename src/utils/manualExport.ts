import {
  buildIsoConfigExport,
  buildQemuCommand,
  DEFAULT_GARUDA_ISO_CONFIG,
  GARUDA_PACKAGE_BUNDLES,
  type GarudaIsoAdminConfig,
  type GarudaIsoRevision,
  type GarudaModuleOverride,
} from "../data/garudaIsoSpec.ts";
import { INITIAL_EMULATORS, MODULE_REGISTRY } from "../data/seedData.ts";
import { getWindowsSoftwareCatalog } from "../data/windowsSoftwareSpec.ts";
import {
  buildPhoneVmwareDeepLink,
  normalizeVmwarePhoneConfig,
  type VmwarePhoneBridgeConfig,
} from "../data/vmwarePhoneSpec.ts";
import { LINUX_SERVICE_CATALOG } from "../data/linuxWorkstationSpec.ts";
import {
  DEFAULT_RELEASE_RECORDS,
  DEV_APP_URL,
  PUBLISHED_APP_URL,
} from "./ecosystemControl.ts";
import type {
  EnginePolicy,
  InterfaceMode,
  ManualChangeEntry,
  ReleaseChannelRecord,
} from "../types/booksos.ts";

export type { ManualChangeEntry };

export interface ManualVmwareSummary {
  vmCount: number;
  activeVmName: string;
  activeVmVcpus: number;
  activeVmMemoryMb: number;
  remoteVncEnabled: boolean;
  remoteVncPort: number;
  phoneBridge: VmwarePhoneBridgeConfig;
}

export interface ManualBuildOptions {
  isoConfig?: GarudaIsoAdminConfig;
  moduleOverrides?: Record<string, GarudaModuleOverride>;
  enginePolicy?: EnginePolicy;
  activeMode?: InterfaceMode;
  activeWorkspace?: 1 | 2 | 3;
  appUrl?: string;
  releaseChannels?: ReleaseChannelRecord[];
  isoRevisions?: GarudaIsoRevision[];
  recentChanges?: ManualChangeEntry[];
  vmwareSummary?: ManualVmwareSummary;
  revisionDigest?: string;
  generatedAt?: string;
}

const DEFAULT_ENGINE_POLICY: EnginePolicy = {
  gamingPercent: 70,
  miningPercent: 30,
  performanceProfile: "balanced",
  thermalLimitC: 82,
  batteryGuardMin: 30,
  computeAuthorized: false,
};

function fnv1a32(input: string, seed = 0x811c9dc5): string {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function computeManualSyncDigest(opts: ManualBuildOptions = {}): string {
  const cfg = opts.isoConfig || DEFAULT_GARUDA_ISO_CONFIG;
  const overrides = opts.moduleOverrides || {};
  const policy = opts.enginePolicy || DEFAULT_ENGINE_POLICY;
  const mode = opts.activeMode || "desktop";
  const workspace = opts.activeWorkspace || 1;
  const releases = (opts.releaseChannels || DEFAULT_RELEASE_RECORDS).map((r) => ({
    id: r.id,
    channel: r.channel,
    version: r.version,
    regressionPassed: r.regressionPassed,
    securityReviewed: r.securityReviewed,
    updatedAt: r.updatedAt,
    releaseNotes: r.releaseNotes,
  }));

  const sortedOverrideKeys = Object.keys(overrides).sort();
  const normalizedOverrides = sortedOverrideKeys.map((k) => overrides[k]);
  const windowsCatalog = getWindowsSoftwareCatalog(cfg.isoName);

  const canonical = JSON.stringify({
    iso: {
      isoName: cfg.isoName,
      baseKernel: cfg.baseKernel,
      rewireCommand: cfg.rewireCommand,
      buildInstructions: cfg.buildInstructions,
      selectedBundles: [...cfg.selectedBundles].sort(),
      enabledModules: [...cfg.enabledModules].sort(),
    },
    overrides: normalizedOverrides,
    policy,
    mode,
    workspace,
    releases,
    isoRevisionsCount: opts.isoRevisions?.length ?? 0,
    latestIsoRevision: opts.isoRevisions?.[0]?.id ?? "",
    vmwareSummary: opts.vmwareSummary || null,
    catalogSignature: {
      modules: MODULE_REGISTRY.length,
      emulators: INITIAL_EMULATORS.length,
      windowsItems: windowsCatalog.length,
      bundles: GARUDA_PACKAGE_BUNDLES.length,
      linuxServices: LINUX_SERVICE_CATALOG.length,
    },
  });

  const h1 = fnv1a32(canonical, 0x811c9dc5);
  const h2 = fnv1a32(canonical.split("").reverse().join(""), 0x9e3779b1);
  return `rev-${h1}${h2.slice(0, 4)}`;
}

export interface ManualSectionSummary {
  id: string;
  heading: string;
  markdown: string;
}

export function splitManualSections(markdown: string): ManualSectionSummary[] {
  const lines = markdown.split("\n");
  const sections: ManualSectionSummary[] = [];
  let currentHeading = "Overview & Live Status";
  let currentLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith("## ")) {
      if (currentLines.length > 0) {
        sections.push({
          id: currentHeading.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          heading: currentHeading,
          markdown: currentLines.join("\n").trim(),
        });
      }
      currentHeading = line.replace(/^##\s+/, "").trim();
      currentLines = [line];
    } else {
      currentLines.push(line);
    }
  }

  if (currentLines.length > 0) {
    sections.push({
      id: currentHeading.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      heading: currentHeading,
      markdown: currentLines.join("\n").trim(),
    });
  }

  return sections;
}

export function buildBooksOsCompleteManual(opts: ManualBuildOptions = {}): string {
  const cfg = opts.isoConfig || DEFAULT_GARUDA_ISO_CONFIG;
  const overrides = opts.moduleOverrides || {};
  const policy: EnginePolicy = opts.enginePolicy || DEFAULT_ENGINE_POLICY;
  const mode = opts.activeMode || "desktop";
  const workspace = opts.activeWorkspace || 1;
  const appUrl =
    opts.appUrl ||
    (typeof window !== "undefined" ? window.location.origin : PUBLISHED_APP_URL);
  const releases = opts.releaseChannels?.length
    ? opts.releaseChannels
    : DEFAULT_RELEASE_RECORDS;
  const isoRevisions = opts.isoRevisions || [];
  const recentChanges = opts.recentChanges || [];
  const vmwareSummary = opts.vmwareSummary;
  const phoneBridge = normalizeVmwarePhoneConfig(
    vmwareSummary?.phoneBridge || {
      appUrl,
      isoName: cfg.isoName,
    }
  );
  const phoneVmwareLink = buildPhoneVmwareDeepLink(phoneBridge);
  const digest = opts.revisionDigest || computeManualSyncDigest(opts);
  const generatedAt = opts.generatedAt || new Date().toISOString();

  const exported = buildIsoConfigExport(
    cfg,
    overrides,
    "/dev/nvme0n1",
    "booksuser",
    "booksos-station"
  );
  const qemuCmd = buildQemuCommand(cfg);
  const windowsCatalog = getWindowsSoftwareCatalog(cfg.isoName);

  const bundleLines = GARUDA_PACKAGE_BUNDLES.map((b) => {
    const active = cfg.selectedBundles.includes(b.id) ? "Selected" : "Optional";
    return `- **${b.label}** (\`${b.id}\`, ${active}): ${b.description} — Packages: \`${b.packages.join(" ")}\``;
  });

  const moduleRows = exported.rewiredModules.map(
    (m) =>
      `| ${m.moduleName} | \`${m.moduleId}\` | ${m.enabled ? "Enabled" : "Disabled"} | \`${m.systemdUnit}\` | \`${m.isoMountPath}\` | \`${m.packages.join(", ")}\` |`
  );

  const moduleDetails = exported.rewiredModules.map((m) =>
    [
      `### ${m.moduleName} (\`${m.moduleId}\`)`,
      `- **Status**: ${m.enabled ? "Enabled" : "Disabled"}`,
      `- **systemd Unit**: \`${m.systemdUnit}\``,
      `- **ISO Mount Path**: \`${m.isoMountPath}\``,
      `- **Pacman Packages**: ${m.packages.length ? m.packages.map((p) => `\`${p}\``).join(", ") : "None"}`,
      `- **Rewired Behavior**: ${m.rewiredBehavior}`,
      `- **Build & Runtime Instructions**: ${m.instructions}`,
      "",
    ].join("\n")
  );

  const windowsCategoryOrder = [
    "Desktop App",
    "Android & USB",
    "Hypervisors",
    "Gaming & Emulators",
  ] as const;

  const windowsSections = windowsCategoryOrder.map((category) => {
    const items = windowsCatalog.filter((w) => w.category === category);
    const rows = items.map(
      (item) =>
        `- **${item.name}**${item.filename ? ` (\`${item.filename}\`)` : ""}: ${item.summary} — Link: \`${item.downloadUrl}\``
    );
    return [`### ${category} (${items.length})`, ...rows, ""].join("\n");
  });

  const emulatorLines = INITIAL_EMULATORS.map((emu) => {
    const destLinks =
      emu.links && emu.links.length > 0
        ? emu.links
        : emu.docsUrl
        ? [{ label: emu.name, url: emu.docsUrl }]
        : [];
    const linkMarkdown = destLinks.map((d) => `[${d.label}](${d.url})`).join(" · ");
    const installNote = emu.installCommand ? ` — Install: \`${emu.installCommand}\`` : "";
    return `- **${emu.name}** (*${emu.category}* — ${emu.system}): ${emu.summary || emu.requirements} (${linkMarkdown})${installNote}`;
  });

  const releaseRows = releases.map(
    (rel) =>
      `| \`${rel.channel}\` | \`v${rel.version}\` | ${rel.regressionPassed ? "Passed" : "Pending"} | ${rel.securityReviewed ? "Approved" : "Pending"} | [${rel.environmentUrl}](${rel.environmentUrl}) |`
  );

  const changeLogLines =
    recentChanges.length > 0
      ? recentChanges
          .slice(0, 15)
          .map(
            (entry) =>
              `- \`${entry.updatedAt}\` · \`${entry.revision}\` · **${entry.source}**: ${entry.summary}`
          )
      : [
          `- \`${generatedAt}\` · \`${digest}\` · **system_sync**: Synchronized baseline manual with current Garuda ISO, Windows downloads, Phone VMware bridge, AOSP layout, and ${INITIAL_EMULATORS.length} emulator/Android destinations.`,
        ];

  const vmwareLiveLines = vmwareSummary
    ? [
        `- **Configured VMware Profiles**: ${vmwareSummary.vmCount} guest profile(s)`,
        `- **Active Guest Profile**: \`${vmwareSummary.activeVmName}\` (${vmwareSummary.activeVmVcpus} vCPUs, ${vmwareSummary.activeVmMemoryMb} MB RAM)`,
        `- **Remote VNC Display**: ${vmwareSummary.remoteVncEnabled ? `Enabled on port \`${vmwareSummary.remoteVncPort}\`` : `Standby (port \`${vmwareSummary.remoteVncPort}\`)`}`,
      ]
    : [
        "- **Default Guest Profiles**: `BOOKS OS — Garuda Gaming 1.0`, `Bliss OS / Android-x86`, and `Archiso ISO Build Workstation`.",
      ];

  return [
    "# BOOKS OS — Complete User Manual & System Documentation",
    "",
    `**Manual Revision Digest**: \`${digest}\`  `,
    `**Last Auto-Synced**: ${generatedAt}  `,
    `**Active Web / Phone PWA URL**: [${appUrl}](${appUrl})  `,
    `**Shared Published App**: [${PUBLISHED_APP_URL}](${PUBLISHED_APP_URL})  `,
    `**Development App**: [${DEV_APP_URL}](${DEV_APP_URL})  `,
    `**Target Garuda ISO**: \`${cfg.isoName}\` (\`${cfg.baseKernel}\`, ${isoRevisions.length} saved revision(s))  `,
    `**Current Policy Snapshot**: ${policy.gamingPercent}% Gaming / ${policy.miningPercent}% Compute (\`${policy.performanceProfile}\`, Thermal Cap ${policy.thermalLimitC}°C, Mode: \`${mode}\`, Workspace: \`W${workspace}\`)`,
    "",
    "> **Automatic Update Notice**: This manual automatically recalculates its revision digest and live sections whenever Garuda ISO settings, module overrides, workload policies, release channels, interface modes, or VMware/Phone bridge profiles change, and regenerates `/BOOKSOS_COMPLETE_MANUAL.md` on project builds (`npm run sync:manual`).",
    "",
    "---",
    "",
    "## 1. System Architecture & Automatic Documentation Sync",
    "",
    "BOOKS OS links six integrated layers:",
    "",
    "1. **Web & Phone PWA Shell (`src/` + `vite-plugin-pwa`)**: Provides the 13-module Midnight Blue desktop shell plus dedicated **Linux Workstation** (`?module=linux`) and **VMware Workstation** (`?module=vmware`) apps, mobile touch ergonomics, offline caching, and Workbox immediate updates (`skipWaiting` + `clientsClaim`).",
    "2. **Real-Time Cloud Control Plane (Firebase Auth + Cloud Firestore `onSnapshot`)**: Syncs user engine policies, interface mode, workspace, notes, tasks, books, recovery snapshots, and shared Admin Garuda ISO settings across desktop and phone.",
    "3. **BOOKS OS AI Live System Control (`server.ts` + `BooksAssistantApp.tsx`)**: Uses Gemini Interactions API function tools with inline Admin confirmation cards before modifying any Garuda ISO configuration, module wiring, or workload policy.",
    "4. **Garuda Linux `.ISO` Rewiring Engine (`BooksOS-Linux-ISO/`)**: Packages your live Admin manifest (`booksos-garuda-iso-profile.json`), package selections (`linux_devtools`, `garuda_comfort`, `gpu_controllers`), instructions, VirtualBox script (`setup_vbox_vm.sh`), and VMware `.vmx` into a bootable `mkarchiso` + Calamares + Btrfs/Snapper ISO.",
    `5. **Full Linux Workstation & VMware Console (\`LinuxSuiteApp.tsx\` + \`VmwareApp.tsx\`)**: Offers an in-app Konsole Bash workspace, \`systemd\` service catalog (${LINUX_SERVICE_CATALOG.length} units), Pacman package installer builder, Btrfs/ZRAM/\`sysctl\` + PipeWire tuner, rootless Podman/Distrobox workflows, VMware Workstation console, and Phone VMware touch bridge.`,
    "6. **Mobile, Windows Downloads & Firmware Companions (`BooksOS-Android-App/`, `windowsSoftwareSpec.ts`, `BooksOS-Firmware/`)**: Direct `/api/downloads/*` Windows software links, Linux workstation kit `.tar`, VMware-free Android deployers (ADB, Termux, Waydroid, QEMU/KVM), no-root USB-C OTG SHA-256 verification, and generic AOSP Cuttlefish scaffolding.",
    "",
    "---",
    "",
    "## 2. Desktop & Phone PWA Setup (Live Sync + Auto-Updates)",
    "",
    "### A. Pairing Your Phone via QR Code",
    "1. Open **BOOKS Mobile** inside BOOKS OS.",
    "2. Select **Current URL** (development), **Shared App URL** (published), or **Phone VMware App** (`?module=vmware&view=phone`), then scan the QR code with your phone's camera.",
    "3. Open the link in **Chrome** on Android (or Safari on iOS), tap the menu (`⋮`), and choose **Add to Home screen -> Install**.",
    "",
    "### B. Keeping Desktop & Phone Synchronized",
    "1. Sign in with the **same Google account** (`administrator112326@gmail.com` for full Admin ISO control) on both desktop and phone.",
    "2. Real-time Firestore `onSnapshot` listeners keep the following synced automatically:",
    "   - BOOKS Engine policy (`gamingPercent`, `miningPercent`, `performanceProfile`, thermal/battery limits)",
    "   - Interface Mode (`desktop`, `gaming`, `reading`, `productivity`) and Active Workspace (`W1`–`W3`)",
    "   - Recovery Snapshots, Notes, Tasks, Books, Release Channels, and Admin Garuda ISO configuration + revisions",
    "3. **Mobile Navigation Tip**: Tap the **Home** icon in the bottom taskbar on your phone to minimize active windows and access desktop shortcuts and widgets.",
    "4. **Checking for App Updates**: Opening or returning to the phone PWA checks for updated Workbox service workers automatically. You can also tap **Check App Update** in **BOOKS Mobile** or **Recovery Manager**, or tap **New BOOKS OS Update Ready — Tap to Reload** when prompted.",
    "",
    "---",
    "",
    "## 3. Recovery Manager & Snapshot Backups",
    "",
    "Open **Recovery Manager** to protect and restore system state:",
    "",
    "- **Auto-Snapshot on Updates**: When checked, BOOKS OS automatically writes a recovery snapshot (`pre_update` or `policy_change`) before Garuda ISO config updates, app wiring changes, or engine policy updates.",
    "- **One-Tap Restore State**: Click **Restore State** on any Workspace Recovery Snapshot to revert your BOOKS Engine allocation split and profile live across synced devices.",
    "- **Portable Full-System Snapshot Bundles (`.booksos-snapshot.json`)**:",
    "  - Click **Export Snapshot JSON** to save a complete local backup containing your mode, workspace, engine policy, notes, tasks, and Garuda ISO settings (SHA-256 signed when supported).",
    "  - Click **Import Snapshot** to preview a `.booksos-snapshot.json` file and restore it in one click.",
    "- **Admin Garuda ISO Revision Rollback**: Admins can create named ISO snapshots and roll back `systemConfig/garudaIso` + all module overrides from **Recovery Manager** or **Garuda ISO Studio**.",
    "",
    "---",
    "",
    "## 4. Admin RBAC, Delegation & AI Live Editing",
    "",
    "### Required Security Rules & Permissions",
    "- **Primary Admin**: `administrator112326@gmail.com` (requires verified Google Sign-In).",
    "- **Delegated Admins**: Managed exclusively by the Primary Admin inside **Security Center** (`admins/{uid}` collection).",
    "- **Express AI Token Verification**: `POST /api/ai/chat` and `POST /api/ai/read` cryptographically verify Firebase ID Bearer tokens (`RS256`), derive admin privileges server-side, and validate every tool argument.",
    "- **Immutable Audit History**: User actions and Admin ISO/release edits write append-only records to `users/{uid}/auditEvents` and `systemConfig/garudaIso/auditEvents`.",
    "- **Separated Release Channels**: **BooksOS Hub** enforces `DEVELOPMENT` -> `PRE-RELEASE` -> `PUBLISHED` promotion gates with security & regression verification.",
    "- **Protected Core Modules**: `installer` and `security` remain permanently enabled so an ISO never ships without an installer or security boundary.",
    "- **Database Schema**: Validated server-side by `firestore.rules` (strict field allowlists, size bounds, type validation, and default-deny fallback).",
    "",
    "### Using BOOKS OS AI for Live Edits",
    "1. Open **BooksOS AI** (or click **Ask AI to Edit** inside **Garuda ISO Studio**).",
    '2. Ask in plain language (e.g. *"Enable VirtualBox guest bundle in Garuda ISO"* or *"Update gaming module instructions for Vulkan & MangoHud"*).',
    "3. Review or edit fields directly inside the confirmation card, then click **Approve & Apply Live** (which also updates this Instruction Manual automatically).",
    "",
    "---",
    "",
    "## 5. Garuda Linux `.ISO` Rewiring & Build Documentation",
    "",
    "### Host Prerequisites (Arch Linux or Garuda Linux x86_64)",
    "Binary `.iso` files cannot be compiled inside a web browser; run the build on an x86_64 Arch/Garuda host:",
    "",
    "```bash",
    "sudo pacman -Syu --needed archiso squashfs-tools python grub efibootmgr dosfstools",
    "```",
    "",
    "### One-Archive Build Workflow (`booksos-garuda-iso-kit.tar`)",
    "1. In **Garuda ISO Studio**, click **Download ISO Kit (.tar)**.",
    "2. On your Arch/Garuda Linux host, copy the archive into the repo root and unpack:",
    "   ```bash",
    "   tar -xf booksos-garuda-iso-kit.tar",
    "   ```",
    "3. Run the ISO builder with your Admin manifest:",
    "   ```bash",
    `   ${cfg.rewireCommand} ./booksos-garuda-iso-profile.json`,
    "   ```",
    "4. Verify the output checksum:",
    "   ```bash",
    "   (cd BooksOS-Linux-ISO/out && sha256sum -c SHA256SUMS.txt)",
    "   ```",
    "",
    "### How `build_iso.sh` & `booksos-rewire.sh` Apply Your Options",
    "- `build_iso.sh` stages a clean temporary build tree, embeds `rewire-manifest.json` and `GARUDA_ISO_INSTRUCTIONS.md` into `airootfs/etc/booksos/`, merges `packages.x86_64`, updates `iso_name` in `profiledef.sh`, and executes `mkarchiso`.",
    "- `booksos-rewire.sh` executes at live boot or Calamares install to:",
    "  - Enable `ufw` (deny incoming, allow outgoing, plus KDE Connect `1714:1764` and Avahi mDNS `5353/udp`), `NetworkManager.service`, `sddm.service`, `grub-btrfsd.service`, `avahi-daemon.service`, `bluetooth.service`, `power-profiles-daemon.service`, `cups.service`, and `ananicy-cpp.service`.",
    "  - Configure `/etc/systemd/zram-generator.conf` (`zstd` compressed ZRAM swap), write `/etc/sysctl.d/99-booksos-linux.conf` (`vm.max_map_count=2147483642`, `vm.swappiness=10`, `fs.inotify.max_user_watches=524288`, `cake` + `bbr`), enable `podman.socket`, and register the Flathub repository (`flatpak`).",
    "  - Detect VirtualBox (`vboxservice.service`), VMware (`vmtoolsd.service` + `vmware-vmblock-fuse.service`), or QEMU/KVM (`qemu-guest-agent.service`) automatically.",
    "  - Enable or disable each app's `systemd` unit from `/etc/booksos/rewire-manifest.json`.",
    "  - Create a baseline Snapper root snapshot, write Plasma comfort defaults (`/etc/skel/.config/kdeglobals`, `kcminputrc`, `kwinrc`, `booksos-desktop.conf` with double-click files, NumLock on, and Night Light), and install `/usr/local/bin/booksos-comfort-extras.sh` for optional Chaotic-AUR GUI tools (`paru`, `btrfs-assistant`, `octopi`, `protonup-qt`, `heroic-games-launcher-bin`, `flatseal`, `xpadneo-dkms`).",
    "",
    "### Full Linux Workstation (`LinuxSuiteApp` · `?module=linux`)",
    "- **Konsole Bash Shell**: Interactive virtual Linux shell wired to live BOOKS OS state (`fastfetch`, `uname -a`, `ls`/`cd`/`mkdir`/`touch`/`cat`/`rm`, `systemctl status`, `pacman -Ss`/`pacman -Q`, `btrfs subvolume list /`, `snapper list`, `ufw status`, `free -h`, `podman ps`).",
    `- **\`systemd\` Service Catalog (${LINUX_SERVICE_CATALOG.length} Services)**: Inspect unit roles across Core, Gaming & Audio, Desktop & Comfort, Containers & SSH, and Hypervisors (\`podman.socket\`, \`sshd.service\`, \`gamemoded.service\`, \`grub-btrfsd.service\`).`,
    `- **Pacman Package Browser & Installer Builder**: Search across all ${GARUDA_PACKAGE_BUNDLES.length} Garuda ISO bundles (including \`linux_devtools\`), stage custom selections, and export an executable \`install-linux-packages.sh\`.`,
    "- **Btrfs, ZRAM, `sysctl` & PipeWire Tuner**: Tune `vm.max_map_count`, `vm.swappiness`, `fs.inotify.max_user_watches`, ZRAM %, PipeWire clock quantum (`256`/`512`/`1024`), rootless Podman/Distrobox, hardened SSH, and UFW posture.",
    "- **Direct Workstation Downloads**:",
    "  - `booksos-linux-workstation-kit.tar` (`/api/downloads/booksos-linux-workstation-kit.tar`) — Complete workstation script, `99-booksos-linux.conf`, package installer, and reference Btrfs `fstab`",
    "  - `setup-full-linux-workstation.sh` (`/api/downloads/setup-full-linux-workstation.sh`) — One-command Garuda/Arch Linux workstation setup script",
    "  - `99-booksos-linux.conf` (`/api/downloads/99-booksos-linux.conf`) — Kernel `sysctl` tuning drop-in",
    "",
    "### Package Bundles",
    ...bundleLines,
    "",
    "### Current Live Instructions",
    "```markdown",
    cfg.buildInstructions,
    "```",
    "",
    `### Module Rewiring Matrix (${exported.rewiredModules.length} Modules)`,
    "| Module | ID | State | systemd Unit | ISO Mount | Packages |",
    "| :--- | :--- | :--- | :--- | :--- | :--- |",
    ...moduleRows,
    "",
    ...moduleDetails,
    "---",
    "",
    "## 6. VirtualBox, VMware Workstation & QEMU/KVM Test Bench Guide",
    "",
    "### Provisioning & Booting in VirtualBox",
    "Run the included provisioning script on a host with VirtualBox installed:",
    "",
    "```bash",
    "chmod +x ./setup_vbox_vm.sh",
    `./setup_vbox_vm.sh ./BooksOS-Linux-ISO/out/${cfg.isoName}`,
    "```",
    "",
    "**VirtualBox Hardware Profile Configured Automatically**:",
    "- Firmware: UEFI (`--firmware efi`)",
    "- CPU & RAM: 4 vCPUs, 8192 MB RAM",
    "- Graphics: `vmsvga` with 128 MB VRAM and 3D acceleration enabled",
    "- Integration: Bidirectional clipboard & drag-and-drop (`virtualbox-guest-utils` + `vboxservice.service`)",
    "- Storage: 64 GB VDI SATA disk + SATA DVD drive attached to your built `.iso`",
    "",
    "### Booting in VMware Workstation / Fusion / ESXi",
    `- Open the exported \`booksos-garuda.vmx\` file from the ISO Kit (or **OS Installer**), which sets \`firmware = "efi"\`, \`guestOS = "other6xlinux-64"\`, \`svga.present = "TRUE"\`, \`mks.enable3d = "TRUE"\`, and \`ethernet0.virtualDev = "vmxnet3"\`.`,
    "- Select the `vmware_guest` bundle in **Garuda ISO Studio** to include [open-vm-tools](https://github.com/vmware/open-vm-tools), `xf86-video-vmware`, and `xf86-input-vmmouse`.",
    "- On boot, `booksos-rewire.sh` detects `systemd-detect-virt = vmware` and automatically enables `vmtoolsd.service` and `vmware-vmblock-fuse.service`.",
    ...vmwareLiveLines,
    "",
    "### Testing in QEMU/KVM",
    "```bash",
    qemuCmd,
    "```",
    "",
    "---",
    "",
    "## 7. Phone VMware App & Host Bridge (`?module=vmware&view=phone`)",
    "",
    `- **Direct Phone Console URL**: [${phoneVmwareLink}](${phoneVmwareLink})`,
    `- **Active Bridge Mode**: \`${phoneBridge.mode}\` · Host: \`${phoneBridge.hostAddress}\` · VNC \`${phoneBridge.vncPort}\` · noVNC \`${phoneBridge.novncPort}\` · \`vmrest\` \`${phoneBridge.vmrestPort}\``,
    "- **Touch-First Phone Controller (`VmwareApp.tsx`)**: Includes a responsive touch pointer trackpad, 44px+ virtual VM keys (`Ctrl+Alt+Del`, `Esc`, `Tab`, `Super`, `Alt+F4`, `F11`), text dispatcher, QR phone pairing, and per-VM `RemoteDisplay.vnc` toggles.",
    "- **Native Android Kotlin VMware Tab (`BooksOS-Android-App`)**: Provides phone ABI/RAM/storage inspection, VNC/noVNC/`vmrc://` console launchers, and detected Android VNC/VMware clients.",
    "- **Downloadable Bridge & Phone Runner Artifacts**:",
    "  - `booksos-vmware-phone-app-kit.tar` (`/api/downloads/booksos-vmware-phone-app-kit.tar`) — Complete Phone VMware bridge bundle",
    "  - `Start-VMware-Phone-Bridge.ps1` (`/api/downloads/Start-VMware-Phone-Bridge.ps1`) — Windows VMware Workstation `vmrest` + firewall + VNC helper",
    "  - `start-vmware-phone-bridge.sh` (`/api/downloads/start-vmware-phone-bridge.sh`) — Linux/macOS VMware `vmrest` + `websockify` noVNC bridge",
    "  - `run-vmware-vmdk-on-phone.sh` (`/api/downloads/run-vmware-vmdk-on-phone.sh`) — Run `.vmdk` / `.iso` directly on phone via Termux + QEMU",
    "  - `booksos-phone-remote.vmx` (`/api/downloads/booksos-phone-remote.vmx`) — Pre-configured `.vmx` snippet enabling `RemoteDisplay.vnc`",
    "",
    "---",
    "",
    `## 8. Windows 10/11 Downloadable App & Software Center (${windowsCatalog.length} Items)`,
    "",
    "Every Windows-related desktop app launcher, Android USB deployer, hypervisor script, Phone VMware bridge, and emulator installer is exposed via **BooksOS Hub -> Windows Downloads** and direct `/api/downloads/*` routes:",
    "",
    ...windowsSections,
    "---",
    "",
    "## 9. Android Companion, VMware-Free Android Kit & AOSP Firmware",
    "",
    "### A. Chrome PWA & VMware-Free Android Deploy Kit (`BooksOS-Android-App/`)",
    "- **Recommended (No Root, No VMware)**: Install the BOOKS OS PWA from Chrome on Android using the QR code in **BOOKS Mobile**.",
    "- **Native APK Wrapper (`BooksOS-Android-App.tar`)**: Includes Jetpack Compose tabs (`Apps`, `VMware`, `Desktop`) and WebView PWA wrapper.",
    "- **VMware-Free Android Kit (`/api/downloads/booksos-vmware-free-android-kit.tar`)**: Bundles `deploy_android_adb.ps1`, `deploy_android_adb.sh`, `deploy_termux_booksos.sh`, `setup_waydroid_booksos.sh`, and `launch_android_kvm.sh`.",
    "",
    "### B. No-Root USB-C OTG ISO Verification",
    "- Web browsers cannot write raw block devices directly. Verify your `.iso` SHA-256 checksum inside **BOOKS Mobile**, then use an Android `UsbManager` writer (such as EtchDroid) for safe USB-C OTG flashing after backing up the target drive.",
    "",
    "### C. AOSP Cuttlefish Foundation (`BooksOS-Firmware/`)",
    "Target branch: `android17-qpr2-release` · Virtual target: `booksos_cf_x86_64` (inherits `aosp_cf_x86_64_only_phone`).",
    "",
    "Repository layout under `BooksOS-Firmware/`:",
    "- `BooksOS-Firmware/README.md` — Architecture and branch overview.",
    "- `BooksOS-Firmware/manifest/` — AOSP `repo` manifest overlays and snapshot pinning workflow.",
    "- `BooksOS-Firmware/device/booksos/generic/` — Cuttlefish-inherited generic product target (`booksos_cf_x86_64`) without unverified proprietary binaries.",
    "- `BooksOS-Firmware/packages/apps/` — User-space BooksOS system applications (`BooksOSLauncher`, planned companion modules).",
    "- `BooksOS-Firmware/frameworks/booksos/` & `BooksOS-Firmware/bootanimation/` — SystemUI resource overlays and branding.",
    "- `BooksOS-Firmware/security/` — SELinux enforcing rules, AVB 2.0 policy, and release signing documentation.",
    "- `BooksOS-Firmware/docs/DEVICE_QUALIFICATION_TEMPLATE.md` — Mandatory qualification gate before targeting any physical smartphone.",
    "",
    "---",
    "",
    `## 10. Emulators & Android Runtime Destinations (${INITIAL_EMULATORS.length} Targets)`,
    "",
    "BOOKS OS does not bundle proprietary BIOS, Mac ROMs, or copyrighted game/OS images. Legal backups and official images are paired via **Gaming Center -> Emulators** with optional Garuda ISO bundles (`emulators_suite`, `android_containers`).",
    "",
    ...emulatorLines,
    "",
    "---",
    "",
    "## 11. Release Channels Status",
    "",
    "| Channel | Version | Regression | Security Review | Environment URL |",
    "| :--- | :--- | :--- | :--- | :--- |",
    ...releaseRows,
    "",
    "---",
    "",
    "## 12. Automatic Manual Change Log",
    "",
    "Tracked automatically whenever BOOKS OS configuration, engine policy, release channels, modes, workspaces, or VMware/Phone bridge profiles are updated:",
    "",
    ...changeLogLines,
    "",
    "---",
    "",
    "## 13. Pre-Flight & Troubleshooting Checklist",
    "",
    `- **Phone not showing latest build**: Ensure the latest version is published to the Shared App URL ([${PUBLISHED_APP_URL}](${PUBLISHED_APP_URL})), reopen Chrome PWA on the phone, or tap **Check App Update** in **BOOKS Mobile** / **Recovery Manager**.`,
    "- **Manual missing recent edit**: Open **BooksOS Hub -> Instruction Manual** and confirm the Revision Digest updated; click **Download Manual (.md)** or hit `/api/downloads/BOOKSOS_COMPLETE_MANUAL.md` for a fresh copy.",
    "- **Desktop & Phone out of sync**: Confirm both devices are signed in with the same verified Google account and online; check **Last snapshot sync** inside **Recovery Manager**.",
    "- **Admin controls locked**: Only `administrator112326@gmail.com` (or UIDs delegated in **Security Center**) can edit Garuda ISO config and module overrides.",
    "- **VirtualBox / VMware black screen**: Ensure `vbox_guest` or `vmware_guest` bundle is selected in **Garuda ISO Studio** and 3D acceleration (`vmsvga` / `svga.present`) is enabled.",
    "",
  ].join("\n");
}
