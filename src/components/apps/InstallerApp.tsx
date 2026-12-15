import React, { useEffect, useState } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, HardDriveDownload, RotateCcw } from "lucide-react";
import { CONSOLE_HERO_URL } from "../../data/seedData";

const STEPS = [
  "Welcome",
  "Language",
  "Keyboard",
  "Destination",
  "Partitioning",
  "Filesystem",
  "Account",
  "Installing",
  "Complete",
  "Restart",
] as const;

export function InstallerApp() {
  const [stepIndex, setStepIndex] = useState(0);
  const [language, setLanguage] = useState("English (US)");
  const [keyboard, setKeyboard] = useState("US International");
  const [targetDisk, setTargetDisk] = useState("/dev/nvme0n1 — 1 TB NVMe PCIe 4.0");
  const [partMode, setPartMode] = useState<"auto_btrfs" | "manual">("auto_btrfs");
  const [subvolumes, setSubvolumes] = useState(true);
  const [username, setUsername] = useState("booksuser");
  const [hostname, setHostname] = useState("booksos-station");
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (stepIndex !== 7) return;
    setProgress(0);
    const id = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          window.clearInterval(id);
          setStepIndex(8);
          return 100;
        }
        return prev + 10;
      });
    }, 350);
    return () => window.clearInterval(id);
  }, [stepIndex]);

  return (
    <div className="p-5 md:p-6 max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-400/15 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white">BOOKS OS Graphical Installer (Prototype)</h3>
          <p className="text-xs text-slate-400 mt-1">
            Step {stepIndex + 1} of {STEPS.length}: {STEPS[stepIndex]} · UEFI + Btrfs Pipeline Simulation
          </p>
        </div>
        <span className="text-xs font-mono text-cyan-300">
          Target: x86_64 UEFI
        </span>
      </div>

      {/* Stepper Bar */}
      <div className="grid grid-cols-5 md:grid-cols-10 gap-1">
        {STEPS.map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => i !== 7 && setStepIndex(i)}
            className={`py-1.5 px-1 rounded text-[10px] font-medium truncate transition-colors ${
              i === stepIndex
                ? "bg-blue-600 text-white"
                : i < stepIndex
                ? "bg-emerald-500/20 text-emerald-300"
                : "bg-slate-900/70 text-slate-500"
            }`}
          >
            {i + 1}. {label}
          </button>
        ))}
      </div>

      {/* Step Body */}
      <div className="p-6 rounded-2xl bg-slate-900/65 border border-slate-700/45 min-h-[300px] flex flex-col justify-between">
        {stepIndex === 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="space-y-3">
              <h4 className="text-lg font-bold text-white">Welcome to BOOKS OS 1.0</h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                This prototype walks through the planned UEFI graphical installer for BOOKS OS Linux Gaming Edition. Real disk flashing requires booting the dedicated Linux ISO pipeline.
              </p>
              <div className="text-xs text-slate-400 space-y-1">
                <div>Base: Garuda / Arch Linux</div>
                <div>Filesystem: Btrfs with Snapper snapshots</div>
                <div>Desktop: Midnight Blue Hybrid KDE Plasma</div>
              </div>
            </div>
            <div className="rounded-xl overflow-hidden border border-slate-700/50 bg-slate-950 aspect-video">
              <img
                src={CONSOLE_HERO_URL}
                alt="BOOKS OS workstation hardware architecture"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        )}

        {stepIndex === 1 && (
          <div className="space-y-3">
            <h4 className="text-base font-bold text-white">Select System Language</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {["English (US)", "English (UK)", "Spanish", "German", "Japanese", "French"].map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`p-3 rounded-xl text-xs font-medium border text-left ${
                    language === lang
                      ? "bg-blue-600/25 border-blue-400 text-white"
                      : "bg-slate-950/60 border-slate-700/60 text-slate-300"
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>
        )}

        {stepIndex === 2 && (
          <div className="space-y-3">
            <h4 className="text-base font-bold text-white">Keyboard Layout</h4>
            <div className="grid grid-cols-2 gap-2.5">
              {["US International", "UK QWERTY", "Dvorak", "Colemak"].map((kb) => (
                <button
                  key={kb}
                  type="button"
                  onClick={() => setKeyboard(kb)}
                  className={`p-3 rounded-xl text-xs font-medium border text-left ${
                    keyboard === kb
                      ? "bg-blue-600/25 border-blue-400 text-white"
                      : "bg-slate-950/60 border-slate-700/60 text-slate-300"
                  }`}
                >
                  {kb}
                </button>
              ))}
            </div>
          </div>
        )}

        {stepIndex === 3 && (
          <div className="space-y-3">
            <h4 className="text-base font-bold text-white">Installation Destination (Simulated)</h4>
            <div className="space-y-2">
              {[
                "/dev/nvme0n1 — 1 TB NVMe PCIe 4.0",
                "/dev/sda — 512 GB SATA SSD",
                "/dev/sdb — 128 GB USB-C External Drive",
              ].map((disk) => (
                <button
                  key={disk}
                  type="button"
                  onClick={() => setTargetDisk(disk)}
                  className={`w-full p-3.5 rounded-xl text-xs font-mono border text-left ${
                    targetDisk === disk
                      ? "bg-blue-600/25 border-blue-400 text-white"
                      : "bg-slate-950/60 border-slate-700/60 text-slate-300"
                  }`}
                >
                  {disk}
                </button>
              ))}
            </div>
          </div>
        )}

        {stepIndex === 4 && (
          <div className="space-y-3">
            <h4 className="text-base font-bold text-white">Disk Partitioning</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPartMode("auto_btrfs")}
                className={`p-4 rounded-xl border text-left ${
                  partMode === "auto_btrfs"
                    ? "bg-blue-600/20 border-blue-400 text-white"
                    : "bg-slate-950/60 border-slate-700/60 text-slate-300"
                }`}
              >
                <div className="text-sm font-semibold">Guided UEFI + Btrfs</div>
                <p className="text-xs text-slate-400 mt-1">
                  Creates 512 MB FAT32 EFI System Partition + encrypted or standard Btrfs root.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setPartMode("manual")}
                className={`p-4 rounded-xl border text-left ${
                  partMode === "manual"
                    ? "bg-blue-600/20 border-blue-400 text-white"
                    : "bg-slate-950/60 border-slate-700/60 text-slate-300"
                }`}
              >
                <div className="text-sm font-semibold">Manual Partition Table</div>
                <p className="text-xs text-slate-400 mt-1">
                  Configure custom mount points and dual-boot EFI preservation.
                </p>
              </button>
            </div>
          </div>
        )}

        {stepIndex === 5 && (
          <div className="space-y-3">
            <h4 className="text-base font-bold text-white">Btrfs Filesystem Configuration</h4>
            <label className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-950/60 border border-slate-700/60 cursor-pointer">
              <input
                type="checkbox"
                checked={subvolumes}
                onChange={(e) => setSubvolumes(e.target.checked)}
                className="accent-blue-500 w-4 h-4"
              />
              <div className="text-xs">
                <div className="font-semibold text-white">Enable Snapper Subvolumes (@, @home, @snapshots)</div>
                <div className="text-slate-400">Mounts with compress=zstd:1 and GRUB snapshot boot entries</div>
              </div>
            </label>
          </div>
        )}

        {stepIndex === 6 && (
          <div className="space-y-4 max-w-md">
            <h4 className="text-base font-bold text-white">Create Operator Account</h4>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Hostname</label>
                <input
                  type="text"
                  value={hostname}
                  onChange={(e) => setHostname(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
          </div>
        )}

        {stepIndex === 7 && (
          <div className="space-y-4 my-auto">
            <div className="flex items-center justify-between text-sm font-semibold text-white">
              <span className="flex items-center gap-2">
                <HardDriveDownload className="w-4 h-4 text-cyan-400" />
                Installing BOOKS OS (Simulated Preview)...
              </span>
              <span className="font-mono tabular-nums">{progress}%</span>
            </div>
            <div className="h-3 w-full rounded-full bg-slate-950 overflow-hidden border border-slate-700/60">
              <div
                style={{ width: `${progress}%` }}
                className="h-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all"
              />
            </div>
            <p className="text-xs font-mono text-slate-400">
              {progress < 35
                ? `Creating Btrfs subvolumes on ${targetDisk}...`
                : progress < 70
                ? "Deploying Midnight Blue KDE Plasma & BOOKS Engine..."
                : "Installing UEFI bootloader & Snapper hooks..."}
            </p>
          </div>
        )}

        {stepIndex === 8 && (
          <div className="space-y-3 my-auto text-center">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <h4 className="text-lg font-bold text-white">Installation Simulation Complete</h4>
            <p className="text-xs text-slate-300 max-w-md mx-auto">
              Configuration summary: {language} · {keyboard} · {targetDisk} · User @{username} ({hostname})
            </p>
          </div>
        )}

        {stepIndex === 9 && (
          <div className="space-y-4 my-auto text-center">
            <RotateCcw className="w-9 h-9 text-blue-400 mx-auto" />
            <h4 className="text-lg font-bold text-white">Ready to Restart</h4>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              In a live UEFI ISO session, removing the USB-C installation media and rebooting boots directly into BOOKS OS.
            </p>
            <button
              type="button"
              onClick={() => setStepIndex(0)}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
            >
              Restart Installer Walkthrough
            </button>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between pt-6 mt-6 border-t border-slate-700/40">
          <button
            type="button"
            disabled={stepIndex === 0 || stepIndex === 7}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-medium text-slate-200"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          {stepIndex < 7 && (
            <button
              type="button"
              onClick={() => setStepIndex((i) => i + 1)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
            >
              <span>{stepIndex === 6 ? "Begin Install" : "Continue"}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
          {stepIndex === 8 && (
            <button
              type="button"
              onClick={() => setStepIndex(9)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
            >
              <span>Finish</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
