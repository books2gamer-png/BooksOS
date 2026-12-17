import React, { useMemo, useState } from "react";
import { BookOpen, FileText, Gamepad2, Search, X } from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import { MODULE_REGISTRY } from "../../data/seedData";
import { ModuleIcon } from "./ModuleIcon";

export function UniversalSearchModal() {
  const { searchOpen, setSearchOpen, openModule, books, games, notes, files } = useBooksOS();
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const allApps = [
      ...MODULE_REGISTRY.map((m) => ({
        id: m.id as "vmware" | "linux" | typeof m.id,
        name: m.name,
        description: m.description,
        category: m.category,
      })),
      {
        id: "vmware" as const,
        name: "VMware Workstation",
        description: "Virtual machine console, UEFI boot shell, .vmx builder & Open VM Tools setup.",
        category: "Developer Tools",
      },
      {
        id: "linux" as const,
        name: "Linux Workstation",
        description: "Konsole terminal, systemd units, Pacman packages, Btrfs/ZRAM/sysctl tuner & Podman/Distrobox.",
        category: "Developer Tools",
      },
    ];
    const matchedModules = allApps.filter(
      (m) =>
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
    ).slice(0, 6);

    const matchedBooks = q
      ? books.filter((b) => b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q)).slice(0, 4)
      : [];

    const matchedGames = q
      ? games.filter((g) => g.title.toLowerCase().includes(q) || g.genre.toLowerCase().includes(q)).slice(0, 4)
      : [];

    const matchedNotes = q
      ? notes.filter((n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)).slice(0, 4)
      : [];

    const matchedFiles = q
      ? files.filter((f) => f.name.toLowerCase().includes(q) || f.path.toLowerCase().includes(q)).slice(0, 4)
      : [];

    return { matchedModules, matchedBooks, matchedGames, matchedNotes, matchedFiles };
  }, [books, files, games, notes, query]);

  if (!searchOpen) return null;

  return (
    <div
      role="dialog"
      aria-label="Universal Search"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-start justify-center pt-16 px-4"
      onClick={() => setSearchOpen(false)}
    >
      <div
        className="w-full max-w-xl books-glass-strong rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-3.5 border-b border-slate-400/15 flex items-center gap-3">
          <Search className="w-4 h-4 text-cyan-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search apps, books, games, notes, or files..."
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white"
            aria-label="Close Universal Search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 max-h-[60vh] overflow-y-auto space-y-4">
          <div>
            <div className="text-[11px] font-semibold text-slate-400 px-2 mb-1.5">
              Applications & System Modules
            </div>
            <div className="space-y-1">
              {results.matchedModules.map((mod) => (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => openModule(mod.id)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-blue-500/15 text-left transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-blue-300 shrink-0">
                      <ModuleIcon id={mod.id} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-100 truncate">{mod.name}</div>
                      <div className="text-xs text-slate-400 truncate">{mod.description}</div>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0 ml-2">{mod.category}</span>
                </button>
              ))}
            </div>
          </div>

          {results.matchedBooks.length > 0 && (
            <div>
              <div className="text-[11px] font-semibold text-slate-400 px-2 mb-1.5">Books & Docs</div>
              {results.matchedBooks.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => openModule("library")}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-blue-500/15 text-left"
                >
                  <BookOpen className="w-4 h-4 text-cyan-300 shrink-0" />
                  <div className="text-sm text-slate-100 truncate">{b.title}</div>
                </button>
              ))}
            </div>
          )}

          {results.matchedGames.length > 0 && (
            <div>
              <div className="text-[11px] font-semibold text-slate-400 px-2 mb-1.5">Games</div>
              {results.matchedGames.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => openModule("gaming")}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-blue-500/15 text-left"
                >
                  <Gamepad2 className="w-4 h-4 text-violet-300 shrink-0" />
                  <div className="text-sm text-slate-100 truncate">{g.title}</div>
                </button>
              ))}
            </div>
          )}

          {(results.matchedNotes.length > 0 || results.matchedFiles.length > 0) && (
            <div>
              <div className="text-[11px] font-semibold text-slate-400 px-2 mb-1.5">Notes & Files</div>
              {results.matchedNotes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => openModule("productivity")}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-blue-500/15 text-left"
                >
                  <FileText className="w-4 h-4 text-blue-300 shrink-0" />
                  <div className="text-sm text-slate-100 truncate">{n.title}</div>
                </button>
              ))}
              {results.matchedFiles.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => openModule("files")}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-blue-500/15 text-left"
                >
                  <FileText className="w-4 h-4 text-slate-300 shrink-0" />
                  <div className="text-sm text-slate-100 truncate">{f.name}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
