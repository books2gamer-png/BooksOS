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
import { buildBooksOsCompleteManual } from "../src/utils/manualExport";
import {
  buildAndroidAdbDeployBash,
  buildAndroidAdbDeployPowerShell,
  buildAndroidKvmLauncherScript,
  buildTermuxBooksOsScript,
  buildWaydroidBooksOsScript,
  normalizeAndroidDeployOptions,
} from "../src/data/androidDeploySpec";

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
});
