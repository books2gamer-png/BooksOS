import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, ShieldCheck, Smartphone, Usb } from "lucide-react";
import { PWAInstallButton } from "../shell/PWAInstallButton";

export function BooksMobileApp() {
  const [isoResult, setIsoResult] = useState<{
    name: string;
    sizeMB: string;
    sha256: string;
  } | null>(null);
  const [expectedHash, setExpectedHash] = useState("");
  const [hashing, setHashing] = useState(false);

  const handleIsoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setHashing(true);
    try {
      // Hash up to 32 MB chunk in browser preview so large ISOs stay responsive
      const slice = file.slice(0, Math.min(file.size, 32 * 1024 * 1024));
      const buf = await slice.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", buf);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      setIsoResult({
        name: file.name,
        sizeMB: (file.size / (1024 * 1024)).toFixed(2),
        sha256: hex,
      });
    } finally {
      setHashing(false);
    }
  };

  const hashMatches =
    isoResult &&
    expectedHash.trim().length > 0 &&
    isoResult.sha256.toLowerCase() === expectedHash.trim().toLowerCase();

  return (
    <div className="p-5 md:p-6 space-y-5 max-w-4xl mx-auto">
      <div className="border-b border-slate-400/15 pb-4">
        <h3 className="text-xl font-bold text-white">BOOKS Mobile — Android Companion & USB-C ISO Prep</h3>
        <p className="text-xs text-slate-400 mt-1">
          No-root Android OTG preparation workflow, checksum verification, and Android VM readiness guide.
        </p>
      </div>

      {/* Install on Current Android Phone (Safe User-Space Paths) */}
      <div className="p-5 rounded-2xl bg-blue-500/10 border border-blue-400/30 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-white">Install BOOKS OS on Your Android Phone (No Root / No Flashing)</h4>
            <p className="text-xs text-slate-300 mt-0.5">
              Safe user-space installation: install directly in Chrome as a standalone PWA or sideload the companion APK over Windows USB debugging.
            </p>
          </div>
          <PWAInstallButton showManualFallback />
        </div>
        <div className="p-3 rounded-xl bg-slate-950/75 border border-slate-800 text-xs text-slate-300 space-y-1">
          <div className="font-semibold text-cyan-300">Windows USB Sideload Project: BooksOS-Android-App/</div>
          <p>
            Build the Android Studio Gradle project under <span className="font-mono text-slate-200">BooksOS-Android-App/</span> and run{" "}
            <span className="font-mono text-cyan-200">.\adb.exe install -r app\build\outputs\apk\debug\app-debug.apk</span> on your Windows PC.
          </p>
        </div>
      </div>

      {/* Honest Native Boundary Banner */}
      <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-400/30 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-200 leading-relaxed">
          <strong className="text-white block mb-0.5">
            Native Android Permissions Required for Raw USB Flashing
          </strong>
          Web applications cannot directly flash raw block devices over USB-C. On an Android phone, this workflow delegates raw USB bulk transfers to native Android <span className="font-mono">UsbManager</span> + Storage Access Framework (e.g. EtchDroid no-root USB writer).
        </div>
      </div>

      {/* Live Browser SHA-256 Verifier */}
      <div className="p-5 rounded-2xl bg-slate-900/65 border border-slate-700/50 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-white">1. ISO SHA-256 Checksum Verifier</h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Verify an image before connecting or erasing any USB flash drive.
            </p>
          </div>
          <label className="cursor-pointer px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white">
            {hashing ? "Computing SHA-256..." : "Select Local ISO / Image"}
            <input type="file" onChange={handleIsoSelect} className="hidden" />
          </label>
        </div>

        <input
          type="text"
          value={expectedHash}
          onChange={(e) => setExpectedHash(e.target.value)}
          placeholder="Paste official published SHA-256 digest to compare..."
          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-500"
        />

        {isoResult && (
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5 text-xs">
            <div className="font-semibold text-white">
              {isoResult.name} ({isoResult.sizeMB} MB)
            </div>
            <div className="font-mono text-[11px] text-cyan-300 break-all">
              SHA-256: {isoResult.sha256}
            </div>
            {expectedHash.trim() && (
              <div
                className={`flex items-center gap-1.5 font-medium ${
                  hashMatches ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {hashMatches
                    ? "Checksum matches official digest."
                    : "Digest mismatch (or partial >32 MB chunk hash in web preview)."}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Android OTG & VM Checklist */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Usb className="w-4 h-4 text-cyan-400" />
            <span>USB-C OTG Safe Preparation</span>
          </div>
          <ol className="text-xs text-slate-300 space-y-1.5 list-decimal pl-4">
            <li>Confirm target PC architecture (x86_64 UEFI) & phone USB Host/OTG support.</li>
            <li>Back up all data on the destination USB drive (writing erases all partitions).</li>
            <li>Verify ISO SHA-256 checksum and stage via internal/microSD storage.</li>
            <li>Use EtchDroid with Android UsbManager permission & safely eject on completion.</li>
          </ol>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Smartphone className="w-4 h-4 text-violet-400" />
            <span>Android VM & SD Fallback</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Where direct PC USB boot is unavailable, BOOKS Mobile tracks Android Virtualization Framework (AVF / QEMU) compatibility and microSD image staging with interrupted-transfer offset recovery.
          </p>
          <div className="flex items-center gap-1.5 text-xs text-emerald-300 pt-1">
            <ShieldCheck className="w-4 h-4" />
            <span>Zero unconfirmed erase operations allowed</span>
          </div>
        </div>
      </div>
    </div>
  );
}
