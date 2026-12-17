import { describe, test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { verifyFirebaseIdToken } from "../src/lib/firebaseToken";
import {
  canPromoteReleaseChannel,
  computeSnapshotBundleSha256,
  sanitizeTarEntryName,
  validateGarudaIsoUpdateArgs,
  validateGarudaProfileManifest,
  validateModuleRewireArgs,
  validatePortableSnapshotBundle,
  validateSystemControlsArgs,
  validateWorkloadAllocationArgs,
  verifySnapshotBundleSha256,
} from "../src/lib/validation";
import { buildTarArchive } from "../src/utils/tarExport";
import {
  buildIsoConfigExport,
  buildVmwareVmxConfig,
  computeGarudaIsoDiff,
  DEFAULT_GARUDA_ISO_CONFIG,
  validateGarudaManifestPreflight,
} from "../src/data/garudaIsoSpec";
import { INITIAL_EMULATORS } from "../src/data/seedData";
import { DEV_APP_URL, PUBLISHED_APP_URL } from "../src/utils/ecosystemControl";
import {
  buildBooksOsCompleteManual,
  computeManualSyncDigest,
  splitManualSections,
} from "../src/utils/manualExport";
import {
  buildAndroidAdbDeployBash,
  buildAndroidAdbDeployPowerShell,
  buildAndroidKvmLauncherScript,
  buildTermuxBooksOsScript,
  buildWaydroidBooksOsScript,
  normalizeAndroidDeployOptions,
} from "../src/data/androidDeploySpec";
import {
  buildVmwareFreeAndroidKitTar,
  buildWindowsDesktopInstallerPs1,
  buildWindowsDesktopLauncherBat,
  buildWindowsInternetShortcutUrl,
  buildWindowsSoftwareSuiteTar,
  getWindowsSoftwareCatalog,
} from "../src/data/windowsSoftwareSpec";
import {
  buildPhoneVmwareDeepLink,
  buildTermuxVmdkOnPhoneScript,
  buildVmwarePhoneBridgeBash,
  buildVmwarePhoneBridgePs1,
  buildVmwarePhoneSuiteTar,
  buildVmwareVmxPhoneRemotePatch,
  normalizeVmwarePhoneConfig,
} from "../src/data/vmwarePhoneSpec";
import {
  buildFullLinuxWorkstationScript,
  buildLinuxPackagesInstallScript,
  buildLinuxSysctlConf,
  buildLinuxWorkstationKitTar,
  LINUX_SERVICE_CATALOG,
  normalizeLinuxWorkstationProfile,
} from "../src/data/linuxWorkstationSpec";

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function makeSelfSignedCertPair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const spki = publicKey.export({ type: "spki", format: "pem" }).toString();
  return { publicKeyPem: spki, privateKey };
}

function signTestJwt(
  payload: Record<string, unknown>,
  privateKey: crypto.KeyObject,
  kid = "test-kid-1",
  alg = "RS256"
): string {
  const header = toBase64Url(JSON.stringify({ alg, typ: "JWT", kid }));
  const body = toBase64Url(JSON.stringify(payload));
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(`${header}.${body}`);
  signer.end();
  const sig = signer.sign(privateKey);
  return `${header}.${body}.${toBase64Url(sig)}`;
}

describe("Firebase RS256 ID token cryptographic verification", () => {
  const projectId = "gen-lang-client-0436845469";
  const { publicKeyPem, privateKey } = makeSelfSignedCertPair();
  const certs = { "test-kid-1": publicKeyPem };
  const nowSec = 1_800_000_000;

  test("accepts valid RS256 ID token with matching aud, iss, and verified email", async () => {
    const jwt = signTestJwt(
      {
        iss: `https://securetoken.google.com/${projectId}`,
        aud: projectId,
        sub: "uid_verified_123",
        email: "administrator112326@gmail.com",
        email_verified: true,
        iat: nowSec - 60,
        exp: nowSec + 3600,
      },
      privateKey
    );

    const verified = await verifyFirebaseIdToken(jwt, projectId, {
      certsOverride: certs,
      nowSec,
    });
    assert.equal(verified.uid, "uid_verified_123");
    assert.equal(verified.email, "administrator112326@gmail.com");
    assert.equal(verified.emailVerified, true);
  });

  test("rejects tampered payload or wrong project audience", async () => {
    const jwt = signTestJwt(
      {
        iss: `https://securetoken.google.com/${projectId}`,
        aud: "wrong-project-id",
        sub: "uid_attacker",
        iat: nowSec - 10,
        exp: nowSec + 3600,
      },
      privateKey
    );

    await assert.rejects(
      verifyFirebaseIdToken(jwt, projectId, { certsOverride: certs, nowSec }),
      /audience mismatch/
    );

    const validJwt = signTestJwt(
      {
        iss: `https://securetoken.google.com/${projectId}`,
        aud: projectId,
        sub: "uid_1",
        iat: nowSec - 10,
        exp: nowSec + 3600,
      },
      privateKey
    );
    const [h, , s] = validJwt.split(".");
    const tamperedPayload = toBase64Url(
      JSON.stringify({
        iss: `https://securetoken.google.com/${projectId}`,
        aud: projectId,
        sub: "uid_admin_spoof",
        iat: nowSec - 10,
        exp: nowSec + 3600,
      })
    );
    await assert.rejects(
      verifyFirebaseIdToken(`${h}.${tamperedPayload}.${s}`, projectId, {
        certsOverride: certs,
        nowSec,
      }),
      /signature verification failed/
    );
  });

  test("rejects expired tokens and unsupported alg headers", async () => {
    const expiredJwt = signTestJwt(
      {
        iss: `https://securetoken.google.com/${projectId}`,
        aud: projectId,
        sub: "uid_1",
        iat: nowSec - 7200,
        exp: nowSec - 5,
      },
      privateKey
    );
    await assert.rejects(
      verifyFirebaseIdToken(expiredJwt, projectId, { certsOverride: certs, nowSec }),
      /expired/
    );

    const noneAlgJwt = signTestJwt(
      {
        iss: `https://securetoken.google.com/${projectId}`,
        aud: projectId,
        sub: "uid_1",
        iat: nowSec - 10,
        exp: nowSec + 3600,
      },
      privateKey,
      "test-kid-1",
      "none"
    );
    await assert.rejects(
      verifyFirebaseIdToken(noneAlgJwt, projectId, { certsOverride: certs, nowSec }),
      /algorithm/
    );
  });
});

describe("Privileged Gemini AI tool schema validators", () => {
  test("validates workload allocation within 0..100", () => {
    const ok = validateWorkloadAllocationArgs({
      gamingPercent: 85,
      reason: "Prioritize Vulkan frame stability",
    });
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.value.gamingPercent, 85);
      assert.equal(ok.value.miningPercent, 15);
    }

    const bad = validateWorkloadAllocationArgs({ gamingPercent: 140, reason: "Invalid" });
    assert.equal(bad.ok, false);
  });

  test("validates system controls bounds", () => {
    assert.equal(validateSystemControlsArgs({ volume: 120 }).ok, false);
    assert.equal(validateSystemControlsArgs({}).ok, false);
    const ok = validateSystemControlsArgs({ wifiEnabled: true, volume: 65 });
    assert.equal(ok.ok, true);
  });

  test("blocks shell metacharacters, path traversal, and disabling security/installer modules", () => {
    assert.equal(
      validateGarudaIsoUpdateArgs({
        isoName: "../../etc/passwd.iso",
        reason: "Bad traversal",
      }).ok,
      false
    );

    assert.equal(
      validateGarudaIsoUpdateArgs({
        rewireCommand: "sudo ./build_iso.sh; rm -rf /",
        reason: "Command injection test",
      }).ok,
      false
    );

    assert.equal(
      validateModuleRewireArgs({
        moduleId: "security",
        enabled: false,
        reason: "Attempt to disable firewall/security",
      }).ok,
      false
    );

    assert.equal(
      validateModuleRewireArgs({
        moduleId: "gaming",
        systemdUnit: "gamemoded.service; reboot",
        reason: "Unit injection test",
      }).ok,
      false
    );

    const validModule = validateModuleRewireArgs({
      moduleId: "gaming",
      enabled: true,
      systemdUnit: "gamemoded.service",
      packagesText: "steam, mangohud, retroarch",
      reason: "Enable MangoHud telemetry",
    });
    assert.equal(validModule.ok, true);
  });
});

describe("TAR archive sanitization and USTAR header checksum integrity", () => {
  test("strips path traversal and leading slashes from tar entry paths", () => {
    assert.equal(sanitizeTarEntryName("../../../etc/shadow"), "etc/shadow");
    assert.equal(
      sanitizeTarEntryName("/BooksOS-Linux-ISO/build_iso.sh"),
      "BooksOS-Linux-ISO/build_iso.sh"
    );
    assert.throws(() => sanitizeTarEntryName("../../.."));
  });

  test("generates valid USTAR tar block with matching 512-byte octal checksum", () => {
    const bytes = buildTarArchive([
      { name: "README_RUN_FIRST.txt", content: "BooksOS ISO Kit\n" },
      { name: "setup_vbox_vm.sh", content: "#!/usr/bin/env bash\n", executable: true },
    ]);

    assert.equal(bytes.length % 512, 0);
    const magic = new TextDecoder().decode(bytes.slice(257, 262));
    assert.equal(magic, "ustar");

    const hdr = bytes.slice(0, 512);
    const storedOctal = new TextDecoder().decode(hdr.slice(148, 154)).trim();
    let recomputed = 0;
    for (let i = 0; i < 512; i++) {
      recomputed += i >= 148 && i < 156 ? 0x20 : hdr[i];
    }
    assert.equal(parseInt(storedOctal, 8), recomputed);
  });
});

describe("Garuda ISO manifest, portable snapshot, and release channel gates", () => {
  test("buildIsoConfigExport produces a manifest passing validateGarudaProfileManifest", () => {
    const manifest = buildIsoConfigExport(
      DEFAULT_GARUDA_ISO_CONFIG,
      {},
      "/dev/nvme0n1",
      "booksuser",
      "booksos-station"
    );
    const check = validateGarudaProfileManifest(manifest);
    assert.equal(check.ok, true);
    if (check.ok) {
      assert.equal(check.value.moduleCount, 13);
      assert.ok(check.value.packages.length > 10);
    }
  });

  test("rejects portable snapshots with out-of-bounds thermal or battery settings", () => {
    const bad = validatePortableSnapshotBundle({
      schemaVersion: 1,
      app: "BOOKS OS",
      exportedAt: new Date().toISOString(),
      interfaceMode: "desktop",
      activeWorkspace: 1,
      enginePolicy: {
        gamingPercent: 70,
        miningPercent: 30,
        performanceProfile: "balanced",
        thermalLimitC: 150,
        batteryGuardMin: 30,
        computeAuthorized: false,
      },
      notesCount: 0,
      tasksCount: 0,
      booksCount: 0,
    });
    assert.equal(bad.ok, false);
  });

  test("blocks direct DEVELOPMENT -> PUBLISHED promotion and enforces review gates", () => {
    const directSkip = canPromoteReleaseChannel({
      fromChannel: "DEVELOPMENT",
      toChannel: "PUBLISHED",
      securityReviewed: true,
      regressionPassed: true,
      rollbackProcedure: "Revert Cloud Run revision and rollback Firestore config.",
      releaseNotes: "Candidate v1.1.0 release notes verified.",
    });
    assert.equal(directSkip.ok, false);

    const missingSecurity = canPromoteReleaseChannel({
      fromChannel: "PRE-RELEASE",
      toChannel: "PUBLISHED",
      securityReviewed: false,
      regressionPassed: true,
      rollbackProcedure: "Revert Cloud Run revision and rollback Firestore config.",
      releaseNotes: "Candidate v1.1.0 release notes verified.",
    });
    assert.equal(missingSecurity.ok, false);

    const validPromo = canPromoteReleaseChannel({
      fromChannel: "PRE-RELEASE",
      toChannel: "PUBLISHED",
      securityReviewed: true,
      regressionPassed: true,
      rollbackProcedure: "Revert Cloud Run revision and rollback Firestore config.",
      releaseNotes: "Candidate v1.1.0 release notes verified.",
    });
    assert.equal(validPromo.ok, true);
  });

  test("signs and verifies portable snapshot SHA-256 bundles and blocks tampered digests", async () => {
    const unsignedBundle = {
      schemaVersion: 1 as const,
      app: "BOOKS OS" as const,
      exportedAt: "2026-12-16T10:00:00.000Z",
      interfaceMode: "desktop" as const,
      activeWorkspace: 1 as const,
      enginePolicy: {
        gamingPercent: 75,
        miningPercent: 25,
        performanceProfile: "balanced" as const,
        thermalLimitC: 82,
        batteryGuardMin: 30,
        computeAuthorized: false,
      },
      notesCount: 1,
      tasksCount: 1,
      booksCount: 2,
    };

    const unsignedCheck = await verifySnapshotBundleSha256(unsignedBundle);
    assert.equal(unsignedCheck.status, "unsigned");

    const digest = await computeSnapshotBundleSha256(unsignedBundle);
    assert.match(digest, /^[a-f0-9]{64}$/);

    const signedBundle = { ...unsignedBundle, integritySha256: digest };
    const validValidation = validatePortableSnapshotBundle(signedBundle);
    assert.equal(validValidation.ok, true);

    const verifiedCheck = await verifySnapshotBundleSha256(signedBundle);
    assert.equal(verifiedCheck.status, "verified");

    const tamperedBundle = {
      ...signedBundle,
      enginePolicy: { ...signedBundle.enginePolicy, gamingPercent: 5 },
    };
    const tamperedCheck = await verifySnapshotBundleSha256(tamperedBundle);
    assert.equal(tamperedCheck.status, "tampered");
  });

  test("computes Garuda ISO diffs and flags invalid unit or package tokens in preflight", () => {
    const modifiedConfig = {
      ...DEFAULT_GARUDA_ISO_CONFIG,
      isoName: "booksos-garuda-custom.iso",
      selectedBundles: ["core_zen", "plasma_midnight", "gaming_lutris"],
    };
    const overrides = {
      gaming: {
        moduleId: "gaming" as const,
        enabled: true,
        systemdUnit: "bad unit; reboot",
        packagesText: "steam, rm -rf /",
        rewiredBehavior: "Custom gaming unit",
        instructions: "Test override",
        isoMountPath: "/etc/booksos/gaming",
      },
    };

    const diff = computeGarudaIsoDiff(modifiedConfig, overrides);
    assert.ok(diff.totalChanges >= 2);
    assert.equal(diff.globalChanges[0]?.field, "isoName");
    assert.equal(diff.moduleChanges[0]?.moduleId, "gaming");

    const preflightBad = validateGarudaManifestPreflight(modifiedConfig, overrides);
    assert.equal(preflightBad.ok, false);
    const unitCheck = preflightBad.checks.find((c) => c.id === "module_units");
    const pkgCheck = preflightBad.checks.find((c) => c.id === "pacman_tokens");
    assert.equal(unitCheck?.severity, "error");
    assert.equal(pkgCheck?.severity, "error");

    const preflightDefault = validateGarudaManifestPreflight(DEFAULT_GARUDA_ISO_CONFIG, {});
    assert.equal(preflightDefault.ok, true);
    assert.equal(preflightDefault.enabledCount, 13);
  });

  test("verifies live HTTPS links on all emulator/Android targets and manual export", () => {
    assert.equal(INITIAL_EMULATORS.length, 14);
    for (const emu of INITIAL_EMULATORS) {
      assert.ok(emu.links && emu.links.length > 0, `${emu.name} missing live links`);
      for (const link of emu.links) {
        assert.match(link.url, /^https:\/\/.+/);
      }
    }

    const manual = buildBooksOsCompleteManual();
    assert.ok(manual.includes(`[${PUBLISHED_APP_URL}](${PUBLISHED_APP_URL})`));
    assert.ok(manual.includes(`[${DEV_APP_URL}](${DEV_APP_URL})`));
    assert.ok(manual.includes("[Waydroid Docs](https://docs.waydro.id/)"));
    assert.ok(manual.includes("[Anbox](https://anbox.io/)"));
    assert.ok(manual.includes("[Genymotion](https://www.genymotion.com/)"));
    assert.ok(manual.includes("[Bliss OS](https://blissos.org/)"));
    assert.ok(manual.includes("[Android-x86](https://www.android-x86.org/)"));
    assert.ok(manual.includes("booksos-garuda.vmx"));
  });

  test("generates valid VMware Workstation/Fusion/ESXi VMX config with UEFI and open-vm-tools bundle", () => {
    const vmx = buildVmwareVmxConfig({
      ...DEFAULT_GARUDA_ISO_CONFIG,
      selectedBundles: [...DEFAULT_GARUDA_ISO_CONFIG.selectedBundles, "vmware_guest"],
    });
    assert.ok(vmx.includes('firmware = "efi"'));
    assert.ok(vmx.includes('mks.enable3d = "TRUE"'));
    assert.ok(vmx.includes('guestOS = "other6xlinux-64"'));
    assert.ok(vmx.includes(DEFAULT_GARUDA_ISO_CONFIG.isoName));

    const manifest = buildIsoConfigExport(
      { ...DEFAULT_GARUDA_ISO_CONFIG, selectedBundles: [...DEFAULT_GARUDA_ISO_CONFIG.selectedBundles, "vmware_guest"] },
      {},
      "/dev/nvme0n1",
      "booksuser",
      "booksos-station"
    );
    assert.ok(manifest.packages.includes("open-vm-tools"));
    assert.ok(manifest.packages.includes("xf86-video-vmware"));
  });

  test("generates sanitized VMware-free Android deploy scripts (ADB, Termux, Waydroid, QEMU/KVM)", () => {
    const normalized = normalizeAndroidDeployOptions({
      appUrl: "javascript:alert(1)",
      androidIsoName: "../../evil.sh",
      vcpus: 999,
      memoryMb: 128,
      adbPort: 80,
      waydroidImageType: "GAPPS",
    });

    assert.equal(normalized.appUrl, PUBLISHED_APP_URL);
    assert.ok(!normalized.androidIsoName.includes(".."));
    assert.ok(normalized.androidIsoName.endsWith(".iso"));
    assert.equal(normalized.vcpus, 32);
    assert.equal(normalized.memoryMb, 1024);
    assert.equal(normalized.adbPort, 1024);
    assert.equal(normalized.waydroidImageType, "GAPPS");

    const bashAdb = buildAndroidAdbDeployBash({ appUrl: PUBLISHED_APP_URL });
    const psAdb = buildAndroidAdbDeployPowerShell({ appUrl: PUBLISHED_APP_URL });
    const termux = buildTermuxBooksOsScript({ appUrl: PUBLISHED_APP_URL });
    const waydroid = buildWaydroidBooksOsScript({ waydroidImageType: "GAPPS" });
    const kvm = buildAndroidKvmLauncherScript({
      androidIsoName: "bliss-os.iso",
      vcpus: 4,
      memoryMb: 4096,
      adbPort: 5555,
    });

    assert.ok(bashAdb.includes("adb install -r"));
    assert.ok(psAdb.includes("Get-FileHash -Algorithm SHA256"));
    assert.ok(termux.includes("pkg install -y nodejs-lts"));
    assert.ok(waydroid.includes("waydroid init -s"));
    assert.ok(kvm.includes("virtio-vga-gl"));
    assert.ok(kvm.includes("hostfwd=tcp:127.0.0.1:${ADB_PORT}-:5555"));
    assert.ok(kvm.includes("bliss-os.iso"));

    const tarBytes = buildTarArchive([
      { name: "deploy_android_adb.sh", content: bashAdb, executable: true },
      { name: "launch_android_kvm.sh", content: kvm, executable: true },
    ]);
    assert.equal(tarBytes.length % 512, 0);
  });

  test("generates Windows downloadable apps, catalog links, and sanitized TAR software suites", () => {
    const catalog = getWindowsSoftwareCatalog("booksos-garuda-gaming-1.0-x86_64.iso");
    assert.equal(catalog.length, 22);
    for (const item of catalog) {
      if (item.external) {
        assert.match(item.downloadUrl, /^https:\/\/.+/);
      } else {
        assert.ok(item.downloadUrl.startsWith("/api/downloads/"), `${item.id} missing /api/downloads/`);
        assert.ok(Boolean(item.filename), `${item.id} missing filename`);
      }
    }

    const ps1 = buildWindowsDesktopInstallerPs1({ appUrl: "javascript:alert(1)" });
    const bat = buildWindowsDesktopLauncherBat({ appUrl: "javascript:alert(1)" });
    const urlFile = buildWindowsInternetShortcutUrl({ appUrl: "javascript:alert(1)" });
    assert.ok(!ps1.includes("javascript:alert(1)"));
    assert.ok(ps1.includes(PUBLISHED_APP_URL));
    assert.ok(bat.includes(PUBLISHED_APP_URL));
    assert.ok(urlFile.includes(`URL=${PUBLISHED_APP_URL}`));

    const winSuiteTar = buildWindowsSoftwareSuiteTar({
      appUrl: PUBLISHED_APP_URL,
      garudaIsoName: "booksos-garuda-gaming-1.0-x86_64.iso",
    });
    assert.equal(winSuiteTar.length % 512, 0);
    assert.equal(new TextDecoder().decode(winSuiteTar.slice(257, 262)), "ustar");

    const androidKitTar = buildVmwareFreeAndroidKitTar({
      appUrl: PUBLISHED_APP_URL,
      androidIsoName: "bliss-os.iso",
    });
    assert.equal(androidKitTar.length % 512, 0);
    assert.equal(new TextDecoder().decode(androidKitTar.slice(257, 262)), "ustar");
  });

  test("generates sanitized Phone VMware bridge configs, Termux VMDK runner, and TAR suite", () => {
    const normalized = normalizeVmwarePhoneConfig({
      hostAddress: "192.168.1.55; rm -rf /",
      vncPort: 7000,
      novncPort: 22,
      vmrestPort: 8697,
      vmdkFilename: "../../bad disk",
      vmxFilename: "guest",
      appUrl: "javascript:alert(1)",
      vcpus: 64,
      memoryMb: 512,
    });

    assert.equal(normalized.hostAddress, "192.168.1.55rm-rf");
    assert.equal(normalized.vncPort, 5999);
    assert.equal(normalized.novncPort, 1024);
    assert.equal(normalized.vcpus, 16);
    assert.equal(normalized.memoryMb, 1024);
    assert.equal(normalized.appUrl, PUBLISHED_APP_URL);
    assert.ok(normalized.vmdkFilename.endsWith(".vmdk"));
    assert.ok(!normalized.vmdkFilename.includes(".."));
    assert.equal(normalized.vmxFilename, "guest.vmx");

    assert.equal(buildPhoneVmwareDeepLink(normalized), `${PUBLISHED_APP_URL}/?module=vmware&view=phone`);

    const vmxPatch = buildVmwareVmxPhoneRemotePatch({ vncPort: 5902 });
    assert.ok(vmxPatch.includes('RemoteDisplay.vnc.enabled = "TRUE"'));
    assert.ok(vmxPatch.includes('RemoteDisplay.vnc.port = "5902"'));

    const winBridge = buildVmwarePhoneBridgePs1({ vncPort: 5900, vmrestPort: 8697 });
    assert.ok(winBridge.includes("vmrest.exe"));
    assert.ok(winBridge.includes("RemoteDisplay.vnc.enabled"));

    const nixBridge = buildVmwarePhoneBridgeBash({ vncPort: 5900, novncPort: 6080 });
    assert.ok(nixBridge.includes("websockify"));
    assert.ok(nixBridge.includes("vmrest"));

    const termuxVmdk = buildTermuxVmdkOnPhoneScript({ vmdkFilename: "booksos-garuda.vmdk" });
    assert.ok(termuxVmdk.includes("qemu-system-x86_64"));
    assert.ok(termuxVmdk.includes("format=vmdk"));

    const phoneTar = buildVmwarePhoneSuiteTar({ hostAddress: "100.64.0.12" });
    assert.equal(phoneTar.length % 512, 0);
    assert.equal(new TextDecoder().decode(phoneTar.slice(257, 262)), "ustar");
  });

  test("automatically recomputes manual revision digest and renders live change log, Windows links, and Phone VMware docs", () => {
    const baseDigest1 = computeManualSyncDigest();
    const baseDigest2 = computeManualSyncDigest();
    assert.equal(baseDigest1, baseDigest2);
    assert.match(baseDigest1, /^rev-[a-f0-9]{12}$/);

    const isoChangedDigest = computeManualSyncDigest({
      isoConfig: {
        ...DEFAULT_GARUDA_ISO_CONFIG,
        isoName: "booksos-garuda-updated-2.0.iso",
      },
    });
    assert.notEqual(isoChangedDigest, baseDigest1);

    const modeChangedDigest = computeManualSyncDigest({ activeMode: "gaming" });
    assert.notEqual(modeChangedDigest, baseDigest1);

    const phoneChangedDigest = computeManualSyncDigest({
      vmwareSummary: {
        vmCount: 3,
        activeVmName: "BOOKS OS — Garuda Gaming 1.0",
        activeVmVcpus: 6,
        activeVmMemoryMb: 12288,
        remoteVncEnabled: true,
        remoteVncPort: 5905,
        phoneBridge: normalizeVmwarePhoneConfig({ hostAddress: "100.64.0.44", vncPort: 5905 }),
      },
    });
    assert.notEqual(phoneChangedDigest, baseDigest1);

    const liveManual = buildBooksOsCompleteManual({
      isoConfig: {
        ...DEFAULT_GARUDA_ISO_CONFIG,
        isoName: "booksos-garuda-updated-2.0.iso",
      },
      activeMode: "gaming",
      recentChanges: [
        {
          id: "man_test_1",
          revision: isoChangedDigest,
          source: "garuda_iso",
          summary: "Updated ISO filename to booksos-garuda-updated-2.0.iso.",
          updatedAt: "2026-12-17T12:00:00.000Z",
        },
      ],
    });

    assert.ok(liveManual.includes("Phone VMware App & Host Bridge"));
    assert.ok(liveManual.includes("/api/downloads/booksos-vmware-phone-app-kit.tar"));
    assert.ok(liveManual.includes("Windows 10/11 Downloadable App & Software Center"));
    assert.ok(liveManual.includes("BooksOS-Firmware/device/booksos/generic/"));
    assert.ok(!liveManual.includes("init_aosp.sh"));
    assert.ok(liveManual.includes("Updated ISO filename to booksos-garuda-updated-2.0.iso."));

    const sections = splitManualSections(liveManual);
    assert.ok(sections.length >= 12);
  });

  test("includes Garuda Comfort Pack and Plug-and-Play GPU/Controller bundles by default", () => {
    const toolValidation = validateGarudaIsoUpdateArgs({
      selectedBundles: ["core_zen", "plasma_midnight", "garuda_comfort", "gpu_controllers"],
      reason: "Enable everyday comfort, KDE Connect, ZRAM, and 32-bit Vulkan",
    });
    assert.equal(toolValidation.ok, true);

    const exported = buildIsoConfigExport(
      DEFAULT_GARUDA_ISO_CONFIG,
      {},
      "/dev/nvme0n1",
      "booksuser",
      "booksos-station"
    );
    assert.ok(exported.selectedBundles.includes("garuda_comfort"));
    assert.ok(exported.selectedBundles.includes("gpu_controllers"));
    assert.ok(exported.packages.includes("kdeconnect"));
    assert.ok(exported.packages.includes("zram-generator"));
    assert.ok(exported.packages.includes("lib32-vulkan-icd-loader"));
    assert.ok(exported.packages.includes("game-devices-udev"));

    const preflight = validateGarudaManifestPreflight(DEFAULT_GARUDA_ISO_CONFIG, {});
    assert.equal(preflight.ok, true);
    const comfortCheck = preflight.checks.find((c) => c.id === "garuda_comfort");
    assert.equal(comfortCheck?.severity, "pass");
  });

  test("validates linux_devtools bundle and builds sanitized Linux Workstation sysctl, scripts, and USTAR tar kit", () => {
    const toolValidation = validateGarudaIsoUpdateArgs({
      selectedBundles: ["core_zen", "plasma_midnight", "linux_devtools"],
      reason: "Enable full Linux CLI, Podman, Distrobox, SSH, and developer tooling",
    });
    assert.equal(toolValidation.ok, true);
    assert.ok(DEFAULT_GARUDA_ISO_CONFIG.selectedBundles.includes("linux_devtools"));

    const exported = buildIsoConfigExport(
      DEFAULT_GARUDA_ISO_CONFIG,
      {},
      "/dev/nvme0n1",
      "booksuser",
      "booksos-station"
    );
    assert.ok(exported.packages.includes("podman"));
    assert.ok(exported.packages.includes("distrobox"));
    assert.ok(exported.packages.includes("neovim"));
    assert.ok(exported.packages.includes("wireguard-tools"));

    const normalized = normalizeLinuxWorkstationProfile({
      hostname: "my-box; rm -rf /",
      username: "alice$()",
      vmMaxMapCount: 100,
      vmSwappiness: 500,
      inotifyMaxWatches: 99999999,
      zramPercent: 10,
      pipewireQuantum: 256,
      enableSshHardened: true,
    });
    assert.equal(normalized.hostname, "my-boxrm-rf");
    assert.equal(normalized.username, "alice");
    assert.equal(normalized.vmMaxMapCount, 65530);
    assert.equal(normalized.vmSwappiness, 100);
    assert.equal(normalized.inotifyMaxWatches, 1048576);
    assert.equal(normalized.zramPercent, 25);
    assert.equal(normalized.pipewireQuantum, 256);

    const sysctl = buildLinuxSysctlConf(normalized);
    assert.ok(sysctl.includes("vm.max_map_count = 65530"));
    assert.ok(sysctl.includes("net.ipv4.tcp_congestion_control = bbr"));

    const setupSh = buildFullLinuxWorkstationScript(normalized);
    assert.ok(setupSh.includes("default.clock.quantum = 256"));
    assert.ok(setupSh.includes("podman.socket"));
    assert.ok(setupSh.includes("systemctl enable --now sshd.service"));

    const pkgSh = buildLinuxPackagesInstallScript(["fastfetch", "podman", "invalid;pkg"]);
    assert.ok(pkgSh.includes("pacman -Syu --needed --noconfirm fastfetch podman"));
    assert.ok(!pkgSh.includes("invalid;pkg"));

    assert.ok(LINUX_SERVICE_CATALOG.some((s) => s.unit === "podman.socket"));

    const kitTar = buildLinuxWorkstationKitTar({ hostname: "booksos-dev", pipewireQuantum: 512 });
    assert.equal(kitTar.length % 512, 0);
    assert.equal(new TextDecoder().decode(kitTar.slice(257, 262)), "ustar");
  });
});
