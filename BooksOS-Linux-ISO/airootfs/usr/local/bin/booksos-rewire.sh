#!/usr/bin/env bash
set -euo pipefail

# BOOKS OS Garuda Linux ISO Rewiring Script
# Executed during Calamares chroot installation or live ISO session initialization.

MODE="${1:---apply}"
MANIFEST_PATH="/etc/booksos/rewire-manifest.json"

apply_rewiring() {
  echo "==> [BOOKS OS] Applying Garuda Linux ISO service & desktop rewiring..."

  # 1. Firewall & Network (allow KDE Connect phone sync + mDNS .local discovery)
  if command -v ufw >/dev/null 2>&1; then
    ufw default deny incoming || true
    ufw default allow outgoing || true
    ufw allow 1714:1764/tcp comment "KDE Connect" || true
    ufw allow 1714:1764/udp comment "KDE Connect" || true
    ufw allow 5353/udp comment "Avahi mDNS" || true
    ufw --force enable || true
  fi

  # 2. Core desktop, network, comfort, and Btrfs snapshot services
  systemctl enable NetworkManager.service || true
  systemctl enable sddm.service || true
  systemctl enable grub-btrfsd.service || true
  for comfort_unit in avahi-daemon.service bluetooth.service power-profiles-daemon.service cups.service ananicy-cpp.service; do
    if systemctl list-unit-files "$comfort_unit" >/dev/null 2>&1; then
      systemctl enable "$comfort_unit" || true
    fi
  done

  # 3. Configure ZRAM swap compression + sysctl gaming/dev kernel tuning
  mkdir -p /etc/systemd /etc/sysctl.d
  cat <<'EOF' > /etc/systemd/zram-generator.conf
[zram0]
zram-size = min(ram / 2, 8192)
compression-algorithm = zstd
swap-priority = 100
EOF

  cat <<'EOF' > /etc/sysctl.d/99-booksos-linux.conf
vm.max_map_count = 2147483642
vm.swappiness = 10
vm.vfs_cache_pressure = 50
fs.inotify.max_user_watches = 524288
net.core.default_qdisc = cake
net.ipv4.tcp_congestion_control = bbr
EOF

  if systemctl list-unit-files podman.socket >/dev/null 2>&1; then
    systemctl enable podman.socket || true
  fi

  # 4. Configure Flathub repo if Flatpak is present
  if command -v flatpak >/dev/null 2>&1; then
    flatpak remote-add --if-not-exists --system flathub https://dl.flathub.org/repo/flathub.flatpakrepo || true
  fi

  # 5. VirtualBox / VMware / QEMU hypervisor guest integration
  VIRT_TYPE="$(systemd-detect-virt 2>/dev/null || echo none)"
  if [[ "$VIRT_TYPE" == "oracle" ]] || command -v VBoxClient >/dev/null 2>&1; then
    echo "==> [BOOKS OS] VirtualBox environment detected — enabling vboxservice.service"
    systemctl enable vboxservice.service || true
  fi
  if [[ "$VIRT_TYPE" == "vmware" ]] || command -v vmtoolsd >/dev/null 2>&1; then
    echo "==> [BOOKS OS] VMware environment detected — enabling vmtoolsd.service & vmware-vmblock-fuse.service"
    systemctl enable vmtoolsd.service || true
    systemctl enable vmware-vmblock-fuse.service || true
  fi
  if [[ "$VIRT_TYPE" == "kvm" || "$VIRT_TYPE" == "qemu" ]]; then
    echo "==> [BOOKS OS] QEMU/KVM environment detected — enabling qemu-guest-agent.service"
    systemctl enable qemu-guest-agent.service || true
  fi

  # 6. Apply Admin-exported manifest overrides if embedded in /etc/booksos/rewire-manifest.json
  if [[ -f "$MANIFEST_PATH" ]] && command -v python3 >/dev/null 2>&1; then
    echo "==> [BOOKS OS] Reading admin rewire manifest: $MANIFEST_PATH"
    python3 - "$MANIFEST_PATH" <<'PYEOF'
import json
import re
import subprocess
import sys

UNIT_RE = re.compile(r"^[a-zA-Z0-9_.@-]{1,100}\.(service|timer|target)$")
PROTECTED_UNITS = {"booksos-shell.service", "NetworkManager.service", "ufw.service", "calamares.service"}
PROTECTED_MODULES = {"installer", "security"}

with open(sys.argv[1], "r", encoding="utf-8") as f:
    manifest = json.load(f)

disabled = []
for mod in manifest.get("rewiredModules", []):
    if not isinstance(mod, dict):
        continue
    unit = str(mod.get("systemdUnit", "")).strip()
    enabled = bool(mod.get("enabled", True))
    mod_id = str(mod.get("moduleId") or mod.get("id") or "").strip()
    if mod_id in PROTECTED_MODULES:
        enabled = True
    if unit and not UNIT_RE.match(unit):
        print(f"WARN: Skipping invalid systemdUnit '{unit}'", file=sys.stderr)
        continue
    if not enabled:
        disabled.append(mod_id)
        if unit and unit not in PROTECTED_UNITS:
            subprocess.run(["systemctl", "disable", "--", unit], check=False)
    elif unit and unit.endswith((".service", ".timer")):
        subprocess.run(["systemctl", "enable", "--", unit], check=False)

with open("/etc/booksos/disabled-modules.txt", "w", encoding="utf-8") as out:
    out.write("\n".join(disabled) + "\n")
PYEOF
  fi

  # 7. Snapper Btrfs subvolume baseline notice
  if command -v snapper >/dev/null 2>&1 && [[ -d /.snapshots ]]; then
    snapper -c root create -d "BOOKS OS 1.0 Initial Rewired Baseline" || true
  fi

  # 8. KDE Midnight Blue theme, familiar double-click, NumLock, Night Color & comfort defaults
  mkdir -p /etc/skel/.config
  cat <<'EOF' > /etc/skel/.config/booksos-desktop.conf
[BOOKS_OS]
Edition=Linux Gaming Edition 1.0
Theme=MidnightBlue
TaskbarPosition=Left
Filesystem=Btrfs
Base=GarudaLinux
ComfortPack=enabled
EOF

  cat <<'EOF' > /etc/skel/.config/kdeglobals
[KDE]
SingleClick=false
EOF

  cat <<'EOF' > /etc/skel/.config/kcminputrc
[Keyboard]
NumLock=0
EOF

  cat <<'EOF' > /etc/skel/.config/kwinrc
[NightColor]
Active=true
Mode=Times
NightTemperature=4200
EOF

  # 9. Provide one-command Chaotic-AUR / Garuda GUI extras installer on first boot
  cat <<'EOF' > /usr/local/bin/booksos-comfort-extras.sh
#!/usr/bin/env bash
set -euo pipefail
# Optional first-boot helper: enables Chaotic-AUR and installs graphical Btrfs/Proton/AUR comfort tools.
if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "Run with sudo: sudo /usr/local/bin/booksos-comfort-extras.sh" >&2
  exit 1
fi
pacman-key --recv-key 3056513887B78AEB --keyserver keyserver.ubuntu.com
pacman-key --lsign-key 3056513887B78AEB
pacman -U --noconfirm 'https://cdn-mirror.chaotic.cx/chaotic-aur/chaotic-keyring.pkg.tar.zst'
pacman -U --noconfirm 'https://cdn-mirror.chaotic.cx/chaotic-aur/chaotic-mirrorlist.pkg.tar.zst'
if ! grep -q '^\[chaotic-aur\]' /etc/pacman.conf; then
  printf '\n[chaotic-aur]\nInclude = /etc/pacman.d/chaotic-mirrorlist\n' >> /etc/pacman.conf
fi
pacman -Syu --needed --noconfirm paru btrfs-assistant octopi protonup-qt heroic-games-launcher-bin flatseal xpadneo-dkms
echo "OK: Garuda Comfort Chaotic-AUR extras installed."
EOF
  chmod +x /usr/local/bin/booksos-comfort-extras.sh || true

  echo "OK: BOOKS OS Garuda ISO rewiring & Comfort Pack applied."
}

case "$MODE" in
  --apply)
    apply_rewiring
    ;;
  --daemon)
    echo "BOOKS Engine user slice active (Gaming/Compute arbitration ready)."
    sleep infinity
    ;;
  *)
    echo "Usage: $0 [--apply|--daemon]" >&2
    exit 1
    ;;
esac
