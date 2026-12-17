#!/usr/bin/env bash
set -euo pipefail

# Build bootable BOOKS OS Garuda Linux ISO using mkarchiso
# Must run as root on an Arch Linux or Garuda Linux x86_64 host with archiso installed.
# Optional: pass an exported booksos-garuda-iso-profile.json as $1 (or BOOKS_ISO_PROFILE env)
# to auto-apply Admin package selections, app options, and instructions into the ISO.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORK_DIR="${WORK_DIR:-$SCRIPT_DIR/work}"
OUT_DIR="${OUT_DIR:-$SCRIPT_DIR/out}"
PROFILE_JSON="${1:-${BOOKS_ISO_PROFILE:-}}"

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "ERROR: mkarchiso requires root privileges (run with sudo)." >&2
  exit 1
fi

for cmd in mkarchiso mksquashfs sha256sum python3; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "ERROR: Missing required host tool '$cmd'. Install 'archiso', 'squashfs-tools', and 'python'." >&2
    exit 1
  fi
done

STAGED_TMP=""
cleanup() {
  if [[ -n "$STAGED_TMP" && -d "$STAGED_TMP" ]]; then
    rm -rf "$STAGED_TMP"
  fi
}
trap cleanup EXIT

BUILD_SRC="$SCRIPT_DIR"

if [[ -n "$PROFILE_JSON" ]]; then
  if [[ ! -f "$PROFILE_JSON" ]]; then
    echo "ERROR: Profile JSON not found at $PROFILE_JSON" >&2
    exit 1
  fi

  STAGED_TMP="$(mktemp -d /tmp/booksos-iso-stage.XXXXXX)"
  cp -a "$SCRIPT_DIR/." "$STAGED_TMP/"
  rm -rf "$STAGED_TMP/work" "$STAGED_TMP/out"
  BUILD_SRC="$STAGED_TMP"

  echo "==> Auto-applying BooksOS Admin manifest: $PROFILE_JSON"
  python3 - "$PROFILE_JSON" "$STAGED_TMP" <<'PYEOF'
import json
import os
import re
import sys

PKG_RE = re.compile(r"^[a-z0-9][a-z0-9@._+-]{0,63}$")
UNIT_RE = re.compile(r"^[a-zA-Z0-9_.@-]{1,100}\.(service|timer|target)$")
MOUNT_RE = re.compile(r"^/[a-zA-Z0-9._/-]{1,180}$")

profile_path, stage_dir = sys.argv[1], sys.argv[2]
with open(profile_path, "r", encoding="utf-8") as f:
    data = json.load(f)

if not isinstance(data, dict):
    raise SystemExit("ERROR: Manifest root must be a JSON object.")

validated_modules = []
for mod in data.get("rewiredModules", []):
    if not isinstance(mod, dict):
        continue
    unit = str(mod.get("systemdUnit", "")).strip()
    mount = str(mod.get("isoMountPath", "/etc/booksos")).strip()
    if unit and not UNIT_RE.match(unit):
        raise SystemExit(f"ERROR: Unsafe systemdUnit in manifest: {unit}")
    if mount and (not MOUNT_RE.match(mount) or ".." in mount):
        raise SystemExit(f"ERROR: Unsafe isoMountPath in manifest: {mount}")
    validated_modules.append(mod)

# 1. Embed live rewire-manifest.json & instructions inside airootfs/etc/booksos/
booksos_etc = os.path.join(stage_dir, "airootfs", "etc", "booksos")
os.makedirs(booksos_etc, exist_ok=True)
with open(os.path.join(booksos_etc, "rewire-manifest.json"), "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2)

instructions = str(data.get("buildInstructions", ""))
if instructions:
    with open(os.path.join(booksos_etc, "GARUDA_ISO_INSTRUCTIONS.md"), "w", encoding="utf-8") as f:
        f.write(instructions + "\n")

# 2. Merge validated packages into staged packages.x86_64
pkg_file = os.path.join(stage_dir, "packages.x86_64")
existing_pkgs = []
if os.path.exists(pkg_file):
    with open(pkg_file, "r", encoding="utf-8") as f:
        for line in f:
            stripped = line.strip()
            if stripped and not stripped.startswith("#") and PKG_RE.match(stripped):
                existing_pkgs.append(stripped)

incoming_pkgs = []
for raw_pkg in data.get("packages", []):
    pkg = str(raw_pkg).strip()
    if not pkg:
        continue
    if not PKG_RE.match(pkg):
        raise SystemExit(f"ERROR: Invalid package token in manifest: {pkg}")
    incoming_pkgs.append(pkg)

merged = list(dict.fromkeys(existing_pkgs + incoming_pkgs))
with open(pkg_file, "w", encoding="utf-8") as f:
    f.write("# Merged BOOKS OS Garuda ISO package list\n")
    for pkg in merged:
        f.write(f"{pkg}\n")

# 3. Update iso_name safely in staged profiledef.sh if provided
iso_name_raw = str(data.get("isoName", "")).strip()
if iso_name_raw:
    base_name = re.sub(r"(\.iso|-x86_64.*)$", "", iso_name_raw)
    base_name = re.sub(r"[^a-zA-Z0-9._-]", "-", base_name).strip(".-") or "booksos-garuda-gaming"
    profiledef = os.path.join(stage_dir, "profiledef.sh")
    with open(profiledef, "r", encoding="utf-8") as f:
        content = f.read()
    content = re.sub(r'^iso_name=".*"$', f'iso_name="{base_name}"', content, flags=re.MULTILINE)
    with open(profiledef, "w", encoding="utf-8") as f:
        f.write(content)

print(f"Applied {len(merged)} validated packages and {len(validated_modules)} module specs.")
PYEOF
fi

mkdir -p "$OUT_DIR"
rm -rf "$WORK_DIR"

echo "==> Building BOOKS OS Garuda Linux ISO..."
mkarchiso -v -w "$WORK_DIR" -o "$OUT_DIR" "$BUILD_SRC"

echo "==> Generating SHA-256 checksums..."
(cd "$OUT_DIR" && sha256sum *.iso > SHA256SUMS.txt)

echo "OK: ISO artifacts written to $OUT_DIR"
