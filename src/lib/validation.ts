import type {
  EnginePolicy,
  InterfaceMode,
  ModuleId,
  PortableSnapshotBundle,
} from "../types/booksos.ts";

export const VALID_MODULE_IDS: readonly ModuleId[] = [
  "engine",
  "gaming",
  "mining",
  "library",
  "productivity",
  "files",
  "connectivity",
  "security",
  "recovery",
  "hub",
  "mobile",
  "installer",
  "assistant",
] as const;

export const PROTECTED_CORE_MODULE_IDS: readonly ModuleId[] = ["installer", "security"] as const;

export const VALID_BUNDLE_IDS = [
  "core_zen",
  "plasma_midnight",
  "gaming_stack",
  "emulators_suite",
  "android_containers",
  "play_compute",
  "security_net",
  "garuda_comfort",
  "gpu_controllers",
  "linux_devtools",
  "vbox_guest",
  "vmware_guest",
] as const;

export const VALID_INTERFACE_MODES: readonly InterfaceMode[] = [
  "desktop",
  "gaming",
  "reading",
  "productivity",
] as const;

export type ReleaseChannelName = "DEVELOPMENT" | "PRE-RELEASE" | "PUBLISHED";

export const RELEASE_CHANNELS: readonly ReleaseChannelName[] = [
  "DEVELOPMENT",
  "PRE-RELEASE",
  "PUBLISHED",
] as const;

const PACKAGE_NAME_RE = /^[a-z0-9][a-z0-9@._+-]{0,63}$/;
const SYSTEMD_UNIT_RE = /^[a-zA-Z0-9_.@-]{1,100}\.(service|timer|target)$/;
const KERNEL_NAME_RE = /^[a-z0-9][a-z0-9._-]{1,40}$/;
const ISO_FILENAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,115}$/;
const MOUNT_PATH_RE = /^\/[a-zA-Z0-9._/-]{1,180}$/;

export function isValidModuleId(value: unknown): value is ModuleId {
  return typeof value === "string" && (VALID_MODULE_IDS as readonly string[]).includes(value);
}

export function isValidPackageName(value: string): boolean {
  return PACKAGE_NAME_RE.test(value.trim());
}

export function sanitizePackageList(packagesText: string): {
  valid: string[];
  rejected: string[];
} {
  const items = packagesText
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const valid: string[] = [];
  const rejected: string[] = [];
  for (const pkg of items) {
    if (isValidPackageName(pkg)) {
      if (!valid.includes(pkg)) valid.push(pkg);
    } else {
      rejected.push(pkg);
    }
  }
  return { valid, rejected };
}

export function isValidSystemdUnit(unit: string): boolean {
  return SYSTEMD_UNIT_RE.test(unit.trim());
}

export function isValidKernelName(kernel: string): boolean {
  return KERNEL_NAME_RE.test(kernel.trim());
}

export function sanitizeIsoFilename(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 115);
  if (!cleaned || cleaned.startsWith(".") || cleaned.includes("..")) {
    return "booksos-garuda-gaming-1.0-x86_64.iso";
  }
  return cleaned.endsWith(".iso") ? cleaned : `${cleaned}.iso`;
}

export function isValidIsoFilename(name: string): boolean {
  return ISO_FILENAME_RE.test(name.trim()) && !name.includes("..");
}

export function isValidIsoMountPath(mountPath: string): boolean {
  const trimmed = mountPath.trim();
  return MOUNT_PATH_RE.test(trimmed) && !trimmed.includes("..") && !trimmed.includes("//");
}

export function sanitizeTarEntryName(rawName: string): string {
  const normalized = rawName
    .replace(/\\/g, "/")
    .replace(/\0/g, "")
    .replace(/^\/+/, "")
    .split("/")
    .filter((seg) => seg && seg !== "." && seg !== "..")
    .join("/");

  if (!normalized) {
    throw new Error(`Unsafe or empty tar entry path: ${rawName}`);
  }
  return normalized.slice(0, 99);
}

export interface ValidationSuccess<T> {
  ok: true;
  value: T;
}

export interface ValidationFailure {
  ok: false;
  error: string;
}

export type ValidationResult<T> = ValidationSuccess<T> | ValidationFailure;

export function validateWorkloadAllocationArgs(raw: unknown): ValidationResult<{
  gamingPercent: number;
  miningPercent: number;
  reason: string;
}> {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Tool arguments must be a JSON object." };
  }
  const obj = raw as Record<string, unknown>;
  const gpRaw = obj.gamingPercent;
  if (typeof gpRaw !== "number" || !Number.isFinite(gpRaw) || gpRaw < 0 || gpRaw > 100) {
    return { ok: false, error: "gamingPercent must be an integer between 0 and 100." };
  }
  const gamingPercent = Math.round(gpRaw);
  const reason = typeof obj.reason === "string" ? obj.reason.trim().slice(0, 400) : "";
  if (reason.length < 3) {
    return { ok: false, error: "reason must be at least 3 characters." };
  }
  return {
    ok: true,
    value: {
      gamingPercent,
      miningPercent: 100 - gamingPercent,
      reason,
    },
  };
}

export function validateSystemControlsArgs(raw: unknown): ValidationResult<{
  wifiEnabled?: boolean;
  bluetoothEnabled?: boolean;
  volume?: number;
}> {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Tool arguments must be a JSON object." };
  }
  const obj = raw as Record<string, unknown>;
  const result: { wifiEnabled?: boolean; bluetoothEnabled?: boolean; volume?: number } = {};

  if (obj.wifiEnabled !== undefined) {
    if (typeof obj.wifiEnabled !== "boolean") {
      return { ok: false, error: "wifiEnabled must be a boolean." };
    }
    result.wifiEnabled = obj.wifiEnabled;
  }
  if (obj.bluetoothEnabled !== undefined) {
    if (typeof obj.bluetoothEnabled !== "boolean") {
      return { ok: false, error: "bluetoothEnabled must be a boolean." };
    }
    result.bluetoothEnabled = obj.bluetoothEnabled;
  }
  if (obj.volume !== undefined) {
    if (typeof obj.volume !== "number" || !Number.isFinite(obj.volume) || obj.volume < 0 || obj.volume > 100) {
      return { ok: false, error: "volume must be a number between 0 and 100." };
    }
    result.volume = Math.round(obj.volume);
  }

  if (
    result.wifiEnabled === undefined &&
    result.bluetoothEnabled === undefined &&
    result.volume === undefined
  ) {
    return { ok: false, error: "Provide at least one control field (wifiEnabled, bluetoothEnabled, volume)." };
  }

  return { ok: true, value: result };
}

export function validateGarudaIsoUpdateArgs(raw: unknown): ValidationResult<{
  isoName?: string;
  baseKernel?: string;
  rewireCommand?: string;
  buildInstructions?: string;
  selectedBundles?: string[];
  reason: string;
}> {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Tool arguments must be a JSON object." };
  }
  const obj = raw as Record<string, unknown>;
  const reason = typeof obj.reason === "string" ? obj.reason.trim().slice(0, 400) : "";
  if (reason.length < 3) {
    return { ok: false, error: "reason is required for ISO configuration proposals." };
  }

  const out: {
    isoName?: string;
    baseKernel?: string;
    rewireCommand?: string;
    buildInstructions?: string;
    selectedBundles?: string[];
    reason: string;
  } = { reason };

  if (obj.isoName !== undefined) {
    if (typeof obj.isoName !== "string" || !isValidIsoFilename(obj.isoName)) {
      return {
        ok: false,
        error: "isoName must match ^[a-zA-Z0-9][a-zA-Z0-9._-]{2,115}$ with no path traversal.",
      };
    }
    out.isoName = obj.isoName.trim();
  }

  if (obj.baseKernel !== undefined) {
    if (typeof obj.baseKernel !== "string" || !isValidKernelName(obj.baseKernel)) {
      return { ok: false, error: "baseKernel contains invalid characters." };
    }
    out.baseKernel = obj.baseKernel.trim();
  }

  if (obj.rewireCommand !== undefined) {
    if (typeof obj.rewireCommand !== "string" || obj.rewireCommand.trim().length < 5 || obj.rewireCommand.length > 500) {
      return { ok: false, error: "rewireCommand must be between 5 and 500 characters." };
    }
    if (/[;|`]|&&|\$\(/.test(obj.rewireCommand)) {
      return { ok: false, error: "rewireCommand must not contain chained shell operators." };
    }
    out.rewireCommand = obj.rewireCommand.trim();
  }

  if (obj.buildInstructions !== undefined) {
    if (typeof obj.buildInstructions !== "string" || obj.buildInstructions.trim().length < 5 || obj.buildInstructions.length > 15000) {
      return { ok: false, error: "buildInstructions must be between 5 and 15000 characters." };
    }
    out.buildInstructions = obj.buildInstructions;
  }

  if (obj.selectedBundles !== undefined) {
    if (!Array.isArray(obj.selectedBundles) || obj.selectedBundles.length > 12) {
      return { ok: false, error: "selectedBundles must be an array of up to 12 bundle IDs." };
    }
    const invalid = obj.selectedBundles.filter(
      (b) => typeof b !== "string" || !(VALID_BUNDLE_IDS as readonly string[]).includes(b)
    );
    if (invalid.length > 0) {
      return { ok: false, error: `Unknown bundle IDs: ${invalid.join(", ")}` };
    }
    out.selectedBundles = Array.from(new Set(["core_zen", "plasma_midnight", ...(obj.selectedBundles as string[])]));
  }

  return { ok: true, value: out };
}

export function validateModuleRewireArgs(raw: unknown): ValidationResult<{
  moduleId: ModuleId;
  enabled?: boolean;
  systemdUnit?: string;
  packagesText?: string;
  rewiredBehavior?: string;
  instructions?: string;
  isoMountPath?: string;
  reason: string;
}> {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Tool arguments must be a JSON object." };
  }
  const obj = raw as Record<string, unknown>;
  if (!isValidModuleId(obj.moduleId)) {
    return { ok: false, error: `moduleId must be one of: ${VALID_MODULE_IDS.join(", ")}` };
  }
  const reason = typeof obj.reason === "string" ? obj.reason.trim().slice(0, 400) : "";
  if (reason.length < 3) {
    return { ok: false, error: "reason is required for module rewiring proposals." };
  }

  const out: {
    moduleId: ModuleId;
    enabled?: boolean;
    systemdUnit?: string;
    packagesText?: string;
    rewiredBehavior?: string;
    instructions?: string;
    isoMountPath?: string;
    reason: string;
  } = { moduleId: obj.moduleId, reason };

  if (obj.enabled !== undefined) {
    if (typeof obj.enabled !== "boolean") {
      return { ok: false, error: "enabled must be a boolean." };
    }
    if (!obj.enabled && PROTECTED_CORE_MODULE_IDS.includes(obj.moduleId)) {
      return { ok: false, error: `Core security/installer module "${obj.moduleId}" cannot be disabled.` };
    }
    out.enabled = obj.enabled;
  }

  if (obj.systemdUnit !== undefined) {
    if (typeof obj.systemdUnit !== "string" || !isValidSystemdUnit(obj.systemdUnit)) {
      return { ok: false, error: "systemdUnit must end with .service, .timer, or .target and contain safe unit chars." };
    }
    out.systemdUnit = obj.systemdUnit.trim();
  }

  if (obj.packagesText !== undefined) {
    if (typeof obj.packagesText !== "string" || obj.packagesText.length > 500) {
      return { ok: false, error: "packagesText must be a string up to 500 characters." };
    }
    const { valid, rejected } = sanitizePackageList(obj.packagesText);
    if (rejected.length > 0) {
      return { ok: false, error: `Invalid Arch package names: ${rejected.join(", ")}` };
    }
    out.packagesText = valid.join(", ");
  }

  if (obj.rewiredBehavior !== undefined) {
    if (typeof obj.rewiredBehavior !== "string" || !obj.rewiredBehavior.trim() || obj.rewiredBehavior.length > 600) {
      return { ok: false, error: "rewiredBehavior must be 1..600 characters." };
    }
    out.rewiredBehavior = obj.rewiredBehavior.trim();
  }

  if (obj.instructions !== undefined) {
    if (typeof obj.instructions !== "string" || obj.instructions.length > 4000) {
      return { ok: false, error: "instructions must be up to 4000 characters." };
    }
    out.instructions = obj.instructions;
  }

  if (obj.isoMountPath !== undefined) {
    if (typeof obj.isoMountPath !== "string" || !isValidIsoMountPath(obj.isoMountPath)) {
      return { ok: false, error: "isoMountPath must be an absolute normalized path without .. segments." };
    }
    out.isoMountPath = obj.isoMountPath.trim();
  }

  return { ok: true, value: out };
}

export function validateLinuxWorkstationUpdateArgs(raw: unknown): ValidationResult<{
  hostname?: string;
  username?: string;
  vmMaxMapCount?: number;
  vmSwappiness?: number;
  inotifyMaxWatches?: number;
  zramPercent?: number;
  pipewireQuantum?: 256 | 512 | 1024;
  enablePodmanDistrobox?: boolean;
  enableSshHardened?: boolean;
  enableFirewall?: boolean;
  reason: string;
}> {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Tool arguments must be a JSON object." };
  }
  const obj = raw as Record<string, unknown>;
  const reason = typeof obj.reason === "string" ? obj.reason.trim().slice(0, 400) : "";
  if (reason.length < 3) {
    return { ok: false, error: "reason is required for Linux Workstation tuning proposals." };
  }

  const out: {
    hostname?: string;
    username?: string;
    vmMaxMapCount?: number;
    vmSwappiness?: number;
    inotifyMaxWatches?: number;
    zramPercent?: number;
    pipewireQuantum?: 256 | 512 | 1024;
    enablePodmanDistrobox?: boolean;
    enableSshHardened?: boolean;
    enableFirewall?: boolean;
    reason: string;
  } = { reason };

  const LINUX_TOKEN_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}$/;

  if (obj.hostname !== undefined) {
    if (typeof obj.hostname !== "string" || !LINUX_TOKEN_RE.test(obj.hostname.trim())) {
      return { ok: false, error: "hostname must be 1..48 alphanumeric/hyphen/underscore characters starting with alphanumeric." };
    }
    out.hostname = obj.hostname.trim();
  }

  if (obj.username !== undefined) {
    if (typeof obj.username !== "string" || !LINUX_TOKEN_RE.test(obj.username.trim())) {
      return { ok: false, error: "username must be 1..48 alphanumeric/hyphen/underscore characters starting with alphanumeric." };
    }
    out.username = obj.username.trim();
  }

  if (obj.vmMaxMapCount !== undefined) {
    if (typeof obj.vmMaxMapCount !== "number" || !Number.isFinite(obj.vmMaxMapCount) || obj.vmMaxMapCount < 65530 || obj.vmMaxMapCount > 2147483642) {
      return { ok: false, error: "vmMaxMapCount must be between 65530 and 2147483642." };
    }
    out.vmMaxMapCount = Math.round(obj.vmMaxMapCount);
  }

  if (obj.vmSwappiness !== undefined) {
    if (typeof obj.vmSwappiness !== "number" || !Number.isFinite(obj.vmSwappiness) || obj.vmSwappiness < 1 || obj.vmSwappiness > 100) {
      return { ok: false, error: "vmSwappiness must be between 1 and 100." };
    }
    out.vmSwappiness = Math.round(obj.vmSwappiness);
  }

  if (obj.inotifyMaxWatches !== undefined) {
    if (typeof obj.inotifyMaxWatches !== "number" || !Number.isFinite(obj.inotifyMaxWatches) || obj.inotifyMaxWatches < 65536 || obj.inotifyMaxWatches > 1048576) {
      return { ok: false, error: "inotifyMaxWatches must be between 65536 and 1048576." };
    }
    out.inotifyMaxWatches = Math.round(obj.inotifyMaxWatches);
  }

  if (obj.zramPercent !== undefined) {
    if (typeof obj.zramPercent !== "number" || !Number.isFinite(obj.zramPercent) || obj.zramPercent < 25 || obj.zramPercent > 100) {
      return { ok: false, error: "zramPercent must be between 25 and 100." };
    }
    out.zramPercent = Math.round(obj.zramPercent);
  }

  if (obj.pipewireQuantum !== undefined) {
    if (obj.pipewireQuantum !== 256 && obj.pipewireQuantum !== 512 && obj.pipewireQuantum !== 1024) {
      return { ok: false, error: "pipewireQuantum must be 256, 512, or 1024." };
    }
    out.pipewireQuantum = obj.pipewireQuantum;
  }

  if (obj.enablePodmanDistrobox !== undefined) {
    if (typeof obj.enablePodmanDistrobox !== "boolean") {
      return { ok: false, error: "enablePodmanDistrobox must be a boolean." };
    }
    out.enablePodmanDistrobox = obj.enablePodmanDistrobox;
  }

  if (obj.enableSshHardened !== undefined) {
    if (typeof obj.enableSshHardened !== "boolean") {
      return { ok: false, error: "enableSshHardened must be a boolean." };
    }
    out.enableSshHardened = obj.enableSshHardened;
  }

  if (obj.enableFirewall !== undefined) {
    if (typeof obj.enableFirewall !== "boolean") {
      return { ok: false, error: "enableFirewall must be a boolean." };
    }
    out.enableFirewall = obj.enableFirewall;
  }

  if (
    out.hostname === undefined &&
    out.username === undefined &&
    out.vmMaxMapCount === undefined &&
    out.vmSwappiness === undefined &&
    out.inotifyMaxWatches === undefined &&
    out.zramPercent === undefined &&
    out.pipewireQuantum === undefined &&
    out.enablePodmanDistrobox === undefined &&
    out.enableSshHardened === undefined &&
    out.enableFirewall === undefined
  ) {
    return { ok: false, error: "Provide at least one Linux Workstation field to update." };
  }

  return { ok: true, value: out };
}

export function validatePortableSnapshotBundle(bundle: unknown): ValidationResult<PortableSnapshotBundle> {
  if (!bundle || typeof bundle !== "object") {
    return { ok: false, error: "Snapshot bundle must be a JSON object." };
  }
  const b = bundle as Partial<PortableSnapshotBundle>;
  if (b.schemaVersion !== 1 || b.app !== "BOOKS OS") {
    return { ok: false, error: "Invalid BOOKS OS snapshot header (requires schemaVersion=1, app='BOOKS OS')." };
  }
  if (!b.enginePolicy || typeof b.enginePolicy !== "object") {
    return { ok: false, error: "Snapshot bundle is missing enginePolicy." };
  }
  const ep = b.enginePolicy as EnginePolicy;
  if (
    typeof ep.gamingPercent !== "number" ||
    ep.gamingPercent < 0 ||
    ep.gamingPercent > 100 ||
    typeof ep.thermalLimitC !== "number" ||
    ep.thermalLimitC < 60 ||
    ep.thermalLimitC > 95 ||
    typeof ep.batteryGuardMin !== "number" ||
    ep.batteryGuardMin < 10 ||
    ep.batteryGuardMin > 80
  ) {
    return { ok: false, error: "enginePolicy values in snapshot bundle are out of safe hardware bounds." };
  }
  if (b.interfaceMode && !(VALID_INTERFACE_MODES as readonly string[]).includes(b.interfaceMode)) {
    return { ok: false, error: `Invalid interfaceMode: ${String(b.interfaceMode)}` };
  }
  if (b.integritySha256 !== undefined && !/^[a-f0-9]{64}$/i.test(String(b.integritySha256))) {
    return { ok: false, error: "Snapshot integritySha256 field has an invalid digest format." };
  }
  return { ok: true, value: b as PortableSnapshotBundle };
}

function canonicalizeForHash(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeForHash(item));
  }
  if (value && typeof value === "object") {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== undefined) sorted[key] = canonicalizeForHash(v);
    }
    return sorted;
  }
  return value;
}

export async function computeSnapshotBundleSha256(
  bundle: PortableSnapshotBundle
): Promise<string> {
  const { integritySha256: _omit, ...unsigned } = bundle;
  const canonicalJson = JSON.stringify(canonicalizeForHash(unsigned));
  const encoded = new TextEncoder().encode(canonicalJson);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function verifySnapshotBundleSha256(
  bundle: PortableSnapshotBundle
): Promise<{ status: "verified" | "unsigned" | "tampered"; computedSha256: string }> {
  const computedSha256 = await computeSnapshotBundleSha256(bundle);
  if (!bundle.integritySha256) {
    return { status: "unsigned", computedSha256 };
  }
  const matches = bundle.integritySha256.toLowerCase() === computedSha256.toLowerCase();
  return {
    status: matches ? "verified" : "tampered",
    computedSha256,
  };
}

export function validateGarudaProfileManifest(profile: unknown): ValidationResult<{
  isoName: string;
  packages: string[];
  moduleCount: number;
}> {
  if (!profile || typeof profile !== "object") {
    return { ok: false, error: "Profile manifest must be a JSON object." };
  }
  const p = profile as Record<string, unknown>;
  if (typeof p.isoName !== "string" || !isValidIsoFilename(p.isoName)) {
    return { ok: false, error: "Manifest isoName is missing or unsafe." };
  }
  if (!Array.isArray(p.packages) || p.packages.length === 0) {
    return { ok: false, error: "Manifest packages must be a non-empty array." };
  }
  for (const pkg of p.packages) {
    if (typeof pkg !== "string" || !isValidPackageName(pkg)) {
      return { ok: false, error: `Unsafe package name in manifest: ${String(pkg)}` };
    }
  }
  if (!Array.isArray(p.rewiredModules) || p.rewiredModules.length === 0) {
    return { ok: false, error: "Manifest rewiredModules must contain module entries." };
  }
  for (const mod of p.rewiredModules) {
    if (!mod || typeof mod !== "object") {
      return { ok: false, error: "Invalid module entry in rewiredModules." };
    }
    const m = mod as Record<string, unknown>;
    if (!isValidModuleId(m.moduleId)) {
      return { ok: false, error: `Invalid moduleId in manifest: ${String(m.moduleId)}` };
    }
    if (typeof m.systemdUnit !== "string" || !isValidSystemdUnit(m.systemdUnit)) {
      return { ok: false, error: `Invalid systemdUnit in manifest for ${String(m.moduleId)}` };
    }
    if (typeof m.isoMountPath !== "string" || !isValidIsoMountPath(m.isoMountPath)) {
      return { ok: false, error: `Invalid isoMountPath in manifest for ${String(m.moduleId)}` };
    }
  }
  return {
    ok: true,
    value: {
      isoName: p.isoName.trim(),
      packages: p.packages as string[],
      moduleCount: p.rewiredModules.length,
    },
  };
}

export interface ReleasePromotionInput {
  fromChannel: ReleaseChannelName;
  toChannel: ReleaseChannelName;
  securityReviewed: boolean;
  regressionPassed: boolean;
  rollbackProcedure: string;
  releaseNotes: string;
}

export function canPromoteReleaseChannel(input: ReleasePromotionInput): ValidationResult<true> {
  if (!input.releaseNotes.trim() || input.releaseNotes.trim().length < 10) {
    return { ok: false, error: "Release notes (at least 10 characters) are required." };
  }
  if (!input.rollbackProcedure.trim() || input.rollbackProcedure.trim().length < 10) {
    return { ok: false, error: "A documented rollback procedure is required." };
  }
  if (input.fromChannel === "DEVELOPMENT" && input.toChannel === "PUBLISHED") {
    return {
      ok: false,
      error: "DEVELOPMENT builds cannot be promoted directly to PUBLISHED. Promote through PRE-RELEASE first.",
    };
  }
  if (input.fromChannel === input.toChannel) {
    return { ok: false, error: `Build is already in ${input.toChannel}.` };
  }
  if (input.toChannel === "PRE-RELEASE" && !input.regressionPassed) {
    return { ok: false, error: "Regression testing must pass before promoting to PRE-RELEASE." };
  }
  if (input.toChannel === "PUBLISHED" && (!input.regressionPassed || !input.securityReviewed)) {
    return {
      ok: false,
      error: "Both regression testing and security review must pass before promoting to PUBLISHED.",
    };
  }
  return { ok: true, value: true };
}
