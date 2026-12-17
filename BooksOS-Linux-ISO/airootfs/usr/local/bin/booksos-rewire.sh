#!/usr/bin/env bash
set -euo pipefail

# BOOKS OS Garuda Linux ISO Rewiring Script
# Executed during Calamares chroot installation or live ISO session initialization.

MODE="${1:---apply}"
MANIFEST_PATH="/etc/booksos/rewire-manifest.json"

apply_rewiring() {
  echo "==> [BOOKS OS] Applying Garuda Linux ISO service & desktop rewiring..."

  # 1. Firewall & Network
  if command -v ufw >/dev/null 2>&1; then
    ufw default deny incoming || true
    ufw default allow outgoing || true
    ufw --force enable || true
  fi

  # 2. Core desktop, network, and Btrfs snapshot services
  systemctl enable NetworkManager.service || true
  systemctl enable sddm.service || true
  systemctl enable grub-btrfsd.service || true

  # 3. VirtualBox / VMware / QEMU hypervisor guest integration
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

  # 4. Apply Admin-exported manifest overrides if embedded in /etc/booksos/rewire-manifest.json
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

  # 5. Snapper Btrfs subvolume baseline notice
  if command -v snapper >/dev/null 2>&1 && [[ -d /.snapshots ]]; then
    snapper -c root create -d "BOOKS OS 1.0 Initial Rewired Baseline" || true
  fi

  # 6. KDE Midnight Blue theme & left-aligned panel configuration marker
  mkdir -p /etc/skel/.config
  cat <<'EOF' > /etc/skel/.config/booksos-desktop.conf
[BOOKS_OS]
Edition=Linux Gaming Edition 1.0
Theme=MidnightBlue
TaskbarPosition=Left
Filesystem=Btrfs
Base=GarudaLinux
EOF

  echo "OK: BOOKS OS Garuda ISO rewiring applied."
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
