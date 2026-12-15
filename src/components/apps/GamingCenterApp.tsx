import React, { useState } from "react";
import { CheckCircle2, Gamepad2, Play, Search, ShieldAlert, Star, Upload } from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";

export function GamingCenterApp() {
  const {
    games,
    toggleGameFavorite,
    setGameProfile,
    emulators,
    benchmarks,
    updateBenchmark,
    enginePolicy,
    pushNotification,
  } = useBooksOS();

  const [tab, setTab] = useState<"library" | "emulators" | "benchmarks" | "controller">("library");
  const [search, setSearch] = useState("");
  const [activeGameTitle, setActiveGameTitle] = useState<string | null>(null);
  const [verifiedRomInfo, setVerifiedRomInfo] = useState<{
    name: string;
    sizeMB: string;
    sha256: string;
  } | null>(null);

  const filteredGames = games.filter(
    (g) =>
      g.title.toLowerCase().includes(search.toLowerCase()) ||
      g.genre.toLowerCase().includes(search.toLowerCase())
  );

  const launchGame = (title: string) => {
    setActiveGameTitle(title);
    pushNotification(
      "Gaming Arbiter Engaged",
      `${title} launched. Background compute paused under ${enginePolicy.gamingPercent}% Gaming policy.`
    );
  };

  const handleRomInspect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buffer = await file.slice(0, 8 * 1024 * 1024).arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    setVerifiedRomInfo({
      name: file.name,
      sizeMB: (file.size / (1024 * 1024)).toFixed(2),
      sha256: hex,
    });
  };

  return (
    <div className="p-5 md:p-6 space-y-5 max-w-5xl mx-auto">
      {/* Header + Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-400/15 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white">BOOKS Gaming & Emulation Center</h3>
          <p className="text-xs text-slate-400 mt-1">
            Gaming priority: <span className="font-mono text-cyan-300">{enginePolicy.gamingPercent}%</span> · Active arbiter yields background compute automatically on launch
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-700/50">
          {(
            [
              ["library", "Library"],
              ["emulators", "Emulators"],
              ["benchmarks", "Daemon Benchmarks"],
              ["controller", "Controller"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                tab === id ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {activeGameTitle && (
        <div className="p-3.5 rounded-xl bg-blue-500/15 border border-blue-400/35 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <Gamepad2 className="w-4 h-4 text-cyan-300" />
            <span className="text-white font-semibold">Active Session: {activeGameTitle}</span>
            <span className="text-slate-300">
              Compute workers suspended (SIGSTOP simulation)
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveGameTitle(null)}
            className="px-3 py-1 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-xs text-slate-200"
          >
            End Session
          </button>
        </div>
      )}

      {tab === "library" && (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter game library..."
              className="w-full bg-slate-900/70 border border-slate-700/60 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-400"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredGames.map((game) => (
              <div
                key={game.id}
                className="rounded-2xl bg-slate-900/65 border border-slate-700/45 overflow-hidden flex flex-col sm:flex-row"
              >
                <div className="sm:w-36 h-44 sm:h-auto shrink-0 bg-slate-950 relative overflow-hidden">
                  {game.coverUrl ? (
                    <img
                      src={game.coverUrl}
                      alt={game.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-950 to-slate-950 text-blue-300">
                      <Gamepad2 className="w-9 h-9" />
                    </div>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-base font-bold text-white">{game.title}</h4>
                      <button
                        type="button"
                        onClick={() => toggleGameFavorite(game.id)}
                        aria-label={`Favorite ${game.title}`}
                        className="text-slate-400 hover:text-amber-400"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            game.favorite ? "fill-amber-400 text-amber-400" : ""
                          }`}
                        />
                      </button>
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      {game.genre} · {game.platform}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-300 mt-2">
                      Target {game.fpsTarget} FPS · {game.hoursPlayed} hrs logged
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                    <select
                      aria-label={`Performance profile for ${game.title}`}
                      value={game.profile}
                      onChange={(e) =>
                        setGameProfile(game.id, e.target.value as typeof game.profile)
                      }
                      className="bg-slate-950 border border-slate-700/70 rounded-lg px-2 py-1 text-xs text-slate-200"
                    >
                      <option value="Performance">Performance</option>
                      <option value="Balanced">Balanced</option>
                      <option value="Battery">Battery Saver</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => launchGame(game.title)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Launch</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "emulators" && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900/60 border border-amber-500/25 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3 max-w-xl">
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-300">
                <strong className="text-white block mb-0.5">
                  Bring Your Own Legal Backups & BIOS
                </strong>
                BOOKS OS never distributes copyrighted ROMs, ISOs, or proprietary console firmware. Select a local game image below to compute its SHA-256 verification digest in your browser.
              </div>
            </div>
            <label className="cursor-pointer flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>Verify Local File</span>
              <input type="file" onChange={handleRomInspect} className="hidden" />
            </label>
          </div>

          {verifiedRomInfo && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-xs space-y-1">
              <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Local Media Verified: {verifiedRomInfo.name} ({verifiedRomInfo.sizeMB} MB)
              </div>
              <div className="font-mono text-[11px] text-slate-300 break-all">
                SHA-256 (first 8 MB header): {verifiedRomInfo.sha256}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {emulators.map((emu) => (
              <div
                key={emu.id}
                className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white">{emu.name}</h4>
                  <span className="text-xs text-cyan-300">{emu.compatibility}</span>
                </div>
                <div className="text-xs text-slate-300">
                  {emu.system} · {emu.category}
                </div>
                <p className="text-xs text-slate-400">{emu.requirements}</p>
                <div className="text-[11px] font-mono text-slate-400 pt-1">
                  Status: {emu.status}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "benchmarks" && (
        <div className="space-y-3">
          <p className="text-xs text-slate-400">
            Acceptance protocol from the Idle-Compute Gaming Daemon benchmark suite. Record measured results on your Garuda hardware rig.
          </p>
          <div className="space-y-2.5">
            {benchmarks.map((bm) => (
              <div
                key={bm.id}
                className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1 flex-1">
                  <div className="text-xs text-cyan-300 font-mono">{bm.phase}</div>
                  <div className="text-sm font-semibold text-white">{bm.name}</div>
                  <div className="text-xs text-slate-300">Target: {bm.target}</div>
                  <div className="text-xs text-slate-400">{bm.method}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    aria-label={`Status for ${bm.name}`}
                    value={bm.status}
                    onChange={(e) =>
                      updateBenchmark(bm.id, {
                        status: e.target.value as typeof bm.status,
                      })
                    }
                    className="bg-slate-950 border border-slate-700/70 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    <option value="todo">Not Run</option>
                    <option value="running">Running</option>
                    <option value="pass">Pass</option>
                    <option value="fail">Fail</option>
                  </select>
                  <input
                    type="text"
                    value={bm.measured}
                    onChange={(e) => updateBenchmark(bm.id, { measured: e.target.value })}
                    placeholder="Measured value"
                    className="w-40 bg-slate-950 border border-slate-700/70 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "controller" && (
        <div className="p-5 rounded-xl bg-slate-900/60 border border-slate-700/45 space-y-4">
          <h4 className="text-sm font-bold text-white">Controller & Input Mapping</h4>
          <p className="text-xs text-slate-400">
            Connect a USB-C or Bluetooth gamepad and press any button to inspect browser Gamepad API telemetry, or configure SDL2 mapping profiles for native Linux.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {[
              ["Cross / A", "Confirm / Jump"],
              ["Circle / B", "Back / Dodge"],
              ["L1 / R1", "Workspace Switch"],
              ["Guide Button", "Open BOOKS Overlay"],
            ].map(([btn, action]) => (
              <div key={btn} className="p-3 rounded-lg bg-slate-950/60 border border-slate-800">
                <div className="font-mono text-cyan-300 font-semibold">{btn}</div>
                <div className="text-slate-400 mt-1">{action}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
