import { PUBLISHED_APP_URL } from "../lib/appUrls.ts";
import { sanitizeIsoFilename } from "../lib/validation.ts";
import { buildTarArchive } from "../utils/tarExport.ts";

export type VmwarePhoneMode = "remote_vmware_host" | "termux_vmdk_on_phone" | "vmrc_esxi_console";

export interface VmwarePhoneBridgeConfig {
  mode: VmwarePhoneMode;
  hostAddress: string;
  vncPort: number;
  vmrestPort: number;
  novncPort: number;
  vmxFilename: string;
  vmdkFilename: string;
  isoName: string;
  vcpus: number;
  memoryMb: number;
  appUrl: string;
}

export function sanitizeHostAddress(raw?: string): string {
  const cleaned = String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9.-]/g, "")
    .slice(0, 120);
  if (!cleaned || cleaned.startsWith("-")) {
    return "192.168.1.100";
  }
  return cleaned;
}

export function sanitizeVmArtifactName(raw: string | undefined, ext: ".vmx" | ".vmdk", fallback: string): string {
  const base = String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, "")
    .replace(/^\.+/, "")
    .slice(0, 90);
  if (!base || base.includes("..")) {
    return fallback;
  }
  return base.toLowerCase().endsWith(ext) ? base : `${base}${ext}`;
}

export function sanitizeSafeHttpUrl(raw?: string): string {
  try {
    const u = new URL((raw || "").trim());
    if (u.protocol === "https:" || u.protocol === "http:") {
      return u.toString().replace(/\/+$/, "");
    }
  } catch {
    // Fallback below
  }
  return PUBLISHED_APP_URL;
}

export function normalizeVmwarePhoneConfig(
  input: Partial<VmwarePhoneBridgeConfig> = {}
): VmwarePhoneBridgeConfig {
  const mode: VmwarePhoneMode =
    input.mode === "termux_vmdk_on_phone" || input.mode === "vmrc_esxi_console"
      ? input.mode
      : "remote_vmware_host";

  const vncPortRaw = Number(input.vncPort);
  const vncPort = Number.isFinite(vncPortRaw)
    ? Math.max(5900, Math.min(5999, Math.floor(vncPortRaw)))
    : 5900;

  const vmrestPortRaw = Number(input.vmrestPort);
  const vmrestPort = Number.isFinite(vmrestPortRaw)
    ? Math.max(1024, Math.min(65535, Math.floor(vmrestPortRaw)))
    : 8697;

  const novncPortRaw = Number(input.novncPort);
  const novncPort = Number.isFinite(novncPortRaw)
    ? Math.max(1024, Math.min(65535, Math.floor(novncPortRaw)))
    : 6080;

  const vcpusRaw = Number(input.vcpus);
  const vcpus = Number.isFinite(vcpusRaw)
    ? Math.max(1, Math.min(16, Math.floor(vcpusRaw)))
    : 4;

  const memRaw = Number(input.memoryMb);
  const memoryMb = Number.isFinite(memRaw)
    ? Math.max(1024, Math.min(32768, Math.floor(memRaw)))
    : 4096;

  return {
    mode,
    hostAddress: sanitizeHostAddress(input.hostAddress),
    vncPort,
    vmrestPort,
    novncPort,
    vmxFilename: sanitizeVmArtifactName(input.vmxFilename, ".vmx", "booksos-garuda.vmx"),
    vmdkFilename: sanitizeVmArtifactName(input.vmdkFilename, ".vmdk", "booksos-garuda.vmdk"),
    isoName: sanitizeIsoFilename(input.isoName || "booksos-garuda-gaming-1.0-x86_64.iso"),
    vcpus,
    memoryMb,
    appUrl: sanitizeSafeHttpUrl(input.appUrl),
  };
}

export function buildPhoneVmwareDeepLink(
  input: Partial<VmwarePhoneBridgeConfig> = {}
): string {
  const cfg = normalizeVmwarePhoneConfig(input);
  return `${cfg.appUrl}/?module=vmware&view=phone`;
}

export function buildVmwareVmxPhoneRemotePatch(
  input: Partial<VmwarePhoneBridgeConfig> = {}
): string {
  const cfg = normalizeVmwarePhoneConfig(input);
  return [
    `.encoding = "UTF-8"`,
    `config.version = "8"`,
    `virtualHW.version = "21"`,
    `displayName = "BOOKS OS — Phone Remote VMware Guest"`,
    `guestOS = "other6xlinux-64"`,
    `firmware = "efi"`,
    `numvcpus = "${cfg.vcpus}"`,
    `cpuid.coresPerSocket = "${Math.min(cfg.vcpus, 4)}"`,
    `memsize = "${cfg.memoryMb}"`,
    `mks.enable3d = "TRUE"`,
    `svga.present = "TRUE"`,
    `svga.vramSize = "268435456"`,
    `sata0.present = "TRUE"`,
    `sata0:1.present = "TRUE"`,
    `sata0:1.deviceType = "cdrom-image"`,
    `sata0:1.fileName = "./BooksOS-Linux-ISO/out/${cfg.isoName}"`,
    `sata0:1.startConnected = "TRUE"`,
    `ethernet0.present = "TRUE"`,
    `ethernet0.connectionType = "nat"`,
    `ethernet0.virtualDev = "vmxnet3"`,
    `isolation.tools.copy.disable = "FALSE"`,
    `isolation.tools.paste.disable = "FALSE"`,
    `# --- Phone Remote Display (VNC / noVNC Touch Stream) ---`,
    `RemoteDisplay.vnc.enabled = "TRUE"`,
    `RemoteDisplay.vnc.port = "${cfg.vncPort}"`,
    `# Optional: Set your own password before opening on untrusted LANs:`,
    `# RemoteDisplay.vnc.password = "CHANGE_ME_STRONG_PASSWORD"`,
    "",
  ].join("\n");
}

export function buildVmwarePhoneBridgePs1(
  input: Partial<VmwarePhoneBridgeConfig> = {}
): string {
  const cfg = normalizeVmwarePhoneConfig(input);
  return [
    "# BOOKS OS — Windows VMware Workstation Phone Bridge",
    "# Exposes VMware Workstation's local vmrest API and verifies VNC remote display for phone control.",
    "param(",
    `  [string]$VmxPath = ".\\${cfg.vmxFilename}",`,
    `  [int]$VncPort = ${cfg.vncPort},`,
    `  [int]$VmrestPort = ${cfg.vmrestPort},`,
    `  [string]$BindHost = "0.0.0.0"`,
    ")",
    "",
    "$ErrorActionPreference = 'Stop'",
    "",
    '$vmwareDir = "${env:ProgramFiles(x86)}\\VMware\\VMware Workstation"',
    'if (-not (Test-Path $vmwareDir)) { $vmwareDir = "${env:ProgramFiles}\\VMware\\VMware Workstation" }',
    '$vmrestExe = Join-Path $vmwareDir "vmrest.exe"',
    '$vmrunExe = Join-Path $vmwareDir "vmrun.exe"',
    "",
    'if (-not (Test-Path $vmrestExe)) {',
    '  Write-Error "VMware Workstation vmrest.exe not found in $vmwareDir. Install VMware Workstation first."',
    "}",
    "",
    "if (Test-Path $VmxPath) {",
    '  $vmxBody = Get-Content -Path $VmxPath -Raw',
    '  if ($vmxBody -notmatch "RemoteDisplay\\.vnc\\.enabled") {',
    '    Add-Content -Path $VmxPath -Value "`r`nRemoteDisplay.vnc.enabled = `"TRUE`"`r`nRemoteDisplay.vnc.port = `"$VncPort`""',
    '    Write-Host "Patched $VmxPath with RemoteDisplay.vnc on port $VncPort" -ForegroundColor Cyan',
    "  }",
    "  if (Test-Path $vmrunExe) {",
    '    Write-Host "Starting VM via vmrun.exe..." -ForegroundColor Cyan',
    '    & $vmrunExe -T ws start $VmxPath nogui',
    "  }",
    "} else {",
    '  Write-Warning "VMX not found at $VmxPath — starting vmrest API only."',
    "}",
    "",
    'Write-Host "Phone Web Console URL: ' + `${cfg.appUrl}/?module=vmware&view=phone` + '" -ForegroundColor Green',
    'Write-Host "VNC Endpoint for Phone Viewer (RealVNC / bVNC): <YOUR-PC-OR-TAILSCALE-IP>:$VncPort" -ForegroundColor Green',
    'Write-Host "Starting VMware vmrest REST daemon on http://${BindHost}:${VmrestPort} ..." -ForegroundColor Cyan',
    "& $vmrestExe -i $BindHost -p $VmrestPort",
    "",
  ].join("\r\n");
}

export function buildVmwarePhoneBridgeBash(
  input: Partial<VmwarePhoneBridgeConfig> = {}
): string {
  const cfg = normalizeVmwarePhoneConfig(input);
  return [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    "# BOOKS OS — Linux/macOS VMware Workstation / Fusion Phone Bridge",
    "",
    `VMX_PATH="\${1:-./${cfg.vmxFilename}}"`,
    `VNC_PORT="\${VNC_PORT:-${cfg.vncPort}}"`,
    `NOVNC_PORT="\${NOVNC_PORT:-${cfg.novncPort}}"`,
    `VMREST_PORT="\${VMREST_PORT:-${cfg.vmrestPort}}"`,
    "",
    'if [[ -f "$VMX_PATH" ]] && ! grep -q "RemoteDisplay.vnc.enabled" "$VMX_PATH"; then',
    '  printf \'\\nRemoteDisplay.vnc.enabled = "TRUE"\\nRemoteDisplay.vnc.port = "%s"\\n\' "$VNC_PORT" >> "$VMX_PATH"',
    '  echo "==> Enabled RemoteDisplay.vnc on port $VNC_PORT inside $VMX_PATH"',
    "fi",
    "",
    "if command -v vmrun >/dev/null 2>&1 && [[ -f \"$VMX_PATH\" ]]; then",
    '  vmrun start "$VMX_PATH" nogui || true',
    "fi",
    "",
    "if command -v websockify >/dev/null 2>&1 && [[ -d /usr/share/novnc ]]; then",
    '  echo "==> Launching noVNC browser stream on http://0.0.0.0:$NOVNC_PORT/vnc.html"',
    '  websockify --web=/usr/share/novnc "$NOVNC_PORT" "127.0.0.1:$VNC_PORT" &',
    "fi",
    "",
    'echo "==> Open Phone VM App: ' + `${cfg.appUrl}/?module=vmware&view=phone` + '"',
    'echo "==> VNC target for phone app: <HOST-LAN-OR-TAILSCALE-IP>:$VNC_PORT"',
    "",
    "if command -v vmrest >/dev/null 2>&1; then",
    '  exec vmrest -i 0.0.0.0 -p "$VMREST_PORT"',
    "fi",
    "",
    'echo "vmrest binary not found on PATH; keep websockify/VNC running for your phone client."',
    "wait",
    "",
  ].join("\n");
}

export function buildTermuxVmdkOnPhoneScript(
  input: Partial<VmwarePhoneBridgeConfig> = {}
): string {
  const cfg = normalizeVmwarePhoneConfig(input);
  return [
    "#!/data/data/com.termux/files/usr/bin/bash",
    "set -euo pipefail",
    "# BOOKS OS — Run VMware (.vmdk) or Linux ISO Directly on Android Phone via Termux + QEMU + noVNC",
    "",
    `VMDK_PATH="\${1:-$HOME/${cfg.vmdkFilename}}"`,
    `ISO_PATH="\${2:-$HOME/${cfg.isoName}}"`,
    `NOVNC_PORT="\${NOVNC_PORT:-${cfg.novncPort}}"`,
    `RAM_MB="\${RAM_MB:-${Math.min(cfg.memoryMb, 4096)}}"`,
    `CPUS="\${CPUS:-${Math.min(cfg.vcpus, 4)}}"`,
    "",
    'echo "==> Installing QEMU x86_64 + Python websockify in Termux..."',
    "pkg update -y",
    "pkg install -y qemu-system-x86-64-headless qemu-utils python git",
    "pip install --quiet websockify || true",
    "",
    'NOVNC_DIR="$HOME/noVNC"',
    'if [[ ! -d "$NOVNC_DIR" ]]; then',
    '  git clone --depth=1 https://github.com/novnc/noVNC.git "$NOVNC_DIR"',
    "fi",
    "",
    'if [[ ! -f "$VMDK_PATH" ]]; then',
    '  echo "==> Creating new VMware-compatible VMDK virtual disk at $VMDK_PATH (20G)..."',
    '  qemu-img create -f vmdk "$VMDK_PATH" 20G',
    "fi",
    "",
    'CDROM_ARGS=()',
    'if [[ -f "$ISO_PATH" ]]; then',
    '  CDROM_ARGS=(-cdrom "$ISO_PATH" -boot d)',
    "fi",
    "",
    'echo "==> Starting noVNC phone browser display on http://127.0.0.1:$NOVNC_PORT/vnc.html"',
    'websockify --web="$NOVNC_DIR" "$NOVNC_PORT" 127.0.0.1:5901 &',
    "WS_PID=$!",
    'trap "kill $WS_PID 2>/dev/null || true" EXIT',
    "",
    'echo "==> Booting VMware VMDK disk on Android phone ($CPUS vCPU / ${RAM_MB} MB RAM)..."',
    'exec qemu-system-x86_64 \\',
    '  -m "$RAM_MB" \\',
    '  -smp "$CPUS" \\',
    "  -vga std \\",
    "  -vnc 127.0.0.1:1 \\",
    '  -drive "file=$VMDK_PATH,format=vmdk,if=virtio" \\',
    '  -netdev user,id=net0 -device virtio-net-pci,netdev=net0 \\',
    '  "${CDROM_ARGS[@]}"',
    "",
  ].join("\n");
}

export function buildVmwarePhoneReadme(
  input: Partial<VmwarePhoneBridgeConfig> = {}
): string {
  const cfg = normalizeVmwarePhoneConfig(input);
  return [
    "# BOOKS OS — Phone VMware App & Bridge Kit",
    "",
    `Phone VM Console URL: ${cfg.appUrl}/?module=vmware&view=phone`,
    `Target Host IP / Tailscale: ${cfg.hostAddress}`,
    `VNC Port: ${cfg.vncPort} | vmrest API Port: ${cfg.vmrestPort} | noVNC Port: ${cfg.novncPort}`,
    "",
    "## Option A: Control Desktop VMware Workstation / Player / ESXi From Your Phone",
    "1. On your Windows/Linux host, copy `booksos-phone-remote.vmx` or run:",
    "   - Windows PowerShell: `.\\Start-VMware-Phone-Bridge.ps1`",
    "   - Linux/macOS: `chmod +x start-vmware-phone-bridge.sh && ./start-vmware-phone-bridge.sh`",
    "2. Connect your phone to the same LAN or Tailscale mesh.",
    "3. Open the Phone VMware App in BOOKS OS (`?module=vmware&view=phone`) or RealVNC / bVNC / VMware Remote Console (`vmrc://`) pointing at `${cfg.hostAddress}:${cfg.vncPort}`.",
    "",
    "## Option B: Run a VMware `.vmdk` Disk Directly on Your Android Phone (Termux)",
    "1. Install Termux on Android (from F-Droid / GitHub).",
    "2. Run `chmod +x run-vmware-vmdk-on-phone.sh && ./run-vmware-vmdk-on-phone.sh`.",
    `3. Open Chrome on your phone at \`http://127.0.0.1:${cfg.novncPort}/vnc.html\` or use BOOKS Mobile + VNC.`,
    "",
  ].join("\n");
}

export function buildVmwarePhoneSuiteTar(
  input: Partial<VmwarePhoneBridgeConfig> = {}
): Uint8Array {
  const cfg = normalizeVmwarePhoneConfig(input);
  return buildTarArchive([
    {
      name: "Start-VMware-Phone-Bridge.ps1",
      content: buildVmwarePhoneBridgePs1(cfg),
    },
    {
      name: "start-vmware-phone-bridge.sh",
      content: buildVmwarePhoneBridgeBash(cfg),
      executable: true,
    },
    {
      name: "run-vmware-vmdk-on-phone.sh",
      content: buildTermuxVmdkOnPhoneScript(cfg),
      executable: true,
    },
    {
      name: "booksos-phone-remote.vmx",
      content: buildVmwareVmxPhoneRemotePatch(cfg),
    },
    {
      name: "README_VMWARE_PHONE.md",
      content: buildVmwarePhoneReadme(cfg),
    },
  ]);
}
