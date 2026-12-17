import { buildIsoConfigExport, type GarudaIsoAdminConfig, type GarudaModuleOverride } from "../data/garudaIsoSpec";
import { validateGarudaProfileManifest } from "../lib/validation";
import type {
  EcosystemProbeItem,
  EnginePolicy,
  ReleaseChannelRecord,
} from "../types/booksos";

export const DEV_APP_URL = "https://ais-dev-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app";
export const PUBLISHED_APP_URL = "https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app";

export const DEFAULT_RELEASE_RECORDS: ReleaseChannelRecord[] = [
  {
    id: "rel_dev_current",
    channel: "DEVELOPMENT",
    version: "1.1.0-dev",
    environmentUrl: DEV_APP_URL,
    releaseNotes:
      "Hardened Express RS256 Firebase ID token verification, Firestore auditEvents trail, PWA unsaved-draft protection, Garuda ISO manifest sanitization, and AOSP Cuttlefish script restoration.",
    knownIssues:
      "mkarchiso ISO build, VirtualBox/KVM VM boot, and AOSP Cuttlefish compilation require execution on external Linux x86_64 hosts.",
    rollbackProcedure:
      "Revert to previous Cloud Run revision or restore prior Garuda ISO revision snapshot inside Recovery Manager / OS Installer.",
    securityReviewed: true,
    regressionPassed: true,
    updatedByUid: "system_seed",
    updatedAt: "2026-12-16T10:00:00.000Z",
  },
  {
    id: "rel_published_1_0",
    channel: "PUBLISHED",
    version: "1.0.0",
    environmentUrl: PUBLISHED_APP_URL,
    releaseNotes:
      "Production shared BooksOS PWA release with Midnight Blue 13-module shell, Firebase Auth/Firestore sync, BOOKS Engine policy arbiter, and Garuda ISO Studio.",
    knownIssues:
      "Physical Android firmware hardware target remains intentionally undecided pending device qualification.",
    rollbackProcedure:
      "Do not auto-promote development code. Use AI Studio Publish workflow after PRE-RELEASE regression & security verification.",
    securityReviewed: true,
    regressionPassed: true,
    updatedByUid: "system_seed",
    updatedAt: "2026-12-15T18:00:00.000Z",
  },
];

export interface HealthProbePayload {
  ok: boolean;
  service?: string;
  geminiConfigured?: boolean;
  firebaseConfigured?: boolean;
  authEnforcement?: string;
}

export async function runLiveEcosystemProbes(params: {
  cloudSynced: boolean;
  userAuthenticated: boolean;
  userEmailVerified: boolean;
  isOnline: boolean;
  enginePolicy: EnginePolicy;
  garudaIsoConfig: GarudaIsoAdminConfig;
  moduleOverrides: Record<string, GarudaModuleOverride>;
  fetchHealth?: () => Promise<HealthProbePayload>;
}): Promise<EcosystemProbeItem[]> {
  const now = new Date().toISOString();

  let health: HealthProbePayload = { ok: false, geminiConfigured: false };
  try {
    if (params.fetchHealth) {
      health = await params.fetchHealth();
    } else if (typeof fetch !== "undefined") {
      const resp = await fetch("/api/health");
      if (resp.ok) {
        health = (await resp.json()) as HealthProbePayload;
      }
    }
  } catch {
    health = { ok: false, geminiConfigured: false };
  }

  let swState = "Service Worker unsupported";
  let swConnected = false;
  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.active) {
        swConnected = true;
        swState = "Workbox service worker active (offline shell cached)";
      } else {
        swState = "Dev server mode (Workbox bundle activates in production build)";
      }
    } catch {
      swState = "Service Worker registration check unavailable";
    }
  }

  const exportedProfile = buildIsoConfigExport(
    params.garudaIsoConfig,
    params.moduleOverrides,
    "/dev/nvme0n1",
    "booksuser",
    "booksos-station"
  );
  const manifestValidation = validateGarudaProfileManifest(exportedProfile);

  return [
    {
      componentId: "cloud_firestore",
      label: "Cloud Firestore Sync",
      layer: "Cloud & AI",
      status: params.cloudSynced && params.userAuthenticated ? "connected" : "disconnected",
      evidence:
        params.cloudSynced && params.userAuthenticated
          ? "Verified live onSnapshot synchronization active for authenticated user."
          : params.userAuthenticated && !params.userEmailVerified
          ? "Signed in without verified email; Firestore protected writes blocked by rules."
          : "Not connected — sign in with Google to verify live Firestore read/write sync.",
      verifiedAt: now,
    },
    {
      componentId: "gemini_ai",
      label: "Gemini Interactions Service",
      layer: "Cloud & AI",
      status: !health.ok ? "disconnected" : health.geminiConfigured ? "connected" : "degraded",
      evidence: !health.ok
        ? "Express backend /api/health probe failed."
        : health.geminiConfigured
        ? `/api/health OK · GEMINI_API_KEY active · auth=${health.authEnforcement || "firebase_id_token"}.`
        : "Express backend running, but GEMINI_API_KEY is not configured.",
      verifiedAt: now,
    },
    {
      componentId: "pwa_shell",
      label: "Web & Mobile PWA Companion",
      layer: "Runtime & PWA",
      status: swConnected ? "connected" : params.isOnline ? "pending" : "degraded",
      evidence: swState,
      verifiedAt: now,
    },
    {
      componentId: "gaming_arbiter",
      label: "BOOKS Engine & Gaming Policy",
      layer: "Desktop & Compute",
      status: "connected",
      evidence: `Active web policy: ${params.enginePolicy.gamingPercent}% Gaming / ${params.enginePolicy.miningPercent}% Compute (${params.enginePolicy.performanceProfile}, ceiling ${params.enginePolicy.thermalLimitC}°C). Native SIGSTOP cgroup enforcement runs on Linux Edition.`,
      verifiedAt: now,
    },
    {
      componentId: "compute_worker",
      label: "Compute & Mining Coordinator",
      layer: "Desktop & Compute",
      status: params.enginePolicy.computeAuthorized ? "pending" : "disconnected",
      evidence: params.enginePolicy.computeAuthorized
        ? `User consent authorized (${params.enginePolicy.miningPercent}% policy). Native Play-Compute daemon runs only on Linux Edition host.`
        : "Idle compute is disabled/un-authorized per zero-background policy.",
      verifiedAt: now,
    },
    {
      componentId: "linux_iso",
      label: "Garuda Linux ISO Pipeline",
      layer: "External Build Targets",
      status: manifestValidation.ok ? "external_host_required" : "degraded",
      evidence: manifestValidation.ok
        ? `Manifest valid (${manifestValidation.value.packages.length} packages, ${manifestValidation.value.moduleCount} modules). Bootable .iso requires Arch/Garuda host running mkarchiso.`
        : `Manifest validation failed: ${manifestValidation.error}`,
      verifiedAt: now,
    },
    {
      componentId: "android_companion",
      label: "Android Studio Companion APK",
      layer: "External Build Targets",
      status: "external_host_required",
      evidence:
        "Gradle Kotlin project ready under BooksOS-Android-App/; APK build & adb sideload execute via Android Studio / Windows USB debugging.",
      verifiedAt: now,
    },
    {
      componentId: "aosp_firmware",
      label: "AOSP 17 Cuttlefish Firmware",
      layer: "External Build Targets",
      status: "external_host_required",
      evidence:
        "BooksOS-Firmware/ scripts & booksos_cf_x86_64 target scaffolded; Soong compilation & Cuttlefish KVM boot require a 64-bit Linux AOSP workstation.",
      verifiedAt: now,
    },
  ];
}
