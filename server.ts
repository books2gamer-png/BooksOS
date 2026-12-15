import express from "express";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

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

const VALID_MODULES = [
  "engine",
  "gaming",
  "mining",
  "library",
  "productivity",
  "files",
  "connectivity",
  "security",
  "recovery",
  "hub",
  "mobile",
  "installer",
  "assistant",
] as const;

const VALID_MODES = ["desktop", "gaming", "reading", "productivity"] as const;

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
];

interface ChatTurnInput {
  role: "user" | "assistant";
  text: string;
}

interface WorkspaceContextPayload {
  activeMode?: string;
  openModules?: string[];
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "booksos-server",
      geminiConfigured: Boolean(getGeminiClient()),
    });
  });

  app.post("/api/ai/chat", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          "Gemini API key is not configured. Configure GEMINI_API_KEY in Settings > Secrets.",
      });
    }

    const { message, history = [], context = {} } = req.body as {
      message?: string;
      history?: ChatTurnInput[];
      context?: WorkspaceContextPayload;
    };

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "A non-empty message is required." });
    }

    const systemInstruction = [
      "You are BooksOS AI, the central intelligent operating assistant inside BOOKS OS (Linux Gaming Edition 1.0).",
      "Be concise, accurate, and technically grounded. Distinguish clearly between live web prototype controls and future native Linux/AOSP system services.",
      "You have access to controlled tools to open modules, switch interface modes, search workspace items, or propose workload allocation changes.",
      "Never claim to apply a sensitive CPU/compute allocation change silently; always use propose_workload_allocation so the user can explicitly confirm it.",
      `Current BooksOS state: mode=${context.activeMode ?? "desktop"}, openModules=${(context.openModules ?? []).join(",") || "none"}, policy=${JSON.stringify(context.enginePolicy ?? {})}.`,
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
      > = [];

      let pendingConfirmation: {
        type: "workload_allocation";
        gamingPercent: number;
        miningPercent: number;
        reason: string;
      } | null = null;

      if (functionCalls.length > 0) {
        const resultSteps = functionCalls.map((call) => {
          const args = (call.arguments ?? {}) as Record<string, unknown>;
          let output: Record<string, unknown> = { status: "rejected", reason: "Unknown tool" };

          if (call.name === "open_module") {
            const moduleId = String(args.moduleId ?? "").toLowerCase();
            if ((VALID_MODULES as readonly string[]).includes(moduleId)) {
              toolActions.push({
                type: "open_module",
                moduleId,
                reason: typeof args.reason === "string" ? args.reason : undefined,
              });
              output = { status: "executed", opened: moduleId };
            } else {
              output = { status: "rejected", error: `Invalid moduleId: ${moduleId}` };
            }
          } else if (call.name === "switch_interface_mode") {
            const mode = String(args.mode ?? "").toLowerCase();
            if ((VALID_MODES as readonly string[]).includes(mode)) {
              toolActions.push({ type: "switch_mode", mode });
              output = { status: "executed", activeMode: mode };
            } else {
              output = { status: "rejected", error: `Invalid mode: ${mode}` };
            }
          } else if (call.name === "propose_workload_allocation") {
            const g = Math.max(0, Math.min(100, Math.round(Number(args.gamingPercent ?? 70))));
            const m = 100 - g;
            const reason = String(args.reason ?? "User-requested workload policy change");
            pendingConfirmation = {
              type: "workload_allocation",
              gamingPercent: g,
              miningPercent: m,
              reason,
            };
            output = {
              status: "awaiting_user_confirmation",
              proposed: { gamingPercent: g, miningPercent: m },
              message: "User confirmation card rendered in BooksOS AI.",
            };
          } else if (call.name === "search_booksos_items") {
            const q = String(args.query ?? "").toLowerCase();
            const inv = context.inventory ?? {};
            const allItems = [
              ...(inv.books ?? []).map((b) => `Book: ${b}`),
              ...(inv.notes ?? []).map((n) => `Note: ${n}`),
              ...(inv.tasks ?? []).map((t) => `Task: ${t}`),
              ...(inv.games ?? []).map((g) => `Game: ${g}`),
            ];
            const matches = allItems.filter((item) => item.toLowerCase().includes(q)).slice(0, 12);
            toolActions.push({ type: "search_results", query: String(args.query ?? ""), matches });
            output = { status: "ok", matches };
          }

          return {
            type: "function_result" as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify(output),
          };
        });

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
          model: "gemini-4-hydrogen",
        });
      }

      return res.json({
        reply: interaction1.output_text ?? "",
        toolActions,
        pendingConfirmation,
        model: "gemini-4-hydrogen",
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Gemini request failed.";
      return res.status(500).json({ error: msg });
    }
  });

  app.post("/api/ai/read", async (req, res) => {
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

    try {
      if (action === "flashcards") {
        const interaction = await ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: `Generate 4 concise study flashcards from "${title}":\n\n${clipped}`,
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
        summarize: `Provide a clear executive summary with 4 key takeaways from "${title}":\n\n${clipped}`,
        explain: `Explain the core technical concepts and architecture in "${title}" in plain, clear prose:\n\n${clipped}`,
        qa: `Answer this reader question based on "${title}": "${question ?? "What are the key technical principles?"}"\n\nDocument excerpt:\n${clipped}`,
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
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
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

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`BOOKS OS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start BOOKS OS server:", err);
  process.exit(1);
});
