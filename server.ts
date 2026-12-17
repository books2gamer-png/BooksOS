import express, { type NextFunction, type Request, type Response } from "express";
import http from "http";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { verifyFirebaseIdToken, type VerifiedFirebaseToken } from "./src/lib/firebaseToken.ts";
import {
  VALID_INTERFACE_MODES,
  VALID_MODULE_IDS,
  validateGarudaIsoUpdateArgs,
  validateModuleRewireArgs,
  validateSystemControlsArgs,
  validateWorkloadAllocationArgs,
} from "./src/lib/validation.ts";
import { buildTarArchive, type TarEntry } from "./src/utils/tarExport.ts";
import {
  buildAndroidAdbDeployBash,
  buildAndroidAdbDeployPowerShell,
  buildAndroidKvmLauncherScript,
  buildTermuxBooksOsScript,
  buildWaydroidBooksOsScript,
} from "./src/data/androidDeploySpec.ts";
import {
  buildVmwareFreeAndroidKitTar,
  buildWindowsDesktopInstallerPs1,
  buildWindowsDesktopLauncherBat,
  buildWindowsInternetShortcutUrl,
  buildWindowsQemuLauncherPs1,
  buildWindowsSoftwareSuiteTar,
  buildWindowsToolingWingetPs1,
  buildWindowsVirtualBoxPs1,
  buildWindowsVmxStub,
} from "./src/data/windowsSoftwareSpec.ts";
import {
  buildTermuxVmdkOnPhoneScript,
  buildVmwarePhoneBridgeBash,
  buildVmwarePhoneBridgePs1,
  buildVmwarePhoneSuiteTar,
  buildVmwareVmxPhoneRemotePatch,
} from "./src/data/vmwarePhoneSpec.ts";
import { DEFAULT_GARUDA_ISO_CONFIG } from "./src/data/garudaIsoSpec.ts";
import {
  buildFullLinuxWorkstationScript,
  buildLinuxSysctlConf,
  buildLinuxWorkstationKitTar,
} from "./src/data/linuxWorkstationSpec.ts";
import { buildBooksOsCompleteManual } from "./src/utils/manualExport.ts";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_ADMIN_EMAIL = "administrator112326@gmail.com";

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseAppletConfig(): FirebaseAppletConfig {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, "firebase-applet-config.json"), "utf8");
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    if (!parsed.projectId || parsed.projectId === "remixed-project-id") {
      return {};
    }
    return parsed;
  } catch {
    return {};
  }
}

const firebaseAppletConfig = loadFirebaseAppletConfig();

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

async function verifyDelegatedAdminWithUserToken(
  uid: string,
  idToken: string,
  projectId: string,
  databaseId: string
): Promise<boolean> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return false;
  const dbName = databaseId && databaseId !== "(default)" ? databaseId : "(default)";
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(dbName)}/documents/admins/${encodeURIComponent(uid)}`;

  try {
    const resp = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (!resp.ok) return false;
    const docData = (await resp.json()) as {
      fields?: { role?: { stringValue?: string } };
    };
    return docData.fields?.role?.stringValue === "admin";
  } catch {
    return false;
  }
}

interface AuthenticatedRequest extends Request {
  verifiedUser?: VerifiedFirebaseToken;
  rawIdToken?: string;
}

async function requireVerifiedFirebaseUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const projectId = firebaseAppletConfig.projectId;
  if (!projectId) {
    return res.status(503).json({
      error: "Firebase project configuration is missing; cannot verify caller identity.",
    });
  }

  const authHeader = req.headers.authorization || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({
      error: "Authentication required. Sign in with Google to use BooksOS AI.",
    });
  }

  const token = match[1].trim();
  try {
    const decoded = await verifyFirebaseIdToken(token, projectId);
    if (!decoded.emailVerified) {
      return res.status(403).json({
        error: "Email verification is required for protected BooksOS AI operations.",
      });
    }
    req.verifiedUser = decoded;
    req.rawIdToken = token;
    return next();
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Invalid authentication token.";
    return res.status(401).json({ error: `Unauthorized: ${reason}` });
  }
}

export interface ServerAuditEntry {
  timestamp: string;
  actorUid: string;
  actorEmail: string | null;
  tool: string;
  outcome: "executed" | "awaiting_confirmation" | "rejected" | "permission_denied";
  detail: string;
}

function logStructuredAudit(entry: ServerAuditEntry) {
  console.info(JSON.stringify({ event: "booksos_ai_audit", ...entry }));
}

const BOOKSOS_TOOLS = [
  {
    type: "function" as const,
    name: "open_module",
    description:
      "Open a specific BooksOS application window or module for the user.",
    parameters: {
      type: "object",
      properties: {
        moduleId: {
          type: "string",
          description:
            "Module ID to open: engine, gaming, mining, library, productivity, files, connectivity, security, recovery, hub, mobile, installer, or assistant.",
        },
        reason: {
          type: "string",
          description: "Brief explanation of why this module is being opened.",
        },
      },
      required: ["moduleId"],
    },
  },
  {
    type: "function" as const,
    name: "switch_interface_mode",
    description:
      "Switch the BooksOS interface mode between desktop, gaming, reading, and productivity.",
    parameters: {
      type: "object",
      properties: {
        mode: {
          type: "string",
          description: "Target mode: desktop, gaming, reading, or productivity.",
        },
      },
      required: ["mode"],
    },
  },
  {
    type: "function" as const,
    name: "propose_workload_allocation",
    description:
      "Propose a new CPU workload allocation split between Gaming/Emulation and Compute/Mining in BOOKS Engine. Requires explicit user confirmation before applying.",
    parameters: {
      type: "object",
      properties: {
        gamingPercent: {
          type: "integer",
          description: "Percentage allocated to gaming and emulation (0 to 100).",
        },
        miningPercent: {
          type: "integer",
          description: "Percentage allocated to compute/mining (must equal 100 - gamingPercent).",
        },
        reason: {
          type: "string",
          description: "Brief policy rationale.",
        },
      },
      required: ["gamingPercent", "miningPercent", "reason"],
    },
  },
  {
    type: "function" as const,
    name: "search_booksos_items",
    description:
      "Search the user's BooksOS library books, notes, tasks, and games.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search keywords.",
        },
      },
      required: ["query"],
    },
  },
  {
    type: "function" as const,
    name: "propose_garuda_iso_update",
    description:
      "Propose live updates to the global Garuda Linux ISO build configuration, bundles (including vbox_guest for VirtualBox), kernel, or build/rewiring instructions. Requires Admin confirmation in the UI.",
    parameters: {
      type: "object",
      properties: {
        isoName: { type: "string", description: "Target ISO filename (e.g. booksos-garuda-gaming-1.0-x86_64.iso)." },
        baseKernel: { type: "string", description: "Kernel package (e.g. linux-zen, linux-lts)." },
        rewireCommand: { type: "string", description: "Build command (e.g. sudo ./BooksOS-Linux-ISO/build_iso.sh)." },
        buildInstructions: { type: "string", description: "Updated global Garuda Linux ISO instructions." },
        selectedBundles: {
          type: "array",
          items: { type: "string" },
          description:
            "Bundle IDs: core_zen, plasma_midnight, gaming_stack, emulators_suite, android_containers, play_compute, security_net, garuda_comfort, gpu_controllers, linux_devtools, vbox_guest, vmware_guest.",
        },
        reason: { type: "string", description: "Rationale for this ISO configuration change." },
      },
      required: ["reason"],
    },
  },
  {
    type: "function" as const,
    name: "propose_module_rewire",
    description:
      "Propose live updates to any of the 13 BooksOS application modules (enable/disable in ISO, systemd unit, Pacman packages, rewired behavior, mount path, or app instructions). Requires Admin confirmation in the UI.",
    parameters: {
      type: "object",
      properties: {
        moduleId: {
          type: "string",
          description:
            "Module ID: engine, gaming, mining, library, productivity, files, connectivity, security, recovery, hub, mobile, installer, or assistant.",
        },
        enabled: { type: "boolean", description: "Whether the module is enabled in the Garuda ISO build." },
        systemdUnit: { type: "string", description: "systemd unit name (e.g. booksos-engine.service)." },
        packagesText: { type: "string", description: "Comma-separated Arch/Garuda Pacman packages." },
        rewiredBehavior: { type: "string", description: "Description of rewired OS behavior." },
        instructions: { type: "string", description: "App-specific Garuda Linux ISO setup instructions." },
        isoMountPath: { type: "string", description: "Target ISO filesystem path." },
        reason: { type: "string", description: "Rationale for this app module change." },
      },
      required: ["moduleId", "reason"],
    },
  },
  {
    type: "function" as const,
    name: "set_system_controls",
    description:
      "Adjust live BooksOS desktop controls such as Wi-Fi, Bluetooth, or volume.",
    parameters: {
      type: "object",
      properties: {
        wifiEnabled: { type: "boolean" },
        bluetoothEnabled: { type: "boolean" },
        volume: { type: "integer", description: "Volume 0 to 100." },
      },
    },
  },
];

interface ChatTurnInput {
  role: "user" | "assistant";
  text: string;
}

interface WorkspaceContextPayload {
  activeMode?: string;
  openModules?: string[];
  garudaIsoConfig?: {
    isoName?: string;
    baseKernel?: string;
    selectedBundles?: string[];
  };
  enginePolicy?: {
    gamingPercent?: number;
    miningPercent?: number;
    performanceProfile?: string;
    thermalLimitC?: number;
    computeAuthorized?: boolean;
  };
  inventory?: {
    books?: string[];
    notes?: string[];
    tasks?: string[];
    games?: string[];
  };
}

function collectDirectoryTarEntries(baseDir: string, archivePrefix: string): TarEntry[] {
  const entries: TarEntry[] = [];
  if (!fs.existsSync(baseDir)) return entries;
  const skipDirs = new Set(["build", ".gradle", ".git", "node_modules", ".idea"]);

  const walk = (dir: string) => {
    const items = fs.readdirSync(dir, { withFileTypes: true });
    for (const item of items) {
      if (item.isDirectory()) {
        if (skipDirs.has(item.name)) continue;
        walk(path.join(dir, item.name));
      } else if (item.isFile()) {
        const fullPath = path.join(dir, item.name);
        const rel = path.relative(baseDir, fullPath).replace(/\\/g, "/");
        entries.push({
          name: `${archivePrefix}/${rel}`,
          content: fs.readFileSync(fullPath, "utf8"),
          executable: item.name.endsWith(".sh") || item.name === "gradlew",
        });
      }
    }
  };
  walk(baseDir);
  return entries;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "booksos-server",
      geminiConfigured: Boolean(getGeminiClient()),
      firebaseConfigured: Boolean(firebaseAppletConfig.projectId),
      authEnforcement: "firebase_id_token",
    });
  });

  app.get("/api/downloads/:artifact", (req, res) => {
    const artifact = String(req.params.artifact || "").trim();
    const qIso = typeof req.query.iso === "string" ? req.query.iso : undefined;
    const qUrl = typeof req.query.url === "string" ? req.query.url : undefined;
    const opts = {
      appUrl: qUrl,
      garudaIsoName: qIso,
      androidIsoName: typeof req.query.androidIso === "string" ? req.query.androidIso : undefined,
    };

    const sendTextDownload = (filename: string, content: string, mime = "text/plain; charset=utf-8") => {
      res.setHeader("Content-Type", mime);
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.setHeader("Cache-Control", "no-store");
      return res.send(content);
    };

    const sendTarDownload = (filename: string, bytes: Uint8Array) => {
      res.setHeader("Content-Type", "application/x-tar");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.setHeader("Cache-Control", "no-store");
      return res.send(Buffer.from(bytes));
    };

    switch (artifact) {
      case "booksos-windows-software-suite.tar":
        return sendTarDownload(artifact, buildWindowsSoftwareSuiteTar(opts));
      case "booksos-vmware-free-android-kit.tar":
        return sendTarDownload(artifact, buildVmwareFreeAndroidKitTar(opts));
      case "BooksOS-Android-App.tar": {
        const androidDir = path.resolve(__dirname, "BooksOS-Android-App");
        const entries = collectDirectoryTarEntries(androidDir, "BooksOS-Android-App");
        if (entries.length === 0) {
          return res.status(404).json({ error: "BooksOS-Android-App directory not found." });
        }
        return sendTarDownload(artifact, buildTarArchive(entries));
      }
      case "Install-BooksOS-Windows-App.ps1":
        return sendTextDownload(artifact, buildWindowsDesktopInstallerPs1(opts));
      case "Launch-BooksOS-Desktop.bat":
        return sendTextDownload(artifact, buildWindowsDesktopLauncherBat(opts), "application/bat; charset=utf-8");
      case "BOOKS-OS-Windows.url":
        return sendTextDownload(artifact, buildWindowsInternetShortcutUrl(opts));
      case "Install-Windows-Tooling.ps1":
        return sendTextDownload(artifact, buildWindowsToolingWingetPs1());
      case "Setup-VirtualBox-Windows.ps1":
        return sendTextDownload(artifact, buildWindowsVirtualBoxPs1(opts));
      case "Launch-QEMU-Windows.ps1":
        return sendTextDownload(artifact, buildWindowsQemuLauncherPs1(opts));
      case "booksos-garuda.vmx":
        return sendTextDownload(artifact, buildWindowsVmxStub(opts) + "\n");
      case "deploy_android_adb.ps1":
        return sendTextDownload(artifact, buildAndroidAdbDeployPowerShell({ appUrl: qUrl }));
      case "deploy_android_adb.sh":
        return sendTextDownload(artifact, buildAndroidAdbDeployBash({ appUrl: qUrl }), "text/x-shellscript; charset=utf-8");
      case "deploy_termux_booksos.sh":
        return sendTextDownload(artifact, buildTermuxBooksOsScript({ appUrl: qUrl }), "text/x-shellscript; charset=utf-8");
      case "setup_waydroid_booksos.sh":
        return sendTextDownload(artifact, buildWaydroidBooksOsScript({ appUrl: qUrl }), "text/x-shellscript; charset=utf-8");
      case "launch_android_kvm.sh":
        return sendTextDownload(artifact, buildAndroidKvmLauncherScript({ androidIsoName: opts.androidIsoName }), "text/x-shellscript; charset=utf-8");
      case "booksos-vmware-phone-app-kit.tar":
      case "Start-VMware-Phone-Bridge.ps1":
      case "start-vmware-phone-bridge.sh":
      case "run-vmware-vmdk-on-phone.sh":
      case "booksos-phone-remote.vmx": {
        const phoneOpts = {
          appUrl: qUrl,
          isoName: qIso,
          hostAddress: typeof req.query.host === "string" ? req.query.host : undefined,
          vncPort: typeof req.query.vncPort === "string" ? Number(req.query.vncPort) : undefined,
          vmrestPort: typeof req.query.vmrestPort === "string" ? Number(req.query.vmrestPort) : undefined,
          novncPort: typeof req.query.novncPort === "string" ? Number(req.query.novncPort) : undefined,
          vmxFilename: typeof req.query.vmx === "string" ? req.query.vmx : undefined,
          vmdkFilename: typeof req.query.vmdk === "string" ? req.query.vmdk : undefined,
          vcpus: typeof req.query.vcpus === "string" ? Number(req.query.vcpus) : undefined,
          memoryMb: typeof req.query.memoryMb === "string" ? Number(req.query.memoryMb) : undefined,
        };
        if (artifact === "booksos-vmware-phone-app-kit.tar") {
          return sendTarDownload(artifact, buildVmwarePhoneSuiteTar(phoneOpts));
        }
        if (artifact === "Start-VMware-Phone-Bridge.ps1") {
          return sendTextDownload(artifact, buildVmwarePhoneBridgePs1(phoneOpts));
        }
        if (artifact === "start-vmware-phone-bridge.sh") {
          return sendTextDownload(artifact, buildVmwarePhoneBridgeBash(phoneOpts), "text/x-shellscript; charset=utf-8");
        }
        if (artifact === "run-vmware-vmdk-on-phone.sh") {
          return sendTextDownload(artifact, buildTermuxVmdkOnPhoneScript(phoneOpts), "text/x-shellscript; charset=utf-8");
        }
        return sendTextDownload(artifact, buildVmwareVmxPhoneRemotePatch(phoneOpts));
      }
      case "booksos-linux-workstation-kit.tar":
      case "setup-full-linux-workstation.sh":
      case "99-booksos-linux.conf": {
        const parseOptBool = (val: unknown): boolean | undefined => {
          if (val === "true" || val === "1") return true;
          if (val === "false" || val === "0") return false;
          return undefined;
        };
        const qQuantum = typeof req.query.quantum === "string" ? Number(req.query.quantum) : undefined;
        const linuxOpts = {
          isoName: qIso,
          hostname: typeof req.query.hostname === "string" ? req.query.hostname : undefined,
          username: typeof req.query.username === "string" ? req.query.username : undefined,
          vmMaxMapCount: typeof req.query.maxMapCount === "string" ? Number(req.query.maxMapCount) : undefined,
          vmSwappiness: typeof req.query.swappiness === "string" ? Number(req.query.swappiness) : undefined,
          inotifyMaxWatches: typeof req.query.inotify === "string" ? Number(req.query.inotify) : undefined,
          zramPercent: typeof req.query.zram === "string" ? Number(req.query.zram) : undefined,
          pipewireQuantum: (qQuantum === 256 || qQuantum === 512 || qQuantum === 1024 ? qQuantum : undefined) as 256 | 512 | 1024 | undefined,
          enablePodmanDistrobox: parseOptBool(req.query.podman),
          enableSshHardened: parseOptBool(req.query.ssh),
          enableFirewall: parseOptBool(req.query.firewall),
        };
        if (artifact === "booksos-linux-workstation-kit.tar") {
          return sendTarDownload(artifact, buildLinuxWorkstationKitTar(linuxOpts));
        }
        if (artifact === "setup-full-linux-workstation.sh") {
          return sendTextDownload(
            artifact,
            buildFullLinuxWorkstationScript(linuxOpts),
            "text/x-shellscript; charset=utf-8"
          );
        }
        return sendTextDownload(artifact, buildLinuxSysctlConf(linuxOpts));
      }
      case "BOOKSOS_COMPLETE_MANUAL.md": {
        const manual = buildBooksOsCompleteManual({
          isoConfig: {
            ...DEFAULT_GARUDA_ISO_CONFIG,
            isoName: qIso || DEFAULT_GARUDA_ISO_CONFIG.isoName,
          },
          appUrl: qUrl,
        });
        return sendTextDownload(artifact, manual, "text/markdown; charset=utf-8");
      }
      default:
        return res.status(404).json({ error: `Unknown downloadable artifact: ${artifact}` });
    }
  });

  app.post("/api/ai/chat", requireVerifiedFirebaseUser, async (req: AuthenticatedRequest, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          "Gemini API key is not configured. Configure GEMINI_API_KEY in Settings > Secrets.",
      });
    }

    const caller = req.verifiedUser!;
    const idToken = req.rawIdToken!;
    const isPrimaryAdmin =
      caller.emailVerified && caller.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL;

    let cachedDelegatedAdmin: boolean | null = null;
    const isCallerVerifiedAdmin = async (): Promise<boolean> => {
      if (isPrimaryAdmin) return true;
      if (cachedDelegatedAdmin !== null) return cachedDelegatedAdmin;
      cachedDelegatedAdmin = await verifyDelegatedAdminWithUserToken(
        caller.uid,
        idToken,
        firebaseAppletConfig.projectId || "",
        firebaseAppletConfig.firestoreDatabaseId || "(default)"
      );
      return cachedDelegatedAdmin;
    };

    const { message, history = [], context = {} } = req.body as {
      message?: string;
      history?: ChatTurnInput[];
      context?: WorkspaceContextPayload;
    };

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "A non-empty message is required." });
    }

    const callerIsAdmin = await isCallerVerifiedAdmin();

    const systemInstruction = [
      "You are BooksOS AI, the central intelligent operating assistant inside BOOKS OS (Linux Gaming Edition 1.0).",
      "Be concise, accurate, and technically grounded. Distinguish clearly between live web controls and native Linux/VirtualBox/AOSP tooling.",
      "You have controlled tools to open modules, switch interface modes, search workspace items, adjust Wi-Fi/Bluetooth/volume, propose BOOKS Engine CPU allocation changes, or propose live edits to Garuda Linux ISO settings and any of the 13 BooksOS app modules.",
      "Never claim to apply CPU policy or Garuda ISO/module configuration changes silently; always call propose_workload_allocation, propose_garuda_iso_update, or propose_module_rewire so the operator/admin can review and approve the live edit card.",
      `Server-verified caller: uid=${caller.uid}, isAdmin=${callerIsAdmin}. Current BooksOS state: mode=${context.activeMode ?? "desktop"}, openModules=${(context.openModules ?? []).join(",") || "none"}, policy=${JSON.stringify(context.enginePolicy ?? {})}, garudaIso=${JSON.stringify(context.garudaIsoConfig ?? {})}.`,
    ].join("\n");

    const trimmedHistory = Array.isArray(history) ? history.slice(-8) : [];
    const formattedInput = [
      ...trimmedHistory.map((turn) =>
        turn.role === "user"
          ? {
              type: "user_input" as const,
              content: [{ type: "text" as const, text: String(turn.text).slice(0, 4000) }],
            }
          : {
              type: "model_output" as const,
              content: [{ type: "text" as const, text: String(turn.text).slice(0, 4000) }],
            }
      ),
      {
        type: "user_input" as const,
        content: [{ type: "text" as const, text: message.trim().slice(0, 4000) }],
      },
    ];

    try {
      const interaction1 = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: formattedInput,
        system_instruction: systemInstruction,
        tools: BOOKSOS_TOOLS,
        store: false,
      });

      const functionCalls = (interaction1.steps ?? []).filter(
        (step): step is Extract<typeof step, { type: "function_call" }> =>
          step.type === "function_call"
      );

      const toolActions: Array<
        | { type: "open_module"; moduleId: string; reason?: string }
        | { type: "switch_mode"; mode: string }
        | { type: "search_results"; query: string; matches: string[] }
        | { type: "system_controls"; wifiEnabled?: boolean; bluetoothEnabled?: boolean; volume?: number }
      > = [];

      const auditTrail: ServerAuditEntry[] = [];

      let pendingConfirmation:
        | {
            type: "workload_allocation";
            gamingPercent: number;
            miningPercent: number;
            reason: string;
          }
        | {
            type: "garuda_iso_config";
            isoName?: string;
            baseKernel?: string;
            rewireCommand?: string;
            buildInstructions?: string;
            selectedBundles?: string[];
            reason: string;
          }
        | {
            type: "garuda_module_override";
            moduleId: string;
            enabled?: boolean;
            systemdUnit?: string;
            packagesText?: string;
            rewiredBehavior?: string;
            instructions?: string;
            isoMountPath?: string;
            reason: string;
          }
        | null = null;

      if (functionCalls.length > 0) {
        const resultSteps = await Promise.all(
          functionCalls.map(async (call) => {
            const args = (call.arguments ?? {}) as Record<string, unknown>;
            let output: Record<string, unknown> = { status: "rejected", reason: "Unknown tool" };

            const recordAudit = (
              outcome: ServerAuditEntry["outcome"],
              detail: string
            ) => {
              const entry: ServerAuditEntry = {
                timestamp: new Date().toISOString(),
                actorUid: caller.uid,
                actorEmail: caller.email,
                tool: call.name,
                outcome,
                detail: detail.slice(0, 300),
              };
              auditTrail.push(entry);
              logStructuredAudit(entry);
            };

            if (call.name === "open_module") {
              const moduleId = String(args.moduleId ?? "").toLowerCase();
              if ((VALID_MODULE_IDS as readonly string[]).includes(moduleId)) {
                toolActions.push({
                  type: "open_module",
                  moduleId,
                  reason: typeof args.reason === "string" ? args.reason : undefined,
                });
                output = { status: "executed", opened: moduleId };
                recordAudit("executed", `Opened module ${moduleId}`);
              } else {
                output = { status: "rejected", error: `Invalid moduleId: ${moduleId}` };
                recordAudit("rejected", `Invalid moduleId ${moduleId}`);
              }
            } else if (call.name === "switch_interface_mode") {
              const mode = String(args.mode ?? "").toLowerCase();
              if ((VALID_INTERFACE_MODES as readonly string[]).includes(mode)) {
                toolActions.push({ type: "switch_mode", mode });
                output = { status: "executed", activeMode: mode };
                recordAudit("executed", `Switched interface mode to ${mode}`);
              } else {
                output = { status: "rejected", error: `Invalid mode: ${mode}` };
                recordAudit("rejected", `Invalid mode ${mode}`);
              }
            } else if (call.name === "propose_workload_allocation") {
              const validated = validateWorkloadAllocationArgs(args);
              if (validated.ok === false) {
                output = { status: "rejected", error: validated.error };
                recordAudit("rejected", validated.error);
              } else {
                pendingConfirmation = {
                  type: "workload_allocation",
                  gamingPercent: validated.value.gamingPercent,
                  miningPercent: validated.value.miningPercent,
                  reason: validated.value.reason,
                };
                output = {
                  status: "awaiting_user_confirmation",
                  proposed: {
                    gamingPercent: validated.value.gamingPercent,
                    miningPercent: validated.value.miningPercent,
                  },
                  message: "User confirmation card rendered in BooksOS AI.",
                };
                recordAudit(
                  "awaiting_confirmation",
                  `Proposed ${validated.value.gamingPercent}% Gaming / ${validated.value.miningPercent}% Compute`
                );
              }
            } else if (call.name === "search_booksos_items") {
              const q = String(args.query ?? "").toLowerCase().slice(0, 120);
              const inv = context.inventory ?? {};
              const allItems = [
                ...(inv.books ?? []).map((b) => `Book: ${b}`),
                ...(inv.notes ?? []).map((n) => `Note: ${n}`),
                ...(inv.tasks ?? []).map((t) => `Task: ${t}`),
                ...(inv.games ?? []).map((g) => `Game: ${g}`),
              ];
              const matches = allItems.filter((item) => item.toLowerCase().includes(q)).slice(0, 12);
              toolActions.push({ type: "search_results", query: q, matches });
              output = { status: "ok", matches };
              recordAudit("executed", `Searched workspace for "${q}" (${matches.length} matches)`);
            } else if (call.name === "set_system_controls") {
              const validated = validateSystemControlsArgs(args);
              if (validated.ok === false) {
                output = { status: "rejected", error: validated.error };
                recordAudit("rejected", validated.error);
              } else {
                const ctrl = { type: "system_controls" as const, ...validated.value };
                toolActions.push(ctrl);
                output = { status: "executed", controls: ctrl };
                recordAudit("executed", `Updated desktop controls: ${JSON.stringify(validated.value)}`);
              }
            } else if (call.name === "propose_garuda_iso_update") {
              if (!(await isCallerVerifiedAdmin())) {
                output = {
                  status: "permission_denied",
                  error:
                    "Admin privileges required (verified primary or delegated admin). Request blocked by server policy.",
                };
                recordAudit("permission_denied", "Non-admin attempted propose_garuda_iso_update");
              } else {
                const validated = validateGarudaIsoUpdateArgs(args);
                if (validated.ok === false) {
                  output = { status: "rejected", error: validated.error };
                  recordAudit("rejected", validated.error);
                } else {
                  pendingConfirmation = {
                    type: "garuda_iso_config",
                    ...validated.value,
                  };
                  output = {
                    status: "awaiting_admin_confirmation",
                    proposed: pendingConfirmation,
                    message: "Garuda ISO live-edit confirmation card rendered in BooksOS AI.",
                  };
                  recordAudit(
                    "awaiting_confirmation",
                    `Proposed Garuda ISO update (${validated.value.isoName || "config"})`
                  );
                }
              }
            } else if (call.name === "propose_module_rewire") {
              if (!(await isCallerVerifiedAdmin())) {
                output = {
                  status: "permission_denied",
                  error:
                    "Admin privileges required (verified primary or delegated admin). Request blocked by server policy.",
                };
                recordAudit("permission_denied", "Non-admin attempted propose_module_rewire");
              } else {
                const validated = validateModuleRewireArgs(args);
                if (validated.ok === false) {
                  output = { status: "rejected", error: validated.error };
                  recordAudit("rejected", validated.error);
                } else {
                  pendingConfirmation = {
                    type: "garuda_module_override",
                    ...validated.value,
                  };
                  output = {
                    status: "awaiting_admin_confirmation",
                    proposed: pendingConfirmation,
                    message: `Live-edit confirmation card for ${validated.value.moduleId} rendered in BooksOS AI.`,
                  };
                  recordAudit(
                    "awaiting_confirmation",
                    `Proposed module rewire for ${validated.value.moduleId}`
                  );
                }
              }
            }

            return {
              type: "function_result" as const,
              call_id: call.id,
              name: call.name,
              result: JSON.stringify(output),
            };
          })
        );

        const interaction2 = await ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: [...formattedInput, ...(interaction1.steps ?? []), ...resultSteps],
          system_instruction: systemInstruction,
          tools: BOOKSOS_TOOLS,
          store: false,
        });

        return res.json({
          reply: interaction2.output_text ?? "Action completed.",
          toolActions,
          pendingConfirmation,
          auditTrail,
          model: "gemini-4-hydrogen",
        });
      }

      return res.json({
        reply: interaction1.output_text ?? "",
        toolActions,
        pendingConfirmation,
        auditTrail,
        model: "gemini-4-hydrogen",
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Gemini request failed.";
      return res.status(500).json({ error: msg });
    }
  });

  app.post("/api/ai/read", requireVerifiedFirebaseUser, async (req: AuthenticatedRequest, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          "Gemini API key is not configured. Configure GEMINI_API_KEY in Settings > Secrets.",
      });
    }

    const { action, title, content, question } = req.body as {
      action?: "summarize" | "explain" | "flashcards" | "qa";
      title?: string;
      content?: string;
      question?: string;
    };

    if (!title || !content) {
      return res.status(400).json({ error: "Document title and content are required." });
    }

    const clipped = String(content).slice(0, 18000);
    const safeTitle = String(title).slice(0, 180);

    try {
      if (action === "flashcards") {
        const interaction = await ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: `Generate 4 concise study flashcards from "${safeTitle}":\n\n${clipped}`,
          system_instruction:
            "You are BooksOS Library Study Assistant. Produce accurate flashcards grounded strictly in the provided text.",
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  front: { type: "string" },
                  back: { type: "string" },
                },
                required: ["front", "back"],
              },
            },
          },
        });
        const cards = JSON.parse(interaction.output_text?.trim() || "[]");
        return res.json({ action, flashcards: cards, model: "gemini-4-hydrogen" });
      }

      const promptByAction: Record<string, string> = {
        summarize: `Provide a clear executive summary with 4 key takeaways from "${safeTitle}":\n\n${clipped}`,
        explain: `Explain the core technical concepts and architecture in "${safeTitle}" in plain, clear prose:\n\n${clipped}`,
        qa: `Answer this reader question based on "${safeTitle}": "${String(question ?? "What are the key technical principles?").slice(0, 400)}"\n\nDocument excerpt:\n${clipped}`,
      };

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: promptByAction[action ?? "summarize"] ?? promptByAction.summarize,
        system_instruction:
          "You are BooksOS Library Reading Assistant. Base answers directly on the document text.",
        store: false,
      });

      return res.json({
        action: action ?? "summarize",
        text: interaction.output_text ?? "",
        model: "gemini-4-hydrogen",
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Reading AI request failed.";
      return res.status(500).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    if (!process.env.DISABLE_HMR) {
      process.env.DISABLE_HMR = "true";
    }
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`BOOKS OS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start BOOKS OS server:", err);
  process.exit(1);
});
