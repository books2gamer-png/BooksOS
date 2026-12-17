import React, { useEffect, useState } from "react";
import {
  Bell,
  Bluetooth,
  Calendar,
  Home,
  LogIn,
  Search,
  Volume2,
  Wifi,
  WifiOff,
  LayoutGrid,
} from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import { MODULE_REGISTRY } from "../../data/seedData";
import { ModuleIcon } from "./ModuleIcon";
import { PWAInstallButton } from "./PWAInstallButton";

export function LeftTaskbar() {
  const {
    windows,
    activeWindowId,
    openModule,
    minimizeWindow,
    minimizeAllWindows,
    focusWindow,
    startMenuOpen,
    setStartMenuOpen,
    setSearchOpen,
    activeWorkspace,
    setActiveWorkspace,
    wifiEnabled,
    setWifiEnabled,
    bluetoothEnabled,
    setBluetoothEnabled,
    volume,
    setVolume,
    notifications,
    markAllRead,
    user,
    signIn,
  } = useBooksOS();

  const [trayPanel, setTrayPanel] = useState<"none" | "quick" | "notif" | "clock">("none");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const pinnedIds = [
    ...MODULE_REGISTRY.filter((m) => m.pinned).map((m) => m.id),
    "vmware" as const,
    "linux" as const,
  ];
  const openIds = windows.filter((w) => w.isOpen).map((w) => w.id);
  const taskbarIds = Array.from(new Set([...pinnedIds, ...openIds]));
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleTaskClick = (id: (typeof taskbarIds)[number]) => {
    const win = windows.find((w) => w.id === id);
    if (!win || !win.isOpen) {
      openModule(id);
    } else if (activeWindowId === id && !win.isMinimized) {
      minimizeWindow(id);
    } else {
      focusWindow(id);
    }
  };

  return (
    <>
      <aside
        aria-label="BOOKS OS Left Taskbar"
        className="fixed z-40 bottom-0 left-0 right-0 h-14 md:top-0 md:bottom-0 md:right-auto md:w-16 md:h-full books-glass-strong border-t md:border-t-0 md:border-r border-slate-400/15 flex md:flex-col items-center justify-between px-2 md:py-3 gap-2 select-none"
      >
        {/* Top / Start & Search */}
        <div className="flex md:flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTrayPanel("none");
              setStartMenuOpen((v) => !v);
            }}
            aria-label="Open BOOKS Start Menu"
            aria-expanded={startMenuOpen}
            title="BOOKS OS Start Menu"
            className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-blue-400 ${
              startMenuOpen
                ? "bg-blue-600 text-white shadow-lg shadow-blue-600/30"
                : "bg-blue-500/15 text-blue-300 hover:bg-blue-500/25 hover:text-white border border-blue-400/25"
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={minimizeAllWindows}
            aria-label="Show Desktop Home"
            title="Show Desktop Home"
            className="w-11 h-11 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors focus-visible:outline-2 focus-visible:outline-blue-400"
          >
            <Home className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Universal Search"
            title="Universal Search (Ctrl+K)"
            className="w-11 h-11 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors focus-visible:outline-2 focus-visible:outline-blue-400"
          >
            <Search className="w-4 h-4" />
          </button>

          <div className="hidden md:flex flex-col items-center gap-1 my-1 py-1.5 border-y border-slate-400/15 w-10">
            {([1, 2, 3] as const).map((ws) => (
              <button
                key={ws}
                type="button"
                onClick={() => setActiveWorkspace(ws)}
                title={`Workspace ${ws}`}
                className={`w-8 h-6 rounded text-[11px] font-mono tabular-nums transition-colors ${
                  activeWorkspace === ws
                    ? "bg-blue-500/25 text-cyan-300 border border-blue-400/35"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
                }`}
              >
                W{ws}
              </button>
            ))}
          </div>
        </div>

        {/* App Icons (scrollable on smaller heights) */}
        <nav
          aria-label="Running and Pinned Applications"
          className="flex md:flex-col items-center gap-1.5 overflow-x-auto md:overflow-y-auto md:overflow-x-hidden py-1 max-w-full"
        >
          {taskbarIds.map((id) => {
            const win = windows.find((w) => w.id === id);
            const isOpen = Boolean(win?.isOpen);
            const isFocused = activeWindowId === id && !win?.isMinimized;
            const mod = MODULE_REGISTRY.find((m) => m.id === id);
            const label =
              mod?.name ??
              (id === "vmware"
                ? "VMware Workstation"
                : id === "linux"
                ? "Linux Workstation"
                : id);

            return (
              <button
                key={id}
                type="button"
                onClick={() => handleTaskClick(id)}
                title={label}
                aria-label={label}
                className={`relative w-11 h-11 shrink-0 rounded-xl flex items-center justify-center transition-all focus-visible:outline-2 focus-visible:outline-blue-400 ${
                  isFocused
                    ? "bg-blue-500/25 text-white border border-blue-400/40"
                    : isOpen
                    ? "bg-slate-800/60 text-blue-200 hover:bg-slate-700/70 border border-slate-500/20"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/50"
                }`}
              >
                <ModuleIcon id={id} className="w-5 h-5" />
                {isOpen && (
                  <span
                    aria-hidden="true"
                    className={`absolute md:left-0.5 md:top-1/2 md:-translate-y-1/2 md:w-1 md:h-4 bottom-0.5 left-1/2 -translate-x-1/2 md:translate-x-0 w-4 h-1 rounded-full ${
                      isFocused ? "bg-cyan-400" : "bg-blue-400/60"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* System Tray */}
        <div className="flex md:flex-col items-center gap-1.5">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => setTrayPanel((p) => (p === "quick" ? "none" : "quick"))}
            aria-label="System Tray Controls"
            title="Network, Bluetooth & Volume"
            className="w-11 h-10 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors"
          >
            {wifiEnabled ? <Wifi className="w-4 h-4 text-cyan-300" /> : <WifiOff className="w-4 h-4 text-slate-500" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setTrayPanel((p) => (p === "notif" ? "none" : "notif"));
              markAllRead();
            }}
            aria-label="Notifications"
            title="System Notifications"
            className="relative w-11 h-10 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-2 text-[9px] font-mono font-semibold bg-blue-500 text-white rounded px-1 leading-tight">
                {unreadCount}
              </span>
            )}
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => openModule("security")}
              title={user.displayName || user.email || "Account"}
              className="w-9 h-9 rounded-full overflow-hidden border border-blue-400/40 shrink-0"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User"}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="w-full h-full flex items-center justify-center bg-blue-600 text-xs font-semibold text-white">
                  {(user.displayName || "B").slice(0, 1).toUpperCase()}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={signIn}
              title="Sign in with Google to sync to Cloud Firestore"
              aria-label="Sign in with Google"
              className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors"
            >
              <LogIn className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setTrayPanel((p) => (p === "clock" ? "none" : "clock"))}
            title="Clock & Calendar"
            className="hidden md:flex flex-col items-center justify-center w-12 py-1 rounded-lg hover:bg-slate-800/60 text-[10px] font-mono tabular-nums text-slate-200 leading-tight"
          >
            <span>{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
            <span className="text-slate-400">
              {now.toLocaleDateString([], { month: "numeric", day: "numeric" })}
            </span>
          </button>
        </div>
      </aside>

      {/* Tray Popovers */}
      {trayPanel === "quick" && (
        <div className="fixed bottom-16 md:bottom-4 left-4 md:left-20 z-50 w-72 books-glass-strong rounded-xl p-4 shadow-2xl">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-white">Quick System Tray</h3>
            <button
              type="button"
              onClick={() => setTrayPanel("none")}
              className="text-xs text-slate-400 hover:text-white"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 mb-4">
            <button
              type="button"
              onClick={() => setWifiEnabled(!wifiEnabled)}
              className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs font-medium border transition-colors ${
                wifiEnabled
                  ? "bg-blue-500/20 border-blue-400/40 text-blue-100"
                  : "bg-slate-900/60 border-slate-700 text-slate-400"
              }`}
            >
              <Wifi className="w-4 h-4" />
              <span>{wifiEnabled ? "Wi-Fi On" : "Wi-Fi Off"}</span>
            </button>
            <button
              type="button"
              onClick={() => setBluetoothEnabled(!bluetoothEnabled)}
              className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs font-medium border transition-colors ${
                bluetoothEnabled
                  ? "bg-blue-500/20 border-blue-400/40 text-blue-100"
                  : "bg-slate-900/60 border-slate-700 text-slate-400"
              }`}
            >
              <Bluetooth className="w-4 h-4" />
              <span>{bluetoothEnabled ? "BT Ready" : "BT Off"}</span>
            </button>
          </div>
          <label className="block text-xs text-slate-300 mb-1.5">
            Master Volume ({volume}%)
          </label>
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-slate-400" />
            <input
              type="range"
              min={0}
              max={100}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-full accent-blue-500"
            />
          </div>
          <div className="mt-3 pt-3 border-t border-slate-700/60 flex justify-center">
            <PWAInstallButton showManualFallback />
          </div>
        </div>
      )}

      {trayPanel === "notif" && (
        <div className="fixed bottom-16 md:bottom-4 left-4 md:left-20 z-50 w-80 books-glass-strong rounded-xl p-4 shadow-2xl">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-white">System Notifications</h3>
            <button
              type="button"
              onClick={() => setTrayPanel("none")}
              className="text-xs text-slate-400 hover:text-white"
            >
              Close
            </button>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {notifications.map((n) => (
              <div key={n.id} className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-700/50">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-100">{n.title}</span>
                  <span className="text-slate-400 font-mono text-[10px]">{n.time}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{n.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {trayPanel === "clock" && (
        <div className="fixed bottom-16 md:bottom-4 left-4 md:left-20 z-50 w-72 books-glass-strong rounded-xl p-4 shadow-2xl">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Calendar className="w-4 h-4 text-cyan-400" />
              <span>{now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</span>
            </div>
            <button
              type="button"
              onClick={() => setTrayPanel("none")}
              className="text-xs text-slate-400 hover:text-white"
            >
              Close
            </button>
          </div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-blue-300 mb-2">
            {now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </div>
          <p className="text-xs text-slate-400">
            BOOKS OS 1.0 · Workspace {activeWorkspace}
          </p>
        </div>
      )}
    </>
  );
}
