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
import type {
  AiChatMessage,
  BenchmarkItem,
  BookItem,
  EmulatorEntry,
  EnginePolicy,
  FileEntry,
  GameItem,
  InterfaceMode,
  ModuleId,
  NoteItem,
  OsWindowState,
  SnapshotItem,
  TaskItem,
} from "../types/booksos";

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
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;

  activeMode: InterfaceMode;
  setActiveMode: (mode: InterfaceMode) => void;
  activeWorkspace: 1 | 2 | 3;
  setActiveWorkspace: (ws: 1 | 2 | 3) => void;

  startMenuOpen: boolean;
  setStartMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  searchOpen: boolean;
  setSearchOpen: React.Dispatch<React.SetStateAction<boolean>>;

  windows: OsWindowState[];
  activeWindowId: ModuleId | null;
  openModule: (id: ModuleId) => void;
  closeWindow: (id: ModuleId) => void;
  minimizeWindow: (id: ModuleId) => void;
  toggleMaximizeWindow: (id: ModuleId) => void;
  focusWindow: (id: ModuleId) => void;
  moveWindow: (id: ModuleId, x: number, y: number) => void;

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
  return MODULE_REGISTRY.map((mod, idx) => ({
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
  const [activeWindowId, setActiveWindowId] = useState<ModuleId | null>("engine");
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

  const pushNotification = useCallback((title: string, detail: string) => {
    setNotifications((prev) => [
      {
        id: `notif_${Date.now()}`,
        title,
        detail,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        read: false,
      },
      ...prev.slice(0, 14),
    ]);
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  // Test Firestore connectivity once on boot
  useEffect(() => {
    testFirestoreConnection();
  }, []);

  // Global keyboard shortcut Ctrl/Cmd + K for Universal Search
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
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Hydrate user data from Firestore on auth state change
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser || !nextUser.emailVerified) {
        setCloudSynced(false);
        return;
      }

      const uid = nextUser.uid;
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
      } catch (err) {
        console.error("Cloud sync notice:", err);
        setCloudSynced(false);
      }
    });
    return unsub;
  }, []);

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
    pushNotification("Signed Out", "Switched to local browser persistence.");
  }, [pushNotification]);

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
  useEffect(() => saveLocal("booksos_ai_messages", aiMessages.slice(-40)), [aiMessages]);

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
            } catch (err) {
              handleFirestoreError(err, OperationType.WRITE, path);
            }
          }, 900);
        }
        return merged;
      });
    },
    [user]
  );

  const setActiveMode = useCallback((mode: InterfaceMode) => {
    setActiveModeState(mode);
    setStartMenuOpen(false);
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
  }, []);

  const setActiveWorkspace = useCallback((ws: 1 | 2 | 3) => {
    setActiveWorkspaceState(ws);
  }, []);

  const openModule = useCallback(
    (id: ModuleId) => {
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

  const closeWindow = useCallback((id: ModuleId) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, isOpen: false } : w)));
    setActiveWindowId((cur) => (cur === id ? null : cur));
  }, []);

  const minimizeWindow = useCallback((id: ModuleId) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, isMinimized: true } : w)));
    setActiveWindowId((cur) => (cur === id ? null : cur));
  }, []);

  const toggleMaximizeWindow = useCallback((id: ModuleId) => {
    topZRef.current += 1;
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, isMaximized: !w.isMaximized, zIndex: topZRef.current } : w))
    );
    setActiveWindowId(id);
  }, []);

  const focusWindow = useCallback((id: ModuleId) => {
    topZRef.current += 1;
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, isMinimized: false, zIndex: topZRef.current } : w))
    );
    setActiveWindowId(id);
  }, []);

  const moveWindow = useCallback((id: ModuleId, x: number, y: number) => {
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
      pushNotification("Snapshot Restored", `Configuration reverted to "${snap.label}".`);
    },
    [pushNotification, snapshots]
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

  const value = useMemo<BooksOSContextValue>(
    () => ({
      user,
      authReady,
      cloudSynced,
      authError,
      signIn,
      signOut,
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
    }),
    [
      user,
      authReady,
      cloudSynced,
      authError,
      signIn,
      signOut,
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
    ]
  );

  return <BooksOSContext.Provider value={value}>{children}</BooksOSContext.Provider>;
}

export function useBooksOS() {
  const ctx = useContext(BooksOSContext);
  if (!ctx) throw new Error("useBooksOS must be used inside BooksOSProvider");
  return ctx;
}
