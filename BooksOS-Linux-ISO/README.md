# BooksOS-Linux-ISO — Garuda / Arch Linux ISO Rewiring Profile

**Edition:** BOOKS OS — Linux Gaming Edition 1.0  
**Base:** Garuda Linux / Arch Linux (`linux-zen` kernel, Pacman, Btrfs + Snapper)  
**Desktop:** Midnight Blue Hybrid KDE Plasma + Left-Aligned BOOKS OS Shell  
**Output Target:** `out/booksos-garuda-gaming-1.0-x86_64.iso` (UEFI + BIOS hybrid ISO)

## Build Requirements & Admin Manifest Auto-Apply
Producing a bootable `.iso` disk image requires a 64-bit **Arch Linux or Garuda Linux** build host with `archiso`, `squashfs-tools`, `dosfstools`, `grub`, `python`, and root privileges. This profile cannot be compiled inside a cloud web container, so no binary `.iso` artifact is fabricated here.

To auto-apply Admin overrides exported from **OS Installer → Export Manifest**:
```bash
sudo ./BooksOS-Linux-ISO/build_iso.sh ~/Downloads/booksos-garuda-iso-profile.json
```
`build_iso.sh` merges selected packages, sets `iso_name`, and embeds `/etc/booksos/rewire-manifest.json` and `/etc/booksos/GARUDA_ISO_INSTRUCTIONS.md` into the live `airootfs`.

## VirtualBox, VMware & QEMU Testing
- **VirtualBox (UEFI + VMSVGA 3D + Guest Additions):**  
  Run `./BooksOS-Linux-ISO/virtualbox/setup_vbox_vm.sh ./BooksOS-Linux-ISO/out/booksos-garuda-gaming-1.0-x86_64.iso`.  
  `booksos-rewire.sh` automatically detects VirtualBox (`systemd-detect-virt` = `oracle`) and enables `vboxservice.service`.
- **VMware Workstation / Fusion / ESXi (UEFI + SVGA 3D + Open VM Tools):**  
  Import the exported `booksos-garuda.vmx` config or attach `out/booksos-garuda-gaming-1.0-x86_64.iso` to an `Other Linux 6.x kernel 64-bit` UEFI VM with 3D acceleration enabled.  
  `booksos-rewire.sh` automatically detects VMware (`systemd-detect-virt` = `vmware`) and enables `vmtoolsd.service` and `vmware-vmblock-fuse.service` (`open-vm-tools` + `xf86-video-vmware`).
- **QEMU KVM (UEFI):**  
  `qemu-system-x86_64 -enable-kvm -m 8192 -smp 4 -cpu host -vga virtio -display gtk,gl=on -bios /usr/share/edk2/x64/OVMF.4m.fd -cdrom ./BooksOS-Linux-ISO/out/booksos-garuda-gaming-1.0-x86_64.iso`
- **Mobile Phone Path (NUU N21 / Android):**  
  Keep Android phones on the BooksOS Chrome PWA or `BooksOS-Android-App/` companion APK, and use **BOOKS Mobile** to verify `SHA256SUMS.txt` before flashing USB-C media.

## What `booksos-rewire.sh` & `rewire-manifest.json` Rewire
Every module in the BooksOS web/desktop environment maps to a native Garuda Linux runtime target inside the live ISO & installed Btrfs root:
- **BOOKS Engine:** `systemd` cgroups / `cpupower` / `gamemoded` user-controlled Gaming vs. Compute slice allocator
- **BooksOS AI:** Chromium `--app` / Node Express Gemini local service wrapper (`booksos-shell.service`)
- **Gaming Center:** `steam`, `retroarch`, `mangohud`, `gamescope`, `gamemode`
- **Compute & Mining:** `garuda-play-compute.service` (yields immediately on emulator/game PID)
- **Recovery & Installer:** `btrfs-progs`, `snapper`, `grub-btrfs`, `calamares` (`@`, `@home`, `@snapshots` zstd:1 layout)
- **Security, VM Guests & Connectivity:** `ufw`, `networkmanager`, `bluez`, `virtualbox-guest-utils`, `open-vm-tools`, `qemu-guest-agent`
- **Garuda Comfort Pack (`garuda_comfort` + `gpu_controllers`):** `flatpak` (Flathub), `discover`, `kdeconnect` (UFW `1714:1764` open), `avahi` `.local` discovery, `zram-generator`, `ananicy-cpp`, `power-profiles-daemon`, `noto-fonts-emoji`, `ark`/`okular`/`vlc`, `lutris`, 32-bit Vulkan ICDs, and `game-devices-udev`. Double-click files, NumLock on, and evening Night Light are pre-seeded in `/etc/skel/.config/`.
- **Full Linux Workstation (`linux_devtools`):** `base-devel`, `podman` (`podman.socket` auto-enabled), `distrobox`, `openssh`, `tmux`, `neovim`, `htop`, `btop`, `fastfetch`, `curl`, `wget`, `unzip`, `p7zip`, `rsync`, `wireguard-tools`, and `man-db`, paired with `/etc/sysctl.d/99-booksos-linux.conf` (`vm.max_map_count=2147483642`, `vm.swappiness=10`, `fs.inotify.max_user_watches=524288`, `cake` + `bbr`).
- **Optional Chaotic-AUR GUI Extras:** After first boot, run `sudo /usr/local/bin/booksos-comfort-extras.sh` to enable `[chaotic-aur]` and install `paru`, `btrfs-assistant`, `octopi`, `protonup-qt`, `heroic-games-launcher-bin`, `flatseal`, and `xpadneo-dkms`.

