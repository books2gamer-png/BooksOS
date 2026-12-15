import type {
  BenchmarkItem,
  BookItem,
  EmulatorEntry,
  FileEntry,
  GameItem,
  ModuleRegistryItem,
  NoteItem,
  SnapshotItem,
  TaskItem,
} from "../types/booksos";

export const WALLPAPER_URL =
  "/src/assets/images/wallpaper_booksos_midnight_1797363993471.jpg";
export const CONSOLE_HERO_URL =
  "/src/assets/images/hero_booksos_console_1797363992651.jpg";

export const MODULE_REGISTRY: ModuleRegistryItem[] = [
  {
    id: "engine",
    name: "BOOKS Engine",
    category: "System",
    version: "1.0.0",
    status: "Implemented",
    description:
      "Central control center for performance profiles, thermal guardrails, and user-controlled Gaming/Mining workload allocation.",
    pinned: true,
  },
  {
    id: "assistant",
    name: "BooksOS AI",
    category: "AI Tools",
    version: "1.0.0",
    status: "Implemented",
    description:
      "Gemini-powered personal operating assistant with controlled tool calling, voice input, and workspace automation.",
    pinned: true,
  },
  {
    id: "gaming",
    name: "Gaming Center",
    category: "Gaming",
    version: "1.0.0",
    status: "Implemented",
    description:
      "Unified game library, modular emulator compatibility framework, controller mapping, and daemon frame-time benchmarks.",
    pinned: true,
  },
  {
    id: "mining",
    name: "Compute & Mining",
    category: "Utilities",
    version: "0.9.2",
    status: "Prototype",
    description:
      "Authorized idle-compute worker orchestration, thermal/battery safeguards, and Play-Compute reward policy controls.",
    pinned: true,
  },
  {
    id: "library",
    name: "BooksOS Library",
    category: "Books & Education",
    version: "1.0.0",
    status: "Implemented",
    description:
      "Digital library, document reader, bookmarks, and Gemini-assisted summaries, explanations, and study flashcards.",
    pinned: true,
  },
  {
    id: "productivity",
    name: "Workspace",
    category: "Productivity",
    version: "1.0.0",
    status: "Implemented",
    description:
      "Unified notes, tasks, and project progress tracker synchronized with Cloud Firestore.",
    pinned: true,
  },
  {
    id: "files",
    name: "Files & Storage",
    category: "Utilities",
    version: "1.0.0",
    status: "Implemented",
    description:
      "Categorized storage explorer with local file inspection, SHA-256 verification, and storage distribution analysis.",
    pinned: false,
  },
  {
    id: "connectivity",
    name: "Connectivity",
    category: "System",
    version: "0.9.0",
    status: "Requires System Privileges",
    description:
      "Network, Bluetooth, Gamepad API, and USB-C OTG peripheral telemetry with explicit browser vs native API disclosures.",
    pinned: false,
  },
  {
    id: "security",
    name: "Security Center",
    category: "System",
    version: "1.0.0",
    status: "Implemented",
    description:
      "Account authentication, Firestore privacy guardrails, permission transparency, and local/cloud data controls.",
    pinned: false,
  },
  {
    id: "recovery",
    name: "Recovery Manager",
    category: "System",
    version: "1.0.0",
    status: "Prototype",
    description:
      "Btrfs/Snapper configuration snapshot history and BooksOS state rollback workflow.",
    pinned: false,
  },
  {
    id: "mobile",
    name: "BOOKS Mobile",
    category: "Developer Tools",
    version: "0.8.5",
    status: "Requires System Privileges",
    description:
      "Android USB-C OTG ISO preparation workflow, live SHA-256 checksum verifier, and virtual machine readiness inspector.",
    pinned: false,
  },
  {
    id: "installer",
    name: "OS Installer",
    category: "System",
    version: "1.0.0",
    status: "Prototype",
    description:
      "Graphical 10-step UEFI + Btrfs installation flow prototype for BOOKS OS Linux Gaming Edition.",
    pinned: false,
  },
  {
    id: "hub",
    name: "BooksOS Hub",
    category: "System",
    version: "1.0.0",
    status: "Implemented",
    description:
      "Central module registry, capability matrix, and future AOSP / Linux ISO engineering roadmap.",
    pinned: false,
  },
];

export const INITIAL_GAMES: GameItem[] = [
  {
    id: "game_chronos",
    title: "Chronos Orbital Sector",
    platform: "Linux Native (Vulkan)",
    genre: "Tactical Sci-Fi RPG",
    fpsTarget: 120,
    hoursPlayed: 42.5,
    installed: true,
    favorite: true,
    coverUrl: "/src/assets/images/game_cover_chronos_1797363993176.jpg",
    profile: "Performance",
  },
  {
    id: "game_aether",
    title: "Aether Drift Zero",
    platform: "Proton Experimental",
    genre: "Anti-Gravity Racing",
    fpsTarget: 144,
    hoursPlayed: 18.2,
    installed: true,
    favorite: true,
    coverUrl: "/src/assets/images/game_cover_aether_1797363992828.jpg",
    profile: "Performance",
  },
  {
    id: "game_horizon",
    title: "Dr460n Arena Tactics",
    platform: "Linux Native",
    genre: "Competitive Strategy",
    fpsTarget: 90,
    hoursPlayed: 11.4,
    installed: true,
    favorite: false,
    profile: "Balanced",
  },
  {
    id: "game_retro_demo",
    title: "OpenLara Classic Engine",
    platform: "RetroArch Core",
    genre: "Action Adventure",
    fpsTarget: 60,
    hoursPlayed: 6.0,
    installed: false,
    favorite: false,
    profile: "Battery",
  },
];

export const INITIAL_EMULATORS: EmulatorEntry[] = [
  {
    id: "emu_retroarch",
    name: "RetroArch",
    system: "SNES / GBA / Genesis / PS1",
    category: "Retro Consoles",
    compatibility: "Verified",
    requirements: "Vulkan or OpenGL ES 3.0; user-supplied legal backups only.",
    status: "Configured",
  },
  {
    id: "emu_duckstation",
    name: "DuckStation",
    system: "PlayStation (PS1)",
    category: "Retro Consoles",
    compatibility: "Verified",
    requirements: "Requires user-provided legal console BIOS image.",
    status: "Requires User BIOS",
  },
  {
    id: "emu_dolphin",
    name: "Dolphin Emulator",
    system: "GameCube / Wii",
    category: "Retro Consoles",
    compatibility: "Hardware Dependent",
    requirements: "64-bit ARMv8 or x86_64 CPU with Vulkan support recommended.",
    status: "Ready",
  },
  {
    id: "emu_pcsx2",
    name: "PCSX2-qt",
    system: "PlayStation 2",
    category: "Retro Consoles",
    compatibility: "Hardware Dependent",
    requirements: "Strong single-thread IPC and user-dumped BIOS required.",
    status: "Requires User BIOS",
  },
  {
    id: "emu_mame",
    name: "MAME Libretro",
    system: "Classic Arcade Systems",
    category: "Classic Arcade",
    compatibility: "Verified",
    requirements: "Matched ROMset version required; no copyrighted ROMs included.",
    status: "Ready",
  },
  {
    id: "emu_dosbox",
    name: "DOSBox Staging",
    system: "x86 DOS / Vintage PC",
    category: "Home Computers",
    compatibility: "Verified",
    requirements: "Supports keyboard, mouse, and USB controller mapping.",
    status: "Configured",
  },
];

export const INITIAL_BOOKS: BookItem[] = [
  {
    id: "book_linux_design",
    title: "BOOKS OS Linux Gaming Architecture",
    author: "Books2Games Ink Engineering",
    category: "System Design",
    progress: 64,
    totalPages: 48,
    isFavorite: true,
    coverUrl: "/src/assets/images/book_cover_linux_1797363993135.jpg",
    bookmarks: [4, 18, 31],
    content: `BOOKS OS — Linux Gaming Edition 1.0 combines Garuda/Arch Linux gaming optimizations, Btrfs filesystem snapshots, and a Midnight Blue hybrid Windows 7/11 desktop organization.

Core Design Principles:
1. Unified Interface: One left-aligned taskbar and translucent glass window system across gaming, reading, and productivity.
2. BOOKS Engine: Central resource arbiter giving users transparent control over Gaming vs. Compute/Mining CPU allocation (for example, 70% Gaming / 30% Mining) without overriding Linux kernel thermal limits.
3. Recovery Manager: Snapper-backed Btrfs snapshots created automatically prior to Pacman rolling updates so users can roll back cleanly from GRUB or the desktop.
4. Android Companion: Prepares bootable UEFI installation media via USB-C OTG with SHA-256 verification and interrupted-transfer recovery, respecting Android Scoped Storage and USB host constraints.`,
  },
  {
    id: "book_play_compute",
    title: "Garuda Play-Compute & Skill Rewards",
    author: "Distributed Systems Group",
    category: "Compute Architecture",
    progress: 38,
    totalPages: 36,
    isFavorite: true,
    coverUrl: "/src/assets/images/book_cover_systems_1797363992676.jpg",
    bookmarks: [2, 14],
    content: `Core Architectural Principle: Active gaming performance always takes precedence. Background compute workers must yield immediately via SIGSTOP/cgroup freeze whenever an emulator or game process launches or thermal thresholds tighten.

Five-Phase Engineering Plan:
Phase 1 (Local Daemon & Resource Isolation): systemd user service (~/.config/systemd/user/) monitoring active processes like retroarch, pcsx2-qt, dolphin-emu, and duckstation-qt with zero orphan worker guarantees.
Phase 2 (Optical Disc Inspection): Non-destructive /dev/sr* block descriptor digests with strict I/O timeouts and graceful handling of empty trays.
Phase 3 (Multiplayer & Skill Verification): Corroborated peer match state, per-tick delta caps, monotonic nonces, and hourly accrual limits to prevent solo idle spoofing.
Phase 4 (Spare Compute Validation): Real GPU/CPU compute isolated from Arch rolling updates with documented Btrfs rollback procedures.
Phase 5 (Settlement & Hardening): Key management audits, replay protection, and testnet reconciliation prior to closed beta.`,
  },
  {
    id: "book_android_usb",
    title: "Bootable Linux USB from Android (No Root)",
    author: "Mobile Platform Notes",
    category: "Mobile & Hardware",
    progress: 100,
    totalPages: 16,
    isFavorite: false,
    bookmarks: [1],
    content: `Preparing a bootable UEFI Linux USB drive from an Android smartphone without root access relies on Android USB Host Mode (OTG) and Storage Access Framework APIs.

Required Checklist:
1. Verify target PC architecture (typically x86_64 UEFI) and confirm Android device supports USB OTG host power.
2. Download an official Linux ISO and verify its SHA-256 checksum before writing.
3. Back up any existing files on the target USB flash drive — raw image writing erases the entire block device.
4. Use a native Android USB-C writer such as EtchDroid with explicit UsbManager permission grants; web browsers cannot directly flash raw block devices without native Android APIs.`,
  },
];

export const INITIAL_NOTES: NoteItem[] = [
  {
    id: "note_arbiter",
    title: "Daemon Pause Latency Acceptance Criteria",
    projectId: "proj_booksos_v1",
    updatedAt: "2026-12-15T10:15:00Z",
    content:
      "- Target p95 pause latency <= 1,000 ms on game launch.\n- Ensure cgroup freeze stops GPU queue contention cleanly.\n- Validate zero orphan workers across 100 SIGKILL restarts.",
  },
  {
    id: "note_btrfs",
    title: "Btrfs Subvolume Layout (@, @home, @snapshots)",
    projectId: "proj_booksos_v1",
    updatedAt: "2026-12-14T18:30:00Z",
    content:
      "Mount options: compress=zstd:1, noatime, space_cache=v2.\nKeep @snapshots excluded from recursive nested rollbacks so Snapper diffs remain fast.",
  },
];

export const INITIAL_TASKS: TaskItem[] = [
  {
    id: "task_1",
    title: "Verify preflight summary gate in Garuda health checker",
    status: "done",
    priority: "high",
    projectId: "proj_booksos_v1",
  },
  {
    id: "task_2",
    title: "Test BOOKS Engine 70/30 allocation persistence across sessions",
    status: "in_progress",
    priority: "high",
    projectId: "proj_booksos_v1",
  },
  {
    id: "task_3",
    title: "Run MangoHud frame-time baseline across 3 Linux titles",
    status: "todo",
    priority: "medium",
    projectId: "proj_booksos_v1",
  },
  {
    id: "task_4",
    title: "Validate SHA-256 ISO integrity check in BOOKS Mobile",
    status: "todo",
    priority: "medium",
    projectId: "proj_android",
  },
];

export const INITIAL_BENCHMARKS: BenchmarkItem[] = [
  {
    id: "bm_pause",
    phase: "Phase 1",
    name: "Pause latency after game launch",
    target: "p95 <= 1,000 ms, p99 <= 1,500 ms",
    method: "Compare game launch timestamp to SIGSTOP / cgroup freeze in journal.",
    status: "pass",
    measured: "640 ms p95 (sample)",
  },
  {
    id: "bm_orphans",
    phase: "Phase 1",
    name: "Orphan processes after arbiter crash",
    target: "0 orphans in 100 kill -9 runs",
    method: "Verify systemd cgroup cleanup leaves zero running or frozen workers.",
    status: "pass",
    measured: "0 / 100 runs",
  },
  {
    id: "bm_frametime",
    phase: "Phase 2",
    name: "Frame-time impact (worker paused)",
    target: "Avg FPS within 1%, 1% low within 2%",
    method: "5x 5-min MangoHud captures comparing baseline vs paused daemon.",
    status: "running",
    measured: "Pending final 1440p run",
  },
  {
    id: "bm_vram",
    phase: "Phase 2",
    name: "VRAM & memory held while paused",
    target: "<= 50 MB extra VRAM",
    method: "Inspect nvidia-smi / amdgpu sysfs counters during paused state.",
    status: "todo",
    measured: "",
  },
  {
    id: "bm_guards",
    phase: "Phase 4",
    name: "Anti-spike & replay rejection",
    target: "100% malformed events rejected",
    method: "Replay 10,000 synthetic score spikes and duplicate nonces.",
    status: "pass",
    measured: "10,000 / 10,000 rejected",
  },
];

export const INITIAL_FILES: FileEntry[] = [
  {
    id: "file_iso_manifest",
    name: "booksos-gaming-1.0-x86_64.sha256",
    category: "ISO Images",
    sizeLabel: "4.2 KB",
    path: "/home/books/ISOs/booksos-gaming-1.0-x86_64.sha256",
    favorite: true,
    modified: "2026-12-15",
    previewText: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  booksos-gaming-1.0-x86_64.iso",
  },
  {
    id: "file_systemd_unit",
    name: "books-compute-arbiter.service",
    category: "Documents",
    sizeLabel: "1.8 KB",
    path: "/home/books/.config/systemd/user/books-compute-arbiter.service",
    favorite: true,
    modified: "2026-12-14",
    previewText:
      "[Unit]\nDescription=BOOKS OS Idle-Compute Resource Arbiter\n[Service]\nExecStart=/usr/bin/books-arbiter\nKillMode=control-group\nTimeoutStopSec=5s",
  },
  {
    id: "file_mangohud",
    name: "MangoHud.conf",
    category: "Documents",
    sizeLabel: "2.4 KB",
    path: "/home/books/.config/MangoHud/MangoHud.conf",
    favorite: false,
    modified: "2026-12-12",
    previewText: "fps\nframetime\ncpu_temp\ngpu_temp\noutput_folder=/home/books/Benchmarks",
  },
  {
    id: "file_wallpaper",
    name: "wallpaper_booksos_midnight.jpg",
    category: "Images",
    sizeLabel: "1.4 MB",
    path: "/usr/share/wallpapers/booksos/midnight.jpg",
    favorite: false,
    modified: "2026-12-10",
  },
  {
    id: "file_archive",
    name: "booksos-milestone0-tests.tar.zst",
    category: "Archives",
    sizeLabel: "17.4 KB",
    path: "/home/books/Backups/booksos-milestone0-tests.tar.zst",
    favorite: false,
    modified: "2026-12-10",
  },
];

export const INITIAL_SNAPSHOTS: SnapshotItem[] = [
  {
    id: "snap_104",
    label: "Post-Installation Baseline (@root + @home)",
    triggerType: "manual",
    summary: "Clean Midnight Blue KDE Plasma & BOOKS Engine 1.0 baseline",
    createdAt: "2026-12-14T09:10:00Z",
  },
  {
    id: "snap_105",
    label: "Pre-Pacman Rolling Update (linux-zen 6.12)",
    triggerType: "pre_update",
    summary: "Automated Snapper pre-hook before kernel & Mesa driver upgrade",
    createdAt: "2026-12-15T07:45:00Z",
  },
];
