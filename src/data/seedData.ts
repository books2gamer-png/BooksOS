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
} from "../types/booksos.ts";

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
    system: "Multi-System Hub (SNES / GBA / Genesis / PS1 / Arcade)",
    category: "All-in-One Hub",
    compatibility: "Verified",
    summary:
      "Cross-platform frontend and all-in-one emulation hub with cores covering many retro consoles.",
    requirements: "Vulkan or OpenGL ES 3.0; user-supplied legal backups only.",
    status: "Configured",
    installCommand: "sudo pacman -S retroarch libretro-core-info",
    launchCommand: "gamemoderun retroarch",
    docsUrl: "https://www.retroarch.com/",
    links: [
      { label: "RetroArch", url: "https://www.retroarch.com/" },
      { label: "Libretro Docs", url: "https://docs.libretro.com/" },
    ],
  },
  {
    id: "emu_dolphin",
    name: "Dolphin",
    system: "GameCube / Wii",
    category: "Consoles",
    compatibility: "Verified",
    summary: "GameCube and Wii emulator with high-resolution rendering, netplay, and shader compilation.",
    requirements: "64-bit x86_64 or ARMv8 CPU with Vulkan or OpenGL 4.5 support recommended.",
    status: "Ready",
    installCommand: "sudo pacman -S dolphin-emu",
    launchCommand: "gamemoderun mangohud dolphin-emu",
    docsUrl: "https://dolphin-emu.org/",
    links: [
      { label: "Dolphin", url: "https://dolphin-emu.org/" },
      { label: "Arch Wiki", url: "https://wiki.archlinux.org/title/Dolphin_Emulator" },
    ],
  },
  {
    id: "emu_pcsx2",
    name: "PCSX2",
    system: "PlayStation 2",
    category: "Consoles",
    compatibility: "Hardware Dependent",
    summary: "PlayStation 2 emulator featuring Vulkan renderer, widescreen patches, and per-game profiles.",
    requirements: "Strong single-thread IPC and user-dumped PS2 BIOS image required.",
    status: "Requires User BIOS",
    installCommand: "sudo pacman -S pcsx2",
    launchCommand: "gamemoderun mangohud pcsx2-qt",
    docsUrl: "https://pcsx2.net/",
    links: [
      { label: "PCSX2", url: "https://pcsx2.net/" },
      { label: "Docs", url: "https://pcsx2.net/docs/" },
    ],
  },
  {
    id: "emu_rpcs3",
    name: "RPCS3",
    system: "PlayStation 3",
    category: "Consoles",
    compatibility: "Hardware Dependent",
    summary: "Open-source PlayStation 3 emulator and debugger with Vulkan pipeline caching.",
    requirements: "AVX2+ multi-core CPU, Vulkan 1.2 GPU, and official user-installed PS3UPDAT.PUP firmware.",
    status: "Requires User BIOS",
    installCommand: "paru -S rpcs3-bin",
    launchCommand: "gamemoderun mangohud rpcs3",
    docsUrl: "https://rpcs3.net/",
    links: [
      { label: "RPCS3", url: "https://rpcs3.net/" },
      { label: "Quickstart", url: "https://rpcs3.net/quickstart" },
    ],
  },
  {
    id: "emu_nanoboyadvance",
    name: "NanoBoyAdvance",
    system: "Game Boy Advance",
    category: "Consoles",
    compatibility: "Verified",
    summary:
      "Cycle-accurate Game Boy Advance emulator focused on hardware research, save states, and audio mixing.",
    requirements: "OpenGL 3.3+ host; supports original GBA BIOS or built-in replacement.",
    status: "Ready",
    installCommand: "paru -S nanoboyadvance-git",
    launchCommand: "NanoBoyAdvance",
    docsUrl: "https://github.com/nba-emu/NanoBoyAdvance",
    links: [
      { label: "GitHub", url: "https://github.com/nba-emu/NanoBoyAdvance" },
    ],
  },
  {
    id: "emu_duckstation",
    name: "DuckStation",
    system: "PlayStation (PS1)",
    category: "Consoles",
    compatibility: "Verified",
    summary: "Fast, accurate PS1 emulator with PGXP geometry correction and upscaling.",
    requirements: "Requires user-provided legal PlayStation 1 console BIOS image.",
    status: "Requires User BIOS",
    installCommand: "paru -S duckstation-git",
    launchCommand: "gamemoderun duckstation-qt",
    docsUrl: "https://www.duckstation.org/",
    links: [
      { label: "DuckStation", url: "https://www.duckstation.org/" },
    ],
  },
  {
    id: "emu_denise",
    name: "Denise",
    system: "Commodore 64 / Amiga",
    category: "Microcomputers & Classic Macs",
    compatibility: "Verified",
    summary:
      "Cycle-accurate Commodore 64 and Amiga emulator with shader support and run-ahead.",
    requirements: "OpenGL/Vulkan display; Amiga Kickstart ROMs supplied by user where applicable.",
    status: "Ready",
    installCommand: "paru -S denise",
    launchCommand: "denise",
    docsUrl: "https://sourceforge.net/projects/deniseemu/",
    links: [
      { label: "SourceForge", url: "https://sourceforge.net/projects/deniseemu/" },
      { label: "Bitbucket", url: "https://bitbucket.org/piciji/denise/" },
    ],
  },
  {
    id: "emu_sheepshaver",
    name: "SheepShaver",
    system: "PowerPC Macintosh (Mac OS 7.5.2–9.0.4)",
    category: "Microcomputers & Classic Macs",
    compatibility: "Hardware Dependent",
    summary:
      "Open-source PowerPC Macintosh emulator (Mac OS 7.5.2–9.0.4, requires a Mac ROM).",
    requirements: "Requires a user-supplied Old World or New World PowerPC Mac ROM image.",
    status: "Requires User BIOS",
    installCommand: "paru -S sheepshaver-git",
    launchCommand: "SheepShaver",
    docsUrl: "https://sheepshaver.cebix.net/",
    links: [
      { label: "SheepShaver", url: "https://sheepshaver.cebix.net/" },
      { label: "E-Maculation", url: "https://www.emaculation.com/doku.php/sheepshaver" },
    ],
  },
  {
    id: "emu_minivmac",
    name: "Mini vMac",
    system: "Early Black-and-White Macs (Macintosh Plus / 128K / II)",
    category: "Microcomputers & Classic Macs",
    compatibility: "Verified",
    summary:
      "Lightweight emulator for early black-and-white Macs (such as Macintosh Plus).",
    requirements: "Requires vMac.ROM dumped from owned classic 68k Macintosh hardware.",
    status: "Requires User BIOS",
    installCommand: "paru -S minivmac",
    launchCommand: "minivmac",
    docsUrl: "https://www.gryphel.com/c/minivmac/",
    links: [
      { label: "Gryphel / Mini vMac", url: "https://www.gryphel.com/c/minivmac/" },
    ],
  },
  {
    id: "emu_dosbox",
    name: "DOSBox Staging",
    system: "x86 DOS / Vintage PC",
    category: "Microcomputers & Classic Macs",
    compatibility: "Verified",
    summary: "Modernized DOS emulator with OPL3, MT-32 MIDI, CRT shaders, and USB gamepad support.",
    requirements: "Supports keyboard, mouse, and USB controller mapping.",
    status: "Configured",
    installCommand: "sudo pacman -S dosbox-staging",
    launchCommand: "dosbox",
    docsUrl: "https://dosbox-staging.github.io/",
    links: [
      { label: "DOSBox Staging", url: "https://dosbox-staging.github.io/" },
    ],
  },
  {
    id: "emu_mame",
    name: "MAME Libretro",
    system: "Classic Arcade Systems",
    category: "Classic Arcade",
    compatibility: "Verified",
    summary: "Multi-machine arcade preservation core integrated into RetroArch.",
    requirements: "Matched ROMset version required; no copyrighted ROMs included.",
    status: "Ready",
    installCommand: "sudo pacman -S mame",
    launchCommand: "mame",
    docsUrl: "https://www.mamedev.org/",
    links: [
      { label: "MAMEdev", url: "https://www.mamedev.org/" },
    ],
  },
  {
    id: "emu_waydroid",
    name: "Waydroid & Anbox",
    system: "Android Container on Garuda / Arch Linux",
    category: "Android",
    compatibility: "Extra Config",
    summary:
      "Container/Linux-native approaches often discussed for running Android apps on Garuda/Arch (Waydroid setup can take extra config).",
    requirements:
      "Requires Wayland session and binder/ashmem/PSI kernel config (linux-zen includes binder); run `sudo waydroid init` first.",
    status: "External Setup",
    installCommand: "sudo pacman -S waydroid && sudo waydroid init -s GAPPS",
    launchCommand: "sudo systemctl start waydroid-container && waydroid show-full-ui",
    docsUrl: "https://docs.waydro.id/",
    links: [
      { label: "Waydroid Docs", url: "https://docs.waydro.id/" },
      { label: "Arch Waydroid", url: "https://wiki.archlinux.org/title/Waydroid" },
      { label: "Anbox", url: "https://anbox.io/" },
    ],
  },
  {
    id: "emu_android_studio",
    name: "Android Studio & Genymotion",
    system: "Official AVD & Device Testing Environments",
    category: "Android",
    compatibility: "Verified",
    summary:
      "Useful if you want official AVD/device tooling or testing environments rather than casual gaming.",
    requirements: "KVM hardware virtualization (/dev/kvm); pair with BooksOS-Android-App/ ADB workflow.",
    status: "External Setup",
    installCommand: "paru -S android-studio genymotion",
    launchCommand: "android-studio",
    docsUrl: "https://developer.android.com/studio",
    links: [
      { label: "Android Studio", url: "https://developer.android.com/studio" },
      { label: "Genymotion", url: "https://www.genymotion.com/" },
    ],
  },
  {
    id: "emu_bliss_os",
    name: "Android-x86 / Bliss OS",
    system: "Bootable / Virtualized x86_64 Android OS",
    category: "Android",
    compatibility: "Extra Config",
    summary:
      "OS-level alternatives if you'd rather boot or virtualize Android directly via QEMU/KVM or UEFI dual-boot.",
    requirements: "Verified Bliss OS / Android-x86 ISO; boot with QEMU KVM or separate UEFI partition.",
    status: "External Setup",
    installCommand: "sudo pacman -S qemu-full edk2-ovmf",
    launchCommand: "qemu-system-x86_64 -enable-kvm -m 4096 -smp 4 -vga virtio -display gtk,gl=on -cdrom bliss-os.iso",
    docsUrl: "https://blissos.org/",
    links: [
      { label: "Bliss OS", url: "https://blissos.org/" },
      { label: "Android-x86", url: "https://www.android-x86.org/" },
    ],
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
