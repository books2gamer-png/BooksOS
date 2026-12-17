import type { SystemModificationsConfig } from "../types/booksos.ts";
import { buildTarArchive } from "../utils/tarExport.ts";

export interface AccentPaletteEntry {
  id: SystemModificationsConfig["accentTheme"];
  label: string;
  hex: string;
  rgb: string;
  glow: string;
}

export const ACCENT_PALETTES: AccentPaletteEntry[] = [
  {
    id: "cobalt",
    label: "Midnight Cobalt",
    hex: "#3b82f6",
    rgb: "59, 130, 246",
    glow: "rgba(59, 130, 246, 0.28)",
  },
  {
    id: "cyan",
    label: "Garuda Cyan",
    hex: "#06b6d4",
    rgb: "6, 182, 212",
    glow: "rgba(6, 182, 212, 0.28)",
  },
  {
    id: "emerald",
    label: "Btrfs Emerald",
    hex: "#10b981",
    rgb: "16, 185, 129",
    glow: "rgba(16, 185, 129, 0.28)",
  },
  {
    id: "violet",
    label: "Zen Violet",
    hex: "#8b5cf6",
    rgb: "139, 92, 246",
    glow: "rgba(139, 92, 246, 0.28)",
  },
  {
    id: "amber",
    label: "Compute Amber",
    hex: "#f59e0b",
    rgb: "245, 158, 11",
    glow: "rgba(245, 158, 11, 0.28)",
  },
];

export const DEFAULT_SYSTEM_MODS: SystemModificationsConfig = {
  accentTheme: "cobalt",
  glassOpacity: 78,
  blurStrengthPx: 22,
  cornerRadius: "rounded",
  uiDensity: "comfortable",
  nightLightEnabled: false,
  nightLightWarmth: 24,
  reduceAnimations: false,
  showTopToolbar: true,
  toolbarPosition: "top",
  snapGapPx: 10,
  doNotDisturb: false,
  grubTimeoutSec: 5,
  grubDefaultEntry: "booksos-zen",
  ioScheduler: "bfq",
  cpuGovernor: "schedutil",
  mitigationsMode: "auto",
  btrfsCompression: "zstd:1",
  enableEarlyOom: true,
  enableWaylandTearing: true,
  enableGameModeAuto: true,
  customEnvVars: "PROTON_ENABLE_NVAPI=1\nMANGOHUD_DLSYM=1\nWINE_FULLSCREEN_FSR=1",
};

const VALID_ACCENTS = new Set(["cobalt", "cyan", "emerald", "violet", "amber"]);
const VALID_CORNERS = new Set(["sharp", "rounded", "pill"]);
const VALID_DENSITIES = new Set(["compact", "comfortable"]);
const VALID_TOOLBAR_POS = new Set(["top", "bottom"]);
const VALID_GRUB_ENTRIES = new Set(["booksos-zen", "booksos-lts", "booksos-snapshot", "uefi-firmware"]);
const VALID_IO_SCHEDULERS = new Set(["bfq", "mq-deadline", "kyber", "none"]);
const VALID_GOVERNORS = new Set(["performance", "schedutil", "powersave"]);
const VALID_MITIGATIONS = new Set(["auto", "off_performance"]);
const VALID_BTRFS_COMP = new Set(["zstd:1", "zstd:3", "lzo", "none"]);

export function sanitizeEnvVarsText(raw: string | undefined): string {
  const lines = String(raw || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"))
    .filter((line) => /^[A-Za-z_][A-Za-z0-9_]{0,63}=[^\r\n`$;|&<>]{0,200}$/.test(line));
  return lines.join("\n").slice(0, 2000);
}

export function normalizeSystemModifications(
  raw: Partial<SystemModificationsConfig> = {}
): SystemModificationsConfig {
  const clampInt = (val: unknown, min: number, max: number, fallback: number) => {
    const n = Number(val);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
  };

  return {
    accentTheme: VALID_ACCENTS.has(String(raw.accentTheme))
      ? (raw.accentTheme as SystemModificationsConfig["accentTheme"])
      : DEFAULT_SYSTEM_MODS.accentTheme,
    glassOpacity: clampInt(raw.glassOpacity, 45, 95, DEFAULT_SYSTEM_MODS.glassOpacity),
    blurStrengthPx: clampInt(raw.blurStrengthPx, 8, 32, DEFAULT_SYSTEM_MODS.blurStrengthPx),
    cornerRadius: VALID_CORNERS.has(String(raw.cornerRadius))
      ? (raw.cornerRadius as SystemModificationsConfig["cornerRadius"])
      : DEFAULT_SYSTEM_MODS.cornerRadius,
    uiDensity: VALID_DENSITIES.has(String(raw.uiDensity))
      ? (raw.uiDensity as SystemModificationsConfig["uiDensity"])
      : DEFAULT_SYSTEM_MODS.uiDensity,
    nightLightEnabled: raw.nightLightEnabled ?? DEFAULT_SYSTEM_MODS.nightLightEnabled,
    nightLightWarmth: clampInt(raw.nightLightWarmth, 0, 60, DEFAULT_SYSTEM_MODS.nightLightWarmth),
    reduceAnimations: raw.reduceAnimations ?? DEFAULT_SYSTEM_MODS.reduceAnimations,
    showTopToolbar: raw.showTopToolbar ?? DEFAULT_SYSTEM_MODS.showTopToolbar,
    toolbarPosition: VALID_TOOLBAR_POS.has(String(raw.toolbarPosition))
      ? (raw.toolbarPosition as SystemModificationsConfig["toolbarPosition"])
      : DEFAULT_SYSTEM_MODS.toolbarPosition,
    snapGapPx: clampInt(raw.snapGapPx, 4, 24, DEFAULT_SYSTEM_MODS.snapGapPx),
    doNotDisturb: raw.doNotDisturb ?? DEFAULT_SYSTEM_MODS.doNotDisturb,
    grubTimeoutSec: clampInt(raw.grubTimeoutSec, 0, 30, DEFAULT_SYSTEM_MODS.grubTimeoutSec),
    grubDefaultEntry: VALID_GRUB_ENTRIES.has(String(raw.grubDefaultEntry))
      ? (raw.grubDefaultEntry as SystemModificationsConfig["grubDefaultEntry"])
      : DEFAULT_SYSTEM_MODS.grubDefaultEntry,
    ioScheduler: VALID_IO_SCHEDULERS.has(String(raw.ioScheduler))
      ? (raw.ioScheduler as SystemModificationsConfig["ioScheduler"])
      : DEFAULT_SYSTEM_MODS.ioScheduler,
    cpuGovernor: VALID_GOVERNORS.has(String(raw.cpuGovernor))
      ? (raw.cpuGovernor as SystemModificationsConfig["cpuGovernor"])
      : DEFAULT_SYSTEM_MODS.cpuGovernor,
    mitigationsMode: VALID_MITIGATIONS.has(String(raw.mitigationsMode))
      ? (raw.mitigationsMode as SystemModificationsConfig["mitigationsMode"])
      : DEFAULT_SYSTEM_MODS.mitigationsMode,
    btrfsCompression: VALID_BTRFS_COMP.has(String(raw.btrfsCompression))
      ? (raw.btrfsCompression as SystemModificationsConfig["btrfsCompression"])
      : DEFAULT_SYSTEM_MODS.btrfsCompression,
    enableEarlyOom: raw.enableEarlyOom ?? DEFAULT_SYSTEM_MODS.enableEarlyOom,
    enableWaylandTearing: raw.enableWaylandTearing ?? DEFAULT_SYSTEM_MODS.enableWaylandTearing,
    enableGameModeAuto: raw.enableGameModeAuto ?? DEFAULT_SYSTEM_MODS.enableGameModeAuto,
    customEnvVars:
      raw.customEnvVars !== undefined
        ? sanitizeEnvVarsText(raw.customEnvVars)
        : DEFAULT_SYSTEM_MODS.customEnvVars,
  };
}

export function getAccentPalette(accentTheme: SystemModificationsConfig["accentTheme"]): AccentPaletteEntry {
  return ACCENT_PALETTES.find((p) => p.id === accentTheme) || ACCENT_PALETTES[0];
}

export function buildGrubConfigSnippet(raw: Partial<SystemModificationsConfig> = {}): string {
  const cfg = normalizeSystemModifications(raw);
  const cmdlineParts = [
    "quiet",
    "splash",
    `rootflags=subvol=@,compress=${cfg.btrfsCompression === "none" ? "no" : cfg.btrfsCompression}`,
  ];
  if (cfg.mitigationsMode === "off_performance") {
    cmdlineParts.push("mitigations=off");
  }
  const defaultMap: Record<SystemModificationsConfig["grubDefaultEntry"], string> = {
    "booksos-zen": "0",
    "booksos-lts": "1",
    "booksos-snapshot": "saved",
    "uefi-firmware": "saved",
  };
  return [
    "# /etc/default/grub.d/99-booksos-mods.cfg",
    "# Generated by BOOKS OS — System Modifications Center",
    `GRUB_DEFAULT=${defaultMap[cfg.grubDefaultEntry]}`,
    `GRUB_TIMEOUT=${cfg.grubTimeoutSec}`,
    `GRUB_CMDLINE_LINUX_DEFAULT="${cmdlineParts.join(" ")}"`,
    "GRUB_DISABLE_OS_PROBER=false",
    "GRUB_SAVEDEFAULT=true",
    "",
  ].join("\n");
}

export function buildIoSchedulerRule(raw: Partial<SystemModificationsConfig> = {}): string {
  const cfg = normalizeSystemModifications(raw);
  return [
    "# /etc/udev/rules.d/60-booksos-ioschedulers.rules",
    "# Generated by BOOKS OS — System Modifications Center",
    `ACTION=="add|change", KERNEL=="sd[a-z]*|nvme[0-9]*n[0-9]*", ATTR{queue/scheduler}="${cfg.ioScheduler}"`,
    "",
  ].join("\n");
}

export function buildPlasmaThemeSnippet(raw: Partial<SystemModificationsConfig> = {}): string {
  const cfg = normalizeSystemModifications(raw);
  const accent = getAccentPalette(cfg.accentTheme);
  return [
    "# ~/.config/booksos-system-mods.conf",
    "[Appearance]",
    `AccentTheme=${cfg.accentTheme}`,
    `AccentColorHex=${accent.hex}`,
    `GlassOpacity=${cfg.glassOpacity}`,
    `BlurStrengthPx=${cfg.blurStrengthPx}`,
    `CornerRadius=${cfg.cornerRadius}`,
    `UiDensity=${cfg.uiDensity}`,
    `ReduceAnimations=${cfg.reduceAnimations}`,
    "",
    "[ToolbarAndTray]",
    `ShowTopToolbar=${cfg.showTopToolbar}`,
    `ToolbarPosition=${cfg.toolbarPosition}`,
    `SnapGapPx=${cfg.snapGapPx}`,
    `DoNotDisturb=${cfg.doNotDisturb}`,
    `NightLightEnabled=${cfg.nightLightEnabled}`,
    `NightLightWarmthPercent=${cfg.nightLightWarmth}`,
    "",
    "[WaylandAndGaming]",
    `KWIN_DRM_NO_AMS=${cfg.enableWaylandTearing ? "1" : "0"}`,
    `GameModeAuto=${cfg.enableGameModeAuto}`,
    `CpuGovernor=${cfg.cpuGovernor}`,
    `BtrfsCompression=${cfg.btrfsCompression}`,
    "",
  ].join("\n");
}

export function buildFullSystemModsScript(raw: Partial<SystemModificationsConfig> = {}): string {
  const cfg = normalizeSystemModifications(raw);
  const envVars = sanitizeEnvVarsText(cfg.customEnvVars);
  return [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    "",
    "# BOOKS OS — Full System Modifications Applier (Garuda / Arch Linux)",
    "if [[ \"${EUID:-$(id -u)}\" -ne 0 ]]; then",
    "  echo \"Run with sudo: sudo $0\" >&2",
    "  exit 1",
    "fi",
    "",
    "echo \"==> [1/5] Writing GRUB boot entry & kernel cmdline drop-in...\"",
    "mkdir -p /etc/default/grub.d",
    "cat <<'EOF' > /etc/default/grub.d/99-booksos-mods.cfg",
    buildGrubConfigSnippet(cfg).trimEnd(),
    "EOF",
    "if command -v grub-mkconfig >/dev/null 2>&1; then",
    "  grub-mkconfig -o /boot/grub/grub.cfg || true",
    "fi",
    "",
    "echo \"==> [2/5] Applying block I/O scheduler & CPU governor...\"",
    "mkdir -p /etc/udev/rules.d",
    "cat <<'EOF' > /etc/udev/rules.d/60-booksos-ioschedulers.rules",
    buildIoSchedulerRule(cfg).trimEnd(),
    "EOF",
    "udevadm control --reload-rules || true",
    `if command -v cpupower >/dev/null 2>&1; then cpupower frequency-set -g ${cfg.cpuGovernor} || true; fi`,
    "",
    "echo \"==> [3/5] Writing Plasma glass, toolbar & Wayland tearing defaults...\"",
    "mkdir -p /etc/skel/.config /etc/booksos",
    "cat <<'EOF' > /etc/booksos/system-mods.conf",
    buildPlasmaThemeSnippet(cfg).trimEnd(),
    "EOF",
    "cp /etc/booksos/system-mods.conf /etc/skel/.config/booksos-system-mods.conf",
    "",
    "echo \"==> [4/5] Writing /etc/environment.d/99-booksos-env.conf...\"",
    "mkdir -p /etc/environment.d",
    "cat <<'EOF' > /etc/environment.d/99-booksos-env.conf",
    cfg.enableWaylandTearing ? "KWIN_DRM_ALLOW_TEARING=1" : "# KWIN_DRM_ALLOW_TEARING=0",
    envVars || "# No custom environment variables",
    "EOF",
    "",
    "echo \"==> [5/5] Configuring earlyoom & GameMode daemon...\"",
    cfg.enableEarlyOom
      ? "pacman -S --needed --noconfirm earlyoom >/dev/null 2>&1 || true; systemctl enable --now earlyoom.service || true"
      : "systemctl disable --now earlyoom.service 2>/dev/null || true",
    cfg.enableGameModeAuto
      ? "systemctl enable --now gamemoded.service 2>/dev/null || true"
      : "echo \"GameMode auto-daemon left manual.\"",
    "",
    "echo \"OK: BOOKS OS System Modifications applied cleanly.\"",
    "",
  ].join("\n");
}

export function buildSystemModsKitTar(raw: Partial<SystemModificationsConfig> = {}): Uint8Array {
  const cfg = normalizeSystemModifications(raw);
  const readme = [
    "BOOKS OS — Full System Modifications Kit",
    "========================================",
    "",
    `Accent: ${cfg.accentTheme} | Blur: ${cfg.blurStrengthPx}px | Opacity: ${cfg.glassOpacity}% | Toolbar: ${cfg.toolbarPosition}`,
    `GRUB Entry: ${cfg.grubDefaultEntry} (${cfg.grubTimeoutSec}s) | I/O: ${cfg.ioScheduler} | Governor: ${cfg.cpuGovernor} | Btrfs: ${cfg.btrfsCompression}`,
    "",
    "Apply on Garuda / Arch Linux:",
    "  chmod +x ./apply-booksos-system-mods.sh",
    "  sudo ./apply-booksos-system-mods.sh",
    "",
  ].join("\n");

  return buildTarArchive([
    {
      name: "apply-booksos-system-mods.sh",
      content: buildFullSystemModsScript(cfg),
      executable: true,
    },
    {
      name: "99-booksos-mods.grub.cfg",
      content: buildGrubConfigSnippet(cfg),
    },
    {
      name: "60-booksos-ioschedulers.rules",
      content: buildIoSchedulerRule(cfg),
    },
    {
      name: "booksos-system-mods.conf",
      content: buildPlasmaThemeSnippet(cfg),
    },
    {
      name: "README_SYSTEM_MODS.txt",
      content: readme,
    },
  ]);
}
