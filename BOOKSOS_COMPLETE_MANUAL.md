# BOOKS OS — Complete User Manual & System Documentation

**Generated**: 2026-12-16T17:16:54.455Z  
**Active Web / Phone PWA URL**: https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app  
**Target Garuda ISO**: `booksos-garuda-gaming-1.0-x86_64.iso` (`linux-zen`)  
**Current Policy Snapshot**: 70% Gaming / 30% Compute (`balanced`, Thermal Cap 82°C, Mode: `desktop`, Workspace: `W1`)

---

## 1. System Architecture & How Everything Combines

BOOKS OS links five integrated layers:

1. **Web & Phone PWA Shell (`src/` + `vite-plugin-pwa`)**: Provides the 13-module Midnight Blue desktop shell, mobile touch ergonomics, offline caching, and Workbox immediate updates (`skipWaiting` + `clientsClaim`).
2. **Real-Time Cloud Control Plane (Firebase Auth + Cloud Firestore `onSnapshot`)**: Syncs user engine policies, interface mode, workspace, notes, tasks, books, recovery snapshots, and shared Admin Garuda ISO settings in real time across desktop and phone.
3. **BOOKS OS AI Live System Control (`server.ts` + `BooksAssistantApp.tsx`)**: Uses Gemini Interactions API function tools with inline Admin confirmation cards before modifying any Garuda ISO configuration, module wiring, or workload policy.
4. **Garuda Linux `.ISO` Rewiring Engine (`BooksOS-Linux-ISO/`)**: Packages your live Admin manifest (`booksos-garuda-iso-profile.json`), package selections, instructions, and VirtualBox provisioning script (`booksos-garuda-iso-kit.tar`) into a bootable `mkarchiso` + Calamares + Btrfs/Snapper ISO.
5. **Mobile & Firmware Companions (`BooksOS-Android-App/` & `BooksOS-Firmware/`)**: Provides native Android Studio USB sideloading, no-root USB-C OTG SHA-256 verification, and generic AOSP Cuttlefish build scaffolding.

---

## 2. Desktop & Phone PWA Setup (Live Sync + Auto-Updates)

### A. Pairing Your Phone via QR Code
1. Open **BOOKS Mobile** inside BOOKS OS.
2. Select **Current URL** (development) or **Shared App URL** (published), then scan the QR code with your phone's camera.
3. Open the link in **Chrome** on Android (or Safari on iOS), tap the menu (`⋮`), and choose **Add to Home screen -> Install**.

### B. Keeping Desktop & Phone Synchronized
1. Sign in with the **same Google account** (`administrator112326@gmail.com` for full Admin ISO control) on both desktop and phone.
2. Real-time Firestore `onSnapshot` listeners keep the following synced automatically:
   - BOOKS Engine policy (`gamingPercent`, `miningPercent`, `performanceProfile`, thermal/battery limits)
   - Interface Mode (`desktop`, `gaming`, `reading`, `productivity`) and Active Workspace (`W1`–`W3`)
   - Recovery Snapshots, Notes, Tasks, Books, and Admin Garuda ISO configuration + revisions
3. **Mobile Navigation Tip**: Tap the **Home** icon in the bottom taskbar on your phone to minimize active windows and access desktop shortcuts and widgets.
4. **Checking for App Updates**: Opening or returning to the phone PWA checks for updated Workbox service workers automatically. You can also tap **Check App Update** in **BOOKS Mobile** or **Recovery Manager**, or tap **New BOOKS OS Update Ready — Tap to Reload** when prompted.

---

## 3. Recovery Manager & Snapshot Backups

Open **Recovery Manager** to protect and restore system state:

- **Auto-Snapshot on Updates**: When checked, BOOKS OS automatically writes a recovery snapshot (`pre_update` or `policy_change`) before Garuda ISO config updates, app wiring changes, or engine policy updates.
- **One-Tap Restore State**: Click **Restore State** on any Workspace Recovery Snapshot to revert your BOOKS Engine allocation split and profile live across synced devices.
- **Portable Full-System Snapshot Bundles (`.booksos-snapshot.json`)**:
  - Click **Export Snapshot JSON** to save a complete local backup containing your mode, workspace, engine policy, notes, tasks, and Garuda ISO settings.
  - Click **Import Snapshot** to preview a `.booksos-snapshot.json` file and restore it in one click.
- **Admin Garuda ISO Revision Rollback**: Admins can create named ISO snapshots and roll back `systemConfig/garudaIso` + all module overrides from **Recovery Manager** or **Garuda ISO Studio**.

---

## 4. Admin RBAC, Delegation & AI Live Editing

### Required Security Rules & Permissions
- **Primary Admin**: `administrator112326@gmail.com` (requires verified Google Sign-In).
- **Delegated Admins**: Managed exclusively by the Primary Admin inside **Security Center** (`admins/{uid}` collection).
- **Express AI Token Verification**: `POST /api/ai/chat` and `POST /api/ai/read` cryptographically verify Firebase ID Bearer tokens (`RS256`), reject unverified accounts, derive admin status server-side against `/admins/{uid}`, and validate every privileged AI tool payload against strict schemas.
- **Immutable Audit History**: User actions and Admin configuration/release changes write append-only records to `users/{uid}/auditEvents` and `systemConfig/garudaIso/auditEvents`.
- **Separated Release Channels**: **BooksOS Hub** enforces `DEVELOPMENT` -> `PRE-RELEASE` -> `PUBLISHED` promotion gates (direct `DEVELOPMENT` -> `PUBLISHED` promotion is blocked in both TypeScript and `firestore.rules`).
- **Protected Core Modules**: `installer` and `security` remain permanently enabled so an ISO never ships without an installer or security boundary.
- **Database Schema**: Validated server-side by `firestore.rules` (strict field allowlists, size bounds, type validation, and default-deny fallback).

### Using BOOKS OS AI for Live Edits
1. Open **BooksOS AI** (or click **Ask AI to Edit** inside **Garuda ISO Studio**).
2. Ask in plain language (e.g. *"Enable VirtualBox guest bundle in Garuda ISO"* or *"Update gaming module instructions for Vulkan & MangoHud"*).
3. Review or edit fields directly inside the confirmation card, then click **Approve & Apply Live**.

---

## 5. Garuda Linux `.ISO` Rewiring & Build Documentation

### Host Prerequisites (Arch Linux or Garuda Linux x86_64)
Binary `.iso` files cannot be compiled inside a web browser; run the build on an x86_64 Arch/Garuda host:

```bash
sudo pacman -Syu --needed archiso squashfs-tools python grub efibootmgr dosfstools
```

### One-Archive Build Workflow (`booksos-garuda-iso-kit.tar`)
1. In **Garuda ISO Studio**, click **Download ISO Kit (.tar)**.
2. On your Arch/Garuda Linux host, copy the archive into the repo root and unpack:
   ```bash
   tar -xf booksos-garuda-iso-kit.tar
   ```
3. Run the ISO builder with your Admin manifest:
   ```bash
   sudo ./BooksOS-Linux-ISO/build_iso.sh ./booksos-garuda-iso-profile.json
   ```
4. Verify the output checksum:
   ```bash
   (cd BooksOS-Linux-ISO/out && sha256sum -c SHA256SUMS.txt)
   ```

### How `build_iso.sh` & `booksos-rewire.sh` Apply Your Options
- `build_iso.sh` stages a clean temporary build tree, embeds `rewire-manifest.json` and `GARUDA_ISO_INSTRUCTIONS.md` into `airootfs/etc/booksos/`, merges `packages.x86_64`, updates `iso_name` in `profiledef.sh`, and executes `mkarchiso`.
- `booksos-rewire.sh` executes at live boot or Calamares install to:
  - Enable `ufw` (deny incoming, allow outgoing), `NetworkManager.service`, `sddm.service`, and `grub-btrfsd.service`.
  - Detect VirtualBox (`vboxservice.service`) or QEMU/KVM (`qemu-guest-agent.service`) automatically.
  - Enable or disable each app's `systemd` unit from `/etc/booksos/rewire-manifest.json`.
  - Create a baseline Snapper root snapshot and write `/etc/skel/.config/booksos-desktop.conf`.

### Package Bundles
- **Garuda / Arch Base + linux-zen + Btrfs** (`core_zen`, Selected): linux-zen low-latency kernel, btrfs-progs, Snapper, grub-btrfs, and Calamares UEFI installer. — Packages: `base linux-zen linux-zen-headers btrfs-progs snapper grub-btrfs calamares`
- **Midnight Blue KDE Plasma + Left Taskbar** (`plasma_midnight`, Selected): Hybrid Windows 7/11 Plasma shell, SDDM login, Dolphin file bridge, and Chromium PWA kiosk host. — Packages: `xorg wayland plasma-meta sddm konsole dolphin kate chromium`
- **Gaming & Emulation Stack** (`gaming_stack`, Selected): Steam, RetroArch, GameMode, MangoHud frame-time overlay, Gamescope compositor, and PipeWire audio. — Packages: `steam gamemode lib32-gamemode mangohud gamescope retroarch pipewire`
- **Garuda Play-Compute & Idle Daemon** (`play_compute`, Selected): Python idle-compute worker daemon yielding immediately on emulator/game PID detection. — Packages: `python nodejs npm usbutils`
- **Firewall, Network & Android ADB Bridge** (`security_net`, Selected): UFW stateful firewall, NetworkManager, BlueZ Bluetooth, and Android USB-C OTG / ADB tooling. — Packages: `ufw networkmanager bluez bluez-utils android-tools`
- **VirtualBox Guest & VM Integration** (`vbox_guest`, Selected): VirtualBox Guest Additions (shared clipboard, VMSVGA auto-resize, shared folders) and QEMU guest agent. — Packages: `virtualbox-guest-utils xf86-video-vmware qemu-guest-agent`

### Current Live Instructions
```markdown
# BOOKS OS — Garuda Linux ISO Build, VirtualBox & Rewiring Instructions
1. Prepare a 64-bit Arch or Garuda Linux host with archiso, squashfs-tools, and dosfstools installed.
2. Optional: Export `booksos-garuda-iso-profile.json` from OS Installer to pass your Admin app/instruction overrides directly into the ISO.
3. Run `sudo ./BooksOS-Linux-ISO/build_iso.sh [path/to/booksos-garuda-iso-profile.json]` to assemble the squashfs root and generate `out/booksos-garuda-gaming-1.0-x86_64.iso` + `SHA256SUMS.txt`.
4. Test in VirtualBox with `./BooksOS-Linux-ISO/virtualbox/setup_vbox_vm.sh` (UEFI, VMSVGA 3D, Guest Additions auto-enabled) or QEMU KVM before flashing to USB-C OTG media.
5. Verify the SHA-256 digest in BOOKS Mobile, then boot in UEFI mode and complete the 10-step Calamares Btrfs (@, @home, @snapshots) installer (`booksos-rewire.sh --apply`).
```

### Module Rewiring Matrix (13 Modules)
| Module | ID | State | systemd Unit | ISO Mount | Packages |
| :--- | :--- | :--- | :--- | :--- | :--- |
| BOOKS Engine | `engine` | Enabled | `booksos-engine.service` | `/usr/local/bin/booksos-rewire.sh` | `gamemode, cpupower, lm_sensors` |
| BooksOS AI | `assistant` | Enabled | `booksos-shell.service` | `/opt/booksos/server.ts` | `nodejs, chromium` |
| Gaming Center | `gaming` | Enabled | `gamemoded.service` | `/etc/xdg/MangoHud/MangoHud.conf` | `steam, retroarch, mangohud, gamescope` |
| Compute & Mining | `mining` | Enabled | `garuda-play-compute.service` | `/etc/systemd/user/garuda-play-compute.service` | `python` |
| BooksOS Library | `library` | Enabled | `booksos-shell.service` | `/home/booksuser/Books` | `chromium, okular` |
| Workspace | `productivity` | Enabled | `booksos-shell.service` | `/home/booksuser/Documents` | `kate, chromium` |
| Files & Storage | `files` | Enabled | `udisks2.service` | `/etc/fstab` | `dolphin, btrfs-progs` |
| Connectivity | `connectivity` | Enabled | `NetworkManager.service` | `/etc/NetworkManager/NetworkManager.conf` | `networkmanager, bluez, usbutils` |
| BOOKS Mobile | `mobile` | Enabled | `adb.service` | `/BooksOS-Android-App` | `android-tools, dosfstools` |
| OS Installer | `installer` | Enabled | `calamares.service` | `/etc/calamares/settings.conf` | `calamares, grub, efibootmgr` |
| Security Center | `security` | Enabled | `ufw.service` | `/etc/ufw/ufw.conf` | `ufw, pacman` |
| Recovery Manager | `recovery` | Enabled | `snapper-timeline.timer` | `/etc/snapper/configs/root` | `snapper, snap-pac, grub-btrfs` |
| BooksOS Hub | `hub` | Enabled | `booksos-shell.service` | `/etc/booksos/rewire-manifest.json` | `pacman` |

### BOOKS Engine (`engine`)
- **Status**: Enabled
- **systemd Unit**: `booksos-engine.service`
- **ISO Mount Path**: `/usr/local/bin/booksos-rewire.sh`
- **Pacman Packages**: `gamemode`, `cpupower`, `lm_sensors`
- **Rewired Behavior**: Drives cgroup CPU slice split (Gaming vs Compute) and thermal floor enforcement.
- **Build & Runtime Instructions**: Use CPUWeight and lm-sensors thermal floor limits to enforce user Gaming vs Compute slice ratios.

### BooksOS AI (`assistant`)
- **Status**: Enabled
- **systemd Unit**: `booksos-shell.service`
- **ISO Mount Path**: `/opt/booksos/server.ts`
- **Pacman Packages**: `nodejs`, `chromium`
- **Rewired Behavior**: Runs local Express Gemini proxy (:3000) with confirmation-gated OS tool calls.
- **Build & Runtime Instructions**: Inject GEMINI_API_KEY via systemd EnvironmentFile; never ship secrets inside squashfs.

### Gaming Center (`gaming`)
- **Status**: Enabled
- **systemd Unit**: `gamemoded.service`
- **ISO Mount Path**: `/etc/xdg/MangoHud/MangoHud.conf`
- **Pacman Packages**: `steam`, `retroarch`, `mangohud`, `gamescope`
- **Rewired Behavior**: Launches native Steam/Proton games, RetroArch cores, and MangoHud telemetry.
- **Build & Runtime Instructions**: Enable [multilib] in pacman.conf for Steam and lib32-gamemode; verify Vulkan ICD before launch.

### Compute & Mining (`mining`)
- **Status**: Enabled
- **systemd Unit**: `garuda-play-compute.service`
- **ISO Mount Path**: `/etc/systemd/user/garuda-play-compute.service`
- **Pacman Packages**: `python`
- **Rewired Behavior**: Runs Nice=15 / CPUWeight=20 idle compute worker; pauses on active emulator PID.
- **Build & Runtime Instructions**: Always run behind active-game PID arbitration so gaming frame-times take strict priority.

### BooksOS Library (`library`)
- **Status**: Enabled
- **systemd Unit**: `booksos-shell.service`
- **ISO Mount Path**: `/home/booksuser/Books`
- **Pacman Packages**: `chromium`, `okular`
- **Rewired Behavior**: Mounts ~/Books Btrfs subvolume with offline IndexedDB cache and Gemini study tools.
- **Build & Runtime Instructions**: Store EPUB/PDF assets in ~/Books with Btrfs zstd compression and offline service worker cache.

### Workspace (`productivity`)
- **Status**: Enabled
- **systemd Unit**: `booksos-shell.service`
- **ISO Mount Path**: `/home/booksuser/Documents`
- **Pacman Packages**: `kate`, `chromium`
- **Rewired Behavior**: Syncs Notes & Tasks to Cloud Firestore and local Markdown files under ~/Documents.
- **Build & Runtime Instructions**: Keep Notes and Tasks synced to Cloud Firestore with local Markdown backup.

### Files & Storage (`files`)
- **Status**: Enabled
- **systemd Unit**: `udisks2.service`
- **ISO Mount Path**: `/etc/fstab`
- **Pacman Packages**: `dolphin`, `btrfs-progs`
- **Rewired Behavior**: Inspects Btrfs subvolumes, computes local SHA-256 digests, and opens Dolphin.
- **Build & Runtime Instructions**: Use lsblk and btrfs subvolume list to inspect mounted partitions and local file hashes.

### Connectivity (`connectivity`)
- **Status**: Enabled
- **systemd Unit**: `NetworkManager.service`
- **ISO Mount Path**: `/etc/NetworkManager/NetworkManager.conf`
- **Pacman Packages**: `networkmanager`, `bluez`, `usbutils`
- **Rewired Behavior**: Bridges Wi-Fi, Bluetooth, evdev Gamepads, and USB-C OTG hardware probing.
- **Build & Runtime Instructions**: Enable NetworkManager and bluetooth.service; inspect USB controllers via lsusb.

### BOOKS Mobile (`mobile`)
- **Status**: Enabled
- **systemd Unit**: `adb.service`
- **ISO Mount Path**: `/BooksOS-Android-App`
- **Pacman Packages**: `android-tools`, `dosfstools`
- **Rewired Behavior**: Stages booksos-garuda-gaming-x86_64.iso for Android USB-C OTG / EtchDroid & ADB.
- **Build & Runtime Instructions**: Verify SHA-256 checksum on Android before staging ISO to USB-C flash drive or launching BooksOS PWA.

### OS Installer (`installer`)
- **Status**: Enabled
- **systemd Unit**: `calamares.service`
- **ISO Mount Path**: `/etc/calamares/settings.conf`
- **Pacman Packages**: `calamares`, `grub`, `efibootmgr`
- **Rewired Behavior**: Executes 10-step Calamares UEFI + Btrfs (@, @home, @snapshots) install + chroot rewire.
- **Build & Runtime Instructions**: Calamares runs shellprocess@booksos_rewire in target chroot to configure UFW, SDDM, and Snapper.

### Security Center (`security`)
- **Status**: Enabled
- **systemd Unit**: `ufw.service`
- **ISO Mount Path**: `/etc/ufw/ufw.conf`
- **Pacman Packages**: `ufw`, `pacman`
- **Rewired Behavior**: Enforces default-deny incoming UFW policy, Pacman updates, and Google Auth identity.
- **Build & Runtime Instructions**: Enable ufw default deny incoming and restrict systemConfig/garudaIso writes to verified admin.

### Recovery Manager (`recovery`)
- **Status**: Enabled
- **systemd Unit**: `snapper-timeline.timer`
- **ISO Mount Path**: `/etc/snapper/configs/root`
- **Pacman Packages**: `snapper`, `snap-pac`, `grub-btrfs`
- **Rewired Behavior**: Takes pre/post Pacman Btrfs snapshots and regenerates GRUB rollback boot entries.
- **Build & Runtime Instructions**: Verify snap-pac and grub-btrfsd.service are enabled so every update gets a bootable rollback.

### BooksOS Hub (`hub`)
- **Status**: Enabled
- **systemd Unit**: `booksos-shell.service`
- **ISO Mount Path**: `/etc/booksos/rewire-manifest.json`
- **Pacman Packages**: `pacman`
- **Rewired Behavior**: Coordinates Garuda Linux ISO options, AOSP Cuttlefish phase tracker, and Android companion.
- **Build & Runtime Instructions**: Use BooksOS Hub to audit active module wiring, AOSP foundation gates, and Garuda ISO state.

---

## 6. VirtualBox & QEMU/KVM Test Bench Guide

### Provisioning & Booting in VirtualBox
Run the included provisioning script on a host with VirtualBox installed:

```bash
chmod +x ./setup_vbox_vm.sh
./setup_vbox_vm.sh ./BooksOS-Linux-ISO/out/booksos-garuda-gaming-1.0-x86_64.iso
```

**VirtualBox Hardware Profile Configured Automatically**:
- Firmware: UEFI (`--firmware efi`)
- CPU & RAM: 4 vCPUs, 8192 MB RAM
- Graphics: `vmsvga` with 128 MB VRAM and 3D acceleration enabled
- Integration: Bidirectional clipboard & drag-and-drop (`virtualbox-guest-utils` + `vboxservice.service`)
- Storage: 64 GB VDI SATA disk + SATA DVD drive attached to your built `.iso`

### Testing in QEMU/KVM
```bash
qemu-system-x86_64 -enable-kvm -m 8192 -smp 4 -cpu host -vga virtio -display gtk,gl=on -bios /usr/share/edk2/x64/OVMF.4m.fd -cdrom ./BooksOS-Linux-ISO/out/booksos-garuda-gaming-1.0-x86_64.iso
```

---

## 7. Android Companion & AOSP Firmware Documentation

### A. Chrome PWA & Windows USB Sideload (`BooksOS-Android-App/`)
- **Recommended (No Root)**: Install the BOOKS OS PWA from Chrome on Android using the QR code in **BOOKS Mobile**.
- **Native APK Wrapper**: Open `BooksOS-Android-App/` in Android Studio, build the debug APK, and sideload over USB debugging:
  ```powershell
  .\adb.exe install -r app\build\outputs\apk\debug\app-debug.apk
  ```

### B. No-Root USB-C OTG ISO Verification
- Web browsers cannot write raw block devices directly. Verify your `.iso` SHA-256 checksum inside **BOOKS Mobile**, then use an Android `UsbManager` writer (such as EtchDroid) for safe USB-C OTG flashing after backing up the target drive.

### C. AOSP Cuttlefish Foundation (`BooksOS-Firmware/`)
Target branch: `android17-qpr2-release` · Virtual target: `booksos_cf_x86_64` (inherits `aosp_cf_x86_64_only_phone`).

Required build scripts under `BooksOS-Firmware/build/scripts/`:
1. `init_aosp.sh` — Initializes upstream AOSP workspace + `manifest/booksos.xml`.
2. `build_cuttlefish_baseline.sh` — Builds unmodified Cuttlefish baseline.
3. `build_booksos_cuttlefish.sh` — Links `device/booksos`, `BooksOSLauncher`, `frameworks/booksos`, and `build/configuration/booksos_common.mk`.
4. `test_cuttlefish_boot.sh` — Launches Cuttlefish under `/dev/kvm` and asserts `sys.boot_completed=1`.

Physical smartphone flashing remains gated behind `BooksOS-Firmware/docs/DEVICE_QUALIFICATION_TEMPLATE.md`.

---

## 8. Pre-Flight & Troubleshooting Checklist

- **Phone not showing latest build**: Ensure you published the latest app version to the Shared App URL, reopen Chrome PWA on the phone, or tap **Check App Update** in **BOOKS Mobile** / **Recovery Manager**.
- **Desktop & Phone out of sync**: Confirm both devices are signed in with the same verified Google account and online; check **Last snapshot sync** inside **Recovery Manager**.
- **Admin controls locked**: Only `administrator112326@gmail.com` (or UIDs delegated in **Security Center**) can edit Garuda ISO config and module overrides.
- **VirtualBox black screen / low resolution**: Ensure `vbox_guest` bundle is selected in **Garuda ISO Studio** and `--graphicscontroller vmsvga --accelerate3d on` is active via `setup_vbox_vm.sh`.
