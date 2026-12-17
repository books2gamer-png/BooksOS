import {
  buildIsoConfigExport,
  buildQemuCommand,
  DEFAULT_GARUDA_ISO_CONFIG,
  GARUDA_PACKAGE_BUNDLES,
  type GarudaIsoAdminConfig,
  type GarudaModuleOverride,
} from "../data/garudaIsoSpec";
import { INITIAL_EMULATORS } from "../data/seedData";
import { DEV_APP_URL, PUBLISHED_APP_URL } from "./ecosystemControl";
import type { EnginePolicy, InterfaceMode } from "../types/booksos";

export interface ManualBuildOptions {
  isoConfig?: GarudaIsoAdminConfig;
  moduleOverrides?: Record<string, GarudaModuleOverride>;
  enginePolicy?: EnginePolicy;
  activeMode?: InterfaceMode;
  activeWorkspace?: 1 | 2 | 3;
  appUrl?: string;
}

export function buildBooksOsCompleteManual(opts: ManualBuildOptions = {}): string {
  const cfg = opts.isoConfig || DEFAULT_GARUDA_ISO_CONFIG;
  const overrides = opts.moduleOverrides || {};
  const policy: EnginePolicy = opts.enginePolicy || {
    gamingPercent: 70,
    miningPercent: 30,
    performanceProfile: "balanced",
    thermalLimitC: 82,
    batteryGuardMin: 30,
    computeAuthorized: false,
  };
  const mode = opts.activeMode || "desktop";
  const workspace = opts.activeWorkspace || 1;
  const appUrl =
    opts.appUrl ||
    (typeof window !== "undefined"
      ? window.location.origin
      : "https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app");

  const exported = buildIsoConfigExport(
    cfg,
    overrides,
    "/dev/nvme0n1",
    "booksuser",
    "booksos-station"
  );
  const qemuCmd = buildQemuCommand(cfg);
  const generatedAt = new Date().toISOString();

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

  return [
    "# BOOKS OS — Complete User Manual & System Documentation",
    "",
    `**Generated**: ${generatedAt}  `,
    `**Active Web / Phone PWA URL**: [${appUrl}](${appUrl})  `,
    `**Shared Published App**: [${PUBLISHED_APP_URL}](${PUBLISHED_APP_URL})  `,
    `**Development App**: [${DEV_APP_URL}](${DEV_APP_URL})  `,
    `**Target Garuda ISO**: \`${cfg.isoName}\` (\`${cfg.baseKernel}\`)  `,
    `**Current Policy Snapshot**: ${policy.gamingPercent}% Gaming / ${policy.miningPercent}% Compute (\`${policy.performanceProfile}\`, Thermal Cap ${policy.thermalLimitC}°C, Mode: \`${mode}\`, Workspace: \`W${workspace}\`)`,
    "",
    "---",
    "",
    "## 1. System Architecture & How Everything Combines",
    "",
    "BOOKS OS links five integrated layers:",
    "",
    "1. **Web & Phone PWA Shell (`src/` + `vite-plugin-pwa`)**: Provides the 13-module Midnight Blue desktop shell, mobile touch ergonomics, offline caching, and Workbox immediate updates (`skipWaiting` + `clientsClaim`).",
    "2. **Real-Time Cloud Control Plane (Firebase Auth + Cloud Firestore `onSnapshot`)**: Syncs user engine policies, interface mode, workspace, notes, tasks, books, recovery snapshots, and shared Admin Garuda ISO settings in real time across desktop and phone.",
    "3. **BOOKS OS AI Live System Control (`server.ts` + `BooksAssistantApp.tsx`)**: Uses Gemini Interactions API function tools with inline Admin confirmation cards before modifying any Garuda ISO configuration, module wiring, or workload policy.",
    "4. **Garuda Linux `.ISO` Rewiring Engine (`BooksOS-Linux-ISO/`)**: Packages your live Admin manifest (`booksos-garuda-iso-profile.json`), package selections, instructions, and VirtualBox provisioning script (`booksos-garuda-iso-kit.tar`) into a bootable `mkarchiso` + Calamares + Btrfs/Snapper ISO.",
    "5. **Mobile & Firmware Companions (`BooksOS-Android-App/` & `BooksOS-Firmware/`)**: Provides native Android Studio USB sideloading, no-root USB-C OTG SHA-256 verification, and generic AOSP Cuttlefish build scaffolding.",
    "",
    "---",
    "",
    "## 2. Desktop & Phone PWA Setup (Live Sync + Auto-Updates)",
    "",
    "### A. Pairing Your Phone via QR Code",
    "1. Open **BOOKS Mobile** inside BOOKS OS.",
    "2. Select **Current URL** (development) or **Shared App URL** (published), then scan the QR code with your phone's camera.",
    "3. Open the link in **Chrome** on Android (or Safari on iOS), tap the menu (`⋮`), and choose **Add to Home screen -> Install**.",
    "",
    "### B. Keeping Desktop & Phone Synchronized",
    "1. Sign in with the **same Google account** (`administrator112326@gmail.com` for full Admin ISO control) on both desktop and phone.",
    "2. Real-time Firestore `onSnapshot` listeners keep the following synced automatically:",
    "   - BOOKS Engine policy (`gamingPercent`, `miningPercent`, `performanceProfile`, thermal/battery limits)",
    "   - Interface Mode (`desktop`, `gaming`, `reading`, `productivity`) and Active Workspace (`W1`–`W3`)",
    "   - Recovery Snapshots, Notes, Tasks, Books, and Admin Garuda ISO configuration + revisions",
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
    "  - Click **Export Snapshot JSON** to save a complete local backup containing your mode, workspace, engine policy, notes, tasks, and Garuda ISO settings.",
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
    "3. Review or edit fields directly inside the confirmation card, then click **Approve & Apply Live**.",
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
    "   sudo ./BooksOS-Linux-ISO/build_iso.sh ./booksos-garuda-iso-profile.json",
    "   ```",
    "4. Verify the output checksum:",
    "   ```bash",
    "   (cd BooksOS-Linux-ISO/out && sha256sum -c SHA256SUMS.txt)",
    "   ```",
    "",
    "### How `build_iso.sh` & `booksos-rewire.sh` Apply Your Options",
    "- `build_iso.sh` stages a clean temporary build tree, embeds `rewire-manifest.json` and `GARUDA_ISO_INSTRUCTIONS.md` into `airootfs/etc/booksos/`, merges `packages.x86_64`, updates `iso_name` in `profiledef.sh`, and executes `mkarchiso`.",
    "- `booksos-rewire.sh` executes at live boot or Calamares install to:",
    "  - Enable `ufw` (deny incoming, allow outgoing), `NetworkManager.service`, `sddm.service`, and `grub-btrfsd.service`.",
    "  - Detect VirtualBox (`vboxservice.service`), VMware (`vmtoolsd.service` + `vmware-vmblock-fuse.service`), or QEMU/KVM (`qemu-guest-agent.service`) automatically.",
    "  - Enable or disable each app's `systemd` unit from `/etc/booksos/rewire-manifest.json`.",
    "  - Create a baseline Snapper root snapshot and write `/etc/skel/.config/booksos-desktop.conf`.",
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
    "## 6. VirtualBox, VMware & QEMU/KVM Test Bench Guide",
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
    `- Open the exported \`booksos-garuda.vmx\` file from the ISO Kit (or [OS Installer]), which sets \`firmware = "efi"\`, \`guestOS = "other6xlinux-64"\`, \`svga.present = "TRUE"\`, \`mks.enable3d = "TRUE"\`, and \`ethernet0.virtualDev = "vmxnet3"\`.`,
    "- Select the `vmware_guest` bundle in **Garuda ISO Studio** (or build with default `packages.x86_64`) to include [open-vm-tools](https://github.com/vmware/open-vm-tools), `xf86-video-vmware`, and `xf86-input-vmmouse`.",
    "- On boot, `booksos-rewire.sh` detects `systemd-detect-virt = vmware` and automatically enables `vmtoolsd.service` and `vmware-vmblock-fuse.service`.",
    "",
    "### Testing in QEMU/KVM",
    "```bash",
    qemuCmd,
    "```",
    "",
    "---",
    "",
    "## 7. Android Companion & AOSP Firmware Documentation",
    "",
    "### A. Chrome PWA & Windows USB Sideload (`BooksOS-Android-App/`)",
    "- **Recommended (No Root, No VMware)**: Install the BOOKS OS PWA from Chrome on Android using the QR code in **BOOKS Mobile**.",
    "- **Native APK Wrapper & One-Command Deployers**: Open `BooksOS-Android-App/` in Android Studio, or run `.\\deploy_android_adb.ps1` / `bash ./deploy_android_adb.sh` over USB debugging:",
    "  ```powershell",
    "  .\\adb.exe install -r app\\build\\outputs\\apk\\debug\\app-debug.apk",
    "  ```",
    "- **VMware-Free Android Kit (`booksos-vmware-free-android-kit.tar`)**: Export directly from **BOOKS Mobile -> VMware-Free Deploy Kit** for `deploy_android_adb.sh`, `deploy_android_adb.ps1`, `deploy_termux_booksos.sh` (Termux on phone), `setup_waydroid_booksos.sh` (Linux Waydroid container), and `launch_android_kvm.sh` (QEMU/KVM Bliss OS / Android-x86).",
    "",
    "### B. No-Root USB-C OTG ISO Verification",
    "- Web browsers cannot write raw block devices directly. Verify your `.iso` SHA-256 checksum inside **BOOKS Mobile**, then use an Android `UsbManager` writer (such as EtchDroid) for safe USB-C OTG flashing after backing up the target drive.",
    "",
    "### C. AOSP Cuttlefish Foundation (`BooksOS-Firmware/`)",
    "Target branch: `android17-qpr2-release` · Virtual target: `booksos_cf_x86_64` (inherits `aosp_cf_x86_64_only_phone`).",
    "",
    "Required build scripts under `BooksOS-Firmware/build/scripts/`:",
    "1. `init_aosp.sh` — Initializes upstream AOSP workspace + `manifest/booksos.xml`.",
    "2. `build_cuttlefish_baseline.sh` — Builds unmodified Cuttlefish baseline.",
    "3. `build_booksos_cuttlefish.sh` — Links `device/booksos`, `BooksOSLauncher`, `frameworks/booksos`, and `build/configuration/booksos_common.mk`.",
    "4. `test_cuttlefish_boot.sh` — Launches Cuttlefish under `/dev/kvm` and asserts `sys.boot_completed=1`.",
    "",
    "Physical smartphone flashing remains gated behind `BooksOS-Firmware/docs/DEVICE_QUALIFICATION_TEMPLATE.md`.",
    "",
    "---",
    "",
    "## 8. Emulators & Android Runtime Destinations",
    "",
    "BOOKS OS does not bundle proprietary BIOS, Mac ROMs, or copyrighted game/OS images. Legal backups and official images are paired via **Gaming Center -> Emulators** with optional Garuda ISO bundles (`emulators_suite`, `android_containers`).",
    "",
    ...emulatorLines,
    "",
    "---",
    "",
    "## 9. Pre-Flight & Troubleshooting Checklist",
    "",
    `- **Phone not showing latest build**: Ensure you published the latest app version to the Shared App URL ([${PUBLISHED_APP_URL}](${PUBLISHED_APP_URL})), reopen Chrome PWA on the phone, or tap **Check App Update** in **BOOKS Mobile** / **Recovery Manager**.`,
    "- **Desktop & Phone out of sync**: Confirm both devices are signed in with the same verified Google account and online; check **Last snapshot sync** inside **Recovery Manager**.",
    "- **Admin controls locked**: Only `administrator112326@gmail.com` (or UIDs delegated in **Security Center**) can edit Garuda ISO config and module overrides.",
    "- **VirtualBox black screen / low resolution**: Ensure `vbox_guest` bundle is selected in **Garuda ISO Studio** and `--graphicscontroller vmsvga --accelerate3d on` is active via `setup_vbox_vm.sh`.",
    "",
  ].join("\n");
}
