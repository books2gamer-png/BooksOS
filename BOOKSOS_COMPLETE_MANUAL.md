# BOOKS OS — Complete User Manual & System Documentation

**Manual Revision Digest**: `rev-749345cf21dd`  
**Last Auto-Synced**: 2026-12-17T22:34:25.268Z  
**Active Web / Phone PWA URL**: [https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app](https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app)  
**Shared Published App**: [https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app](https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app)  
**Development App**: [https://ais-dev-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app](https://ais-dev-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app)  
**Target Garuda ISO**: `booksos-garuda-gaming-1.0-x86_64.iso` (`linux-zen`, 0 saved revision(s))  
**Current Policy Snapshot**: 70% Gaming / 30% Compute (`balanced`, Thermal Cap 82°C, Mode: `desktop`, Workspace: `W1`)

> **Automatic Update Notice**: This manual automatically recalculates its revision digest and live sections whenever Garuda ISO settings, module overrides, workload policies, release channels, interface modes, or VMware/Phone bridge profiles change, and regenerates `/BOOKSOS_COMPLETE_MANUAL.md` on project builds (`npm run sync:manual`).

---

## 1. System Architecture & Automatic Documentation Sync

BOOKS OS links six integrated layers:

1. **Web & Phone PWA Shell (`src/` + `vite-plugin-pwa`)**: Provides the 13-module Midnight Blue desktop shell plus dedicated **Linux Workstation** (`?module=linux`) and **VMware Workstation** (`?module=vmware`) apps, mobile touch ergonomics, offline caching, and Workbox immediate updates (`skipWaiting` + `clientsClaim`).
2. **Real-Time Cloud Control Plane (Firebase Auth + Cloud Firestore `onSnapshot`)**: Syncs user engine policies, interface mode, workspace, notes, tasks, books, recovery snapshots, and shared Admin Garuda ISO settings across desktop and phone.
3. **BOOKS OS AI Live System Control (`server.ts` + `BooksAssistantApp.tsx`)**: Uses Gemini Interactions API function tools with inline Admin confirmation cards before modifying any Garuda ISO configuration, module wiring, or workload policy.
4. **Garuda Linux `.ISO` Rewiring Engine (`BooksOS-Linux-ISO/`)**: Packages your live Admin manifest (`booksos-garuda-iso-profile.json`), package selections (`linux_devtools`, `garuda_comfort`, `gpu_controllers`), instructions, VirtualBox script (`setup_vbox_vm.sh`), and VMware `.vmx` into a bootable `mkarchiso` + Calamares + Btrfs/Snapper ISO.
5. **Full Linux Workstation & VMware Console (`LinuxSuiteApp.tsx` + `VmwareApp.tsx`)**: Offers an in-app Konsole Bash workspace, `systemd` service catalog (19 units), Pacman package installer builder, Btrfs/ZRAM/`sysctl` + PipeWire tuner, rootless Podman/Distrobox workflows, VMware Workstation console, and Phone VMware touch bridge.
6. **Mobile, Windows Downloads & Firmware Companions (`BooksOS-Android-App/`, `windowsSoftwareSpec.ts`, `BooksOS-Firmware/`)**: Direct `/api/downloads/*` Windows software links, Linux workstation kit `.tar`, VMware-free Android deployers (ADB, Termux, Waydroid, QEMU/KVM), no-root USB-C OTG SHA-256 verification, and generic AOSP Cuttlefish scaffolding.

---

## 2. Desktop & Phone PWA Setup (Live Sync + Auto-Updates)

### A. Pairing Your Phone via QR Code
1. Open **BOOKS Mobile** inside BOOKS OS.
2. Select **Current URL** (development), **Shared App URL** (published), or **Phone VMware App** (`?module=vmware&view=phone`), then scan the QR code with your phone's camera.
3. Open the link in **Chrome** on Android (or Safari on iOS), tap the menu (`⋮`), and choose **Add to Home screen -> Install**.

### B. Keeping Desktop & Phone Synchronized
1. Sign in with the **same Google account** (`administrator112326@gmail.com` for full Admin ISO control) on both desktop and phone.
2. Real-time Firestore `onSnapshot` listeners keep the following synced automatically:
   - BOOKS Engine policy (`gamingPercent`, `miningPercent`, `performanceProfile`, thermal/battery limits)
   - Interface Mode (`desktop`, `gaming`, `reading`, `productivity`) and Active Workspace (`W1`–`W3`)
   - Recovery Snapshots, Notes, Tasks, Books, Release Channels, and Admin Garuda ISO configuration + revisions
3. **Mobile Navigation Tip**: Tap the **Home** icon in the bottom taskbar on your phone to minimize active windows and access desktop shortcuts and widgets.
4. **Checking for App Updates**: Opening or returning to the phone PWA checks for updated Workbox service workers automatically. You can also tap **Check App Update** in **BOOKS Mobile** or **Recovery Manager**, or tap **New BOOKS OS Update Ready — Tap to Reload** when prompted.

---

## 3. Recovery Manager & Snapshot Backups

Open **Recovery Manager** to protect and restore system state:

- **Auto-Snapshot on Updates**: When checked, BOOKS OS automatically writes a recovery snapshot (`pre_update` or `policy_change`) before Garuda ISO config updates, app wiring changes, or engine policy updates.
- **One-Tap Restore State**: Click **Restore State** on any Workspace Recovery Snapshot to revert your BOOKS Engine allocation split and profile live across synced devices.
- **Portable Full-System Snapshot Bundles (`.booksos-snapshot.json`)**:
  - Click **Export Snapshot JSON** to save a complete local backup containing your mode, workspace, engine policy, notes, tasks, and Garuda ISO settings (SHA-256 signed when supported).
  - Click **Import Snapshot** to preview a `.booksos-snapshot.json` file and restore it in one click.
- **Admin Garuda ISO Revision Rollback**: Admins can create named ISO snapshots and roll back `systemConfig/garudaIso` + all module overrides from **Recovery Manager** or **Garuda ISO Studio**.

---

## 4. Admin RBAC, Delegation & AI Live Editing

### Required Security Rules & Permissions
- **Primary Admin**: `administrator112326@gmail.com` (requires verified Google Sign-In).
- **Delegated Admins**: Managed exclusively by the Primary Admin inside **Security Center** (`admins/{uid}` collection).
- **Express AI Token Verification**: `POST /api/ai/chat` and `POST /api/ai/read` cryptographically verify Firebase ID Bearer tokens (`RS256`), derive admin privileges server-side, and validate every tool argument.
- **Immutable Audit History**: User actions and Admin ISO/release edits write append-only records to `users/{uid}/auditEvents` and `systemConfig/garudaIso/auditEvents`.
- **Separated Release Channels**: **BooksOS Hub** enforces `DEVELOPMENT` -> `PRE-RELEASE` -> `PUBLISHED` promotion gates with security & regression verification.
- **Protected Core Modules**: `installer` and `security` remain permanently enabled so an ISO never ships without an installer or security boundary.
- **Database Schema**: Validated server-side by `firestore.rules` (strict field allowlists, size bounds, type validation, and default-deny fallback).

### Using BOOKS OS AI for Live Edits
1. Open **BooksOS AI** (or click **Ask AI to Edit** inside **Garuda ISO Studio**).
2. Ask in plain language (e.g. *"Enable VirtualBox guest bundle in Garuda ISO"* or *"Update gaming module instructions for Vulkan & MangoHud"*).
3. Review or edit fields directly inside the confirmation card, then click **Approve & Apply Live** (which also updates this Instruction Manual automatically).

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
  - Enable `ufw` (deny incoming, allow outgoing, plus KDE Connect `1714:1764` and Avahi mDNS `5353/udp`), `NetworkManager.service`, `sddm.service`, `grub-btrfsd.service`, `avahi-daemon.service`, `bluetooth.service`, `power-profiles-daemon.service`, `cups.service`, and `ananicy-cpp.service`.
  - Configure `/etc/systemd/zram-generator.conf` (`zstd` compressed ZRAM swap), write `/etc/sysctl.d/99-booksos-linux.conf` (`vm.max_map_count=2147483642`, `vm.swappiness=10`, `fs.inotify.max_user_watches=524288`, `cake` + `bbr`), enable `podman.socket`, and register the Flathub repository (`flatpak`).
  - Detect VirtualBox (`vboxservice.service`), VMware (`vmtoolsd.service` + `vmware-vmblock-fuse.service`), or QEMU/KVM (`qemu-guest-agent.service`) automatically.
  - Enable or disable each app's `systemd` unit from `/etc/booksos/rewire-manifest.json`.
  - Create a baseline Snapper root snapshot, write Plasma comfort defaults (`/etc/skel/.config/kdeglobals`, `kcminputrc`, `kwinrc`, `booksos-desktop.conf` with double-click files, NumLock on, and Night Light), and install `/usr/local/bin/booksos-comfort-extras.sh` for optional Chaotic-AUR GUI tools (`paru`, `btrfs-assistant`, `octopi`, `protonup-qt`, `heroic-games-launcher-bin`, `flatseal`, `xpadneo-dkms`).

### Full Linux Workstation (`LinuxSuiteApp` · `?module=linux`)
- **Konsole Bash Shell**: Interactive virtual Linux shell wired to live BOOKS OS state (`fastfetch`, `uname -a`, `ls`/`cd`/`mkdir`/`touch`/`cat`/`rm`, `systemctl status`, `pacman -Ss`/`pacman -Q`, `btrfs subvolume list /`, `snapper list`, `ufw status`, `free -h`, `podman ps`).
- **`systemd` Service Catalog (19 Services)**: Inspect unit roles across Core, Gaming & Audio, Desktop & Comfort, Containers & SSH, and Hypervisors (`podman.socket`, `sshd.service`, `gamemoded.service`, `grub-btrfsd.service`).
- **Pacman Package Browser & Installer Builder**: Search across all 12 Garuda ISO bundles (including `linux_devtools`), stage custom selections, and export an executable `install-linux-packages.sh`.
- **Btrfs, ZRAM, `sysctl` & PipeWire Tuner**: Tune `vm.max_map_count`, `vm.swappiness`, `fs.inotify.max_user_watches`, ZRAM %, PipeWire clock quantum (`256`/`512`/`1024`), rootless Podman/Distrobox, hardened SSH, and UFW posture.
- **Direct Workstation Downloads**:
  - `booksos-linux-workstation-kit.tar` (`/api/downloads/booksos-linux-workstation-kit.tar`) — Complete workstation script, `99-booksos-linux.conf`, package installer, and reference Btrfs `fstab`
  - `setup-full-linux-workstation.sh` (`/api/downloads/setup-full-linux-workstation.sh`) — One-command Garuda/Arch Linux workstation setup script
  - `99-booksos-linux.conf` (`/api/downloads/99-booksos-linux.conf`) — Kernel `sysctl` tuning drop-in

### Package Bundles
- **Garuda / Arch Base + linux-zen + Btrfs** (`core_zen`, Selected): linux-zen low-latency kernel, btrfs-progs, Snapper, grub-btrfs, and Calamares UEFI installer. — Packages: `base linux-zen linux-zen-headers btrfs-progs snapper grub-btrfs calamares`
- **Midnight Blue KDE Plasma + Left Taskbar** (`plasma_midnight`, Selected): Hybrid Windows 7/11 Plasma shell, SDDM login, Dolphin file bridge, and Chromium PWA kiosk host. — Packages: `xorg wayland plasma-meta sddm konsole dolphin kate chromium`
- **Gaming & Emulation Stack** (`gaming_stack`, Selected): Steam, RetroArch, GameMode, MangoHud frame-time overlay, Gamescope compositor, and PipeWire audio. — Packages: `steam gamemode lib32-gamemode mangohud gamescope retroarch pipewire`
- **Console & Classic Mac Emulators (Dolphin, PCSX2, RPCS3, GBA, C64/Mac)** (`emulators_suite`, Optional): Dolphin (GC/Wii), PCSX2 (PS2), RPCS3 (PS3), NanoBoyAdvance (GBA), Denise (C64/Amiga), SheepShaver, and Mini vMac hooks. — Packages: `dolphin-emu pcsx2 libretro-core-info sdl2 qt6-base`
- **Android Runtime & Virtualization Tooling (Waydroid / QEMU)** (`android_containers`, Optional): Containerized Android apps on Garuda Wayland (Waydroid) plus QEMU/KVM virtualization for Android-x86 / Bliss OS. — Packages: `waydroid lxc python-gbinder qemu-full`
- **Garuda Play-Compute & Idle Daemon** (`play_compute`, Selected): Python idle-compute worker daemon yielding immediately on emulator/game PID detection. — Packages: `python nodejs npm usbutils`
- **Firewall, Network & Android ADB Bridge** (`security_net`, Selected): UFW stateful firewall, NetworkManager, BlueZ Bluetooth, and Android USB-C OTG / ADB tooling. — Packages: `ufw networkmanager bluez bluez-utils android-tools`
- **Garuda Comfort Pack (Apps, Phone Sync, ZRAM & Snapshot UI)** (`garuda_comfort`, Selected): Flatpak/Discover GUI apps, KDE Connect phone sync, Avahi .local discovery, ZRAM + ananicy-cpp smoothness, fonts/emoji, archives, media, printing, and power slider. — Packages: `flatpak discover packagekit-qt6 kdeconnect avahi nss-mdns ark gwenview okular vlc spectacle noto-fonts noto-fonts-emoji ttf-jetbrains-mono-nerd papirus-icon-theme kvantum zram-generator ananicy-cpp power-profiles-daemon reflector cups system-config-printer`
- **Plug-and-Play GPUs, 32-bit Vulkan & Controllers** (`gpu_controllers`, Selected): Mesa & 32-bit Vulkan ICD loaders for Steam/Proton, Lutris launcher, and game-devices-udev controller rules. — Packages: `mesa lib32-mesa vulkan-radeon vulkan-intel vulkan-icd-loader lib32-vulkan-icd-loader lutris game-devices-udev`
- **Full Linux Dev, Containers & CLI Suite** (`linux_devtools`, Selected): Podman + Distrobox rootless containers, OpenSSH, tmux, Neovim, btop, fastfetch, WireGuard, base-devel & CLI utilities. — Packages: `base-devel podman distrobox openssh tmux neovim htop btop fastfetch curl wget unzip p7zip rsync wireguard-tools man-db`
- **VirtualBox Guest & VM Integration** (`vbox_guest`, Selected): VirtualBox Guest Additions (shared clipboard, VMSVGA auto-resize, shared folders) and QEMU guest agent. — Packages: `virtualbox-guest-utils xf86-video-vmware qemu-guest-agent`
- **VMware Workstation / Fusion / ESXi (Open VM Tools)** (`vmware_guest`, Optional): Full open-vm-tools guest daemon (vmtoolsd, vmblock-fuse drag/drop, SVGA 3D, and mouse sync) for VMware hypervisors. — Packages: `open-vm-tools xf86-video-vmware xf86-input-vmmouse gtkmm3`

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

## 6. VirtualBox, VMware Workstation & QEMU/KVM Test Bench Guide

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

### Booting in VMware Workstation / Fusion / ESXi
- Open the exported `booksos-garuda.vmx` file from the ISO Kit (or **OS Installer**), which sets `firmware = "efi"`, `guestOS = "other6xlinux-64"`, `svga.present = "TRUE"`, `mks.enable3d = "TRUE"`, and `ethernet0.virtualDev = "vmxnet3"`.
- Select the `vmware_guest` bundle in **Garuda ISO Studio** to include [open-vm-tools](https://github.com/vmware/open-vm-tools), `xf86-video-vmware`, and `xf86-input-vmmouse`.
- On boot, `booksos-rewire.sh` detects `systemd-detect-virt = vmware` and automatically enables `vmtoolsd.service` and `vmware-vmblock-fuse.service`.
- **Default Guest Profiles**: `BOOKS OS — Garuda Gaming 1.0`, `Bliss OS / Android-x86`, and `Archiso ISO Build Workstation`.

### Testing in QEMU/KVM
```bash
qemu-system-x86_64 -enable-kvm -m 8192 -smp 4 -cpu host -vga virtio -display gtk,gl=on -bios /usr/share/edk2/x64/OVMF.4m.fd -cdrom ./BooksOS-Linux-ISO/out/booksos-garuda-gaming-1.0-x86_64.iso
```

---

## 7. Phone VMware App & Host Bridge (`?module=vmware&view=phone`)

- **Direct Phone Console URL**: [https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app/?module=vmware&view=phone](https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app/?module=vmware&view=phone)
- **Active Bridge Mode**: `remote_vmware_host` · Host: `192.168.1.100` · VNC `5900` · noVNC `6080` · `vmrest` `8697`
- **Touch-First Phone Controller (`VmwareApp.tsx`)**: Includes a responsive touch pointer trackpad, 44px+ virtual VM keys (`Ctrl+Alt+Del`, `Esc`, `Tab`, `Super`, `Alt+F4`, `F11`), text dispatcher, QR phone pairing, and per-VM `RemoteDisplay.vnc` toggles.
- **Native Android Kotlin VMware Tab (`BooksOS-Android-App`)**: Provides phone ABI/RAM/storage inspection, VNC/noVNC/`vmrc://` console launchers, and detected Android VNC/VMware clients.
- **Downloadable Bridge & Phone Runner Artifacts**:
  - `booksos-vmware-phone-app-kit.tar` (`/api/downloads/booksos-vmware-phone-app-kit.tar`) — Complete Phone VMware bridge bundle
  - `Start-VMware-Phone-Bridge.ps1` (`/api/downloads/Start-VMware-Phone-Bridge.ps1`) — Windows VMware Workstation `vmrest` + firewall + VNC helper
  - `start-vmware-phone-bridge.sh` (`/api/downloads/start-vmware-phone-bridge.sh`) — Linux/macOS VMware `vmrest` + `websockify` noVNC bridge
  - `run-vmware-vmdk-on-phone.sh` (`/api/downloads/run-vmware-vmdk-on-phone.sh`) — Run `.vmdk` / `.iso` directly on phone via Termux + QEMU
  - `booksos-phone-remote.vmx` (`/api/downloads/booksos-phone-remote.vmx`) — Pre-configured `.vmx` snippet enabling `RemoteDisplay.vnc`

---

## 8. Windows 10/11 Downloadable App & Software Center (22 Items)

Every Windows-related desktop app launcher, Android USB deployer, hypervisor script, Phone VMware bridge, and emulator installer is exposed via **BooksOS Hub -> Windows Downloads** and direct `/api/downloads/*` routes:

### Desktop App (5)
- **BOOKS OS Windows Software Suite (.tar)** (`booksos-windows-software-suite.tar`): All-in-one archive with desktop app installer, .bat launcher, ADB deployer, Winget setup, VirtualBox, QEMU, and VMware configs. — Link: `/api/downloads/booksos-windows-software-suite.tar?iso=booksos-garuda-gaming-1.0-x86_64.iso`
- **Windows Desktop App Installer (.ps1)** (`Install-BooksOS-Windows-App.ps1`): Creates Windows Desktop & Start Menu shortcuts launching BOOKS OS as a standalone Edge/Chrome desktop window. — Link: `/api/downloads/Install-BooksOS-Windows-App.ps1`
- **Windows Quick App Launcher (.bat)** (`Launch-BooksOS-Desktop.bat`): Double-click Windows batch file that launches BOOKS OS in standalone app mode without changing PowerShell policy. — Link: `/api/downloads/Launch-BooksOS-Desktop.bat`
- **Windows Desktop App Shortcut (.url)** (`BOOKS-OS-Windows.url`): Standard Windows Internet Shortcut file ready to drag onto your Desktop or Taskbar. — Link: `/api/downloads/BOOKS-OS-Windows.url`
- **Windows Winget Tooling Installer (.ps1)** (`Install-Windows-Tooling.ps1`): Installs Android Studio, ADB Platform Tools, VirtualBox, QEMU, RetroArch, Dolphin, and Steam via winget. — Link: `/api/downloads/Install-Windows-Tooling.ps1`

### Android & USB (4)
- **BooksOS Android Companion Source (.tar)** (`BooksOS-Android-App.tar`): Complete Kotlin/Gradle project (`BooksOS-Android-App/`) ready to extract and open in Android Studio on Windows. — Link: `/api/downloads/BooksOS-Android-App.tar`
- **Windows Android USB Deployer (.ps1)** (`deploy_android_adb.ps1`): Zero-VMware PowerShell script that builds, verifies SHA-256, and sideloads the companion APK via adb.exe. — Link: `/api/downloads/deploy_android_adb.ps1`
- **Android Studio for Windows (Official)**: Official Windows IDE & Gradle builder for compiling BooksOS-Android-App into an APK. — Link: `https://developer.android.com/studio#downloads`
- **Android SDK Platform-Tools Windows (.zip)**: Official Google direct Windows ZIP download containing adb.exe and fastboot.exe. — Link: `https://dl.google.com/android/repository/platform-tools-latest-windows.zip`

### Hypervisors (8)
- **Windows VirtualBox Provisioner (.ps1)** (`Setup-VirtualBox-Windows.ps1`): Windows PowerShell VBoxManage.exe script configuring UEFI + VMSVGA 3D + 64 GB VDI for Garuda ISO. — Link: `/api/downloads/Setup-VirtualBox-Windows.ps1?iso=booksos-garuda-gaming-1.0-x86_64.iso`
- **Windows QEMU Launcher (.ps1)** (`Launch-QEMU-Windows.ps1`): Zero-VMware Windows QEMU script supporting Bliss OS / Android-x86 (with ADB port 5555) or Garuda ISO. — Link: `/api/downloads/Launch-QEMU-Windows.ps1?iso=booksos-garuda-gaming-1.0-x86_64.iso`
- **VMware Workstation Profile (.vmx)** (`booksos-garuda.vmx`): Pre-configured UEFI + SVGA 3D + vmxnet3 guest descriptor for VMware Workstation Pro on Windows. — Link: `/api/downloads/booksos-garuda.vmx?iso=booksos-garuda-gaming-1.0-x86_64.iso`
- **Windows VMware Phone Bridge (.ps1)** (`Start-VMware-Phone-Bridge.ps1`): Starts VMware Workstation vmrest API & enables VNC remote display so your phone can control desktop VMs. — Link: `/api/downloads/Start-VMware-Phone-Bridge.ps1`
- **Phone VMware App & Bridge Kit (.tar)** (`booksos-vmware-phone-app-kit.tar`): Complete bundle with Windows/Linux VMware phone bridge scripts, Termux .vmdk phone runner, and VNC .vmx profile. — Link: `/api/downloads/booksos-vmware-phone-app-kit.tar?iso=booksos-garuda-gaming-1.0-x86_64.iso`
- **Oracle VirtualBox for Windows**: Official Windows installer for VirtualBox (free open-source x86_64 hypervisor). — Link: `https://www.virtualbox.org/wiki/Downloads`
- **QEMU 64-bit Windows Installer**: Official 64-bit Windows QEMU binaries linked from qemu.org for VMware-free virtualization. — Link: `https://qemu.weilnetz.de/w64/`
- **VMware Workstation Pro (Windows)**: Broadcom VMware Desktop Hypervisor download page for Windows. — Link: `https://www.vmware.com/products/desktop-hypervisor/workstation-and-fusion`

### Gaming & Emulators (5)
- **RetroArch for Windows**: Official Windows 64-bit installer for the cross-platform emulation hub. — Link: `https://www.retroarch.com/?page=platforms`
- **Dolphin Emulator (Windows x64)**: Official GameCube & Wii emulator Windows builds. — Link: `https://dolphin-emu.org/download/`
- **PCSX2 (Windows Installer)**: Official PlayStation 2 emulator Windows builds. — Link: `https://pcsx2.net/downloads/`
- **RPCS3 (Windows 64-bit)**: Official PlayStation 3 emulator Windows builds. — Link: `https://rpcs3.net/download`
- **Steam for Windows**: Official Steam Windows client download. — Link: `https://store.steampowered.com/about/`

---

## 9. Android Companion, VMware-Free Android Kit & AOSP Firmware

### A. Chrome PWA & VMware-Free Android Deploy Kit (`BooksOS-Android-App/`)
- **Recommended (No Root, No VMware)**: Install the BOOKS OS PWA from Chrome on Android using the QR code in **BOOKS Mobile**.
- **Native APK Wrapper (`BooksOS-Android-App.tar`)**: Includes Jetpack Compose tabs (`Apps`, `VMware`, `Desktop`) and WebView PWA wrapper.
- **VMware-Free Android Kit (`/api/downloads/booksos-vmware-free-android-kit.tar`)**: Bundles `deploy_android_adb.ps1`, `deploy_android_adb.sh`, `deploy_termux_booksos.sh`, `setup_waydroid_booksos.sh`, and `launch_android_kvm.sh`.

### B. No-Root USB-C OTG ISO Verification
- Web browsers cannot write raw block devices directly. Verify your `.iso` SHA-256 checksum inside **BOOKS Mobile**, then use an Android `UsbManager` writer (such as EtchDroid) for safe USB-C OTG flashing after backing up the target drive.

### C. AOSP Cuttlefish Foundation (`BooksOS-Firmware/`)
Target branch: `android17-qpr2-release` · Virtual target: `booksos_cf_x86_64` (inherits `aosp_cf_x86_64_only_phone`).

Repository layout under `BooksOS-Firmware/`:
- `BooksOS-Firmware/README.md` — Architecture and branch overview.
- `BooksOS-Firmware/manifest/` — AOSP `repo` manifest overlays and snapshot pinning workflow.
- `BooksOS-Firmware/device/booksos/generic/` — Cuttlefish-inherited generic product target (`booksos_cf_x86_64`) without unverified proprietary binaries.
- `BooksOS-Firmware/packages/apps/` — User-space BooksOS system applications (`BooksOSLauncher`, planned companion modules).
- `BooksOS-Firmware/frameworks/booksos/` & `BooksOS-Firmware/bootanimation/` — SystemUI resource overlays and branding.
- `BooksOS-Firmware/security/` — SELinux enforcing rules, AVB 2.0 policy, and release signing documentation.
- `BooksOS-Firmware/docs/DEVICE_QUALIFICATION_TEMPLATE.md` — Mandatory qualification gate before targeting any physical smartphone.

---

## 10. Emulators & Android Runtime Destinations (14 Targets)

BOOKS OS does not bundle proprietary BIOS, Mac ROMs, or copyrighted game/OS images. Legal backups and official images are paired via **Gaming Center -> Emulators** with optional Garuda ISO bundles (`emulators_suite`, `android_containers`).

- **RetroArch** (*All-in-One Hub* — Multi-System Hub (SNES / GBA / Genesis / PS1 / Arcade)): Cross-platform frontend and all-in-one emulation hub with cores covering many retro consoles. ([RetroArch](https://www.retroarch.com/) · [Libretro Docs](https://docs.libretro.com/)) — Install: `sudo pacman -S retroarch libretro-core-info`
- **Dolphin** (*Consoles* — GameCube / Wii): GameCube and Wii emulator with high-resolution rendering, netplay, and shader compilation. ([Dolphin](https://dolphin-emu.org/) · [Arch Wiki](https://wiki.archlinux.org/title/Dolphin_Emulator)) — Install: `sudo pacman -S dolphin-emu`
- **PCSX2** (*Consoles* — PlayStation 2): PlayStation 2 emulator featuring Vulkan renderer, widescreen patches, and per-game profiles. ([PCSX2](https://pcsx2.net/) · [Docs](https://pcsx2.net/docs/)) — Install: `sudo pacman -S pcsx2`
- **RPCS3** (*Consoles* — PlayStation 3): Open-source PlayStation 3 emulator and debugger with Vulkan pipeline caching. ([RPCS3](https://rpcs3.net/) · [Quickstart](https://rpcs3.net/quickstart)) — Install: `paru -S rpcs3-bin`
- **NanoBoyAdvance** (*Consoles* — Game Boy Advance): Cycle-accurate Game Boy Advance emulator focused on hardware research, save states, and audio mixing. ([GitHub](https://github.com/nba-emu/NanoBoyAdvance)) — Install: `paru -S nanoboyadvance-git`
- **DuckStation** (*Consoles* — PlayStation (PS1)): Fast, accurate PS1 emulator with PGXP geometry correction and upscaling. ([DuckStation](https://www.duckstation.org/)) — Install: `paru -S duckstation-git`
- **Denise** (*Microcomputers & Classic Macs* — Commodore 64 / Amiga): Cycle-accurate Commodore 64 and Amiga emulator with shader support and run-ahead. ([SourceForge](https://sourceforge.net/projects/deniseemu/) · [Bitbucket](https://bitbucket.org/piciji/denise/)) — Install: `paru -S denise`
- **SheepShaver** (*Microcomputers & Classic Macs* — PowerPC Macintosh (Mac OS 7.5.2–9.0.4)): Open-source PowerPC Macintosh emulator (Mac OS 7.5.2–9.0.4, requires a Mac ROM). ([SheepShaver](https://sheepshaver.cebix.net/) · [E-Maculation](https://www.emaculation.com/doku.php/sheepshaver)) — Install: `paru -S sheepshaver-git`
- **Mini vMac** (*Microcomputers & Classic Macs* — Early Black-and-White Macs (Macintosh Plus / 128K / II)): Lightweight emulator for early black-and-white Macs (such as Macintosh Plus). ([Gryphel / Mini vMac](https://www.gryphel.com/c/minivmac/)) — Install: `paru -S minivmac`
- **DOSBox Staging** (*Microcomputers & Classic Macs* — x86 DOS / Vintage PC): Modernized DOS emulator with OPL3, MT-32 MIDI, CRT shaders, and USB gamepad support. ([DOSBox Staging](https://dosbox-staging.github.io/)) — Install: `sudo pacman -S dosbox-staging`
- **MAME Libretro** (*Classic Arcade* — Classic Arcade Systems): Multi-machine arcade preservation core integrated into RetroArch. ([MAMEdev](https://www.mamedev.org/)) — Install: `sudo pacman -S mame`
- **Waydroid & Anbox** (*Android* — Android Container on Garuda / Arch Linux): Container/Linux-native approaches often discussed for running Android apps on Garuda/Arch (Waydroid setup can take extra config). ([Waydroid Docs](https://docs.waydro.id/) · [Arch Waydroid](https://wiki.archlinux.org/title/Waydroid) · [Anbox](https://anbox.io/)) — Install: `sudo pacman -S waydroid && sudo waydroid init -s GAPPS`
- **Android Studio & Genymotion** (*Android* — Official AVD & Device Testing Environments): Useful if you want official AVD/device tooling or testing environments rather than casual gaming. ([Android Studio](https://developer.android.com/studio) · [Genymotion](https://www.genymotion.com/)) — Install: `paru -S android-studio genymotion`
- **Android-x86 / Bliss OS** (*Android* — Bootable / Virtualized x86_64 Android OS): OS-level alternatives if you'd rather boot or virtualize Android directly via QEMU/KVM or UEFI dual-boot. ([Bliss OS](https://blissos.org/) · [Android-x86](https://www.android-x86.org/)) — Install: `sudo pacman -S qemu-full edk2-ovmf`

---

## 11. Release Channels Status

| Channel | Version | Regression | Security Review | Environment URL |
| :--- | :--- | :--- | :--- | :--- |
| `DEVELOPMENT` | `v1.1.0-dev` | Passed | Approved | [https://ais-dev-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app](https://ais-dev-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app) |
| `PUBLISHED` | `v1.0.0` | Passed | Approved | [https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app](https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app) |

---

## 12. Automatic Manual Change Log

Tracked automatically whenever BOOKS OS configuration, engine policy, release channels, modes, workspaces, or VMware/Phone bridge profiles are updated:

- `2026-12-17T22:34:25.268Z` · `rev-749345cf21dd` · **system_sync**: Synchronized baseline manual with current Garuda ISO, Windows downloads, Phone VMware bridge, AOSP layout, and 14 emulator/Android destinations.

---

## 13. Pre-Flight & Troubleshooting Checklist

- **Phone not showing latest build**: Ensure the latest version is published to the Shared App URL ([https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app](https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app)), reopen Chrome PWA on the phone, or tap **Check App Update** in **BOOKS Mobile** / **Recovery Manager**.
- **Manual missing recent edit**: Open **BooksOS Hub -> Instruction Manual** and confirm the Revision Digest updated; click **Download Manual (.md)** or hit `/api/downloads/BOOKSOS_COMPLETE_MANUAL.md` for a fresh copy.
- **Desktop & Phone out of sync**: Confirm both devices are signed in with the same verified Google account and online; check **Last snapshot sync** inside **Recovery Manager**.
- **Admin controls locked**: Only `administrator112326@gmail.com` (or UIDs delegated in **Security Center**) can edit Garuda ISO config and module overrides.
- **VirtualBox / VMware black screen**: Ensure `vbox_guest` or `vmware_guest` bundle is selected in **Garuda ISO Studio** and 3D acceleration (`vmsvga` / `svga.present`) is enabled.
