import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  auth,
  collection,
  db,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  OperationType,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  signInWithGooglePopup,
  signOutUser,
  testFirestoreConnection,
  handleFirestoreError,
} from "../lib/firebase";
import {
  INITIAL_BENCHMARKS,
  INITIAL_BOOKS,
  INITIAL_EMULATORS,
  INITIAL_FILES,
  INITIAL_GAMES,
  INITIAL_NOTES,
  INITIAL_SNAPSHOTS,
  INITIAL_TASKS,
  MODULE_REGISTRY,
} from "../data/seedData";
import {
  DEFAULT_GARUDA_ISO_CONFIG,
  type AdminDelegateRecord,
  type GarudaIsoAdminConfig,
  type GarudaIsoRevision,
  type GarudaModuleOverride,
} from "../data/garudaIsoSpec";
import type {
  AiChatMessage,
  AppWindowId,
  AuditEventItem,
  BenchmarkItem,
  BookItem,
  EcosystemProbeItem,
  EmulatorEntry,
  EnginePolicy,
  FileEntry,
  GameItem,
  InterfaceMode,
  ManualChangeEntry,
  ModuleId,
  NoteItem,
  OsWindowState,
  PortableSnapshotBundle,
  ReleaseChannelRecord,
  SnapshotItem,
  TaskItem,
} from "../types/booksos";
import {
  DEFAULT_RELEASE_RECORDS,
  runLiveEcosystemProbes,
} from "../utils/ecosystemControl";
import { normalizeVmwarePhoneConfig } from "../data/vmwarePhoneSpec";
import { PUBLISHED_APP_URL } from "../lib/appUrls";
import {
  buildBooksOsCompleteManual,
  computeManualSyncDigest,
  type ManualVmwareSummary,
} from "../utils/manualExport";
import {
  canPromoteReleaseChannel,
  computeSnapshotBundleSha256,
  isValidIsoMountPath,
  isValidModuleId,
  isValidSystemdUnit,
  PROTECTED_CORE_MODULE_IDS,
  sanitizeIsoFilename,
  sanitizePackageList,
  VALID_INTERFACE_MODES,
  validatePortableSnapshotBundle,
  verifySnapshotBundleSha256,
  type ReleaseChannelName,
} from "../lib/validation";

const ADMIN_EMAIL = "administrator112326@gmail.com";

const USER_LOCAL_STORAGE_KEYS = [
  "booksos_mode",
  "booksos_engine_policy",
  "booksos_books",
  "booksos_notes",
  "booksos_tasks",
  "booksos_snapshots",
  "booksos_ai_messages",
];

interface NotificationEntry {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
}

interface BooksOSContextValue {
  user: User | null;
  authReady: boolean;
  cloudSynced: boolean;
  isAdmin: boolean;
  isPrimaryAdmin: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;

  garudaIsoConfig: GarudaIsoAdminConfig;
  moduleOverrides: Record<string, GarudaModuleOverride>;
  isoRevisions: GarudaIsoRevision[];
  delegatedAdmins: AdminDelegateRecord[];
  lastSnapshotSyncAt: string | null;
  autoSnapshotOnUpdate: boolean;
  setAutoSnapshotOnUpdate: (enabled: boolean) => void;
  saveGarudaIsoConfig: (next: GarudaIsoAdminConfig) => Promise<void>;
  saveModuleOverride: (override: GarudaModuleOverride) => Promise<void>;
  resetGarudaAdminOverrides: () => Promise<void>;
  createIsoRevision: (label: string, summary?: string) => Promise<void>;
  restoreIsoRevision: (revisionId: string) => Promise<void>;
  deleteIsoRevision: (revisionId: string) => Promise<void>;
  addDelegatedAdmin: (uid: string, label?: string) => Promise<void>;
  removeDelegatedAdmin: (uid: string) => Promise<void>;

  activeMode: InterfaceMode;
  setActiveMode: (mode: InterfaceMode) => void;
  activeWorkspace: 1 | 2 | 3;
  setActiveWorkspace: (ws: 1 | 2 | 3) => void;

  startMenuOpen: boolean;
  setStartMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  searchOpen: boolean;
  setSearchOpen: React.Dispatch<React.SetStateAction<boolean>>;

  windows: OsWindowState[];
  activeWindowId: AppWindowId | null;
  openModule: (id: AppWindowId) => void;
  closeWindow: (id: AppWindowId) => void;
  minimizeWindow: (id: AppWindowId) => void;
  minimizeAllWindows: () => void;
  toggleMaximizeWindow: (id: AppWindowId) => void;
  focusWindow: (id: AppWindowId) => void;
  moveWindow: (id: AppWindowId, x: number, y: number) => void;

  enginePolicy: EnginePolicy;
  updateEnginePolicy: (next: Partial<EnginePolicy>) => void;

  books: BookItem[];
  addBook: (book: Omit<BookItem, "id">) => Promise<void>;
  updateBookProgress: (id: string, progress: number, bookmarks?: number[]) => Promise<void>;
  toggleBookFavorite: (id: string) => Promise<void>;

  notes: NoteItem[];
  saveNote: (note: NoteItem) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;

  tasks: TaskItem[];
  addTask: (title: string, priority: TaskItem["priority"], projectId?: string) => Promise<void>;
  cycleTaskStatus: (id: string) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;

  games: GameItem[];
  toggleGameFavorite: (id: string) => void;
  setGameProfile: (id: string, profile: GameItem["profile"]) => void;
  updateGameLaunchSettings: (
    id: string,
    patch: Partial<Pick<GameItem, "useGamemode" | "useMangohud" | "protonRuntime">>
  ) => void;

  emulators: EmulatorEntry[];
  benchmarks: BenchmarkItem[];
  updateBenchmark: (id: string, patch: Partial<BenchmarkItem>) => void;

  files: FileEntry[];
  addLocalFile: (entry: FileEntry) => void;
  renameFile: (id: string, nextName: string) => void;
  deleteFile: (id: string) => void;

  snapshots: SnapshotItem[];
  createSnapshot: (label: string, triggerType?: SnapshotItem["triggerType"], summary?: string) => Promise<void>;
  restoreSnapshot: (id: string) => void;
  buildPortableSnapshotBundle: () => PortableSnapshotBundle;
  buildSignedPortableSnapshotBundle: () => Promise<PortableSnapshotBundle>;
  restorePortableSnapshotBundle: (bundle: PortableSnapshotBundle) => Promise<void>;

  aiMessages: AiChatMessage[];
  appendAiMessage: (msg: AiChatMessage) => Promise<void>;
  updateAiMessage: (id: string, patch: Partial<AiChatMessage>) => void;
  clearAiMessages: () => void;

  wifiEnabled: boolean;
  setWifiEnabled: (v: boolean) => void;
  bluetoothEnabled: boolean;
  setBluetoothEnabled: (v: boolean) => void;
  volume: number;
  setVolume: (v: number) => void;
  notifications: NotificationEntry[];
  markAllRead: () => void;
  pushNotification: (title: string, detail: string) => void;
  clearLocalWorkspace: () => void;

  userAuditEvents: AuditEventItem[];
  adminAuditEvents: AuditEventItem[];
  logUserAuditEvent: (entry: {
    action: string;
    category: "ai_tool" | "policy" | "recovery" | "security";
    detail: string;
    outcome: "approved" | "declined" | "executed" | "rejected";
  }) => Promise<void>;
  logAdminAuditEvent: (entry: {
    action: string;
    targetPath: string;
    summary: string;
  }) => Promise<void>;

  releaseChannels: ReleaseChannelRecord[];
  saveReleaseRecord: (record: ReleaseChannelRecord) => Promise<void>;
  promoteReleaseRecord: (
    sourceId: string,
    toChannel: ReleaseChannelName,
    updatedNotes?: string
  ) => Promise<{ ok: boolean; error?: string }>;

  ecosystemProbes: EcosystemProbeItem[];
  probingEcosystem: boolean;
  refreshEcosystemProbes: () => Promise<void>;

  unsavedSources: Record<string, boolean>;
  hasUnsavedWork: boolean;
  setUnsavedWork: (source: string, dirty: boolean) => void;

  isOnline: boolean;
  selectedBookId: string;
  setSelectedBookId: (id: string) => void;
  buildHandoffDeepLink: (targetModule?: AppWindowId, targetMode?: InterfaceMode) => string;

  manualRevision: string;
  manualLastUpdatedAt: string;
  manualChangeLog: ManualChangeEntry[];
  liveManualMarkdown: string;
  syncManualNow: (reason?: string) => void;
}

const DEFAULT_POLICY: EnginePolicy = {
  gamingPercent: 70,
  miningPercent: 30,
  performanceProfile: "balanced",
  thermalLimitC: 82,
  batteryGuardMin: 30,
  computeAuthorized: false,
};

function createInitialWindows(): OsWindowState[] {
  const coreWindows: OsWindowState[] = MODULE_REGISTRY.map((mod, idx) => ({
    id: mod.id,
    title: mod.name,
    isOpen: mod.id === "engine",
    isMinimized: false,
    isMaximized: false,
    zIndex: mod.id === "engine" ? 20 : 10 + idx,
    x: 96 + (idx % 4) * 32,
    y: 28 + (idx % 4) * 26,
    width: mod.id === "assistant" ? 540 : 960,
    height: mod.id === "assistant" ? 640 : 620,
    workspace: 1,
  }));

  return [
    ...coreWindows,
    {
      id: "vmware",
      title: "VMware Workstation",
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 25,
      x: 112,
      y: 34,
      width: 1040,
      height: 670,
      workspace: 1,
    },
    {
      id: "linux",
      title: "Linux Workstation",
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 26,
      x: 132,
      y: 44,
      width: 1020,
      height: 660,
      workspace: 1,
    },
  ];
}

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveLocal<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

const BooksOSContext = createContext<BooksOSContextValue | null>(null);

export function BooksOSProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeMode, setActiveModeState] = useState<InterfaceMode>(() =>
    loadLocal("booksos_mode", "desktop")
  );
  const [activeWorkspace, setActiveWorkspaceState] = useState<1 | 2 | 3>(1);
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const [windows, setWindows] = useState<OsWindowState[]>(createInitialWindows);
  const [activeWindowId, setActiveWindowId] = useState<AppWindowId | null>("engine");
  const topZRef = useRef(30);

  const [enginePolicy, setEnginePolicy] = useState<EnginePolicy>(() =>
    loadLocal("booksos_engine_policy", DEFAULT_POLICY)
  );
  const [books, setBooks] = useState<BookItem[]>(() =>
    loadLocal("booksos_books", INITIAL_BOOKS)
  );
  const [notes, setNotes] = useState<NoteItem[]>(() =>
    loadLocal("booksos_notes", INITIAL_NOTES)
  );
  const [tasks, setTasks] = useState<TaskItem[]>(() =>
    loadLocal("booksos_tasks", INITIAL_TASKS)
  );
  const [games, setGames] = useState<GameItem[]>(() =>
    loadLocal("booksos_games", INITIAL_GAMES)
  );
  const [emulators] = useState<EmulatorEntry[]>(INITIAL_EMULATORS);
  const [benchmarks, setBenchmarks] = useState<BenchmarkItem[]>(() =>
    loadLocal("booksos_benchmarks", INITIAL_BENCHMARKS)
  );
  const [files, setFiles] = useState<FileEntry[]>(() =>
    loadLocal("booksos_files", INITIAL_FILES)
  );
  const [snapshots, setSnapshots] = useState<SnapshotItem[]>(() =>
    loadLocal("booksos_snapshots", INITIAL_SNAPSHOTS)
  );
  const [garudaIsoConfig, setGarudaIsoConfig] = useState<GarudaIsoAdminConfig>(() =>
    loadLocal("booksos_garuda_iso_config", DEFAULT_GARUDA_ISO_CONFIG)
  );
  const [moduleOverrides, setModuleOverrides] = useState<Record<string, GarudaModuleOverride>>(() =>
    loadLocal("booksos_garuda_module_overrides", {})
  );
  const [isoRevisions, setIsoRevisions] = useState<GarudaIsoRevision[]>(() =>
    loadLocal("booksos_garuda_iso_revisions", [])
  );
  const [delegatedAdmins, setDelegatedAdmins] = useState<AdminDelegateRecord[]>([]);
  const [isDelegatedAdmin, setIsDelegatedAdmin] = useState(false);
  const [lastSnapshotSyncAt, setLastSnapshotSyncAt] = useState<string | null>(null);
  const [autoSnapshotOnUpdate, setAutoSnapshotOnUpdate] = useState<boolean>(() =>
    loadLocal("booksos_auto_snapshot", true)
  );
  const [userAuditEvents, setUserAuditEvents] = useState<AuditEventItem[]>([]);
  const [adminAuditEvents, setAdminAuditEvents] = useState<AuditEventItem[]>([]);
  const [releaseChannels, setReleaseChannels] = useState<ReleaseChannelRecord[]>(
    DEFAULT_RELEASE_RECORDS
  );
  const [ecosystemProbes, setEcosystemProbes] = useState<EcosystemProbeItem[]>([]);
  const [probingEcosystem, setProbingEcosystem] = useState(false);
  const [unsavedSources, setUnsavedSources] = useState<Record<string, boolean>>({});
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [selectedBookId, setSelectedBookId] = useState<string>(() =>
    loadLocal("booksos_selected_book_id", INITIAL_BOOKS[0]?.id ?? "")
  );
  const lastAuthUidRef = useRef<string | null>(null);

  const [vmwareManualSummary, setVmwareManualSummary] = useState<ManualVmwareSummary | undefined>(() => {
    try {
      const rawVms = localStorage.getItem("booksos_vmware_vms");
      const rawPhone = localStorage.getItem("booksos_vmware_phone_cfg");
      if (!rawVms && !rawPhone) return undefined;
      const parsedVms = rawVms
        ? (JSON.parse(rawVms) as Array<{
            name?: string;
            vcpus?: number;
            memoryMb?: number;
            remoteVncEnabled?: boolean;
            remoteVncPort?: number;
          }>)
        : [];
      const firstVm = Array.isArray(parsedVms) && parsedVms.length > 0 ? parsedVms[0] : undefined;
      const phoneCfg = normalizeVmwarePhoneConfig(
        rawPhone
          ? (JSON.parse(rawPhone) as Record<string, unknown>)
          : { appUrl: PUBLISHED_APP_URL, isoName: DEFAULT_GARUDA_ISO_CONFIG.isoName }
      );
      return {
        vmCount: Array.isArray(parsedVms) ? parsedVms.length || 3 : 3,
        activeVmName: firstVm?.name || "BOOKS OS — Garuda Gaming 1.0",
        activeVmVcpus: Number(firstVm?.vcpus) || 4,
        activeVmMemoryMb: Number(firstVm?.memoryMb) || 8192,
        remoteVncEnabled: Boolean(firstVm?.remoteVncEnabled),
        remoteVncPort: Number(firstVm?.remoteVncPort) || phoneCfg.vncPort,
        phoneBridge: phoneCfg,
      };
    } catch {
      return undefined;
    }
  });
  const [manualLastUpdatedAt, setManualLastUpdatedAt] = useState<string>(() =>
    loadLocal("booksos_manual_last_updated", new Date().toISOString())
  );
  const [manualChangeLog, setManualChangeLog] = useState<ManualChangeEntry[]>(() =>
    loadLocal("booksos_manual_changelog", [])
  );

  const [aiMessages, setAiMessages] = useState<AiChatMessage[]>(() =>
    loadLocal("booksos_ai_messages", [
      {
        id: "ai_welcome",
        role: "assistant",
        text: "Welcome to BOOKS OS AI. I can open system modules, switch between Desktop/Gaming/Reading/Productivity modes, search your library and notes, or help configure your BOOKS Engine Gaming & Compute allocation policy.",
        model: "gemini-4-hydrogen",
        createdAt: new Date().toISOString(),
      },
    ])
  );

  const [wifiEnabled, setWifiEnabled] = useState(true);
  const [bluetoothEnabled, setBluetoothEnabled] = useState(true);
  const [volume, setVolume] = useState(72);
  const [notifications, setNotifications] = useState<NotificationEntry[]>([
    {
      id: "notif_1",
      title: "BOOKS Engine Ready",
      detail: "Workload policy set to 70% Gaming / 30% Compute (illustrative web mode).",
      time: "Just now",
      read: false,
    },
    {
      id: "notif_2",
      title: "Recovery Snapshot Verified",
      detail: "Pre-update Btrfs reference snapshot #105 available in Recovery Manager.",
      time: "Today",
      read: true,
    },
  ]);

  const setUnsavedWork = useCallback((source: string, dirty: boolean) => {
    setUnsavedSources((prev) => {
      if (Boolean(prev[source]) === dirty) return prev;
      return { ...prev, [source]: dirty };
    });
  }, []);

  const hasUnsavedWork = useMemo(
    () => Object.values(unsavedSources).some(Boolean),
    [unsavedSources]
  );

  const resetUserScopedState = useCallback(() => {
    USER_LOCAL_STORAGE_KEYS.forEach((key) => {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore storage errors
      }
    });
    setEnginePolicy(DEFAULT_POLICY);
    setBooks(INITIAL_BOOKS);
    setNotes(INITIAL_NOTES);
    setTasks(INITIAL_TASKS);
    setSnapshots(INITIAL_SNAPSHOTS);
    setUserAuditEvents([]);
    setAdminAuditEvents([]);
    setAiMessages([
      {
        id: "ai_welcome",
        role: "assistant",
        text: "Welcome to BOOKS OS AI. I can open system modules, switch between Desktop/Gaming/Reading/Productivity modes, search your library and notes, or help configure your BOOKS Engine Gaming & Compute allocation policy.",
        model: "gemini-4-hydrogen",
        createdAt: new Date().toISOString(),
      },
    ]);
  }, []);

  const pushNotification = useCallback(
    (title: string, detail: string) => {
      const id = `notif_${Date.now()}`;
      setNotifications((prev) => [
        {
          id,
          title,
          detail,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          read: false,
        },
        ...prev.slice(0, 14),
      ]);
      const currentUid = auth.currentUser?.emailVerified ? auth.currentUser.uid : null;
      if (currentUid) {
        setDoc(doc(db, "users", currentUid, "notifications", id), {
          ownerId: currentUid,
          title: title.slice(0, 120),
          detail: detail.slice(0, 400),
          read: false,
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
    },
    []
  );

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  // Test Firestore connectivity once on boot and keep shared Garuda ISO config live-synced via onSnapshot
  useEffect(() => {
    testFirestoreConnection();

    const unsubIso = onSnapshot(
      doc(db, "systemConfig", "garudaIso"),
      (isoSnap) => {
        if (isoSnap.exists()) {
          const data = isoSnap.data() as Partial<GarudaIsoAdminConfig>;
          setGarudaIsoConfig((prev) => ({
            isoName: data.isoName || prev.isoName,
            baseKernel: data.baseKernel || prev.baseKernel,
            rewireCommand: data.rewireCommand || prev.rewireCommand,
            buildInstructions: data.buildInstructions || prev.buildInstructions,
            selectedBundles: Array.isArray(data.selectedBundles) ? data.selectedBundles : prev.selectedBundles,
            enabledModules: Array.isArray(data.enabledModules) ? data.enabledModules : prev.enabledModules,
          }));
          setLastSnapshotSyncAt(new Date().toISOString());
        }
      },
      () => {
        // Fallback smoothly to localStorage defaults when offline
      }
    );

    const unsubOverrides = onSnapshot(
      query(collection(db, "systemConfig", "garudaIso", "moduleOverrides"), limit(25)),
      (overridesSnap) => {
        const map: Record<string, GarudaModuleOverride> = {};
        overridesSnap.docs.forEach((d) => {
          map[d.id] = d.data() as GarudaModuleOverride;
        });
        setModuleOverrides(map);
        setLastSnapshotSyncAt(new Date().toISOString());
      },
      () => {
        // Fallback smoothly to localStorage defaults when offline
      }
    );

    const unsubReleases = onSnapshot(
      query(collection(db, "systemConfig", "garudaIso", "releases"), limit(10)),
      (relSnap) => {
        if (relSnap.empty) return;
        const records = relSnap.docs.map((d) => {
          const raw = d.data() as {
            channel: ReleaseChannelRecord["channel"];
            version: string;
            environmentUrl: string;
            releaseNotes: string;
            knownIssues?: string;
            rollbackProcedure: string;
            securityReviewed: boolean;
            regressionPassed: boolean;
            updatedByUid: string;
            updatedAt?: { toDate?: () => Date };
          };
          return {
            id: d.id,
            channel: raw.channel,
            version: raw.version,
            environmentUrl: raw.environmentUrl,
            releaseNotes: raw.releaseNotes,
            knownIssues: raw.knownIssues || "",
            rollbackProcedure: raw.rollbackProcedure,
            securityReviewed: Boolean(raw.securityReviewed),
            regressionPassed: Boolean(raw.regressionPassed),
            updatedByUid: raw.updatedByUid,
            updatedAt: raw.updatedAt?.toDate ? raw.updatedAt.toDate().toISOString() : new Date().toISOString(),
          };
        });
        setReleaseChannels(records);
      },
      () => {}
    );

    return () => {
      unsubIso();
      unsubOverrides();
      unsubReleases();
    };
  }, []);

  // Global keyboard shortcut Ctrl/Cmd + K for Universal Search + online status + deep-link handoff
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setStartMenuOpen(false);
        setSearchOpen(false);
      }
    };
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get("mode");
    const moduleParam = params.get("module");
    const bookParam = params.get("book");
    if (modeParam && (VALID_INTERFACE_MODES as readonly string[]).includes(modeParam)) {
      setActiveModeState(modeParam as InterfaceMode);
    }
    if (bookParam) {
      setSelectedBookId(bookParam);
    }
    if (moduleParam && (moduleParam === "vmware" || moduleParam === "linux" || isValidModuleId(moduleParam))) {
      const targetWinId = moduleParam as AppWindowId;
      topZRef.current += 1;
      setWindows((prev) =>
        prev.map((w) =>
          w.id === targetWinId
            ? { ...w, isOpen: true, isMinimized: false, zIndex: topZRef.current }
            : w
        )
      );
      setActiveWindowId(targetWinId);
    }

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // Hydrate user data from Firestore on auth state change
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      const prevUid = lastAuthUidRef.current;
      const nextUid = nextUser?.uid ?? null;
      if (prevUid && prevUid !== nextUid) {
        resetUserScopedState();
      }
      lastAuthUidRef.current = nextUid;
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser || !nextUser.emailVerified) {
        setCloudSynced(false);
        setIsDelegatedAdmin(false);
        setDelegatedAdmins([]);
        setUserAuditEvents([]);
        setAdminAuditEvents([]);
        return;
      }

      const uid = nextUser.uid;
      const primary = nextUser.email?.toLowerCase() === ADMIN_EMAIL;
      try {
        // Ensure profile exists without mutating immutable createdAt on subsequent logins
        const userRef = doc(db, "users", uid);
        const existingProfile = await getDoc(userRef);
        const safeDisplayName = (nextUser.displayName || nextUser.email || "BooksOS Operator").slice(0, 100);
        if (!existingProfile.exists()) {
          await setDoc(userRef, {
            uid,
            displayName: safeDisplayName,
            interfaceMode: activeMode,
            activeWorkspace,
            wallpaperId: "midnight",
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(userRef, {
            displayName: safeDisplayName,
            interfaceMode: activeMode,
            activeWorkspace,
            wallpaperId: "midnight",
            updatedAt: serverTimestamp(),
          });
        }

        const [policySnap, booksSnap, notesSnap, tasksSnap, snapsSnap] = await Promise.all([
          getDocs(query(collection(db, "users", uid, "enginePolicy"), limit(1))),
          getDocs(query(collection(db, "users", uid, "books"), limit(25))),
          getDocs(query(collection(db, "users", uid, "notes"), limit(25))),
          getDocs(query(collection(db, "users", uid, "tasks"), limit(40))),
          getDocs(query(collection(db, "users", uid, "snapshots"), orderBy("createdAt", "desc"), limit(15))),
        ]);

        if (!policySnap.empty) {
          const p = policySnap.docs[0].data() as EnginePolicy;
          setEnginePolicy({
            gamingPercent: p.gamingPercent,
            miningPercent: p.miningPercent,
            performanceProfile: p.performanceProfile,
            thermalLimitC: p.thermalLimitC,
            batteryGuardMin: p.batteryGuardMin,
            computeAuthorized: p.computeAuthorized,
          });
        }
        if (!booksSnap.empty) {
          setBooks(
            booksSnap.docs.map((d) => ({
              ...(d.data() as Omit<BookItem, "id">),
              id: d.id,
            }))
          );
        }
        if (!notesSnap.empty) {
          setNotes(
            notesSnap.docs.map((d) => ({
              ...(d.data() as Omit<NoteItem, "id">),
              id: d.id,
            }))
          );
        }
        if (!tasksSnap.empty) {
          setTasks(
            tasksSnap.docs.map((d) => ({
              ...(d.data() as Omit<TaskItem, "id">),
              id: d.id,
            }))
          );
        }
        if (!snapsSnap.empty) {
          setSnapshots(
            snapsSnap.docs.map((d) => {
              const raw = d.data() as { label: string; triggerType: SnapshotItem["triggerType"]; summary: string; createdAt?: { toDate?: () => Date } };
              return {
                id: d.id,
                label: raw.label,
                triggerType: raw.triggerType,
                summary: raw.summary,
                createdAt: raw.createdAt?.toDate ? raw.createdAt.toDate().toISOString() : new Date().toISOString(),
              };
            })
          );
        }
        setCloudSynced(true);

        // Check delegated admin record & hydrate admin-only revisions/admins
        let delegated = false;
        if (!primary) {
          try {
            const adminDoc = await getDoc(doc(db, "admins", uid));
            delegated = adminDoc.exists();
          } catch {
            delegated = false;
          }
        }
        setIsDelegatedAdmin(delegated);

        if (primary || delegated) {
          try {
            const revSnap = await getDocs(
              query(
                collection(db, "systemConfig", "garudaIso", "revisions"),
                orderBy("createdAt", "desc"),
                limit(20)
              )
            );
            setIsoRevisions(
              revSnap.docs.map((d) => {
                const raw = d.data() as {
                  label: string;
                  summary: string;
                  configSnapshot: GarudaIsoAdminConfig;
                  overridesSnapshot: Record<string, GarudaModuleOverride>;
                  updatedByUid: string;
                  createdAt?: { toDate?: () => Date };
                };
                return {
                  id: d.id,
                  label: raw.label,
                  summary: raw.summary,
                  configSnapshot: raw.configSnapshot,
                  overridesSnapshot: raw.overridesSnapshot || {},
                  updatedByUid: raw.updatedByUid,
                  createdAt: raw.createdAt?.toDate ? raw.createdAt.toDate().toISOString() : new Date().toISOString(),
                };
              })
            );
          } catch {
            // Keep local revisions fallback if query fails
          }
        }

        if (primary) {
          try {
            const adminsSnap = await getDocs(query(collection(db, "admins"), limit(25)));
            setDelegatedAdmins(
              adminsSnap.docs.map((d) => {
                const raw = d.data() as {
                  uid: string;
                  role: "admin";
                  label?: string;
                  createdAt?: { toDate?: () => Date };
                };
                return {
                  uid: raw.uid,
                  role: "admin",
                  label: raw.label,
                  createdAt: raw.createdAt?.toDate ? raw.createdAt.toDate().toISOString() : new Date().toISOString(),
                };
              })
            );
          } catch {
            // Keep empty list if unable to query
          }
        } else {
          setDelegatedAdmins([]);
        }
      } catch (err) {
        console.error("Cloud sync notice:", err);
        setCloudSynced(false);
      }
    });
    return unsub;
  }, []);

  // Live Firestore onSnapshot sync for authenticated user's snapshots, policy, notes, and tasks (keeps phone & desktop in sync)
  useEffect(() => {
    if (!user || !user.emailVerified) return;
    const uid = user.uid;

    const unsubPolicy = onSnapshot(
      doc(db, "users", uid, "enginePolicy", "default"),
      (snap) => {
        if (!snap.exists()) return;
        const p = snap.data() as EnginePolicy;
        setEnginePolicy({
          gamingPercent: p.gamingPercent,
          miningPercent: p.miningPercent,
          performanceProfile: p.performanceProfile,
          thermalLimitC: p.thermalLimitC,
          batteryGuardMin: p.batteryGuardMin,
          computeAuthorized: p.computeAuthorized,
        });
        setLastSnapshotSyncAt(new Date().toISOString());
      },
      () => {}
    );

    const unsubSnapshots = onSnapshot(
      query(collection(db, "users", uid, "snapshots"), orderBy("createdAt", "desc"), limit(15)),
      (snapsSnap) => {
        if (snapsSnap.empty) return;
        setSnapshots(
          snapsSnap.docs.map((d) => {
            const raw = d.data() as {
              label: string;
              triggerType: SnapshotItem["triggerType"];
              summary: string;
              createdAt?: { toDate?: () => Date };
            };
            return {
              id: d.id,
              label: raw.label,
              triggerType: raw.triggerType,
              summary: raw.summary,
              createdAt: raw.createdAt?.toDate ? raw.createdAt.toDate().toISOString() : new Date().toISOString(),
            };
          })
        );
        setLastSnapshotSyncAt(new Date().toISOString());
      },
      () => {}
    );

    const unsubBooks = onSnapshot(
      query(collection(db, "users", uid, "books"), limit(25)),
      (booksSnap) => {
        if (booksSnap.empty) return;
        setBooks(
          booksSnap.docs.map((d) => ({
            ...(d.data() as Omit<BookItem, "id">),
            id: d.id,
          }))
        );
      },
      () => {}
    );

    const unsubNotes = onSnapshot(
      query(collection(db, "users", uid, "notes"), limit(25)),
      (notesSnap) => {
        if (notesSnap.empty) return;
        setNotes(
          notesSnap.docs.map((d) => ({
            ...(d.data() as Omit<NoteItem, "id">),
            id: d.id,
          }))
        );
      },
      () => {}
    );

    const unsubTasks = onSnapshot(
      query(collection(db, "users", uid, "tasks"), limit(40)),
      (tasksSnap) => {
        if (tasksSnap.empty) return;
        setTasks(
          tasksSnap.docs.map((d) => ({
            ...(d.data() as Omit<TaskItem, "id">),
            id: d.id,
          }))
        );
      },
      () => {}
    );

    const unsubProfile = onSnapshot(
      doc(db, "users", uid),
      (profileSnap) => {
        if (!profileSnap.exists()) return;
        const p = profileSnap.data() as {
          interfaceMode?: InterfaceMode;
          activeWorkspace?: number;
        };
        if (
          p.interfaceMode &&
          (p.interfaceMode === "desktop" ||
            p.interfaceMode === "gaming" ||
            p.interfaceMode === "reading" ||
            p.interfaceMode === "productivity")
        ) {
          setActiveModeState((prev) => (prev === p.interfaceMode ? prev : p.interfaceMode!));
        }
        if (p.activeWorkspace === 1 || p.activeWorkspace === 2 || p.activeWorkspace === 3) {
          const nextWs = p.activeWorkspace;
          setActiveWorkspaceState((prev) => (prev === nextWs ? prev : nextWs));
        }
        setLastSnapshotSyncAt(new Date().toISOString());
      },
      () => {}
    );

    const unsubAuditEvents = onSnapshot(
      query(collection(db, "users", uid, "auditEvents"), orderBy("createdAt", "desc"), limit(25)),
      (auditSnap) => {
        setUserAuditEvents(
          auditSnap.docs.map((d) => {
            const raw = d.data() as {
              ownerId: string;
              action: string;
              category: "ai_tool" | "policy" | "recovery" | "security";
              detail: string;
              outcome: "approved" | "declined" | "executed" | "rejected";
              createdAt?: { toDate?: () => Date };
            };
            return {
              id: d.id,
              scope: "user",
              actorUid: raw.ownerId,
              category: raw.category,
              action: raw.action,
              detail: raw.detail,
              outcome: raw.outcome,
              createdAt: raw.createdAt?.toDate ? raw.createdAt.toDate().toISOString() : new Date().toISOString(),
            };
          })
        );
      },
      () => {}
    );

    const unsubNotifications = onSnapshot(
      query(collection(db, "users", uid, "notifications"), orderBy("createdAt", "desc"), limit(15)),
      (notifSnap) => {
        if (notifSnap.empty) return;
        setNotifications(
          notifSnap.docs.map((d) => {
            const raw = d.data() as {
              title: string;
              detail: string;
              read: boolean;
              createdAt?: { toDate?: () => Date };
            };
            const ts = raw.createdAt?.toDate ? raw.createdAt.toDate() : new Date();
            return {
              id: d.id,
              title: raw.title,
              detail: raw.detail,
              read: Boolean(raw.read),
              time: ts.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            };
          })
        );
      },
      () => {}
    );

    return () => {
      unsubPolicy();
      unsubSnapshots();
      unsubBooks();
      unsubNotes();
      unsubTasks();
      unsubProfile();
      unsubAuditEvents();
      unsubNotifications();
    };
  }, [user?.uid, user?.emailVerified]);

  const signIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGooglePopup();
      pushNotification("Account Connected", "Cloud Firestore synchronization is now active.");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Sign-in cancelled or failed.");
    }
  }, [pushNotification]);

  const signOut = useCallback(async () => {
    await signOutUser();
    setCloudSynced(false);
    setIsDelegatedAdmin(false);
    setDelegatedAdmins([]);
    resetUserScopedState();
    pushNotification("Signed Out", "Cleared previous account cache and restored default local workspace.");
  }, [pushNotification, resetUserScopedState]);

  // Persist local copies
  useEffect(() => saveLocal("booksos_mode", activeMode), [activeMode]);
  useEffect(() => saveLocal("booksos_engine_policy", enginePolicy), [enginePolicy]);
  useEffect(() => saveLocal("booksos_books", books), [books]);
  useEffect(() => saveLocal("booksos_notes", notes), [notes]);
  useEffect(() => saveLocal("booksos_tasks", tasks), [tasks]);
  useEffect(() => saveLocal("booksos_games", games), [games]);
  useEffect(() => saveLocal("booksos_benchmarks", benchmarks), [benchmarks]);
  useEffect(() => saveLocal("booksos_files", files), [files]);
  useEffect(() => saveLocal("booksos_snapshots", snapshots), [snapshots]);
  useEffect(() => saveLocal("booksos_garuda_iso_config", garudaIsoConfig), [garudaIsoConfig]);
  useEffect(() => saveLocal("booksos_garuda_module_overrides", moduleOverrides), [moduleOverrides]);
  useEffect(() => saveLocal("booksos_garuda_iso_revisions", isoRevisions.slice(0, 20)), [isoRevisions]);
  useEffect(() => saveLocal("booksos_auto_snapshot", autoSnapshotOnUpdate), [autoSnapshotOnUpdate]);
  useEffect(() => saveLocal("booksos_ai_messages", aiMessages.slice(-40)), [aiMessages]);
  useEffect(() => saveLocal("booksos_selected_book_id", selectedBookId), [selectedBookId]);

  const isPrimaryAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL
  );
  const isAdmin = isPrimaryAdmin || Boolean(user && user.emailVerified && isDelegatedAdmin);

  const autoSnapshotRef = useRef(autoSnapshotOnUpdate);
  const skipAutoSnapshotRef = useRef(false);
  const lastAutoPolicySummaryRef = useRef<string>("");
  useEffect(() => {
    autoSnapshotRef.current = autoSnapshotOnUpdate;
  }, [autoSnapshotOnUpdate]);

  // Live Firestore onSnapshot sync for Admin Garuda ISO revisions & Admin Audit Log
  useEffect(() => {
    if (!user || !user.emailVerified || !isAdmin) {
      setAdminAuditEvents([]);
      return;
    }
    const unsubRevisions = onSnapshot(
      query(
        collection(db, "systemConfig", "garudaIso", "revisions"),
        orderBy("createdAt", "desc"),
        limit(20)
      ),
      (revSnap) => {
        setIsoRevisions(
          revSnap.docs.map((d) => {
            const raw = d.data() as {
              label: string;
              summary: string;
              configSnapshot: GarudaIsoAdminConfig;
              overridesSnapshot: Record<string, GarudaModuleOverride>;
              updatedByUid: string;
              createdAt?: { toDate?: () => Date };
            };
            return {
              id: d.id,
              label: raw.label,
              summary: raw.summary,
              configSnapshot: raw.configSnapshot,
              overridesSnapshot: raw.overridesSnapshot || {},
              updatedByUid: raw.updatedByUid,
              createdAt: raw.createdAt?.toDate ? raw.createdAt.toDate().toISOString() : new Date().toISOString(),
            };
          })
        );
        setLastSnapshotSyncAt(new Date().toISOString());
      },
      () => {}
    );

    const unsubAdminAudit = onSnapshot(
      query(
        collection(db, "systemConfig", "garudaIso", "auditEvents"),
        orderBy("createdAt", "desc"),
        limit(30)
      ),
      (auditSnap) => {
        setAdminAuditEvents(
          auditSnap.docs.map((d) => {
            const raw = d.data() as {
              actorUid: string;
              actorEmail?: string;
              action: string;
              targetPath: string;
              summary: string;
              createdAt?: { toDate?: () => Date };
            };
            return {
              id: d.id,
              scope: "admin",
              actorUid: raw.actorUid,
              actorEmail: raw.actorEmail,
              category: raw.action.includes("release")
                ? "release"
                : raw.action.includes("admin")
                ? "security"
                : "iso",
              action: raw.action,
              detail: `${raw.targetPath}: ${raw.summary}`,
              outcome: "executed",
              createdAt: raw.createdAt?.toDate ? raw.createdAt.toDate().toISOString() : new Date().toISOString(),
            };
          })
        );
      },
      () => {}
    );

    return () => {
      unsubRevisions();
      unsubAdminAudit();
    };
  }, [user?.uid, user?.emailVerified, isAdmin]);

  const logUserAuditEvent = useCallback(
    async (entry: {
      action: string;
      category: "ai_tool" | "policy" | "recovery" | "security";
      detail: string;
      outcome: "approved" | "declined" | "executed" | "rejected";
    }) => {
      const id = `uaud_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const localItem: AuditEventItem = {
        id,
        scope: "user",
        actorUid: user?.uid || "local",
        actorEmail: user?.email || undefined,
        category: entry.category,
        action: entry.action.slice(0, 80),
        detail: entry.detail.slice(0, 400),
        outcome: entry.outcome,
        createdAt: new Date().toISOString(),
      };
      setUserAuditEvents((prev) => [localItem, ...prev].slice(0, 25));
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/auditEvents/${id}`;
        try {
          await setDoc(doc(db, "users", user.uid, "auditEvents", id), {
            ownerId: user.uid,
            action: localItem.action,
            category: localItem.category,
            detail: localItem.detail,
            outcome: localItem.outcome,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
    },
    [user]
  );

  const logAdminAuditEvent = useCallback(
    async (entry: { action: string; targetPath: string; summary: string }) => {
      if (!isAdmin || !user || !user.emailVerified) return;
      const id = `aaud_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const localItem: AuditEventItem = {
        id,
        scope: "admin",
        actorUid: user.uid,
        actorEmail: user.email || undefined,
        category: entry.action.includes("release")
          ? "release"
          : entry.action.includes("admin")
          ? "security"
          : "iso",
        action: entry.action.slice(0, 80),
        detail: `${entry.targetPath}: ${entry.summary}`.slice(0, 400),
        outcome: "executed",
        createdAt: new Date().toISOString(),
      };
      setAdminAuditEvents((prev) => [localItem, ...prev].slice(0, 30));
      const path = `systemConfig/garudaIso/auditEvents/${id}`;
      try {
        await setDoc(doc(db, "systemConfig", "garudaIso", "auditEvents", id), {
          actorUid: user.uid,
          actorEmail: (user.email || "verified-admin").slice(0, 160),
          action: entry.action.slice(0, 80),
          targetPath: entry.targetPath.slice(0, 200),
          summary: entry.summary.slice(0, 400),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [isAdmin, user]
  );

  const recordAutoRecoverySnapshot = useCallback(
    async (label: string, triggerType: SnapshotItem["triggerType"], summary: string) => {
      if (!autoSnapshotRef.current) return;
      const cleanSummary = summary.slice(0, 400);
      const id = `snap_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const snap: SnapshotItem = {
        id,
        label: label.slice(0, 120),
        triggerType,
        summary: cleanSummary,
        createdAt: new Date().toISOString(),
      };
      setSnapshots((prev) => [snap, ...prev].slice(0, 15));
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/snapshots/${id}`;
        try {
          await setDoc(doc(db, "users", user.uid, "snapshots", id), {
            ownerId: user.uid,
            label: snap.label,
            triggerType: snap.triggerType,
            summary: cleanSummary,
            createdAt: serverTimestamp(),
          });
          setLastSnapshotSyncAt(new Date().toISOString());
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
    },
    [user]
  );

  const createIsoRevisionInternal = useCallback(
    async (
      label: string,
      summary: string,
      cfg: GarudaIsoAdminConfig,
      ovMap: Record<string, GarudaModuleOverride>
    ) => {
      if (!isAdmin || !user) return;
      const revId = `rev_${Date.now()}`;
      const cleanConfig: GarudaIsoAdminConfig = {
        isoName: (cfg.isoName || DEFAULT_GARUDA_ISO_CONFIG.isoName).slice(0, 120),
        baseKernel: (cfg.baseKernel || DEFAULT_GARUDA_ISO_CONFIG.baseKernel).slice(0, 80),
        rewireCommand: (cfg.rewireCommand || DEFAULT_GARUDA_ISO_CONFIG.rewireCommand).slice(0, 500),
        buildInstructions: (cfg.buildInstructions || DEFAULT_GARUDA_ISO_CONFIG.buildInstructions).slice(0, 15000),
        selectedBundles: cfg.selectedBundles.slice(0, 12).map((s) => s.slice(0, 64)),
        enabledModules: cfg.enabledModules.slice(0, 20),
      };
      const cleanOverrides: Record<string, GarudaModuleOverride> = {};
      Object.entries(ovMap)
        .slice(0, 25)
        .forEach(([key, val]) => {
          cleanOverrides[key] = {
            moduleId: val.moduleId,
            enabled: Boolean(val.enabled),
            systemdUnit: val.systemdUnit.slice(0, 120),
            packagesText: val.packagesText.slice(0, 500),
            rewiredBehavior: val.rewiredBehavior.slice(0, 600),
            instructions: val.instructions.slice(0, 4000),
            isoMountPath: val.isoMountPath.slice(0, 200),
          };
        });

      const localRev: GarudaIsoRevision = {
        id: revId,
        label: label.trim().slice(0, 120) || "ISO Revision",
        summary: summary.trim().slice(0, 300) || "Admin ISO update",
        configSnapshot: cleanConfig,
        overridesSnapshot: cleanOverrides,
        updatedByUid: user.uid,
        createdAt: new Date().toISOString(),
      };
      setIsoRevisions((prev) => [localRev, ...prev].slice(0, 20));
      const path = `systemConfig/garudaIso/revisions/${revId}`;
      try {
        await setDoc(doc(db, "systemConfig", "garudaIso", "revisions", revId), {
          label: localRev.label,
          summary: localRev.summary,
          configSnapshot: cleanConfig,
          overridesSnapshot: cleanOverrides,
          updatedByUid: user.uid,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [isAdmin, user]
  );

  const createIsoRevision = useCallback(
    async (label: string, summary?: string) => {
      if (!isAdmin || !user) {
        pushNotification("Admin Required", `Sign in as ${ADMIN_EMAIL} to save ISO revisions.`);
        return;
      }
      await createIsoRevisionInternal(
        label,
        summary || `${garudaIsoConfig.isoName} · ${Object.keys(moduleOverrides).length} custom app overrides`,
        garudaIsoConfig,
        moduleOverrides
      );
      pushNotification("ISO Revision Saved", `Snapshot "${label}" stored in Cloud Firestore.`);
    },
    [createIsoRevisionInternal, garudaIsoConfig, isAdmin, moduleOverrides, pushNotification, user]
  );

  const saveGarudaIsoConfig = useCallback(
    async (next: GarudaIsoAdminConfig) => {
      if (!isAdmin || !user) {
        pushNotification("Admin Required", `Sign in as ${ADMIN_EMAIL} to modify Garuda ISO settings.`);
        return;
      }
      const sanitized: GarudaIsoAdminConfig = {
        isoName: sanitizeIsoFilename(next.isoName || DEFAULT_GARUDA_ISO_CONFIG.isoName),
        baseKernel: (next.baseKernel || DEFAULT_GARUDA_ISO_CONFIG.baseKernel).trim().slice(0, 80),
        rewireCommand: (next.rewireCommand || DEFAULT_GARUDA_ISO_CONFIG.rewireCommand).trim().slice(0, 500),
        buildInstructions: (next.buildInstructions || DEFAULT_GARUDA_ISO_CONFIG.buildInstructions).slice(0, 15000),
        selectedBundles: next.selectedBundles.slice(0, 12).map((s) => s.slice(0, 64)),
        enabledModules: next.enabledModules.slice(0, 20),
        updatedAt: new Date().toISOString(),
      };
      setGarudaIsoConfig(sanitized);
      const path = "systemConfig/garudaIso";
      try {
        await setDoc(doc(db, "systemConfig", "garudaIso"), {
          isoName: sanitized.isoName,
          baseKernel: sanitized.baseKernel,
          rewireCommand: sanitized.rewireCommand,
          buildInstructions: sanitized.buildInstructions,
          selectedBundles: sanitized.selectedBundles,
          enabledModules: sanitized.enabledModules,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
        await createIsoRevisionInternal(
          `ISO Config Update (${sanitized.isoName})`,
          `Kernel ${sanitized.baseKernel} · ${sanitized.selectedBundles.length} bundles`,
          sanitized,
          moduleOverrides
        );
        await logAdminAuditEvent({
          action: "update_garuda_iso_config",
          targetPath: path,
          summary: `${sanitized.isoName} · kernel ${sanitized.baseKernel} · ${sanitized.selectedBundles.length} bundles`,
        });
        await recordAutoRecoverySnapshot(
          `Auto: ISO Update (${sanitized.isoName})`,
          "pre_update",
          `Gaming ${enginePolicy.gamingPercent}% / Compute ${enginePolicy.miningPercent}% (${enginePolicy.performanceProfile}) · ${sanitized.selectedBundles.length} bundles`
        );
        pushNotification("Garuda ISO Config Saved", "Admin build settings & instructions synced to Cloud Firestore.");
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [createIsoRevisionInternal, enginePolicy, isAdmin, logAdminAuditEvent, moduleOverrides, pushNotification, recordAutoRecoverySnapshot, user]
  );

  const saveModuleOverride = useCallback(
    async (override: GarudaModuleOverride) => {
      if (!isAdmin || !user) {
        pushNotification("Admin Required", `Sign in as ${ADMIN_EMAIL} to modify module rewiring.`);
        return;
      }
      const cleanModuleId = override.moduleId.replace(/[^a-z0-9_]/g, "") as ModuleId;
      const enforcedEnabled = PROTECTED_CORE_MODULE_IDS.includes(cleanModuleId)
        ? true
        : Boolean(override.enabled);
      const cleanUnit = isValidSystemdUnit(override.systemdUnit)
        ? override.systemdUnit.trim().slice(0, 120)
        : "booksos-shell.service";
      const cleanMount = isValidIsoMountPath(override.isoMountPath)
        ? override.isoMountPath.trim().slice(0, 200)
        : "/etc/booksos";
      const { valid: cleanPkgs, rejected } = sanitizePackageList(override.packagesText);
      if (rejected.length > 0) {
        pushNotification(
          "Package Tokens Filtered",
          `Ignored unsafe package token(s): ${rejected.join(", ")}`
        );
      }
      const sanitized: GarudaModuleOverride = {
        moduleId: cleanModuleId,
        enabled: enforcedEnabled,
        systemdUnit: cleanUnit,
        packagesText: cleanPkgs.join(", ").slice(0, 500),
        rewiredBehavior: (override.rewiredBehavior || "Configured module").trim().slice(0, 600),
        instructions: override.instructions.slice(0, 4000),
        isoMountPath: cleanMount,
      };
      const nextOverrides = { ...moduleOverrides, [cleanModuleId]: sanitized };
      setModuleOverrides(nextOverrides);
      const path = `systemConfig/garudaIso/moduleOverrides/${cleanModuleId}`;
      try {
        await setDoc(doc(db, "systemConfig", "garudaIso", "moduleOverrides", cleanModuleId), {
          ...sanitized,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
        await createIsoRevisionInternal(
          `App Override: ${cleanModuleId}`,
          `${sanitized.enabled ? "Enabled" : "Disabled"} · ${sanitized.systemdUnit}`,
          garudaIsoConfig,
          nextOverrides
        );
        await logAdminAuditEvent({
          action: "update_module_override",
          targetPath: path,
          summary: `${cleanModuleId} (${sanitized.enabled ? "enabled" : "disabled"}) · unit=${sanitized.systemdUnit}`,
        });
        await recordAutoRecoverySnapshot(
          `Auto: App Wiring (${cleanModuleId})`,
          "pre_update",
          `Gaming ${enginePolicy.gamingPercent}% / Compute ${enginePolicy.miningPercent}% (${enginePolicy.performanceProfile}) · ${sanitized.systemdUnit}`
        );
        pushNotification("Module Override Saved", `Updated ${cleanModuleId} wiring & Garuda ISO instructions.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [createIsoRevisionInternal, enginePolicy, garudaIsoConfig, isAdmin, logAdminAuditEvent, moduleOverrides, pushNotification, recordAutoRecoverySnapshot, user]
  );

  const resetGarudaAdminOverrides = useCallback(async () => {
    if (!isAdmin || !user) return;
    setGarudaIsoConfig(DEFAULT_GARUDA_ISO_CONFIG);
    setModuleOverrides({});
    try {
      await setDoc(doc(db, "systemConfig", "garudaIso"), {
        isoName: DEFAULT_GARUDA_ISO_CONFIG.isoName,
        baseKernel: DEFAULT_GARUDA_ISO_CONFIG.baseKernel,
        rewireCommand: DEFAULT_GARUDA_ISO_CONFIG.rewireCommand,
        buildInstructions: DEFAULT_GARUDA_ISO_CONFIG.buildInstructions,
        selectedBundles: DEFAULT_GARUDA_ISO_CONFIG.selectedBundles,
        enabledModules: DEFAULT_GARUDA_ISO_CONFIG.enabledModules,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
      const snaps = await getDocs(collection(db, "systemConfig", "garudaIso", "moduleOverrides"));
      await Promise.all(snaps.docs.map((d) => deleteDoc(d.ref)));
      await createIsoRevisionInternal(
        "Reset to Defaults",
        "Restored default Garuda Linux ISO configuration and all 13 modules",
        DEFAULT_GARUDA_ISO_CONFIG,
        {}
      );
      await logAdminAuditEvent({
        action: "reset_garuda_iso_defaults",
        targetPath: "systemConfig/garudaIso",
        summary: "Reset Garuda ISO configuration and cleared module overrides to baseline defaults.",
      });
      pushNotification("Garuda ISO Reset", "Restored default Garuda Linux ISO configuration and instructions.");
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, "systemConfig/garudaIso");
    }
  }, [createIsoRevisionInternal, isAdmin, logAdminAuditEvent, pushNotification, user]);

  const restoreIsoRevision = useCallback(
    async (revisionId: string) => {
      if (!isAdmin || !user) return;
      const rev = isoRevisions.find((r) => r.id === revisionId);
      if (!rev) return;
      const nextCfg = { ...DEFAULT_GARUDA_ISO_CONFIG, ...rev.configSnapshot, updatedAt: new Date().toISOString() };
      const nextOv = rev.overridesSnapshot || {};
      setGarudaIsoConfig(nextCfg);
      setModuleOverrides(nextOv);
      try {
        await setDoc(doc(db, "systemConfig", "garudaIso"), {
          isoName: nextCfg.isoName,
          baseKernel: nextCfg.baseKernel,
          rewireCommand: nextCfg.rewireCommand,
          buildInstructions: nextCfg.buildInstructions,
          selectedBundles: nextCfg.selectedBundles,
          enabledModules: nextCfg.enabledModules,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
        const existingOv = await getDocs(collection(db, "systemConfig", "garudaIso", "moduleOverrides"));
        await Promise.all(existingOv.docs.map((d) => deleteDoc(d.ref)));
        await Promise.all(
          Object.entries(nextOv).map(([modId, ov]) =>
            setDoc(doc(db, "systemConfig", "garudaIso", "moduleOverrides", modId), {
              ...ov,
              updatedByUid: user.uid,
              updatedAt: serverTimestamp(),
            })
          )
        );
        await logAdminAuditEvent({
          action: "restore_iso_revision",
          targetPath: `systemConfig/garudaIso/revisions/${revisionId}`,
          summary: `Rolled back Garuda ISO settings to "${rev.label}".`,
        });
        pushNotification("Revision Restored", `Rolled back Garuda ISO settings to "${rev.label}".`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, "systemConfig/garudaIso");
      }
    },
    [isAdmin, isoRevisions, logAdminAuditEvent, pushNotification, user]
  );

  const deleteIsoRevision = useCallback(
    async (revisionId: string) => {
      if (!isAdmin || !user) return;
      setIsoRevisions((prev) => prev.filter((r) => r.id !== revisionId));
      try {
        await deleteDoc(doc(db, "systemConfig", "garudaIso", "revisions", revisionId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `systemConfig/garudaIso/revisions/${revisionId}`);
      }
    },
    [isAdmin, user]
  );

  const addDelegatedAdmin = useCallback(
    async (uid: string, label?: string) => {
      if (!isPrimaryAdmin || !user) {
        pushNotification("Primary Admin Required", `Only ${ADMIN_EMAIL} can delegate admin access.`);
        return;
      }
      const cleanUid = uid.trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 128);
      if (!cleanUid) return;
      const cleanLabel = (label || "Delegated Operator").trim().slice(0, 80);
      const record: AdminDelegateRecord = {
        uid: cleanUid,
        role: "admin",
        label: cleanLabel,
        createdAt: new Date().toISOString(),
      };
      setDelegatedAdmins((prev) => [record, ...prev.filter((a) => a.uid !== cleanUid)]);
      try {
        await setDoc(doc(db, "admins", cleanUid), {
          uid: cleanUid,
          role: "admin",
          label: cleanLabel,
          createdAt: serverTimestamp(),
        });
        await logAdminAuditEvent({
          action: "grant_delegated_admin",
          targetPath: `admins/${cleanUid}`,
          summary: `Granted delegated admin role (${cleanLabel}).`,
        });
        pushNotification("Admin Delegated", `Granted Garuda ISO admin permissions to UID ${cleanUid}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `admins/${cleanUid}`);
      }
    },
    [isPrimaryAdmin, logAdminAuditEvent, pushNotification, user]
  );

  const removeDelegatedAdmin = useCallback(
    async (uid: string) => {
      if (!isPrimaryAdmin || !user) return;
      setDelegatedAdmins((prev) => prev.filter((a) => a.uid !== uid));
      try {
        await deleteDoc(doc(db, "admins", uid));
        await logAdminAuditEvent({
          action: "revoke_delegated_admin",
          targetPath: `admins/${uid}`,
          summary: `Revoked delegated admin UID ${uid}.`,
        });
        pushNotification("Admin Revoked", `Removed delegated admin UID ${uid}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `admins/${uid}`);
      }
    },
    [isPrimaryAdmin, logAdminAuditEvent, pushNotification, user]
  );

  const saveReleaseRecord = useCallback(
    async (record: ReleaseChannelRecord) => {
      if (!isAdmin || !user || !user.emailVerified) {
        pushNotification("Admin Required", "Sign in as a verified admin to update release channels.");
        return;
      }
      const cleanId = record.id.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 128);
      const next: ReleaseChannelRecord = {
        ...record,
        id: cleanId,
        version: record.version.trim().slice(0, 40),
        environmentUrl: record.environmentUrl.trim().slice(0, 240),
        releaseNotes: record.releaseNotes.trim().slice(0, 4000),
        knownIssues: record.knownIssues.trim().slice(0, 2000),
        rollbackProcedure: record.rollbackProcedure.trim().slice(0, 2000),
        updatedByUid: user.uid,
        updatedAt: new Date().toISOString(),
      };
      setReleaseChannels((prev) => {
        const exists = prev.some((r) => r.id === cleanId);
        return exists ? prev.map((r) => (r.id === cleanId ? next : r)) : [next, ...prev];
      });
      const path = `systemConfig/garudaIso/releases/${cleanId}`;
      try {
        await setDoc(doc(db, "systemConfig", "garudaIso", "releases", cleanId), {
          channel: next.channel,
          version: next.version,
          environmentUrl: next.environmentUrl,
          releaseNotes: next.releaseNotes,
          knownIssues: next.knownIssues,
          rollbackProcedure: next.rollbackProcedure,
          securityReviewed: next.securityReviewed,
          regressionPassed: next.regressionPassed,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
        await logAdminAuditEvent({
          action: "save_release_record",
          targetPath: path,
          summary: `${next.channel} v${next.version}`,
        });
        pushNotification("Release Record Updated", `${next.channel} (${next.version}) saved to Firestore.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [isAdmin, logAdminAuditEvent, pushNotification, user]
  );

  const promoteReleaseRecord = useCallback(
    async (sourceId: string, toChannel: ReleaseChannelName, updatedNotes?: string) => {
      if (!isAdmin || !user || !user.emailVerified) {
        return { ok: false, error: "Verified admin sign-in is required." };
      }
      const source = releaseChannels.find((r) => r.id === sourceId);
      if (!source) {
        return { ok: false, error: "Source release record not found." };
      }
      if (toChannel === "PUBLISHED" && !isPrimaryAdmin) {
        return {
          ok: false,
          error: `Only Primary Admin (${ADMIN_EMAIL}) can approve promotion to PUBLISHED.`,
        };
      }
      const check = canPromoteReleaseChannel({
        fromChannel: source.channel,
        toChannel,
        securityReviewed: source.securityReviewed,
        regressionPassed: source.regressionPassed,
        rollbackProcedure: source.rollbackProcedure,
        releaseNotes: updatedNotes?.trim() || source.releaseNotes,
      });
      if (!check.ok) {
        return { ok: false, error: check.error };
      }
      const promoted: ReleaseChannelRecord = {
        ...source,
        channel: toChannel,
        releaseNotes: (updatedNotes?.trim() || source.releaseNotes).slice(0, 4000),
        updatedByUid: user.uid,
        updatedAt: new Date().toISOString(),
      };
      await saveReleaseRecord(promoted);
      await logAdminAuditEvent({
        action: "promote_release_channel",
        targetPath: `systemConfig/garudaIso/releases/${promoted.id}`,
        summary: `Promoted ${source.version} from ${source.channel} to ${toChannel}.`,
      });
      return { ok: true };
    },
    [isAdmin, isPrimaryAdmin, logAdminAuditEvent, releaseChannels, saveReleaseRecord, user]
  );

  const refreshEcosystemProbes = useCallback(async () => {
    setProbingEcosystem(true);
    try {
      const results = await runLiveEcosystemProbes({
        cloudSynced,
        userAuthenticated: Boolean(user),
        userEmailVerified: Boolean(user?.emailVerified),
        isOnline: typeof navigator !== "undefined" ? navigator.onLine : true,
        enginePolicy,
        garudaIsoConfig,
        moduleOverrides,
      });
      setEcosystemProbes(results);
    } finally {
      setProbingEcosystem(false);
    }
  }, [cloudSynced, enginePolicy, garudaIsoConfig, moduleOverrides, user]);

  useEffect(() => {
    void refreshEcosystemProbes();
  }, [refreshEcosystemProbes]);

  // Debounced Firestore sync for EnginePolicy (never write on every slider tick)
  const policyTimerRef = useRef<number | null>(null);
  const updateEnginePolicy = useCallback(
    (next: Partial<EnginePolicy>) => {
      setEnginePolicy((prev) => {
        const gamingPercent =
          typeof next.gamingPercent === "number"
            ? Math.max(0, Math.min(100, Math.round(next.gamingPercent)))
            : prev.gamingPercent;
        const miningPercent = 100 - gamingPercent;
        const merged: EnginePolicy = {
          ...prev,
          ...next,
          gamingPercent,
          miningPercent,
        };

        if (user && user.emailVerified) {
          if (policyTimerRef.current) window.clearTimeout(policyTimerRef.current);
          policyTimerRef.current = window.setTimeout(async () => {
            const path = `users/${user.uid}/enginePolicy/default`;
            try {
              await setDoc(doc(db, "users", user.uid, "enginePolicy", "default"), {
                ownerId: user.uid,
                gamingPercent: merged.gamingPercent,
                miningPercent: merged.miningPercent,
                performanceProfile: merged.performanceProfile,
                thermalLimitC: merged.thermalLimitC,
                batteryGuardMin: merged.batteryGuardMin,
                computeAuthorized: merged.computeAuthorized,
                updatedAt: serverTimestamp(),
              });
              setLastSnapshotSyncAt(new Date().toISOString());
              const summary = `Gaming ${merged.gamingPercent}% / Compute ${merged.miningPercent}% (${merged.performanceProfile})`;
              if (skipAutoSnapshotRef.current) {
                skipAutoSnapshotRef.current = false;
                lastAutoPolicySummaryRef.current = summary;
              } else if (autoSnapshotRef.current && lastAutoPolicySummaryRef.current !== summary) {
                lastAutoPolicySummaryRef.current = summary;
                await recordAutoRecoverySnapshot(
                  `Auto: Policy (${merged.gamingPercent}%/${merged.miningPercent}%)`,
                  "policy_change",
                  summary
                );
              }
            } catch (err) {
              handleFirestoreError(err, OperationType.WRITE, path);
            }
          }, 900);
        }
        return merged;
      });
    },
    [recordAutoRecoverySnapshot, user]
  );

  const syncModeWorkspace = useCallback(
    (mode: InterfaceMode, ws: 1 | 2 | 3) => {
      if (!user || !user.emailVerified) return;
      updateDoc(doc(db, "users", user.uid), {
        interfaceMode: mode,
        activeWorkspace: ws,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
      setDoc(doc(db, "users", user.uid, "workspaces", `w${ws}`), {
        ownerId: user.uid,
        workspaceNumber: ws,
        label: ws === 1 ? "Gaming & Desktop" : ws === 2 ? "Reading & Study" : "ISO & Engineering",
        preferredMode: mode,
        pinnedModules: windows.filter((w) => w.isOpen).map((w) => w.id).slice(0, 20),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    },
    [user, windows]
  );

  const setActiveMode = useCallback(
    (mode: InterfaceMode) => {
      setActiveModeState(mode);
      setStartMenuOpen(false);
      syncModeWorkspace(mode, activeWorkspace);
      if (mode === "gaming") {
        setWindows((prev) =>
          prev.map((w) => (w.id === "gaming" ? { ...w, isOpen: true, isMinimized: false, zIndex: ++topZRef.current } : w))
        );
        setActiveWindowId("gaming");
      } else if (mode === "reading") {
        setWindows((prev) =>
          prev.map((w) => (w.id === "library" ? { ...w, isOpen: true, isMinimized: false, zIndex: ++topZRef.current } : w))
        );
        setActiveWindowId("library");
      } else if (mode === "productivity") {
        setWindows((prev) =>
          prev.map((w) =>
            w.id === "productivity" ? { ...w, isOpen: true, isMinimized: false, zIndex: ++topZRef.current } : w
          )
        );
        setActiveWindowId("productivity");
      }
    },
    [activeWorkspace, syncModeWorkspace]
  );

  const setActiveWorkspace = useCallback(
    (ws: 1 | 2 | 3) => {
      setActiveWorkspaceState(ws);
      syncModeWorkspace(activeMode, ws);
    },
    [activeMode, syncModeWorkspace]
  );

  const openModule = useCallback(
    (id: AppWindowId) => {
      topZRef.current += 1;
      setWindows((prev) =>
        prev.map((w) =>
          w.id === id
            ? {
                ...w,
                isOpen: true,
                isMinimized: false,
                workspace: activeWorkspace,
                zIndex: topZRef.current,
              }
            : w
        )
      );
      setActiveWindowId(id);
      setStartMenuOpen(false);
      setSearchOpen(false);
    },
    [activeWorkspace]
  );

  const closeWindow = useCallback((id: AppWindowId) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, isOpen: false } : w)));
    setActiveWindowId((cur) => (cur === id ? null : cur));
  }, []);

  const minimizeWindow = useCallback((id: AppWindowId) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, isMinimized: true } : w)));
    setActiveWindowId((cur) => (cur === id ? null : cur));
  }, []);

  const minimizeAllWindows = useCallback(() => {
    setWindows((prev) => prev.map((w) => (w.isOpen ? { ...w, isMinimized: true } : w)));
    setActiveWindowId(null);
    setStartMenuOpen(false);
    setSearchOpen(false);
  }, []);

  const toggleMaximizeWindow = useCallback((id: AppWindowId) => {
    topZRef.current += 1;
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, isMaximized: !w.isMaximized, zIndex: topZRef.current } : w))
    );
    setActiveWindowId(id);
  }, []);

  const focusWindow = useCallback((id: AppWindowId) => {
    topZRef.current += 1;
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, isMinimized: false, zIndex: topZRef.current } : w))
    );
    setActiveWindowId(id);
  }, []);

  const moveWindow = useCallback((id: AppWindowId, x: number, y: number) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, x, y } : w)));
  }, []);

  // Library operations
  const addBook = useCallback(
    async (book: Omit<BookItem, "id">) => {
      const id = `book_${Date.now()}`;
      const nextBook: BookItem = { ...book, id };
      setBooks((prev) => [nextBook, ...prev]);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/books/${id}`;
        try {
          await setDoc(doc(db, "users", user.uid, "books", id), {
            ownerId: user.uid,
            title: nextBook.title.slice(0, 180),
            author: nextBook.author.slice(0, 120),
            category: nextBook.category.slice(0, 60),
            progress: Math.max(0, Math.min(100, Math.round(nextBook.progress))),
            totalPages: Math.max(1, Math.round(nextBook.totalPages)),
            isFavorite: nextBook.isFavorite,
            content: nextBook.content.slice(0, 60000),
            bookmarks: nextBook.bookmarks.slice(0, 50),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
    },
    [user]
  );

  const updateBookProgress = useCallback(
    async (id: string, progress: number, bookmarks?: number[]) => {
      const clamped = Math.max(0, Math.min(100, Math.round(progress)));
      let updatedBook: BookItem | undefined;
      setBooks((prev) =>
        prev.map((b) => {
          if (b.id !== id) return b;
          updatedBook = { ...b, progress: clamped, bookmarks: bookmarks ?? b.bookmarks };
          return updatedBook;
        })
      );
      if (user && user.emailVerified && updatedBook) {
        const path = `users/${user.uid}/books/${id}`;
        try {
          await setDoc(doc(db, "users", user.uid, "books", id), {
            ownerId: user.uid,
            title: updatedBook.title.slice(0, 180),
            author: updatedBook.author.slice(0, 120),
            category: updatedBook.category.slice(0, 60),
            progress: clamped,
            totalPages: updatedBook.totalPages,
            isFavorite: updatedBook.isFavorite,
            content: updatedBook.content.slice(0, 60000),
            bookmarks: (bookmarks ?? updatedBook.bookmarks).slice(0, 50),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    },
    [user]
  );

  const toggleBookFavorite = useCallback(
    async (id: string) => {
      let updatedBook: BookItem | undefined;
      setBooks((prev) =>
        prev.map((b) => {
          if (b.id !== id) return b;
          updatedBook = { ...b, isFavorite: !b.isFavorite };
          return updatedBook;
        })
      );
      if (user && user.emailVerified && updatedBook) {
        const path = `users/${user.uid}/books/${id}`;
        try {
          await setDoc(doc(db, "users", user.uid, "books", id), {
            ownerId: user.uid,
            title: updatedBook.title.slice(0, 180),
            author: updatedBook.author.slice(0, 120),
            category: updatedBook.category.slice(0, 60),
            progress: updatedBook.progress,
            totalPages: updatedBook.totalPages,
            isFavorite: updatedBook.isFavorite,
            content: updatedBook.content.slice(0, 60000),
            bookmarks: updatedBook.bookmarks.slice(0, 50),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    },
    [user]
  );

  // Notes
  const saveNote = useCallback(
    async (note: NoteItem) => {
      const cleanId = note.id.replace(/[^a-zA-Z0-9_-]/g, "_");
      const nextNote: NoteItem = { ...note, id: cleanId, updatedAt: new Date().toISOString() };
      setNotes((prev) => {
        const exists = prev.some((n) => n.id === cleanId);
        return exists ? prev.map((n) => (n.id === cleanId ? nextNote : n)) : [nextNote, ...prev];
      });
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/notes/${cleanId}`;
        try {
          await setDoc(doc(db, "users", user.uid, "notes", cleanId), {
            ownerId: user.uid,
            title: nextNote.title.slice(0, 160),
            content: nextNote.content.slice(0, 40000),
            projectId: nextNote.projectId.slice(0, 128),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, path);
        }
      }
    },
    [user]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      setNotes((prev) => prev.filter((n) => n.id !== id));
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/notes/${id}`;
        try {
          await deleteDoc(doc(db, "users", user.uid, "notes", id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      }
    },
    [user]
  );

  // Tasks
  const addTask = useCallback(
    async (title: string, priority: TaskItem["priority"], projectId = "proj_booksos_v1") => {
      const id = `task_${Date.now()}`;
      const nextTask: TaskItem = { id, title: title.trim(), status: "todo", priority, projectId };
      setTasks((prev) => [nextTask, ...prev]);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/tasks/${id}`;
        try {
          await setDoc(doc(db, "users", user.uid, "tasks", id), {
            ownerId: user.uid,
            title: nextTask.title.slice(0, 200),
            status: nextTask.status,
            priority: nextTask.priority,
            projectId: nextTask.projectId.slice(0, 128),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
    },
    [user]
  );

  const cycleTaskStatus = useCallback(
    async (id: string) => {
      const order: TaskItem["status"][] = ["todo", "in_progress", "done"];
      let nextTask: TaskItem | undefined;
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t;
          const nextStatus = order[(order.indexOf(t.status) + 1) % order.length];
          nextTask = { ...t, status: nextStatus };
          return nextTask;
        })
      );
      if (user && user.emailVerified && nextTask) {
        const path = `users/${user.uid}/tasks/${id}`;
        try {
          await setDoc(doc(db, "users", user.uid, "tasks", id), {
            ownerId: user.uid,
            title: nextTask.title.slice(0, 200),
            status: nextTask.status,
            priority: nextTask.priority,
            projectId: nextTask.projectId.slice(0, 128),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    },
    [user]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      setTasks((prev) => prev.filter((t) => t.id !== id));
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/tasks/${id}`;
        try {
          await deleteDoc(doc(db, "users", user.uid, "tasks", id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      }
    },
    [user]
  );

  // Games & Benchmarks
  const toggleGameFavorite = useCallback((id: string) => {
    setGames((prev) => prev.map((g) => (g.id === id ? { ...g, favorite: !g.favorite } : g)));
  }, []);

  const setGameProfile = useCallback((id: string, profile: GameItem["profile"]) => {
    setGames((prev) => prev.map((g) => (g.id === id ? { ...g, profile } : g)));
  }, []);

  const updateGameLaunchSettings = useCallback(
    (
      id: string,
      patch: Partial<Pick<GameItem, "useGamemode" | "useMangohud" | "protonRuntime">>
    ) => {
      setGames((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
    },
    []
  );

  const updateBenchmark = useCallback((id: string, patch: Partial<BenchmarkItem>) => {
    setBenchmarks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  }, []);

  // Files
  const addLocalFile = useCallback((entry: FileEntry) => {
    setFiles((prev) => [entry, ...prev]);
  }, []);

  const renameFile = useCallback((id: string, nextName: string) => {
    setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, name: nextName.trim() || f.name } : f)));
  }, []);

  const deleteFile = useCallback((id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  }, []);

  // Snapshots
  const createSnapshot = useCallback(
    async (label: string, triggerType: SnapshotItem["triggerType"] = "manual", summary?: string) => {
      const id = `snap_${Date.now()}`;
      const snap: SnapshotItem = {
        id,
        label: label.slice(0, 120),
        triggerType,
        summary:
          summary ||
          `Gaming ${enginePolicy.gamingPercent}% / Compute ${enginePolicy.miningPercent}% (${enginePolicy.performanceProfile})`,
        createdAt: new Date().toISOString(),
      };
      setSnapshots((prev) => [snap, ...prev]);
      pushNotification("Snapshot Created", snap.label);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/snapshots/${id}`;
        try {
          await setDoc(doc(db, "users", user.uid, "snapshots", id), {
            ownerId: user.uid,
            label: snap.label,
            triggerType: snap.triggerType,
            summary: snap.summary.slice(0, 400),
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
    },
    [enginePolicy, pushNotification, user]
  );

  const restoreSnapshot = useCallback(
    (id: string) => {
      const snap = snapshots.find((s) => s.id === id);
      if (!snap) return;
      const match = snap.summary.match(/Gaming\s+(\d+)%\s*\/\s*Compute\s+(\d+)%\s*\(([^)]+)\)/i);
      if (match) {
        const gamingPercent = Math.max(0, Math.min(100, Number(match[1])));
        const rawProf = match[3].trim();
        const performanceProfile: EnginePolicy["performanceProfile"] =
          rawProf === "gaming" || rawProf === "balanced" || rawProf === "power_saver" || rawProf === "custom"
            ? rawProf
            : "custom";
        skipAutoSnapshotRef.current = true;
        updateEnginePolicy({
          gamingPercent,
          miningPercent: 100 - gamingPercent,
          performanceProfile,
        });
      }
      void logUserAuditEvent({
        action: "restore_snapshot",
        category: "recovery",
        detail: `Reverted engine policy to snapshot "${snap.label}"`,
        outcome: "executed",
      });
      pushNotification("Snapshot Restored", `Configuration reverted to "${snap.label}".`);
    },
    [logUserAuditEvent, pushNotification, snapshots, updateEnginePolicy]
  );

  const buildPortableSnapshotBundle = useCallback((): PortableSnapshotBundle => {
    return {
      schemaVersion: 1,
      app: "BOOKS OS",
      exportedAt: new Date().toISOString(),
      interfaceMode: activeMode,
      activeWorkspace,
      enginePolicy,
      garudaIso: {
        isoName: garudaIsoConfig.isoName,
        baseKernel: garudaIsoConfig.baseKernel,
        rewireCommand: garudaIsoConfig.rewireCommand,
        buildInstructions: garudaIsoConfig.buildInstructions,
        selectedBundles: garudaIsoConfig.selectedBundles,
        enabledModules: garudaIsoConfig.enabledModules,
      },
      notesCount: notes.length,
      tasksCount: tasks.length,
      booksCount: books.length,
      notes: notes.slice(0, 25),
      tasks: tasks.slice(0, 40),
    };
  }, [activeMode, activeWorkspace, books.length, enginePolicy, garudaIsoConfig, notes, tasks]);

  const buildSignedPortableSnapshotBundle = useCallback(async (): Promise<PortableSnapshotBundle> => {
    const unsigned = buildPortableSnapshotBundle();
    const integritySha256 = await computeSnapshotBundleSha256(unsigned);
    return {
      ...unsigned,
      integritySha256,
    };
  }, [buildPortableSnapshotBundle]);

  const buildHandoffDeepLink = useCallback(
    (targetModule?: AppWindowId, targetMode?: InterfaceMode) => {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const mod = targetModule ?? activeWindowId ?? "engine";
      const mode = targetMode ?? activeMode;
      const params = new URLSearchParams({
        module: mod,
        mode,
      });
      if (selectedBookId) {
        params.set("book", selectedBookId);
      }
      return `${origin}/?${params.toString()}`;
    },
    [activeMode, activeWindowId, selectedBookId]
  );

  const restorePortableSnapshotBundle = useCallback(
    async (bundle: PortableSnapshotBundle) => {
      const check = validatePortableSnapshotBundle(bundle);
      if (!check.ok) {
        pushNotification("Invalid Snapshot File", check.error);
        void logUserAuditEvent({
          action: "restore_portable_bundle",
          category: "recovery",
          detail: check.error,
          outcome: "rejected",
        });
        return;
      }

      const integrity = await verifySnapshotBundleSha256(check.value);
      if (integrity.status === "tampered") {
        const msg = "SHA-256 integrity mismatch: snapshot bundle appears modified or corrupted.";
        pushNotification("Snapshot Integrity Blocked", msg);
        void logUserAuditEvent({
          action: "restore_portable_bundle",
          category: "recovery",
          detail: msg,
          outcome: "rejected",
        });
        return;
      }

      const validBundle = check.value;
      const gp = Math.max(0, Math.min(100, Math.round(validBundle.enginePolicy.gamingPercent)));
      skipAutoSnapshotRef.current = true;
      updateEnginePolicy({
        gamingPercent: gp,
        miningPercent: 100 - gp,
        performanceProfile: validBundle.enginePolicy.performanceProfile || "balanced",
        thermalLimitC: Math.max(60, Math.min(95, Math.round(validBundle.enginePolicy.thermalLimitC || 82))),
        batteryGuardMin: Math.max(10, Math.min(80, Math.round(validBundle.enginePolicy.batteryGuardMin || 30))),
        computeAuthorized: Boolean(validBundle.enginePolicy.computeAuthorized),
      });

      if (validBundle.interfaceMode) {
        setActiveModeState(validBundle.interfaceMode);
      }
      if (validBundle.activeWorkspace === 1 || validBundle.activeWorkspace === 2 || validBundle.activeWorkspace === 3) {
        setActiveWorkspaceState(validBundle.activeWorkspace);
      }
      if (validBundle.interfaceMode || validBundle.activeWorkspace) {
        syncModeWorkspace(
          validBundle.interfaceMode || activeMode,
          validBundle.activeWorkspace === 1 || validBundle.activeWorkspace === 2 || validBundle.activeWorkspace === 3
            ? validBundle.activeWorkspace
            : activeWorkspace
        );
      }

      if (Array.isArray(validBundle.notes) && validBundle.notes.length > 0) {
        setNotes(validBundle.notes.slice(0, 25));
      }
      if (Array.isArray(validBundle.tasks) && validBundle.tasks.length > 0) {
        setTasks(validBundle.tasks.slice(0, 40));
      }

      if (isAdmin && validBundle.garudaIso) {
        await saveGarudaIsoConfig({
          ...garudaIsoConfig,
          isoName: validBundle.garudaIso.isoName,
          baseKernel: validBundle.garudaIso.baseKernel,
          rewireCommand: validBundle.garudaIso.rewireCommand,
          buildInstructions: validBundle.garudaIso.buildInstructions,
          selectedBundles: validBundle.garudaIso.selectedBundles,
          enabledModules: validBundle.garudaIso.enabledModules,
        });
      }

      await createSnapshot(
        `Imported Snapshot (${new Date(validBundle.exportedAt).toLocaleDateString()})`,
        "manual",
        `Gaming ${gp}% / Compute ${100 - gp}% (${validBundle.enginePolicy.performanceProfile})`
      );
      await logUserAuditEvent({
        action: "restore_portable_bundle",
        category: "recovery",
        detail: `Restored portable snapshot bundle exported ${validBundle.exportedAt}`,
        outcome: "executed",
      });
      pushNotification("Snapshot Bundle Restored", "Workspace policy and settings applied across synced devices.");
    },
    [
      activeMode,
      activeWorkspace,
      createSnapshot,
      garudaIsoConfig,
      isAdmin,
      logUserAuditEvent,
      pushNotification,
      saveGarudaIsoConfig,
      syncModeWorkspace,
      updateEnginePolicy,
    ]
  );

  // AI Messages
  const appendAiMessage = useCallback(
    async (msg: AiChatMessage) => {
      setAiMessages((prev) => [...prev, msg]);
      if (user && user.emailVerified) {
        const cleanId = msg.id.replace(/[^a-zA-Z0-9_-]/g, "_");
        const path = `users/${user.uid}/aiConversations/${cleanId}`;
        try {
          await setDoc(doc(db, "users", user.uid, "aiConversations", cleanId), {
            ownerId: user.uid,
            role: msg.role,
            text: msg.text.slice(0, 20000),
            model: (msg.model || "gemini-4-hydrogen").slice(0, 64),
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
    },
    [user]
  );

  const updateAiMessage = useCallback((id: string, patch: Partial<AiChatMessage>) => {
    setAiMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }, []);

  const clearAiMessages = useCallback(() => {
    setAiMessages([
      {
        id: `ai_${Date.now()}`,
        role: "assistant",
        text: "Conversation cleared. Ready for your next BooksOS command or question.",
        model: "gemini-4-hydrogen",
        createdAt: new Date().toISOString(),
      },
    ]);
  }, []);

  const clearLocalWorkspace = useCallback(() => {
    localStorage.clear();
    setEnginePolicy(DEFAULT_POLICY);
    setBooks(INITIAL_BOOKS);
    setNotes(INITIAL_NOTES);
    setTasks(INITIAL_TASKS);
    setGames(INITIAL_GAMES);
    setBenchmarks(INITIAL_BENCHMARKS);
    setFiles(INITIAL_FILES);
    setSnapshots(INITIAL_SNAPSHOTS);
    pushNotification("Local Workspace Reset", "Browser-stored state restored to BooksOS defaults.");
  }, [pushNotification]);

  useEffect(() => {
    const onVmwareSync = (evt: Event) => {
      const detail = (evt as CustomEvent<ManualVmwareSummary>).detail;
      if (detail && typeof detail === "object") {
        setVmwareManualSummary(detail);
      }
    };
    window.addEventListener("booksos:manual-sync", onVmwareSync);
    return () => window.removeEventListener("booksos:manual-sync", onVmwareSync);
  }, []);

  const manualRevision = useMemo(
    () =>
      computeManualSyncDigest({
        isoConfig: garudaIsoConfig,
        moduleOverrides,
        enginePolicy,
        activeMode,
        activeWorkspace,
        releaseChannels,
        isoRevisions,
        vmwareSummary: vmwareManualSummary,
      }),
    [
      garudaIsoConfig,
      moduleOverrides,
      enginePolicy,
      activeMode,
      activeWorkspace,
      releaseChannels,
      isoRevisions,
      vmwareManualSummary,
    ]
  );

  const prevManualSnapshotRef = useRef<{
    digest: string;
    isoConfig: GarudaIsoAdminConfig;
    moduleOverrides: Record<string, GarudaModuleOverride>;
    enginePolicy: EnginePolicy;
    activeMode: InterfaceMode;
    activeWorkspace: 1 | 2 | 3;
    releaseChannels: ReleaseChannelRecord[];
    isoRevisionsCount: number;
    vmwareSummary?: ManualVmwareSummary;
  } | null>(null);

  useEffect(() => {
    const prev = prevManualSnapshotRef.current;
    if (!prev) {
      prevManualSnapshotRef.current = {
        digest: manualRevision,
        isoConfig: garudaIsoConfig,
        moduleOverrides,
        enginePolicy,
        activeMode,
        activeWorkspace,
        releaseChannels,
        isoRevisionsCount: isoRevisions.length,
        vmwareSummary: vmwareManualSummary,
      };
      return;
    }

    if (prev.digest === manualRevision) {
      return;
    }

    let source: ManualChangeEntry["source"] = "system_sync";
    let summary = "Updated live system documentation snapshot.";

    if (JSON.stringify(prev.isoConfig) !== JSON.stringify(garudaIsoConfig)) {
      source = "garuda_iso";
      summary = `Garuda ISO updated (${garudaIsoConfig.isoName}, ${garudaIsoConfig.baseKernel}, ${garudaIsoConfig.selectedBundles.length} bundles).`;
    } else if (JSON.stringify(prev.moduleOverrides) !== JSON.stringify(moduleOverrides)) {
      const changedModules = Array.from(
        new Set([...Object.keys(prev.moduleOverrides), ...Object.keys(moduleOverrides)])
      ).filter(
        (k) =>
          JSON.stringify(prev.moduleOverrides[k]) !== JSON.stringify(moduleOverrides[k])
      );
      source = "module_rewire";
      summary = `Module rewiring updated: ${changedModules.join(", ") || "module configuration"}.`;
    } else if (JSON.stringify(prev.enginePolicy) !== JSON.stringify(enginePolicy)) {
      source = "engine_policy";
      summary = `BOOKS Engine policy set to ${enginePolicy.gamingPercent}% Gaming / ${enginePolicy.miningPercent}% Compute (${enginePolicy.performanceProfile}, ${enginePolicy.thermalLimitC}°C).`;
    } else if (prev.activeMode !== activeMode) {
      source = "interface_mode";
      summary = `Interface mode switched from ${prev.activeMode} to ${activeMode}.`;
    } else if (prev.activeWorkspace !== activeWorkspace) {
      source = "workspace";
      summary = `Active desktop workspace switched to W${activeWorkspace}.`;
    } else if (JSON.stringify(prev.releaseChannels) !== JSON.stringify(releaseChannels)) {
      source = "release_channel";
      summary = `Release channels updated (${releaseChannels.map((r) => `${r.channel} v${r.version}`).join(", ")}).`;
    } else if (prev.isoRevisionsCount !== isoRevisions.length) {
      source = "iso_revision";
      summary = `Garuda ISO revision history updated (${isoRevisions.length} revision(s) stored).`;
    } else if (JSON.stringify(prev.vmwareSummary) !== JSON.stringify(vmwareManualSummary)) {
      source = "vmware_phone";
      summary = vmwareManualSummary
        ? `VMware & Phone Bridge updated (${vmwareManualSummary.activeVmName}, ${vmwareManualSummary.phoneBridge.mode} @ ${vmwareManualSummary.phoneBridge.hostAddress}).`
        : "VMware & Phone Bridge profile updated.";
    }

    const now = new Date().toISOString();
    const nextEntry: ManualChangeEntry = {
      id: `man_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      revision: manualRevision,
      source,
      summary,
      updatedAt: now,
    };

    prevManualSnapshotRef.current = {
      digest: manualRevision,
      isoConfig: garudaIsoConfig,
      moduleOverrides,
      enginePolicy,
      activeMode,
      activeWorkspace,
      releaseChannels,
      isoRevisionsCount: isoRevisions.length,
      vmwareSummary: vmwareManualSummary,
    };

    setManualLastUpdatedAt(now);
    saveLocal("booksos_manual_last_updated", now);
    setManualChangeLog((prevLog) => {
      const nextLog = [nextEntry, ...prevLog].slice(0, 25);
      saveLocal("booksos_manual_changelog", nextLog);
      return nextLog;
    });
  }, [
    manualRevision,
    garudaIsoConfig,
    moduleOverrides,
    enginePolicy,
    activeMode,
    activeWorkspace,
    releaseChannels,
    isoRevisions.length,
    vmwareManualSummary,
  ]);

  const syncManualNow = useCallback(
    (reason?: string) => {
      const now = new Date().toISOString();
      const entry: ManualChangeEntry = {
        id: `man_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        revision: manualRevision,
        source: "system_sync",
        summary: reason?.trim() || "Manual synchronization triggered by operator.",
        updatedAt: now,
      };
      setManualLastUpdatedAt(now);
      saveLocal("booksos_manual_last_updated", now);
      setManualChangeLog((prevLog) => {
        const nextLog = [entry, ...prevLog].slice(0, 25);
        saveLocal("booksos_manual_changelog", nextLog);
        return nextLog;
      });
    },
    [manualRevision]
  );

  const liveManualMarkdown = useMemo(
    () =>
      buildBooksOsCompleteManual({
        isoConfig: garudaIsoConfig,
        moduleOverrides,
        enginePolicy,
        activeMode,
        activeWorkspace,
        releaseChannels,
        isoRevisions,
        recentChanges: manualChangeLog,
        vmwareSummary: vmwareManualSummary,
        revisionDigest: manualRevision,
        generatedAt: manualLastUpdatedAt,
      }),
    [
      garudaIsoConfig,
      moduleOverrides,
      enginePolicy,
      activeMode,
      activeWorkspace,
      releaseChannels,
      isoRevisions,
      manualChangeLog,
      vmwareManualSummary,
      manualRevision,
      manualLastUpdatedAt,
    ]
  );

  const value = useMemo<BooksOSContextValue>(
    () => ({
      user,
      authReady,
      cloudSynced,
      isAdmin,
      isPrimaryAdmin,
      authError,
      signIn,
      signOut,
      garudaIsoConfig,
      moduleOverrides,
      isoRevisions,
      delegatedAdmins,
      lastSnapshotSyncAt,
      autoSnapshotOnUpdate,
      setAutoSnapshotOnUpdate,
      saveGarudaIsoConfig,
      saveModuleOverride,
      resetGarudaAdminOverrides,
      createIsoRevision,
      restoreIsoRevision,
      deleteIsoRevision,
      addDelegatedAdmin,
      removeDelegatedAdmin,
      activeMode,
      setActiveMode,
      activeWorkspace,
      setActiveWorkspace,
      startMenuOpen,
      setStartMenuOpen,
      searchOpen,
      setSearchOpen,
      windows,
      activeWindowId,
      openModule,
      closeWindow,
      minimizeWindow,
      minimizeAllWindows,
      toggleMaximizeWindow,
      focusWindow,
      moveWindow,
      enginePolicy,
      updateEnginePolicy,
      books,
      addBook,
      updateBookProgress,
      toggleBookFavorite,
      notes,
      saveNote,
      deleteNote,
      tasks,
      addTask,
      cycleTaskStatus,
      deleteTask,
      games,
      toggleGameFavorite,
      setGameProfile,
      updateGameLaunchSettings,
      emulators,
      benchmarks,
      updateBenchmark,
      files,
      addLocalFile,
      renameFile,
      deleteFile,
      snapshots,
      createSnapshot,
      restoreSnapshot,
      buildPortableSnapshotBundle,
      buildSignedPortableSnapshotBundle,
      restorePortableSnapshotBundle,
      aiMessages,
      appendAiMessage,
      updateAiMessage,
      clearAiMessages,
      wifiEnabled,
      setWifiEnabled,
      bluetoothEnabled,
      setBluetoothEnabled,
      volume,
      setVolume,
      notifications,
      markAllRead,
      pushNotification,
      clearLocalWorkspace,
      userAuditEvents,
      adminAuditEvents,
      logUserAuditEvent,
      logAdminAuditEvent,
      releaseChannels,
      saveReleaseRecord,
      promoteReleaseRecord,
      ecosystemProbes,
      probingEcosystem,
      refreshEcosystemProbes,
      unsavedSources,
      hasUnsavedWork,
      setUnsavedWork,
      isOnline,
      selectedBookId,
      setSelectedBookId,
      buildHandoffDeepLink,
      manualRevision,
      manualLastUpdatedAt,
      manualChangeLog,
      liveManualMarkdown,
      syncManualNow,
    }),
    [
      user,
      authReady,
      cloudSynced,
      isAdmin,
      isPrimaryAdmin,
      authError,
      signIn,
      signOut,
      garudaIsoConfig,
      moduleOverrides,
      isoRevisions,
      delegatedAdmins,
      lastSnapshotSyncAt,
      autoSnapshotOnUpdate,
      setAutoSnapshotOnUpdate,
      saveGarudaIsoConfig,
      saveModuleOverride,
      resetGarudaAdminOverrides,
      createIsoRevision,
      restoreIsoRevision,
      deleteIsoRevision,
      addDelegatedAdmin,
      removeDelegatedAdmin,
      activeMode,
      setActiveMode,
      activeWorkspace,
      setActiveWorkspace,
      startMenuOpen,
      searchOpen,
      windows,
      activeWindowId,
      openModule,
      closeWindow,
      minimizeWindow,
      minimizeAllWindows,
      toggleMaximizeWindow,
      focusWindow,
      moveWindow,
      enginePolicy,
      updateEnginePolicy,
      books,
      addBook,
      updateBookProgress,
      toggleBookFavorite,
      notes,
      saveNote,
      deleteNote,
      tasks,
      addTask,
      cycleTaskStatus,
      deleteTask,
      games,
      toggleGameFavorite,
      setGameProfile,
      updateGameLaunchSettings,
      emulators,
      benchmarks,
      updateBenchmark,
      files,
      addLocalFile,
      renameFile,
      deleteFile,
      snapshots,
      createSnapshot,
      restoreSnapshot,
      buildPortableSnapshotBundle,
      buildSignedPortableSnapshotBundle,
      restorePortableSnapshotBundle,
      aiMessages,
      appendAiMessage,
      updateAiMessage,
      clearAiMessages,
      wifiEnabled,
      bluetoothEnabled,
      volume,
      notifications,
      markAllRead,
      pushNotification,
      clearLocalWorkspace,
      userAuditEvents,
      adminAuditEvents,
      logUserAuditEvent,
      logAdminAuditEvent,
      releaseChannels,
      saveReleaseRecord,
      promoteReleaseRecord,
      ecosystemProbes,
      probingEcosystem,
      refreshEcosystemProbes,
      unsavedSources,
      hasUnsavedWork,
      setUnsavedWork,
      isOnline,
      selectedBookId,
      buildHandoffDeepLink,
      manualRevision,
      manualLastUpdatedAt,
      manualChangeLog,
      liveManualMarkdown,
      syncManualNow,
    ]
  );

  return <BooksOSContext.Provider value={value}>{children}</BooksOSContext.Provider>;
}

export function useBooksOS() {
  const ctx = useContext(BooksOSContext);
  if (!ctx) throw new Error("useBooksOS must be used inside BooksOSProvider");
  return ctx;
}
