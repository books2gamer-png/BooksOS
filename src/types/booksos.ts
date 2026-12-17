export type ModuleId =
  | "engine"
  | "gaming"
  | "mining"
  | "library"
  | "productivity"
  | "files"
  | "connectivity"
  | "security"
  | "recovery"
  | "hub"
  | "mobile"
  | "installer"
  | "assistant";

export type AppWindowId = ModuleId | "vmware" | "linux" | "system_mods";

export type InterfaceMode = "desktop" | "gaming" | "reading" | "productivity";

export type PerformanceProfile = "gaming" | "balanced" | "power_saver" | "custom";

export interface EnginePolicy {
  gamingPercent: number;
  miningPercent: number;
  performanceProfile: PerformanceProfile;
  thermalLimitC: number;
  batteryGuardMin: number;
  computeAuthorized: boolean;
}

export interface LinuxWorkstationProfile {
  hostname: string;
  username: string;
  vmMaxMapCount: number;
  vmSwappiness: number;
  inotifyMaxWatches: number;
  zramPercent: number;
  pipewireQuantum: 256 | 512 | 1024;
  enablePodmanDistrobox: boolean;
  enableSshHardened: boolean;
  enableFirewall: boolean;
}

export interface SystemModificationsConfig {
  accentTheme: "cobalt" | "cyan" | "emerald" | "violet" | "amber";
  glassOpacity: number;
  blurStrengthPx: number;
  cornerRadius: "sharp" | "rounded" | "pill";
  uiDensity: "compact" | "comfortable";
  nightLightEnabled: boolean;
  nightLightWarmth: number;
  reduceAnimations: boolean;
  showTopToolbar: boolean;
  toolbarPosition: "top" | "bottom";
  snapGapPx: number;
  doNotDisturb: boolean;
  grubTimeoutSec: number;
  grubDefaultEntry: "booksos-zen" | "booksos-lts" | "booksos-snapshot" | "uefi-firmware";
  ioScheduler: "bfq" | "mq-deadline" | "kyber" | "none";
  cpuGovernor: "performance" | "schedutil" | "powersave";
  mitigationsMode: "auto" | "off_performance";
  btrfsCompression: "zstd:1" | "zstd:3" | "lzo" | "none";
  enableEarlyOom: boolean;
  enableWaylandTearing: boolean;
  enableGameModeAuto: boolean;
  customEnvVars: string;
}

export interface BookItem {
  id: string;
  title: string;
  author: string;
  category: string;
  progress: number;
  totalPages: number;
  isFavorite: boolean;
  coverUrl?: string;
  content: string;
  bookmarks: number[];
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  projectId: string;
  updatedAt: string;
}

export interface TaskItem {
  id: string;
  title: string;
  status: "todo" | "in_progress" | "done";
  priority: "low" | "medium" | "high";
  projectId: string;
}

export interface GameItem {
  id: string;
  title: string;
  platform: string;
  genre: string;
  fpsTarget: number;
  hoursPlayed: number;
  installed: boolean;
  favorite: boolean;
  coverUrl?: string;
  profile: "Performance" | "Balanced" | "Battery";
  useGamemode?: boolean;
  useMangohud?: boolean;
  protonRuntime?: "Proton Experimental" | "Proton GE" | "Native Linux";
}

export interface EmulatorEntry {
  id: string;
  name: string;
  system: string;
  category:
    | "All-in-One Hub"
    | "Consoles"
    | "Microcomputers & Classic Macs"
    | "Android"
    | "Retro Consoles"
    | "Handhelds"
    | "Classic Arcade"
    | "Home Computers"
    | "Modern Systems";
  compatibility: "Verified" | "Hardware Dependent" | "Experimental" | "Extra Config";
  requirements: string;
  status: "Configured" | "Ready" | "Requires User BIOS" | "External Setup";
  summary?: string;
  installCommand?: string;
  launchCommand?: string;
  docsUrl?: string;
  links?: Array<{ label: string; url: string }>;
}

export interface BenchmarkItem {
  id: string;
  phase: string;
  name: string;
  target: string;
  method: string;
  status: "todo" | "running" | "pass" | "fail";
  measured: string;
}

export interface FileEntry {
  id: string;
  name: string;
  category: "Documents" | "Books" | "Images" | "Games" | "Archives" | "ISO Images";
  sizeLabel: string;
  path: string;
  favorite: boolean;
  modified: string;
  previewText?: string;
}

export interface SnapshotItem {
  id: string;
  label: string;
  triggerType: "manual" | "pre_update" | "policy_change";
  summary: string;
  createdAt: string;
}

export interface PortableSnapshotBundle {
  schemaVersion: 1;
  app: "BOOKS OS";
  exportedAt: string;
  interfaceMode: InterfaceMode;
  activeWorkspace: 1 | 2 | 3;
  enginePolicy: EnginePolicy;
  garudaIso?: {
    isoName: string;
    baseKernel: string;
    rewireCommand: string;
    buildInstructions: string;
    selectedBundles: string[];
    enabledModules: ModuleId[];
  };
  notesCount: number;
  tasksCount: number;
  booksCount: number;
  notes?: NoteItem[];
  tasks?: TaskItem[];
  integritySha256?: string;
}

export type AiPendingConfirmation =
  | {
      type: "workload_allocation";
      gamingPercent: number;
      miningPercent: number;
      reason: string;
    }
  | {
      type: "garuda_iso_config";
      isoName?: string;
      baseKernel?: string;
      rewireCommand?: string;
      buildInstructions?: string;
      selectedBundles?: string[];
      reason: string;
    }
  | {
      type: "garuda_module_override";
      moduleId: ModuleId;
      enabled?: boolean;
      systemdUnit?: string;
      packagesText?: string;
      rewiredBehavior?: string;
      instructions?: string;
      isoMountPath?: string;
      reason: string;
    }
  | {
      type: "linux_workstation_profile";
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
    };

export interface AiChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  model?: string;
  createdAt: string;
  actionsTaken?: string[];
  pendingConfirmation?: AiPendingConfirmation | null;
  confirmationHandled?: "approved" | "declined";
}

export interface OsWindowState {
  id: AppWindowId;
  title: string;
  isOpen: boolean;
  isMinimized: boolean;
  isMaximized: boolean;
  zIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  workspace: 1 | 2 | 3;
}

export interface ModuleRegistryItem {
  id: ModuleId;
  name: string;
  category:
    | "System"
    | "Gaming"
    | "Emulators"
    | "Books & Education"
    | "Productivity"
    | "AI Tools"
    | "Utilities"
    | "Developer Tools";
  version: string;
  status: "Implemented" | "Prototype" | "Requires System Privileges";
  description: string;
  pinned?: boolean;
}

export interface AuditEventItem {
  id: string;
  scope: "user" | "admin";
  actorUid: string;
  actorEmail?: string;
  category: "ai_tool" | "policy" | "recovery" | "security" | "iso" | "release";
  action: string;
  detail: string;
  outcome: "approved" | "declined" | "executed" | "rejected";
  createdAt: string;
}

export interface ReleaseChannelRecord {
  id: string;
  channel: "DEVELOPMENT" | "PRE-RELEASE" | "PUBLISHED";
  version: string;
  environmentUrl: string;
  releaseNotes: string;
  knownIssues: string;
  rollbackProcedure: string;
  securityReviewed: boolean;
  regressionPassed: boolean;
  updatedByUid: string;
  updatedAt: string;
}

export type IntegrationProbeStatus =
  | "connected"
  | "degraded"
  | "external_host_required"
  | "pending"
  | "disconnected";

export interface EcosystemProbeItem {
  componentId: string;
  label: string;
  layer: "Cloud & AI" | "Runtime & PWA" | "Desktop & Compute" | "External Build Targets";
  status: IntegrationProbeStatus;
  evidence: string;
  verifiedAt: string;
}

export interface ManualChangeEntry {
  id: string;
  revision: string;
  source:
    | "garuda_iso"
    | "module_rewire"
    | "engine_policy"
    | "interface_mode"
    | "workspace"
    | "release_channel"
    | "vmware_phone"
    | "linux_workstation"
    | "system_mods"
    | "iso_revision"
    | "system_sync";
  summary: string;
  updatedAt: string;
}
