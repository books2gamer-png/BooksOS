import React, { useState } from "react";
import { CheckCircle2, Copy, Download, ExternalLink, Gamepad2, Layers, Play, Search, ShieldAlert, Star, Upload } from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import type { EmulatorEntry, GameItem } from "../../types/booksos";

const EMULATOR_CATEGORY_GROUPS: Array<{
  category: EmulatorEntry["category"];
  heading: string;
}> = [
  { category: "All-in-One Hub", heading: "01. Emulation Hub" },
  { category: "Consoles", heading: "02. Consoles" },
  { category: "Microcomputers & Classic Macs", heading: "03. Microcomputers & Classic Macs" },
  { category: "Android", heading: "04. Android Environments" },
  { category: "Classic Arcade", heading: "05. Classic Arcade" },
];

function buildLinuxLaunchCommand(game: GameItem): string {
  const parts: string[] = [];
  if (game.useGamemode ?? true) parts.push("gamemoderun");
  if (game.useMangohud ?? true) parts.push("mangohud");
  const runtime = game.protonRuntime ?? "Proton Experimental";
  if (runtime !== "Native Linux") {
    parts.push("PROTON_ENABLE_NVAPI=1");
  }
  parts.push("%command%");
  return parts.join(" ");
}

export function GamingCenterApp() {
  const {
    games,
    toggleGameFavorite,
    setGameProfile,
    updateGameLaunchSettings,
    emulators,
    benchmarks,
    updateBenchmark,
    enginePolicy,
    openModule,
    pushNotification,
  } = useBooksOS();

  const [tab, setTab] = useState<"library" | "emulators" | "benchmarks" | "controller">("library");
  const [search, setSearch] = useState("");
  const [emuCategory, setEmuCategory] = useState<"all" | EmulatorEntry["category"]>("all");
  const [emuSearch, setEmuSearch] = useState("");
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

  const launchGame = (game: GameItem) => {
    const cmd = buildLinuxLaunchCommand(game);
    setActiveGameTitle(`${game.title} (${game.protonRuntime ?? "Proton Experimental"})`);
    pushNotification(
      "Gaming Arbiter Engaged",
      `${game.title} launched (${cmd}). Background compute paused under ${enginePolicy.gamingPercent}% Gaming policy.`
    );
  };

  const copyLaunchCommand = async (game: GameItem) => {
    const cmd = buildLinuxLaunchCommand(game);
    try {
      await navigator.clipboard.writeText(cmd);
      pushNotification("Launch Preset Copied", `${game.title}: ${cmd}`);
    } catch {
      // Ignore clipboard errors
    }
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
            className="px-3 py-1 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-xs text-slate-200 whitespace-nowrap"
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
            {filteredGames.map((game) => {
              const gamemodeOn = game.useGamemode ?? true;
              const mangohudOn = game.useMangohud ?? true;
              const runtime = game.protonRuntime ?? "Proton Experimental";
              const launchCmd = buildLinuxLaunchCommand(game);

              return (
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

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3 min-w-0">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-base font-bold text-white truncate">{game.title}</h4>
                        <button
                          type="button"
                          onClick={() => toggleGameFavorite(game.id)}
                          aria-label={`Favorite ${game.title}`}
                          className="text-slate-400 hover:text-amber-400 shrink-0"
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
                      <div className="text-xs font-mono tabular-nums text-slate-300 mt-1.5">
                        Target {game.fpsTarget} FPS · {game.hoursPlayed} hrs logged
                      </div>

                      {/* Garuda Linux Per-Game Launch Presets */}
                      <div className="mt-2.5 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={gamemodeOn}
                              onChange={(e) =>
                                updateGameLaunchSettings(game.id, { useGamemode: e.target.checked })
                              }
                              className="accent-blue-500"
                            />
                            <span>GameMode</span>
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={mangohudOn}
                              onChange={(e) =>
                                updateGameLaunchSettings(game.id, { useMangohud: e.target.checked })
                              }
                              className="accent-cyan-400"
                            />
                            <span>MangoHud</span>
                          </label>
                          <select
                            aria-label={`Compatibility runtime for ${game.title}`}
                            value={runtime}
                            onChange={(e) =>
                              updateGameLaunchSettings(game.id, {
                                protonRuntime: e.target.value as GameItem["protonRuntime"],
                              })
                            }
                            className="bg-slate-900 border border-slate-700/80 rounded-md px-1.5 py-0.5 text-[11px] text-cyan-200"
                          >
                            <option value="Proton Experimental">Proton Experimental</option>
                            <option value="Proton GE">Proton GE</option>
                            <option value="Native Linux">Native Linux</option>
                          </select>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
                          <span className="truncate text-cyan-300/90" title={launchCmd}>
                            {launchCmd}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyLaunchCommand(game)}
                            className="inline-flex items-center gap-1 text-slate-300 hover:text-white shrink-0"
                            title="Copy Steam/Lutris launch options"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </button>
                        </div>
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
                        onClick={() => launchGame(game)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Launch</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "emulators" && (
        <div className="space-y-5">
          <div className="p-4 rounded-xl bg-slate-900/60 border border-amber-500/25 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3 max-w-xl">
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-300">
                <strong className="text-white block mb-0.5">
                  Bring Your Own Legal Backups, BIOS & Mac ROMs
                </strong>
                BOOKS OS never distributes copyrighted ROMs, ISOs, or proprietary console/Mac firmware. Select a local image below to compute its SHA-256 verification digest, or copy Garuda Linux setup commands per destination.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href="/api/downloads/Install-Windows-Tooling.ps1"
                download="Install-Windows-Tooling.ps1"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Windows Winget (.ps1)</span>
              </a>
              <button
                type="button"
                onClick={() => openModule("installer")}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-cyan-300 whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Configure ISO Bundles</span>
              </button>
              <label className="cursor-pointer flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium whitespace-nowrap">
                <Upload className="w-3.5 h-3.5" />
                <span>Verify Local File</span>
                <input type="file" onChange={handleRomInspect} className="hidden" />
              </label>
            </div>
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

          {/* Category Filters + Search */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-700/50">
              {(
                [
                  ["all", "All Targets"],
                  ["All-in-One Hub", "Hub"],
                  ["Consoles", "Consoles"],
                  ["Microcomputers & Classic Macs", "Microcomputers & Macs"],
                  ["Android", "Android"],
                  ["Classic Arcade", "Arcade"],
                ] as const
              ).map(([catId, label]) => (
                <button
                  key={catId}
                  type="button"
                  onClick={() => setEmuCategory(catId)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    emuCategory === catId
                      ? "bg-blue-600 text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={emuSearch}
                onChange={(e) => setEmuSearch(e.target.value)}
                placeholder="Filter emulators or platforms..."
                className="w-full bg-slate-900/70 border border-slate-700/60 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-400"
              />
            </div>
          </div>

          {/* Categorized Destination Directory */}
          <div className="space-y-6">
            {EMULATOR_CATEGORY_GROUPS.filter(
              (group) => emuCategory === "all" || group.category === emuCategory
            ).map((group) => {
              const q = emuSearch.trim().toLowerCase();
              const items = emulators.filter((emu) => {
                if (emu.category !== group.category) return false;
                if (!q) return true;
                return (
                  emu.name.toLowerCase().includes(q) ||
                  emu.system.toLowerCase().includes(q) ||
                  (emu.summary || "").toLowerCase().includes(q) ||
                  emu.requirements.toLowerCase().includes(q)
                );
              });

              if (items.length === 0) return null;

              return (
                <section key={group.category} className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                    <h4 className="text-sm font-bold text-white">{group.heading}</h4>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      {items.length} {items.length === 1 ? "target" : "targets"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {items.map((emu) => (
                      <div
                        key={emu.id}
                        className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <h5 className="text-sm font-bold text-white">{emu.name}</h5>
                            <span className="text-[11px] text-cyan-300 shrink-0">
                              {emu.compatibility} · {emu.status}
                            </span>
                          </div>
                          <div className="text-xs text-slate-300 font-medium">{emu.system}</div>
                          {emu.summary && (
                            <p className="text-xs text-slate-200 leading-relaxed">{emu.summary}</p>
                          )}
                          <p className="text-[11px] text-slate-400 leading-relaxed">
                            {emu.requirements}
                          </p>
                        </div>

                        <div className="space-y-2 pt-2 border-t border-slate-800">
                          {emu.installCommand && (
                            <div className="flex items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] font-mono">
                              <span className="truncate text-cyan-200" title={emu.installCommand}>
                                {emu.installCommand}
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await navigator.clipboard.writeText(emu.installCommand || "");
                                    pushNotification("Command Copied", `${emu.name}: ${emu.installCommand}`);
                                  } catch {
                                    // Ignore clipboard errors
                                  }
                                }}
                                className="inline-flex items-center gap-1 text-slate-300 hover:text-white shrink-0"
                              >
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </button>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            {(() => {
                              const destLinks =
                                emu.links && emu.links.length > 0
                                  ? emu.links
                                  : emu.docsUrl
                                  ? [{ label: "Official Docs", url: emu.docsUrl }]
                                  : [];
                              return destLinks.length > 0 ? (
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                                  {destLinks.map((dest, idx) => (
                                    <React.Fragment key={dest.url}>
                                      {idx > 0 && <span className="text-slate-600 text-xs">·</span>}
                                      <a
                                        href={dest.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200 hover:underline whitespace-nowrap"
                                      >
                                        <span>{dest.label}</span>
                                        <ExternalLink className="w-3 h-3 shrink-0" />
                                      </a>
                                    </React.Fragment>
                                  ))}
                                </div>
                              ) : (
                                <span />
                              );
                            })()}

                            <button
                              type="button"
                              onClick={() => {
                                const cmdLabel = emu.launchCommand || emu.name;
                                setActiveGameTitle(`${emu.name} · ${cmdLabel}`);
                                pushNotification(
                                  "Emulator Target Active",
                                  `${emu.name} staged (${cmdLabel}). Background compute paused under ${enginePolicy.gamingPercent}% Gaming policy.`
                                );
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium whitespace-nowrap"
                            >
                              <Play className="w-3 h-3" />
                              <span>Stage Target</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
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
