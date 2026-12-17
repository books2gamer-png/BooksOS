import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Copy,
  Cpu,
  Download,
  HardDrive,
  Search,
  Server,
  Shield,
  Sliders,
  Terminal,
} from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import { GARUDA_APP_REWIRING, GARUDA_PACKAGE_BUNDLES } from "../../data/garudaIsoSpec";
import {
  buildFullLinuxWorkstationScript,
  buildLinuxPackagesInstallScript,
  buildLinuxSysctlConf,
  LINUX_SERVICE_CATALOG,
  normalizeLinuxWorkstationProfile,
  type LinuxWorkstationProfile,
} from "../../data/linuxWorkstationSpec";

const LINUX_STORAGE_KEY = "booksos_linux_workstation";

interface VfsEntry {
  type: "dir" | "file";
  content?: string;
}

export function LinuxSuiteApp() {
  const {
    garudaIsoConfig,
    moduleOverrides,
    enginePolicy,
    activeMode,
    activeWorkspace,
    snapshots,
    files,
    openModule,
    pushNotification,
  } = useBooksOS();

  const [tab, setTab] = useState<"terminal" | "services" | "packages" | "tuning" | "containers">("terminal");

  const [profile, setProfile] = useState<LinuxWorkstationProfile>(() => {
    try {
      const raw = localStorage.getItem(LINUX_STORAGE_KEY);
      if (raw) {
        return normalizeLinuxWorkstationProfile(JSON.parse(raw) as Partial<LinuxWorkstationProfile>);
      }
    } catch {
      // Ignore storage errors
    }
    return normalizeLinuxWorkstationProfile();
  });

  useEffect(() => {
    try {
      localStorage.setItem(LINUX_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore quota errors
    }
  }, [profile]);

  // Konsole Virtual Filesystem & Command Interpreter
  const [cwd, setCwd] = useState("/home/booksuser");
  const [vfs, setVfs] = useState<Record<string, VfsEntry>>(() => ({
    "/": { type: "dir" },
    "/home": { type: "dir" },
    "/home/booksuser": { type: "dir" },
    "/home/booksuser/Documents": { type: "dir" },
    "/home/booksuser/Books": { type: "dir" },
    "/home/booksuser/Projects": { type: "dir" },
    "/etc": { type: "dir" },
    "/etc/booksos": { type: "dir" },
    "/etc/booksos/booksos-desktop.conf": {
      type: "file",
      content: `[BOOKS_OS]\nEdition=Linux Gaming Edition 1.0\nTheme=MidnightBlue\nTaskbarPosition=Left\nFilesystem=Btrfs\nBase=GarudaLinux\nComfortPack=enabled`,
    },
    "/etc/fstab": {
      type: "file",
      content: [
        "UUID=booksos-btrfs  /            btrfs  subvol=/@,noatime,compress=zstd:1,space_cache=v2  0 0",
        "UUID=booksos-btrfs  /home        btrfs  subvol=/@home,noatime,compress=zstd:1,space_cache=v2  0 0",
        "UUID=booksos-btrfs  /.snapshots  btrfs  subvol=/@snapshots,noatime,compress=zstd:1  0 0",
        "UUID=booksos-btrfs  /var/cache   btrfs  subvol=/@var_cache,noatime,compress=zstd:1  0 0",
      ].join("\n"),
    },
    "/etc/sysctl.d": { type: "dir" },
  }));

  const [shellInput, setShellInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState<number>(-1);
  const [lines, setLines] = useState<string[]>([
    "BOOKS OS Garuda Linux Workstation Shell (linux-zen · Btrfs + ZRAM + PipeWire)",
    "Type `help` for available commands or click a quick command below.",
  ]);
  const terminalEndRef = useRef<HTMLDivElement | null>(null);

  // Services filter
  const [serviceCat, setServiceCat] = useState<"All" | "Core" | "Gaming & Audio" | "Desktop & Comfort" | "Containers & SSH" | "Hypervisors">("All");

  // Package browser
  const [pkgQuery, setPkgQuery] = useState("");
  const [stagedPkgs, setStagedPkgs] = useState<string[]>([
    "fastfetch",
    "btop",
    "podman",
    "distrobox",
    "kdeconnect",
    "flatpak",
  ]);

  const sysctlConf = useMemo(() => buildLinuxSysctlConf(profile), [profile]);
  const workstationScript = useMemo(() => buildFullLinuxWorkstationScript(profile), [profile]);

  const allBundlePackages = useMemo(() => {
    const map = new Map<string, { pkg: string; bundle: string; selectedInIso: boolean }>();
    for (const bundle of GARUDA_PACKAGE_BUNDLES) {
      const selectedInIso = bundle.required || garudaIsoConfig.selectedBundles.includes(bundle.id);
      for (const pkg of bundle.packages) {
        if (!map.has(pkg)) {
          map.set(pkg, { pkg, bundle: bundle.label, selectedInIso });
        }
      }
    }
    return Array.from(map.values());
  }, [garudaIsoConfig.selectedBundles]);

  const resolvePath = (rawTarget: string): string => {
    const target = rawTarget.trim();
    if (!target || target === "~") return "/home/booksuser";
    const base = target.startsWith("/") ? "" : cwd === "/" ? "" : cwd;
    const rawParts = `${base}/${target}`.split("/");
    const resolved: string[] = [];
    for (const part of rawParts) {
      if (!part || part === ".") continue;
      if (part === "..") {
        resolved.pop();
      } else {
        resolved.push(part);
      }
    }
    return "/" + resolved.join("/");
  };

  const runShellCommand = (rawCmd: string) => {
    const trimmed = rawCmd.trim();
    if (!trimmed) return;

    setHistory((prev) => [trimmed, ...prev.slice(0, 39)]);
    setHistoryIdx(-1);

    const promptLine = `${profile.username}@${profile.hostname}:${cwd === "/home/booksuser" ? "~" : cwd}$ ${trimmed}`;
    const parts = trimmed.split(/\s+/);
    const cmd = parts[0];
    const arg1 = parts[1] || "";
    const out: string[] = [];

    if (cmd === "clear") {
      setLines([]);
      return;
    }

    if (cmd === "help") {
      out.push(
        "Built-in Linux Workstation commands:",
        "  fastfetch | neofetch        System & BOOKS OS live spec summary",
        "  uname -a | hostname         Kernel & workstation identity",
        "  pwd | ls [path] | cd [dir]  Navigate Linux workspace filesystem",
        "  cat <file> | touch <file>   Inspect /etc/fstab, desktop conf, or create file",
        "  mkdir <dir> | rm <path>     Create directory or remove virtual file",
        "  systemctl status [unit]     Inspect Garuda/BOOKS OS systemd services",
        "  pacman -Ss <query>          Search Arch/Garuda packages across ISO bundles",
        "  pacman -Q                   List active ISO package count",
        "  btrfs subvolume list /      Display @, @home, @snapshots, @var_cache layout",
        "  snapper list                Show live Recovery Manager snapshots",
        "  ufw status                  Inspect firewall rules (incl. KDE Connect & mDNS)",
        "  free -h | zramctl           Display RAM & ZRAM compression profile",
        "  podman ps                   Display rootless Distrobox / Podman status"
      );
    } else if (cmd === "uname") {
      out.push(
        `Linux ${profile.hostname} 6.12.4-zen1-1-zen #1 ZEN SMP PREEMPT_DYNAMIC x86_64 GNU/Linux (${garudaIsoConfig.baseKernel})`
      );
    } else if (cmd === "hostname") {
      out.push(profile.hostname);
    } else if (cmd === "pwd") {
      out.push(cwd);
    } else if (cmd === "fastfetch" || cmd === "neofetch") {
      out.push(
        `  ${profile.username}@${profile.hostname}`,
        "  -----------------------------",
        "  OS:       BOOKS OS Linux Gaming Edition 1.0 (Garuda/Arch)",
        `  Kernel:   ${garudaIsoConfig.baseKernel} (x86_64)`,
        `  Desktop:  Midnight Blue KDE Plasma · Mode: ${activeMode} · Workspace: W${activeWorkspace}`,
        `  Arbiter:  ${enginePolicy.gamingPercent}% Gaming / ${enginePolicy.miningPercent}% Compute (${enginePolicy.performanceProfile})`,
        `  Packages: ${allBundlePackages.filter((p) => p.selectedInIso).length} ISO packages · ${garudaIsoConfig.selectedBundles.length} bundles`,
        `  ZRAM:     ${profile.zramPercent}% RAM (zstd) · vm.swappiness=${profile.vmSwappiness} · max_map_count=${profile.vmMaxMapCount}`,
        `  Audio:    PipeWire 48kHz / ${profile.pipewireQuantum} quantum`,
        `  Target:   ${garudaIsoConfig.isoName}`
      );
    } else if (cmd === "ls") {
      const target = resolvePath(arg1 || cwd);
      const entry = vfs[target];
      if (!entry) {
        out.push(`ls: cannot access '${arg1}': No such file or directory`);
      } else if (entry.type === "file") {
        out.push(target);
      } else {
        const prefix = target === "/" ? "/" : `${target}/`;
        const children = Object.keys(vfs)
          .filter((k) => k.startsWith(prefix) && k !== target && !k.slice(prefix.length).includes("/"))
          .map((k) => {
            const name = k.slice(prefix.length);
            return vfs[k].type === "dir" ? `${name}/` : name;
          });
        if (target === "/home/booksuser" || target === "/home/booksuser/Documents") {
          for (const f of files.slice(0, 6)) {
            children.push(f.name);
          }
        }
        out.push(children.length > 0 ? children.join("  ") : "(empty directory)");
      }
    } else if (cmd === "cd") {
      const target = resolvePath(arg1 || "~");
      const entry = vfs[target];
      if (!entry || entry.type !== "dir") {
        out.push(`bash: cd: ${arg1}: No such directory`);
      } else {
        setCwd(target);
      }
    } else if (cmd === "mkdir") {
      if (!arg1) {
        out.push("mkdir: missing operand");
      } else {
        const target = resolvePath(arg1);
        setVfs((prev) => ({ ...prev, [target]: { type: "dir" } }));
        out.push(`Created directory ${target}`);
      }
    } else if (cmd === "touch") {
      if (!arg1) {
        out.push("touch: missing file operand");
      } else {
        const target = resolvePath(arg1);
        setVfs((prev) => ({
          ...prev,
          [target]: prev[target] ?? { type: "file", content: "" },
        }));
        out.push(`Updated ${target}`);
      }
    } else if (cmd === "rm") {
      if (!arg1) {
        out.push("rm: missing operand");
      } else {
        const target = resolvePath(arg1);
        if (!vfs[target] || target === "/" || target === "/home/booksuser") {
          out.push(`rm: cannot remove '${arg1}'`);
        } else {
          setVfs((prev) => {
            const next = { ...prev };
            delete next[target];
            return next;
          });
          out.push(`Removed ${target}`);
        }
      }
    } else if (cmd === "cat") {
      const target = resolvePath(arg1);
      if (target === "/etc/sysctl.d/99-booksos-linux.conf") {
        out.push(...sysctlConf.trimEnd().split("\n"));
      } else if (vfs[target]?.type === "file") {
        out.push(...(vfs[target].content || "(empty)").split("\n"));
      } else {
        const matchedFile = files.find((f) => f.name === arg1 || f.path === arg1);
        if (matchedFile) {
          out.push(matchedFile.previewText || `${matchedFile.name} (${matchedFile.sizeLabel}, ${matchedFile.category})`);
        } else {
          out.push(`cat: ${arg1}: No such file`);
        }
      }
    } else if (cmd === "systemctl") {
      const sub = parts[1];
      const unitFilter = parts[2];
      if (sub === "status" || sub === "list-units") {
        const list = unitFilter
          ? LINUX_SERVICE_CATALOG.filter((s) => s.unit.includes(unitFilter))
          : LINUX_SERVICE_CATALOG.slice(0, 10);
        if (list.length === 0) {
          out.push(`Unit ${unitFilter} not found in BOOKS OS service catalog.`);
        } else {
          for (const svc of list) {
            const modMatch = GARUDA_APP_REWIRING.find((m) => m.systemdUnit === svc.unit);
            const ov = modMatch ? moduleOverrides[modMatch.moduleId] : undefined;
            const enabled = ov ? ov.enabled : svc.defaultEnabled;
            out.push(`● ${svc.unit.padEnd(32, " ")} ${enabled ? "active (enabled)" : "standby"}  — ${svc.description}`);
          }
        }
      } else {
        out.push("Try: systemctl status [unit] or systemctl list-units");
      }
    } else if (cmd === "pacman") {
      const flag = parts[1];
      const term = (parts[2] || "").toLowerCase();
      if (flag === "-Ss") {
        const hits = allBundlePackages.filter((p) => !term || p.pkg.includes(term) || p.bundle.toLowerCase().includes(term));
        if (hits.length === 0) {
          out.push(`No package matches for '${term}'.`);
        } else {
          hits.slice(0, 18).forEach((h) => {
            out.push(`extra/${h.pkg} [${h.selectedInIso ? "in-iso" : "optional"}] (${h.bundle})`);
          });
        }
      } else if (flag === "-Q") {
        const active = allBundlePackages.filter((p) => p.selectedInIso);
        out.push(`${active.length} packages staged in ${garudaIsoConfig.isoName}:`);
        out.push(active.map((a) => a.pkg).join("  "));
      } else {
        out.push("Simulated Pacman query: use `pacman -Ss <keyword>` or `pacman -Q`.");
      }
    } else if (cmd === "btrfs") {
      out.push(
        "ID 256 gen 1042 top level 5 path @",
        "ID 257 gen 1042 top level 5 path @home",
        "ID 258 gen 1042 top level 5 path @snapshots",
        "ID 259 gen 1042 top level 5 path @var_cache"
      );
    } else if (cmd === "snapper") {
      out.push("  # | Type   | Pre # | Date                     | Description");
      out.push("----+--------+-------+--------------------------+----------------------------------------");
      snapshots.slice(0, 8).forEach((s, idx) => {
        out.push(
          ` ${String(100 + idx).padStart(2)} | single |       | ${s.createdAt.slice(0, 19).padEnd(24)} | ${s.label}`
        );
      });
    } else if (cmd === "ufw") {
      if (!profile.enableFirewall) {
        out.push("Status: inactive (disabled in Linux Workstation tuner)");
      } else {
        out.push(
          "Status: active (Logging: on)",
          "Default: deny (incoming), allow (outgoing)",
          "1714:1764/tcp              ALLOW IN    Anywhere  # KDE Connect",
          "1714:1764/udp              ALLOW IN    Anywhere  # KDE Connect",
          "5353/udp                   ALLOW IN    Anywhere  # Avahi mDNS",
          ...(profile.enableSshHardened ? ["22/tcp                     LIMIT IN    Anywhere  # OpenSSH"] : [])
        );
      }
    } else if (cmd === "free" || cmd === "zramctl") {
      out.push(
        "NAME       ALGORITHM DISKSIZE   PRIO MOUNTPOINT",
        `/dev/zram0 zstd      ${profile.zramPercent}% RAM    100 [SWAP]`,
        `sysctl vm.swappiness=${profile.vmSwappiness} · vm.max_map_count=${profile.vmMaxMapCount}`
      );
    } else if (cmd === "podman" || cmd === "distrobox") {
      out.push(
        profile.enablePodmanDistrobox
          ? "Rootless Podman socket active; ready for `distrobox create --name ubuntu-dev --image ubuntu:24.04`."
          : "Podman/Distrobox setup toggled off in Kernel & ZRAM Tuner."
      );
    } else {
      out.push(`Command '${cmd}' not built into web terminal. Type 'help' or download setup-full-linux-workstation.sh for native Arch/Garuda.`);
    }

    setLines((prev) => [...prev, promptLine, ...out].slice(-160));
    window.setTimeout(() => {
      terminalEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 30);
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      pushNotification("Copied to Clipboard", label);
    } catch {
      // Ignore clipboard errors
    }
  };

  const downloadText = (filename: string, content: string) => {
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const updateProfile = (patch: Partial<LinuxWorkstationProfile>) => {
    setProfile((prev) => normalizeLinuxWorkstationProfile({ ...prev, ...patch }));
  };

  const toggleStagedPkg = (pkg: string) => {
    setStagedPkgs((prev) =>
      prev.includes(pkg) ? prev.filter((p) => p !== pkg) : [...prev, pkg]
    );
  };

  const filteredPackages = allBundlePackages.filter(
    (entry) =>
      !pkgQuery.trim() ||
      entry.pkg.toLowerCase().includes(pkgQuery.trim().toLowerCase()) ||
      entry.bundle.toLowerCase().includes(pkgQuery.trim().toLowerCase())
  );

  return (
    <div className="p-5 md:p-6 space-y-5 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-400/15 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Terminal className="w-5 h-5 text-cyan-400 shrink-0" />
            <h3 className="text-xl font-bold text-white">BOOKS OS — Full Linux Workstation</h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Interactive Konsole terminal, systemd units, Arch/Garuda packages, Btrfs/ZRAM/sysctl tuning, and Podman/Distrobox workflows.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/downloads/booksos-linux-workstation-kit.tar?hostname=${encodeURIComponent(profile.hostname)}&username=${encodeURIComponent(profile.username)}&swappiness=${profile.vmSwappiness}&quantum=${profile.pipewireQuantum}&iso=${encodeURIComponent(garudaIsoConfig.isoName)}`}
            download="booksos-linux-workstation-kit.tar"
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Linux Kit (.tar)</span>
          </a>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-700/50">
            {(
              [
                { id: "terminal", label: "Konsole Shell" },
                { id: "services", label: "systemd Services" },
                { id: "packages", label: "Pacman & Bundles" },
                { id: "tuning", label: "Btrfs, ZRAM & sysctl" },
                { id: "containers", label: "Containers & SSH" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                  tab === t.id ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tab 1: Konsole Shell */}
      {tab === "terminal" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              "fastfetch",
              "uname -a",
              "systemctl status",
              "pacman -Q",
              "btrfs subvolume list /",
              "snapper list",
              "ufw status",
              "zramctl",
              "cat /etc/sysctl.d/99-booksos-linux.conf",
              "help",
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => runShellCommand(q)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700/70 hover:border-cyan-400/50 text-[11px] font-mono text-cyan-300 whitespace-nowrap shrink-0"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-slate-950/90 border border-slate-800 overflow-hidden">
            <div className="px-4 py-2 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>{profile.username}@{profile.hostname} — Konsole ({cwd})</span>
              <button
                type="button"
                onClick={() => setLines([])}
                className="text-slate-400 hover:text-white whitespace-nowrap shrink-0"
              >
                Clear
              </button>
            </div>
            <div className="p-4 font-mono text-xs text-slate-200 space-y-1 max-h-[380px] overflow-y-auto">
              {lines.map((line, i) => (
                <div
                  key={i}
                  className={
                    line.startsWith(`${profile.username}@`)
                      ? "text-cyan-300 font-semibold pt-1"
                      : "text-slate-300 whitespace-pre-wrap"
                  }
                >
                  {line}
                </div>
              ))}
              <div ref={terminalEndRef} />
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const current = shellInput;
                setShellInput("");
                runShellCommand(current);
              }}
              className="px-4 py-2.5 bg-slate-900/70 border-t border-slate-800 flex items-center gap-2 font-mono text-xs"
            >
              <span className="text-emerald-400 shrink-0">
                {profile.username}@{profile.hostname}:{cwd === "/home/booksuser" ? "~" : cwd}$
              </span>
              <input
                type="text"
                value={shellInput}
                onChange={(e) => setShellInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp" && history.length > 0) {
                    e.preventDefault();
                    const nextIdx = Math.min(historyIdx + 1, history.length - 1);
                    setHistoryIdx(nextIdx);
                    setShellInput(history[nextIdx]);
                  } else if (e.key === "ArrowDown") {
                    e.preventDefault();
                    if (historyIdx <= 0) {
                      setHistoryIdx(-1);
                      setShellInput("");
                    } else {
                      const nextIdx = historyIdx - 1;
                      setHistoryIdx(nextIdx);
                      setShellInput(history[nextIdx]);
                    }
                  }
                }}
                placeholder="Type a Linux command (fastfetch, pacman -Ss steam, snapper list, cat /etc/fstab)..."
                className="flex-1 bg-transparent text-white placeholder:text-slate-500 focus:outline-none"
              />
            </form>
          </div>
        </div>
      )}

      {/* Tab 2: systemd Services */}
      {tab === "services" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-700/50">
              {(["All", "Core", "Gaming & Audio", "Desktop & Comfort", "Containers & SSH", "Hypervisors"] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setServiceCat(cat)}
                  className={`px-2.5 py-1 rounded-lg text-xs whitespace-nowrap shrink-0 ${
                    serviceCat === cat ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => openModule("installer")}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-cyan-300 whitespace-nowrap shrink-0"
            >
              Edit Unit Overrides in ISO Studio
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {LINUX_SERVICE_CATALOG.filter((s) => serviceCat === "All" || s.category === serviceCat).map((svc) => {
              const modMatch = GARUDA_APP_REWIRING.find((m) => m.systemdUnit === svc.unit);
              const ov = modMatch ? moduleOverrides[modMatch.moduleId] : undefined;
              const enabled = ov ? ov.enabled : svc.defaultEnabled;

              return (
                <div
                  key={svc.unit}
                  className="p-4 rounded-xl bg-slate-900/65 border border-slate-700/45 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                        {svc.category}
                      </div>
                      <div className="text-sm font-mono font-bold text-white">{svc.unit}</div>
                    </div>
                    <span
                      className={`text-[11px] font-mono shrink-0 ${
                        enabled ? "text-emerald-400" : "text-amber-300"
                      }`}
                    >
                      {enabled ? "Enabled in ISO" : "On-Demand / Auto"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">{svc.description}</p>
                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-slate-400 truncate">sudo systemctl enable --now {svc.unit}</span>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(`sudo systemctl enable --now ${svc.unit}`, svc.unit)
                      }
                      className="inline-flex items-center gap-1 text-cyan-300 hover:underline whitespace-nowrap shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 3: Pacman & Bundles */}
      {tab === "packages" && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-700/50 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={pkgQuery}
                onChange={(e) => setPkgQuery(e.target.value)}
                placeholder="Search Arch/Garuda packages (e.g. podman, zram, kdeconnect, vulkan, retroarch)..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder:text-slate-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  void handleCopy(
                    `sudo pacman -Syu --needed ${stagedPkgs.join(" ")}`,
                    `${stagedPkgs.length} staged packages`
                  )
                }
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-cyan-300 whitespace-nowrap shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy `pacman` ({stagedPkgs.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadText("install-linux-packages.sh", buildLinuxPackagesInstallScript(stagedPkgs));
                  pushNotification("Package Script Exported", `Saved install-linux-packages.sh (${stagedPkgs.length} packages).`);
                }}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Installer (.sh)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {filteredPackages.map((item) => {
              const checked = stagedPkgs.includes(item.pkg);
              return (
                <label
                  key={item.pkg}
                  className={`p-3 rounded-xl border cursor-pointer flex items-start gap-2.5 transition-colors ${
                    checked
                      ? "bg-blue-600/15 border-blue-400/45"
                      : "bg-slate-900/60 border-slate-700/45 hover:border-slate-600"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleStagedPkg(item.pkg)}
                    className="mt-0.5 accent-blue-500 w-4 h-4 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-white truncate">{item.pkg}</span>
                      <span className={`text-[10px] font-mono shrink-0 ${item.selectedInIso ? "text-emerald-400" : "text-slate-400"}`}>
                        {item.selectedInIso ? "In ISO" : "Optional"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">{item.bundle}</div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 4: Btrfs, ZRAM & sysctl */}
      {tab === "tuning" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 p-4 rounded-2xl bg-slate-900/65 border border-slate-700/50 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Sliders className="w-4 h-4 text-cyan-400" />
              <span>Kernel, ZRAM & Audio Tunables</span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Hostname</label>
                <input
                  type="text"
                  value={profile.hostname}
                  onChange={(e) => updateProfile({ hostname: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Username</label>
                <input
                  type="text"
                  value={profile.username}
                  onChange={(e) => updateProfile({ username: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-white"
                />
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>ZRAM Swap Cap (% of RAM)</span>
                  <span className="font-mono text-cyan-300">{profile.zramPercent}% (zstd)</span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={100}
                  step={25}
                  value={profile.zramPercent}
                  onChange={(e) => updateProfile({ zramPercent: Number(e.target.value) })}
                  className="w-full accent-blue-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>vm.swappiness</span>
                  <span className="font-mono text-cyan-300">{profile.vmSwappiness}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={60}
                  value={profile.vmSwappiness}
                  onChange={(e) => updateProfile({ vmSwappiness: Number(e.target.value) })}
                  className="w-full accent-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">vm.max_map_count (Steam/Proton)</label>
                  <input
                    type="number"
                    value={profile.vmMaxMapCount}
                    onChange={(e) => updateProfile({ vmMaxMapCount: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">PipeWire Audio Quantum</label>
                  <select
                    value={profile.pipewireQuantum}
                    onChange={(e) => updateProfile({ pipewireQuantum: Number(e.target.value) as 256 | 512 | 1024 })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-white"
                  >
                    <option value={256}>256 (Ultra-Low Latency)</option>
                    <option value={512}>512 (Balanced Gaming)</option>
                    <option value={1024}>1024 (Power Saver)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                  <input
                    type="checkbox"
                    checked={profile.enablePodmanDistrobox}
                    onChange={(e) => updateProfile({ enablePodmanDistrobox: e.target.checked })}
                    className="accent-blue-500 w-4 h-4"
                  />
                  <span>Configure Rootless Podman & Distrobox subuid/subgid</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                  <input
                    type="checkbox"
                    checked={profile.enableFirewall}
                    onChange={(e) => updateProfile({ enableFirewall: e.target.checked })}
                    className="accent-blue-500 w-4 h-4"
                  />
                  <span>Enable UFW Firewall (allow KDE Connect & mDNS)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                  <input
                    type="checkbox"
                    checked={profile.enableSshHardened}
                    onChange={(e) => updateProfile({ enableSshHardened: e.target.checked })}
                    className="accent-blue-500 w-4 h-4"
                  />
                  <span>Enable Rate-Limited OpenSSH Daemon (`sshd.service`)</span>
                </label>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 p-4 rounded-2xl bg-slate-900/65 border border-slate-700/50 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <HardDrive className="w-4 h-4 text-emerald-400" />
                <span>Generated `99-booksos-linux.conf` & Setup Script</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`/api/downloads/99-booksos-linux.conf?hostname=${encodeURIComponent(profile.hostname)}&username=${encodeURIComponent(profile.username)}&swappiness=${profile.vmSwappiness}`}
                  download="99-booksos-linux.conf"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-cyan-300 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3 h-3" />
                  <span>99-booksos-linux.conf</span>
                </a>
                <a
                  href={`/api/downloads/setup-full-linux-workstation.sh?hostname=${encodeURIComponent(profile.hostname)}&username=${encodeURIComponent(profile.username)}&swappiness=${profile.vmSwappiness}&quantum=${profile.pipewireQuantum}`}
                  download="setup-full-linux-workstation.sh"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] font-semibold text-white whitespace-nowrap shrink-0"
                >
                  <Download className="w-3 h-3" />
                  <span>setup-full-linux-workstation.sh</span>
                </a>
              </div>
            </div>

            <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-300 whitespace-pre-wrap max-h-52 overflow-y-auto">
              {sysctlConf}
            </pre>

            <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-cyan-200 whitespace-pre-wrap max-h-52 overflow-y-auto">
              {workstationScript}
            </pre>
          </div>
        </div>
      )}

      {/* Tab 5: Containers & SSH */}
      {tab === "containers" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            {
              title: "Distrobox: Ubuntu 24.04 Workspace Container",
              icon: <Box className="w-4 h-4 text-cyan-400" />,
              note: "Run Ubuntu/Debian tools with full home directory & GPU passthrough inside Garuda Linux without VM overhead.",
              cmd: "distrobox create --name ubuntu-dev --image ubuntu:24.04 && distrobox enter ubuntu-dev",
            },
            {
              title: "Distrobox: AOSP / Android Build Sandbox",
              icon: <Cpu className="w-4 h-4 text-emerald-400" />,
              note: "Isolated container for syncing & compiling BooksOS-Firmware/ without cluttering host Arch libraries.",
              cmd: "distrobox create --name aosp-builder --image ubuntu:22.04 --additional-packages 'git repo python3 openjdk-17-jdk'",
            },
            {
              title: "OpenSSH Ed25519 Key Setup",
              icon: <Shield className="w-4 h-4 text-blue-400" />,
              note: "Generate hardware-friendly Ed25519 keys for GitHub, remote Linux hosts, and VMware bridge tunneling.",
              cmd: `ssh-keygen -t ed25519 -C "${profile.username}@${profile.hostname}" && ssh-copy-id user@remote-host`,
            },
            {
              title: "WireGuard Mesh Tunnel Check",
              icon: <Server className="w-4 h-4 text-violet-400" />,
              note: "Pair desktop Garuda workstation and phone PWA/VMware bridge securely over encrypted WireGuard.",
              cmd: "sudo wg-quick up wg0 && sudo wg show",
            },
          ].map((recipe) => (
            <div
              key={recipe.title}
              className="p-4 rounded-xl bg-slate-900/65 border border-slate-700/45 space-y-2.5 flex flex-col justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  {recipe.icon}
                  <span>{recipe.title}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{recipe.note}</p>
              </div>
              <div className="space-y-2">
                <pre className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono text-cyan-200 whitespace-pre-wrap break-all">
                  {recipe.cmd}
                </pre>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleCopy(recipe.cmd, recipe.title)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-cyan-300 whitespace-nowrap shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy Command</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
