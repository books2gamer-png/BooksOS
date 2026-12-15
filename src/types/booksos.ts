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
}

export interface EmulatorEntry {
  id: string;
  name: string;
  system: string;
  category: "Retro Consoles" | "Handhelds" | "Classic Arcade" | "Home Computers" | "Modern Systems";
  compatibility: "Verified" | "Hardware Dependent" | "Experimental";
  requirements: string;
  status: "Configured" | "Ready" | "Requires User BIOS";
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

export interface AiPendingConfirmation {
  type: "workload_allocation";
  gamingPercent: number;
  miningPercent: number;
  reason: string;
}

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
  id: ModuleId;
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
