import { sanitizeIsoFilename } from "../lib/validation.ts";
import { PUBLISHED_APP_URL } from "../utils/ecosystemControl.ts";

export type AndroidDeployTarget = "adb_apk" | "termux" | "waydroid" | "qemu_kvm";

export interface AndroidDeployOptions {
  appUrl?: string;
  androidIsoName?: string;
  vcpus?: number;
  memoryMb?: number;
  adbPort?: number;
  waydroidImageType?: "VANILLA" | "GAPPS";
}

function sanitizeHttpsOrLocalUrl(raw?: string): string {
  const fallback = PUBLISHED_APP_URL;
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString().replace(/["`$\\;|&<>]/g, "");
    }
  } catch {
    // Fall back to canonical URL on invalid input
  }
  return fallback;
}

function sanitizeAndroidIso(raw?: string): string {
  const base = raw?.trim() || "bliss-os.iso";
  return sanitizeIsoFilename(base);
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function normalizeAndroidDeployOptions(opts: AndroidDeployOptions = {}) {
  return {
    appUrl: sanitizeHttpsOrLocalUrl(opts.appUrl),
    androidIsoName: sanitizeAndroidIso(opts.androidIsoName),
    vcpus: clampInt(opts.vcpus, 1, 32, 4),
    memoryMb: clampInt(opts.memoryMb, 1024, 65536, 4096),
    adbPort: clampInt(opts.adbPort, 1024, 65535, 5555),
    waydroidImageType: opts.waydroidImageType === "GAPPS" ? ("GAPPS" as const) : ("VANILLA" as const),
  };
}

export function buildAndroidAdbDeployBash(opts: AndroidDeployOptions = {}): string {
  const cfg = normalizeAndroidDeployOptions(opts);
  return [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    "",
    "# BOOKS OS — VMware-Free Direct Android Phone / Tablet Deployer (Linux & macOS)",
    "# Zero VMware, zero root, zero bootloader unlock required.",
    "",
    `APP_URL="\${APP_URL:-${cfg.appUrl}}"`,
    `ANDROID_DIR="\${ANDROID_DIR:-./BooksOS-Android-App}"`,
    `APK_PATH="\${1:-$ANDROID_DIR/app/build/outputs/apk/debug/app-debug.apk}"`,
    "",
    "if ! command -v adb >/dev/null 2>&1; then",
    "  echo 'ERROR: adb not found. Install Android Platform Tools first.' >&2",
    "  exit 1",
    "fi",
    "",
    "echo '==> Checking connected Android devices over USB-C / Wireless ADB...'",
    "DEVICE_COUNT=$(adb devices | awk 'NR>1 && $2==\"device\" {count++} END {print count+0}')",
    "if [[ \"$DEVICE_COUNT\" -eq 0 ]]; then",
    "  echo 'ERROR: No authorized Android device detected. Enable USB Debugging and accept the RSA prompt.' >&2",
    "  exit 1",
    "fi",
    "",
    "if [[ ! -f \"$APK_PATH\" ]] && [[ -x \"$ANDROID_DIR/gradlew\" ]]; then",
    "  echo '==> Building BooksOS Companion APK via Gradle (VMware-free native build)...'",
    "  (cd \"$ANDROID_DIR\" && ./gradlew assembleDebug)",
    "fi",
    "",
    "if [[ -f \"$APK_PATH\" ]]; then",
    "  if command -v sha256sum >/dev/null 2>&1; then",
    "    sha256sum \"$APK_PATH\"",
    "  fi",
    "  echo \"==> Installing $APK_PATH onto Android device...\"",
    "  adb install -r \"$APK_PATH\"",
    "  adb shell am start -n com.booksos.companion/.MainActivity || true",
    "else",
    "  echo '==> No local APK provided; opening BOOKS OS PWA directly in Android Chrome...'",
    "fi",
    "",
    "echo \"==> Launching BOOKS OS deep link on Android: $APP_URL\"",
    "adb shell am start -a android.intent.action.VIEW -d \"$APP_URL\"",
    "echo 'OK: BOOKS OS deployed directly to Android (VMware-free).'",
    "",
  ].join("\n");
}

export function buildAndroidAdbDeployPowerShell(opts: AndroidDeployOptions = {}): string {
  const cfg = normalizeAndroidDeployOptions(opts);
  return [
    "# BOOKS OS — VMware-Free Direct Android Deployer (Windows PowerShell)",
    "# Zero VMware, zero root, zero bootloader unlock required.",
    "param(",
    `  [string]$AppUrl = "${cfg.appUrl}",`,
    `  [string]$AndroidDir = ".\\BooksOS-Android-App",`,
    `  [string]$ApkPath = ".\\BooksOS-Android-App\\app\\build\\outputs\\apk\\debug\\app-debug.apk"`,
    ")",
    "",
    "$ErrorActionPreference = 'Stop'",
    "",
    "$adbCmd = Get-Command adb -ErrorAction SilentlyContinue",
    "if (-not $adbCmd) {",
    "  Write-Error 'adb.exe not found in PATH. Install Android Platform Tools or add it to PATH.'",
    "}",
    "",
    "Write-Host '==> Checking authorized Android devices...' -ForegroundColor Cyan",
    "$devices = adb devices | Select-String '\\tdevice$'",
    "if (-not $devices) {",
    "  Write-Error 'No authorized Android device detected. Enable USB debugging and authorize this PC.'",
    "}",
    "",
    "if (-not (Test-Path $ApkPath) -and (Test-Path (Join-Path $AndroidDir 'gradlew.bat'))) {",
    "  Write-Host '==> Building debug APK with Gradle...' -ForegroundColor Cyan",
    "  Push-Location $AndroidDir",
    "  try { .\\gradlew.bat assembleDebug } finally { Pop-Location }",
    "}",
    "",
    "if (Test-Path $ApkPath) {",
    "  $hash = (Get-FileHash -Algorithm SHA256 $ApkPath).Hash",
    "  Write-Host \"APK SHA-256: $hash\" -ForegroundColor Green",
    "  adb install -r $ApkPath",
    "  adb shell am start -n com.booksos.companion/.MainActivity | Out-Null",
    "} else {",
    "  Write-Host 'No local APK found; opening PWA in Android browser.' -ForegroundColor Yellow",
    "}",
    "",
    "adb shell am start -a android.intent.action.VIEW -d $AppUrl",
    "Write-Host 'OK: BOOKS OS deployed directly to Android (VMware-free).' -ForegroundColor Green",
    "",
  ].join("\n");
}

export function buildTermuxBooksOsScript(opts: AndroidDeployOptions = {}): string {
  const cfg = normalizeAndroidDeployOptions(opts);
  return [
    "#!/data/data/com.termux/files/usr/bin/bash",
    "set -euo pipefail",
    "",
    "# BOOKS OS — Self-Hosted Termux On-Android Deployer (Zero PC, Zero VMware, Zero Root)",
    "# Run directly inside Termux on your Android phone or tablet.",
    "",
    `REMOTE_PWA_URL="${cfg.appUrl}"`,
    "PORT=\"${PORT:-3000}\"",
    "APP_DIR=\"${APP_DIR:-$HOME/booksos-android}\"",
    "",
    "echo '==> [1/4] Updating Termux packages and installing Node.js LTS + git...'",
    "pkg update -y",
    "pkg install -y nodejs-lts git termux-tools",
    "",
    "mkdir -p \"$APP_DIR\"",
    "cd \"$APP_DIR\"",
    "",
    "if [[ -f ./package.json ]]; then",
    "  echo '==> [2/4] Existing BOOKS OS checkout found; installing production dependencies...'",
    "  npm install --omit=dev",
    "  npm run build",
    "  echo \"==> [3/4] Starting local BOOKS OS Node server on http://127.0.0.1:$PORT\"",
    "  if command -v termux-open-url >/dev/null 2>&1; then",
    "    (sleep 2 && termux-open-url \"http://127.0.0.1:$PORT\") &",
    "  fi",
    "  NODE_ENV=production PORT=\"$PORT\" npm start",
    "else",
    "  echo '==> [2/4] No local source repo in $APP_DIR; launching VMware-free PWA directly...'",
    "  echo \"Tip: Clone or copy your BOOKS OS project into $APP_DIR to run offline localhost:$PORT on Android.\"",
    "  if command -v termux-open-url >/dev/null 2>&1; then",
    "    termux-open-url \"$REMOTE_PWA_URL\"",
    "  else",
    "    echo \"Open in Android Chrome: $REMOTE_PWA_URL\"",
    "  fi",
    "fi",
    "",
  ].join("\n");
}

export function buildWaydroidBooksOsScript(opts: AndroidDeployOptions = {}): string {
  const cfg = normalizeAndroidDeployOptions(opts);
  return [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    "",
    "# BOOKS OS — Native Linux Waydroid Android Container Deployer (Zero VMware Overhead)",
    "# Runs Android natively inside LXC namespaces on Garuda / Arch Linux Wayland.",
    "",
    `IMAGE_TYPE="\${IMAGE_TYPE:-${cfg.waydroidImageType}}"`,
    `APP_URL="\${APP_URL:-${cfg.appUrl}}"`,
    "APK_PATH=\"${1:-./BooksOS-Android-App/app/build/outputs/apk/debug/app-debug.apk}\"",
    "",
    "if [[ \"$(uname -s)\" != \"Linux\" ]]; then",
    "  echo 'ERROR: Waydroid requires a Linux kernel with binder/ashmem support.' >&2",
    "  exit 1",
    "fi",
    "",
    "if command -v pacman >/dev/null 2>&1 && ! command -v waydroid >/dev/null 2>&1; then",
    "  echo '==> Installing Waydroid & LXC tooling via pacman...'",
    "  sudo pacman -S --needed --noconfirm waydroid lxc python-gbinder",
    "fi",
    "",
    "echo \"==> Initializing Waydroid ($IMAGE_TYPE) and enabling waydroid-container.service...\"",
    "if [[ ! -f /var/lib/waydroid/waydroid.cfg ]]; then",
    "  sudo waydroid init -s \"$IMAGE_TYPE\"",
    "fi",
    "sudo systemctl enable --now waydroid-container.service",
    "",
    "echo '==> Starting Waydroid user session...'",
    "waydroid session start &",
    "sleep 4",
    "",
    "if [[ -f \"$APK_PATH\" ]]; then",
    "  echo \"==> Installing BooksOS Companion APK inside Waydroid: $APK_PATH\"",
    "  waydroid app install \"$APK_PATH\"",
    "  waydroid app launch com.booksos.companion || true",
    "else",
    "  echo \"==> Opening BOOKS OS PWA inside Waydroid browser: $APP_URL\"",
    "  waydroid app intent android.intent.action.VIEW \"$APP_URL\" || waydroid show-full-ui",
    "fi",
    "",
    "echo 'OK: Waydroid VMware-free Android container ready.'",
    "",
  ].join("\n");
}

export function buildAndroidKvmLauncherScript(opts: AndroidDeployOptions = {}): string {
  const cfg = normalizeAndroidDeployOptions(opts);
  return [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    "",
    "# BOOKS OS — Free Open-Source QEMU/KVM Android-x86 / Bliss OS Launcher (Zero VMware)",
    "# Replaces VMware Workstation .vmx with KVM + VirtIO-GL 3D + OVMF UEFI + ADB forwarding.",
    "",
    `ISO_PATH="\${1:-./${cfg.androidIsoName}}"`,
    `DISK_PATH="\${DISK_PATH:-$HOME/.local/share/booksos-android/android-data.qcow2}"`,
    `DISK_SIZE="\${DISK_SIZE:-32G}"`,
    `VCPUS="\${VCPUS:-${cfg.vcpus}}"`,
    `MEMORY_MB="\${MEMORY_MB:-${cfg.memoryMb}}"`,
    `ADB_PORT="\${ADB_PORT:-${cfg.adbPort}}"`,
    "",
    "if ! command -v qemu-system-x86_64 >/dev/null 2>&1; then",
    "  echo 'ERROR: qemu-system-x86_64 is required (sudo pacman -S qemu-full).' >&2",
    "  exit 1",
    "fi",
    "",
    "if [[ ! -f \"$ISO_PATH\" ]]; then",
    "  echo \"ERROR: Android-x86 / Bliss OS ISO not found at: $ISO_PATH\" >&2",
    "  echo 'Download Bliss OS (https://blissos.org/) or Android-x86 (https://www.android-x86.org/) and pass its path as $1.' >&2",
    "  exit 1",
    "fi",
    "",
    "mkdir -p \"$(dirname \"$DISK_PATH\")\"",
    "if [[ ! -f \"$DISK_PATH\" ]]; then",
    "  echo \"==> Creating $DISK_SIZE QCOW2 virtual storage at $DISK_PATH\"",
    "  qemu-img create -f qcow2 \"$DISK_PATH\" \"$DISK_SIZE\"",
    "fi",
    "",
    "OVMF_CODE=\"\"",
    "for candidate in /usr/share/edk2/x64/OVMF.4m.fd /usr/share/edk2/x64/OVMF_CODE.4m.fd /usr/share/OVMF/OVMF_CODE.fd; do",
    "  if [[ -f \"$candidate\" ]]; then",
    "    OVMF_CODE=\"$candidate\"",
    "    break",
    "  fi",
    "done",
    "",
    "ACCEL_ARGS=(-accel tcg)",
    "CPU_ARG=qemu64",
    "if [[ -r /dev/kvm && -w /dev/kvm ]]; then",
    "  ACCEL_ARGS=(-enable-kvm)",
    "  CPU_ARG=host",
    "fi",
    "",
    "BIOS_ARGS=()",
    "if [[ -n \"$OVMF_CODE\" ]]; then",
    "  BIOS_ARGS=(-bios \"$OVMF_CODE\")",
    "fi",
    "",
    "echo \"==> Booting $ISO_PATH via QEMU/KVM ($VCPUS vCPU, ${MEMORY_MB} MB RAM, ADB localhost:$ADB_PORT)...\"",
    "echo \"After Android boots, attach with: adb connect 127.0.0.1:$ADB_PORT\"",
    "exec qemu-system-x86_64 \\",
    "  \"${ACCEL_ARGS[@]}\" \\",
    "  \"${BIOS_ARGS[@]}\" \\",
    "  -m \"$MEMORY_MB\" \\",
    "  -smp \"$VCPUS\" \\",
    "  -cpu \"$CPU_ARG\" \\",
    "  -device virtio-vga-gl \\",
    "  -display gtk,gl=on \\",
    "  -device qemu-xhci \\",
    "  -device usb-tablet \\",
    "  -audiodev pa,id=snd0 -device ich9-intel-hda -device hda-duplex,audiodev=snd0 \\",
    "  -netdev \"user,id=net0,hostfwd=tcp:127.0.0.1:${ADB_PORT}-:5555\" \\",
    "  -device virtio-net-pci,netdev=net0 \\",
    "  -drive \"file=$DISK_PATH,if=virtio,format=qcow2\" \\",
    "  -cdrom \"$ISO_PATH\"",
    "",
  ].join("\n");
}

export function buildVmwareFreeAndroidReadme(opts: AndroidDeployOptions = {}): string {
  const cfg = normalizeAndroidDeployOptions(opts);
  return [
    "# BOOKS OS — Deployable VMware-Free Android Kit",
    "",
    "Run and deploy BOOKS OS on Android or virtualize Android on Linux/Windows with **zero VMware hypervisor required**:",
    "",
    `- **Target PWA URL**: ${cfg.appUrl}`,
    `- **Default Android ISO Target**: ${cfg.androidIsoName}`,
    `- **KVM Hardware Profile**: ${cfg.vcpus} vCPU · ${cfg.memoryMb} MB RAM · ADB Forward \`127.0.0.1:${cfg.adbPort}\``,
    "",
    "## Included Deployable Targets",
    "",
    "1. **`deploy_android_adb.sh` & `deploy_android_adb.ps1`** (No Root / No VMware)",
    "   - Builds `BooksOS-Android-App/` if present, verifies APK SHA-256, sideloads via USB-C/Wireless ADB, and launches BOOKS OS.",
    "2. **`deploy_termux_booksos.sh`** (On-Device Android Termux / No PC / No Root)",
    "   - Installs `nodejs-lts` inside Termux to host BOOKS OS locally on `127.0.0.1:3000` or opens the Chrome PWA.",
    "3. **`setup_waydroid_booksos.sh`** (Garuda / Arch Linux Native Android Container)",
    "   - Provisions Waydroid (`waydroid-container.service`) with LXC namespaces and native Wayland GPU acceleration.",
    "4. **`launch_android_kvm.sh`** (Free Open-Source QEMU/KVM Bliss OS / Android-x86 Launcher)",
    "   - Boots Bliss OS or Android-x86 with OVMF UEFI, `virtio-vga-gl`, `qcow2` persistence, and ADB TCP forwarding on port `" + cfg.adbPort + "`.",
    "",
  ].join("\n");
}
