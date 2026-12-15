import React, { useState } from "react";
import { Download, Smartphone, WifiOff } from "lucide-react";
import { useOnlineStatus, usePWAInstall } from "../../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  compact?: boolean;
  showManualFallback?: boolean;
}

export function PWAInstallButton({
  compact = false,
  showManualFallback = false,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title="Install BOOKS OS App"
        aria-label="Install BOOKS OS App"
        className={
          compact
            ? "w-11 h-10 rounded-xl flex items-center justify-center bg-blue-600/25 text-cyan-300 border border-blue-400/35 hover:bg-blue-600 hover:text-white transition-colors"
            : "inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-semibold text-white transition-colors"
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        {!compact && <span>Install BOOKS OS App</span>}
      </button>
    );
  }

  if (isIOS || showManualFallback) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          title="Install BOOKS OS on Phone"
          aria-label="Install BOOKS OS on Phone"
          className={
            compact
              ? "w-11 h-10 rounded-xl flex items-center justify-center text-cyan-300 hover:bg-slate-800/70 transition-colors"
              : "inline-flex items-center gap-2 rounded-xl border border-blue-400/35 bg-blue-500/15 hover:bg-blue-500/25 px-4 py-2 text-xs font-semibold text-blue-100 transition-colors"
          }
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          {!compact && <span>{isIOS ? "Install on iOS" : "Install on Android Chrome"}</span>}
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
            <div className="w-full max-w-sm rounded-2xl books-glass-strong p-5 space-y-3 border border-slate-700">
              <h3 className="text-sm font-bold text-white">
                {isIOS ? "Install on iPhone / iPad" : "Install BOOKS OS on Android"}
              </h3>
              {isIOS ? (
                <p className="text-xs text-slate-300 leading-relaxed">
                  1. Tap the <strong>Share</strong> icon in Safari.
                  <br />
                  2. Scroll down and tap <strong>Add to Home Screen</strong>.
                </p>
              ) : (
                <p className="text-xs text-slate-300 leading-relaxed">
                  1. Open this BOOKS OS URL in <strong>Chrome</strong> on your phone.
                  <br />
                  2. Tap the <strong>three-dot menu (⋮)</strong> in the top-right corner.
                  <br />
                  3. Tap <strong>Add to Home screen</strong> &rarr; <strong>Install</strong>.
                </p>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2 text-xs font-semibold text-white"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-16 md:bottom-4 right-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500/95 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-lg">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Offline Mode — Cached BOOKS OS data active</span>
    </div>
  );
}
