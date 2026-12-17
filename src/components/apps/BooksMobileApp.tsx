import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { AlertTriangle, CheckCircle2, Copy, ExternalLink, QrCode, RefreshCw, ShieldCheck, Smartphone, Terminal, Usb } from "lucide-react";
import { PWAInstallButton } from "../shell/PWAInstallButton";
import { useBooksOS } from "../../context/BooksOSContext";
import { usePWAUpdate } from "../../hooks/usePWAInstall";
import { PUBLISHED_APP_URL as SHARED_APP_URL } from "../../utils/ecosystemControl";
import type { InterfaceMode, ModuleId } from "../../types/booksos";

const HANDOFF_TARGETS: Array<{
  id: string;
  label: string;
  moduleId: ModuleId;
  mode?: InterfaceMode;
}> = [
  { id: "hub", label: "Desktop Hub", moduleId: "hub", mode: "desktop" },
  { id: "library", label: "Reading Library", moduleId: "library", mode: "reading" },
  { id: "gaming", label: "Gaming Center", moduleId: "gaming", mode: "gaming" },
  { id: "recovery", label: "Recovery Snapshots", moduleId: "recovery", mode: "desktop" },
];

export function BooksMobileApp() {
  const {
    garudaIsoConfig,
    cloudSynced,
    lastSnapshotSyncAt,
    user,
    signIn,
    openModule,
    pushNotification,
    buildHandoffDeepLink,
    isOnline,
  } = useBooksOS();
  const { updateAvailable, checkingUpdate, checkForUpdates, applyUpdate } = usePWAUpdate();
  const [isoResult, setIsoResult] = useState<{
    name: string;
    sizeMB: string;
    sha256: string;
  } | null>(null);
  const [expectedHash, setExpectedHash] = useState("");
  const [hashing, setHashing] = useState(false);

  const defaultOrigin = typeof window !== "undefined" ? window.location.origin : SHARED_APP_URL;
  const [hostChoice, setHostChoice] = useState<"current" | "shared">("current");
  const [targetId, setTargetId] = useState<string>("hub");
  const [pairingUrl, setPairingUrl] = useState(() => buildHandoffDeepLink("hub", "desktop"));
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  const applyHandoffPreset = (nextHost: "current" | "shared", nextTargetId: string) => {
    setHostChoice(nextHost);
    setTargetId(nextTargetId);
    const target = HANDOFF_TARGETS.find((t) => t.id === nextTargetId) ?? HANDOFF_TARGETS[0];
    const generated = buildHandoffDeepLink(target.moduleId, target.mode);
    if (nextHost === "shared") {
      try {
        const u = new URL(generated);
        setPairingUrl(`${SHARED_APP_URL}${u.search}`);
      } catch {
        setPairingUrl(SHARED_APP_URL);
      }
    } else {
      setPairingUrl(generated);
    }
  };

  useEffect(() => {
    let active = true;
    const target = pairingUrl.trim() || defaultOrigin;
    QRCode.toDataURL(target, {
      width: 176,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [defaultOrigin, pairingUrl]);

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      pushNotification(`${label} Copied`, text);
    } catch {
      // Ignore clipboard permission errors
    }
  };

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

  const adbSteps = [
    {
      step: "1. Verify USB Debugging Bridge",
      cmd: "adb devices",
      note: "Confirm your Android device lists as `device` (not `unauthorized`).",
    },
    {
      step: "2. Forward Local Host Port (Optional Dev)",
      cmd: "adb reverse tcp:3000 tcp:3000",
      note: "Allows the phone USB-C bridge to reach a local dev server cleanly.",
    },
    {
      step: "3. Sideload Signed Companion APK",
      cmd: ".\\adb.exe install -r app\\build\\outputs\\apk\\debug\\app-debug.apk",
      note: "Verify APK SHA-256 before installing from `BooksOS-Android-App/`.",
    },
    {
      step: "4. Launch Deep-Link Handoff on Phone",
      cmd: `adb shell am start -a android.intent.action.VIEW -d "${pairingUrl.trim() || defaultOrigin}"`,
      note: "Opens the selected BooksOS module and mode directly on your handset.",
    },
  ];

  return (
    <div className="p-5 md:p-6 space-y-5 max-w-4xl mx-auto">
      <div className="border-b border-slate-400/15 pb-4">
        <h3 className="text-xl font-bold text-white">BOOKS Mobile — Android Companion & USB-C ISO Prep</h3>
        <p className="text-xs text-slate-400 mt-1">
          No-root Android OTG preparation workflow, deep-link QR pairing, ADB wizard, and Chrome PWA guidance.
        </p>
      </div>

      {/* Install on Current Android Phone (Safe User-Space Paths) */}
      <div className="p-5 rounded-2xl bg-blue-500/10 border border-blue-400/30 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-white">Install BOOKS OS on Your Android Phone (No Root / No Flashing)</h4>
            <p className="text-xs text-slate-300 mt-0.5">
              Safe user-space installation for Android phones: install directly in Chrome as a standalone PWA or sideload the companion APK over USB debugging.
            </p>
          </div>
          <PWAInstallButton showManualFallback />
        </div>

        {/* Scannable QR Pairing for Phone */}
        <div className="p-4 rounded-xl bg-slate-950/75 border border-slate-800 flex flex-col sm:flex-row items-center gap-4">
          <div className="shrink-0 flex items-center justify-center w-36 h-36 rounded-xl bg-white p-1.5">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="QR code to open BOOKS OS on your phone"
                className="w-full h-full object-contain"
              />
            ) : (
              <QrCode className="w-10 h-10 text-slate-900" />
            )}
          </div>
          <div className="flex-1 min-w-0 space-y-2.5 w-full">
            <div>
              <div className="text-xs font-bold text-white">Cross-Device Deep-Link Handoff</div>
              <p className="text-xs text-slate-400 mt-0.5">
                Pick a target workspace module and scan with your phone camera to resume seamlessly with cloud sync.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {HANDOFF_TARGETS.map((target) => (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => applyHandoffPreset(hostChoice, target.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                    targetId === target.id
                      ? "bg-cyan-600 text-white"
                      : "bg-slate-900 text-slate-300 hover:text-white border border-slate-700/60"
                  }`}
                >
                  {target.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => applyHandoffPreset("current", targetId)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  hostChoice === "current"
                    ? "bg-blue-600 text-white"
                    : "bg-slate-800 text-slate-300 hover:text-white"
                }`}
              >
                Current URL
              </button>
              <button
                type="button"
                onClick={() => applyHandoffPreset("shared", targetId)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  hostChoice === "shared"
                    ? "bg-blue-600 text-white"
                    : "bg-slate-800 text-slate-300 hover:text-white"
                }`}
              >
                Shared App URL
              </button>
              <button
                type="button"
                onClick={() => void handleCopyText(pairingUrl.trim() || defaultOrigin, "Pairing URL")}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-cyan-300 whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy URL</span>
              </button>
              <a
                href={pairingUrl.trim() || defaultOrigin}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/35 text-xs font-medium text-emerald-200 whitespace-nowrap"
              >
                <span>Open Link</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <input
              type="url"
              value={pairingUrl}
              onChange={(e) => setPairingUrl(e.target.value)}
              aria-label="Phone pairing URL"
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-[11px] font-mono text-cyan-200"
            />
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-950/75 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="space-y-0.5">
            <div className="font-semibold text-white">
              Sync Status:{" "}
              <span className={isOnline ? "text-emerald-300" : "text-amber-300"}>
                {isOnline ? "Network Online" : "Offline Queue"}
              </span>
              {" · "}
              <span className={cloudSynced ? "text-cyan-300" : "text-slate-300"}>
                {cloudSynced ? "Live onSnapshot Active" : "Sign in to sync with Desktop"}
              </span>
            </div>
            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
              {lastSnapshotSyncAt
                ? `Last cloud snapshot: ${new Date(lastSnapshotSyncAt).toLocaleString()}`
                : "PWA auto-updates on reload with Workbox skipWaiting"}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!user && (
              <button
                type="button"
                onClick={signIn}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white whitespace-nowrap"
              >
                Sign In
              </button>
            )}
            {updateAvailable ? (
              <button
                type="button"
                onClick={() => void applyUpdate()}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-xs font-semibold text-slate-950 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload New Build</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void checkForUpdates()}
                disabled={checkingUpdate}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? "animate-spin" : ""}`} />
                <span>{checkingUpdate ? "Checking..." : "Check App Update"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openModule("recovery")}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-cyan-300 whitespace-nowrap"
            >
              Recovery Snapshots
            </button>
          </div>
        </div>

        {/* Guided USB-C / ADB Companion Wizard */}
        <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
              <Terminal className="w-4 h-4" />
              <span>Guided USB-C / ADB Companion Wizard (BooksOS-Android-App/)</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <a
                href="https://developer.android.com/tools/releases/platform-tools"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 hover:underline whitespace-nowrap"
              >
                <span>Android Platform Tools (ADB)</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <span className="font-mono text-slate-400">
                Verify APK SHA-256 before sideloading
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {adbSteps.map((item) => (
              <div
                key={item.step}
                className="p-3 rounded-lg bg-slate-900/75 border border-slate-800 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">{item.step}</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyText(item.cmd, "ADB Command")}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-cyan-300 shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                </div>
                <div className="font-mono text-[11px] text-cyan-200 bg-slate-950 rounded px-2 py-1 break-all">
                  {item.cmd}
                </div>
                <p className="text-[11px] text-slate-400">{item.note}</p>
              </div>
            ))}
          </div>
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
            <h4 className="text-sm font-bold text-white">1. Garuda Linux ISO Disk SHA-256 Verifier</h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Verify <span className="font-mono text-cyan-300">{garudaIsoConfig.isoName}</span> before booting in VirtualBox or flashing any USB-C OTG drive.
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
            <li>
              Use{" "}
              <a
                href="https://etchdroid.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 hover:underline"
              >
                <span>EtchDroid</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>{" "}
              with Android UsbManager permission &amp; safely eject on completion.
            </li>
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
