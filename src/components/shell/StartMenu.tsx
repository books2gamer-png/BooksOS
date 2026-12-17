import React, { useMemo, useState } from "react";
import { LogIn, LogOut, Monitor, Gamepad2, BookOpen, Briefcase, Search, X } from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import { MODULE_REGISTRY } from "../../data/seedData";
import type { InterfaceMode } from "../../types/booksos";
import { ModuleIcon } from "./ModuleIcon";

const CATEGORIES = [
  "All",
  "System",
  "AI Tools",
  "Gaming",
  "Books & Education",
  "Productivity",
  "Utilities",
  "Developer Tools",
] as const;

export function StartMenu() {
  const {
    startMenuOpen,
    setStartMenuOpen,
    openModule,
    activeMode,
    setActiveMode,
    user,
    isAdmin,
    garudaIsoConfig,
    moduleOverrides,
    signIn,
    signOut,
  } = useBooksOS();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");

  const filteredModules = useMemo(() => {
    const entries = [
      ...MODULE_REGISTRY.map((m) => ({
        id: m.id as "vmware" | "linux" | typeof m.id,
        name: m.name,
        category: m.category,
        description: m.description,
        isCoreModule: true,
      })),
      {
        id: "vmware" as const,
        name: "VMware Workstation",
        category: "Developer Tools" as const,
        description:
          "Virtual machine console, simulated Garuda/Android guest boot shell, hardware editor, and .vmx exporter for VMware Workstation, Fusion & ESXi.",
        isCoreModule: false,
      },
      {
        id: "linux" as const,
        name: "Linux Workstation",
        category: "Developer Tools" as const,
        description:
          "Interactive Konsole shell, systemd services, Arch/Garuda packages, Btrfs/ZRAM/sysctl tuning, and Podman/Distrobox container toolkit.",
        isCoreModule: false,
      },
    ];
    return entries.filter((m) => {
      const matchesCat = category === "All" || m.category === category;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [category, query]);

  if (!startMenuOpen) return null;

  const modes: { id: InterfaceMode; label: string; icon: React.ReactNode }[] = [
    { id: "desktop", label: "Desktop", icon: <Monitor className="w-3.5 h-3.5" /> },
    { id: "gaming", label: "Gaming", icon: <Gamepad2 className="w-3.5 h-3.5" /> },
    { id: "reading", label: "Reading", icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: "productivity", label: "Workspace", icon: <Briefcase className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      role="dialog"
      aria-label="BOOKS OS Start Menu"
      className="fixed z-50 bottom-16 left-2 right-2 md:bottom-4 md:left-20 md:right-auto md:w-[620px] max-h-[82vh] books-glass-strong rounded-2xl shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Top Search & Close */}
      <div className="p-4 border-b border-slate-400/15 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search BOOKS OS apps, tools, and system modules..."
            autoFocus
            className="w-full bg-slate-900/70 border border-slate-700/70 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-400"
          />
        </div>
        <button
          type="button"
          onClick={() => setStartMenuOpen(false)}
          aria-label="Close Start Menu"
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Category Filter Tabs */}
      <div className="px-4 py-2.5 border-b border-slate-400/10 flex items-center gap-1.5 overflow-x-auto">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              category === cat
                ? "bg-blue-600 text-white"
                : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/60"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Application Drawer Grid */}
      <div className="p-4 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2.5 flex-1">
        {filteredModules.map((mod) => {
          const ov = mod.isCoreModule ? moduleOverrides[mod.id] : undefined;
          const isoEnabled = mod.isCoreModule
            ? ov
              ? ov.enabled
              : garudaIsoConfig.enabledModules.includes(mod.id as keyof typeof moduleOverrides & (typeof garudaIsoConfig.enabledModules)[number])
            : true;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => openModule(mod.id)}
              className={`group text-left p-3 rounded-xl border transition-all flex flex-col gap-2 ${
                isoEnabled
                  ? "bg-slate-900/50 hover:bg-blue-600/15 border-slate-700/40 hover:border-blue-400/40"
                  : "bg-slate-950/60 hover:bg-slate-900/70 border-slate-800/70 opacity-75"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <div className="w-9 h-9 rounded-lg bg-blue-500/15 text-blue-300 group-hover:text-cyan-300 flex items-center justify-center shrink-0">
                  <ModuleIcon id={mod.id} className="w-5 h-5" />
                </div>
                <div className="flex items-center gap-1.5">
                  {!isoEnabled && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono">
                      ISO Off
                    </span>
                  )}
                  <span className="text-[11px] text-slate-400">{mod.category}</span>
                </div>
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-100 group-hover:text-white">
                  {mod.name}
                </div>
                <p className="text-xs text-slate-400 line-clamp-2 mt-0.5">
                  {ov?.rewiredBehavior || mod.description}
                </p>
              </div>
            </button>
          );
        })}
        {filteredModules.length === 0 && (
          <div className="col-span-full py-10 text-center text-sm text-slate-400">
            No matching applications in this category.
          </div>
        )}
      </div>

      {/* Footer: Interface Modes & Account */}
      <div className="px-4 py-3 border-t border-slate-400/15 bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900/80 border border-slate-700/50">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveMode(m.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                activeMode === m.id
                  ? "bg-blue-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {m.icon}
              <span>{m.label}</span>
            </button>
          ))}
        </div>

        {user ? (
          <div className="flex items-center gap-2.5">
            {isAdmin && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/35 text-[10px] font-semibold text-emerald-300">
                Admin
              </span>
            )}
            <span className="text-xs text-slate-300 truncate max-w-[160px]">
              {user.displayName || user.email}
            </span>
            <button
              type="button"
              onClick={signOut}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={signIn}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 whitespace-nowrap shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign in with Google</span>
          </button>
        )}
      </div>
    </div>
  );
}
