import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  Check,
  Lock,
  Mic,
  MicOff,
  Send,
  Sliders,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import { GARUDA_APP_REWIRING } from "../../data/garudaIsoSpec";
import type {
  AiChatMessage,
  AiPendingConfirmation,
  InterfaceMode,
  ModuleId,
} from "../../types/booksos";

const SUGGESTED_PROMPTS = [
  "Open my gaming dashboard",
  "Switch to Reading Mode",
  "Open Recovery Manager",
  "Propose 85% Gaming and 15% Compute allocation",
  "Enable VirtualBox guest bundle in Garuda ISO",
  "Update gaming module instructions for Vulkan & MangoHud",
];

function LiveEditConfirmationCard({
  msgId,
  proposal,
  isAdmin,
  onSignIn,
  onApproveWorkload,
  onApproveIsoConfig,
  onApproveModuleOverride,
  onDecline,
}: {
  msgId: string;
  proposal: AiPendingConfirmation;
  isAdmin: boolean;
  onSignIn: () => Promise<void>;
  onApproveWorkload: (msgId: string, gamingPercent: number) => void;
  onApproveIsoConfig: (
    msgId: string,
    patch: Extract<AiPendingConfirmation, { type: "garuda_iso_config" }>
  ) => Promise<void>;
  onApproveModuleOverride: (
    msgId: string,
    patch: Extract<AiPendingConfirmation, { type: "garuda_module_override" }>
  ) => Promise<void>;
  onDecline: (msgId: string) => void;
}) {
  const [isoDraft, setIsoDraft] = useState(
    proposal.type === "garuda_iso_config" ? proposal : null
  );
  const [modDraft, setModDraft] = useState(
    proposal.type === "garuda_module_override" ? proposal : null
  );
  const [applying, setApplying] = useState(false);

  if (proposal.type === "workload_allocation") {
    return (
      <div className="mt-3 p-3 rounded-xl bg-slate-950/85 border border-amber-400/35 space-y-2">
        <div className="font-semibold text-amber-300">Confirm BOOKS Engine Policy Change</div>
        <div className="text-slate-300">
          Set CPU allocation to{" "}
          <span className="font-mono text-white">
            {proposal.gamingPercent}% Gaming / {proposal.miningPercent}% Compute
          </span>
          ?
        </div>
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onApproveWorkload(msgId, proposal.gamingPercent)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Approve</span>
          </button>
          <button
            type="button"
            onClick={() => onDecline(msgId)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            <X className="w-3.5 h-3.5" />
            <span>Decline</span>
          </button>
        </div>
      </div>
    );
  }

  if (proposal.type === "garuda_iso_config" && isoDraft) {
    return (
      <div className="mt-3 p-3.5 rounded-xl bg-slate-950/90 border border-cyan-400/40 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-cyan-300">
            <Sliders className="w-3.5 h-3.5" />
            <span>Live System Edit: Garuda Linux ISO Config</span>
          </div>
          {!isAdmin && (
            <span className="inline-flex items-center gap-1 text-[10px] text-amber-300 font-mono">
              <Lock className="w-3 h-3" />
              Admin Required
            </span>
          )}
        </div>
        <div className="text-[11px] text-slate-400">{isoDraft.reason}</div>

        <div className="space-y-2 text-[11px]">
          {isoDraft.isoName !== undefined && (
            <div>
              <label className="block text-slate-400 mb-0.5">ISO Filename</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={isoDraft.isoName}
                onChange={(e) => setIsoDraft({ ...isoDraft, isoName: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-white"
              />
            </div>
          )}
          {isoDraft.baseKernel !== undefined && (
            <div>
              <label className="block text-slate-400 mb-0.5">Base Kernel</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={isoDraft.baseKernel}
                onChange={(e) => setIsoDraft({ ...isoDraft, baseKernel: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-white"
              />
            </div>
          )}
          {isoDraft.selectedBundles !== undefined && (
            <div>
              <label className="block text-slate-400 mb-0.5">Package Bundles</label>
              <div className="font-mono text-cyan-200 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5">
                {isoDraft.selectedBundles.join(", ")}
              </div>
            </div>
          )}
          {isoDraft.buildInstructions !== undefined && (
            <div>
              <label className="block text-slate-400 mb-0.5">Garuda ISO Build Instructions</label>
              <textarea
                rows={4}
                disabled={!isAdmin}
                value={isoDraft.buildInstructions}
                onChange={(e) => setIsoDraft({ ...isoDraft, buildInstructions: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {isAdmin ? (
            <button
              type="button"
              disabled={applying}
              onClick={async () => {
                setApplying(true);
                try {
                  await onApproveIsoConfig(msgId, isoDraft);
                } finally {
                  setApplying(false);
                }
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-medium"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{applying ? "Applying Live..." : "Approve & Apply Live"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium"
            >
              Sign In as Admin
            </button>
          )}
          <button
            type="button"
            onClick={() => onDecline(msgId)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            <X className="w-3.5 h-3.5" />
            <span>Decline</span>
          </button>
        </div>
      </div>
    );
  }

  if (proposal.type === "garuda_module_override" && modDraft) {
    return (
      <div className="mt-3 p-3.5 rounded-xl bg-slate-950/90 border border-cyan-400/40 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-cyan-300">
            <Sliders className="w-3.5 h-3.5" />
            <span>Live System Edit: Module &ldquo;{modDraft.moduleId}&rdquo;</span>
          </div>
          {!isAdmin && (
            <span className="inline-flex items-center gap-1 text-[10px] text-amber-300 font-mono">
              <Lock className="w-3 h-3" />
              Admin Required
            </span>
          )}
        </div>
        <div className="text-[11px] text-slate-400">{modDraft.reason}</div>

        <div className="space-y-2 text-[11px]">
          {modDraft.enabled !== undefined && (
            <label className="flex items-center justify-between gap-2 text-slate-200">
              <span>Module Enabled in Garuda ISO</span>
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={modDraft.enabled}
                onChange={(e) => setModDraft({ ...modDraft, enabled: e.target.checked })}
                className="accent-blue-500 w-4 h-4"
              />
            </label>
          )}
          {modDraft.systemdUnit !== undefined && (
            <div>
              <label className="block text-slate-400 mb-0.5">systemd Unit</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={modDraft.systemdUnit}
                onChange={(e) => setModDraft({ ...modDraft, systemdUnit: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-white"
              />
            </div>
          )}
          {modDraft.packagesText !== undefined && (
            <div>
              <label className="block text-slate-400 mb-0.5">Pacman Packages</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={modDraft.packagesText}
                onChange={(e) => setModDraft({ ...modDraft, packagesText: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-white"
              />
            </div>
          )}
          {modDraft.rewiredBehavior !== undefined && (
            <div>
              <label className="block text-slate-400 mb-0.5">Rewired Behavior</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={modDraft.rewiredBehavior}
                onChange={(e) => setModDraft({ ...modDraft, rewiredBehavior: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
              />
            </div>
          )}
          {modDraft.instructions !== undefined && (
            <div>
              <label className="block text-slate-400 mb-0.5">App Instructions</label>
              <textarea
                rows={3}
                disabled={!isAdmin}
                value={modDraft.instructions}
                onChange={(e) => setModDraft({ ...modDraft, instructions: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {isAdmin ? (
            <button
              type="button"
              disabled={applying}
              onClick={async () => {
                setApplying(true);
                try {
                  await onApproveModuleOverride(msgId, modDraft);
                } finally {
                  setApplying(false);
                }
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-medium"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{applying ? "Applying Live..." : "Approve & Apply Live"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium"
            >
              Sign In as Admin
            </button>
          )}
          <button
            type="button"
            onClick={() => onDecline(msgId)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            <X className="w-3.5 h-3.5" />
            <span>Decline</span>
          </button>
        </div>
      </div>
    );
  }

  return null;
}

export function BooksAssistantApp() {
  const {
    aiMessages,
    appendAiMessage,
    updateAiMessage,
    clearAiMessages,
    openModule,
    setActiveMode,
    activeMode,
    windows,
    enginePolicy,
    updateEnginePolicy,
    user,
    isAdmin,
    signIn,
    logUserAuditEvent,
    garudaIsoConfig,
    moduleOverrides,
    saveGarudaIsoConfig,
    saveModuleOverride,
    setWifiEnabled,
    setBluetoothEnabled,
    setVolume,
    books,
    notes,
    tasks,
    games,
    pushNotification,
  } = useBooksOS();

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [autoSendVoice, setAutoSendVoice] = useState<boolean>(() => {
    try {
      return localStorage.getItem("booksos_ai_auto_send_voice") === "true";
    } catch {
      return false;
    }
  });
  const [listening, setListening] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const autoSendVoiceRef = useRef(autoSendVoice);
  autoSendVoiceRef.current = autoSendVoice;

  useEffect(() => {
    try {
      localStorage.setItem("booksos_ai_auto_send_voice", String(autoSendVoice));
    } catch {
      // Ignore storage quota errors
    }
  }, [autoSendVoice]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [aiMessages, loading]);

  // Consume quick prompt passed from desktop widget or ISO Studio
  useEffect(() => {
    const pending = sessionStorage.getItem("booksos_pending_prompt");
    if (pending) {
      sessionStorage.removeItem("booksos_pending_prompt");
      void sendMessage(pending);
    }
  }, []);

  const speakText = (text: string) => {
    if (!ttsEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.slice(0, 600));
    utter.rate = 1.02;
    window.speechSynthesis.speak(utter);
  };

  const toggleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setErrorMsg("Browser speech recognition is unavailable here; type your command below.");
      return;
    }

    if (listening) {
      setListening(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        if (autoSendVoiceRef.current) {
          void sendMessage(transcript);
        } else {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      }
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || loading) return;

    if (!user || !user.emailVerified) {
      setErrorMsg("Sign in with a verified Google account to use BooksOS AI Assistant.");
      return;
    }

    setErrorMsg(null);
    if (!overrideText) setInput("");

    const userMsg: AiChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      text,
      createdAt: new Date().toISOString(),
    };
    await appendAiMessage(userMsg);
    setLoading(true);

    try {
      const idToken = await user.getIdToken();
      const resp = await fetch("/api/ai/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          message: text,
          history: aiMessages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          context: {
            activeMode,
            isAdmin,
            openModules: windows.filter((w) => w.isOpen).map((w) => w.id),
            enginePolicy,
            garudaIsoConfig: {
              isoName: garudaIsoConfig.isoName,
              baseKernel: garudaIsoConfig.baseKernel,
              selectedBundles: garudaIsoConfig.selectedBundles,
            },
            inventory: {
              books: books.map((b) => b.title),
              notes: notes.map((n) => n.title),
              tasks: tasks.map((t) => `${t.title} (${t.status})`),
              games: games.map((g) => g.title),
            },
          },
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Request failed (${resp.status})`);
      }

      const actionsTaken: string[] = [];
      for (const act of data.toolActions ?? []) {
        if (act.type === "open_module") {
          openModule(act.moduleId as ModuleId);
          actionsTaken.push(`Opened ${act.moduleId}`);
        } else if (act.type === "switch_mode") {
          setActiveMode(act.mode as InterfaceMode);
          actionsTaken.push(`Switched mode to ${act.mode}`);
        } else if (act.type === "search_results") {
          actionsTaken.push(`Searched "${act.query}" (${act.matches.length} matches)`);
        } else if (act.type === "system_controls") {
          if (typeof act.wifiEnabled === "boolean") {
            setWifiEnabled(act.wifiEnabled);
            actionsTaken.push(`Wi-Fi ${act.wifiEnabled ? "ON" : "OFF"}`);
          }
          if (typeof act.bluetoothEnabled === "boolean") {
            setBluetoothEnabled(act.bluetoothEnabled);
            actionsTaken.push(`Bluetooth ${act.bluetoothEnabled ? "ON" : "OFF"}`);
          }
          if (typeof act.volume === "number") {
            setVolume(act.volume);
            actionsTaken.push(`Volume ${act.volume}%`);
          }
        }
      }

      const assistantMsg: AiChatMessage = {
        id: `a_${Date.now()}`,
        role: "assistant",
        text: data.reply || "Completed.",
        model: data.model || "gemini-4-hydrogen",
        createdAt: new Date().toISOString(),
        actionsTaken,
        pendingConfirmation: data.pendingConfirmation || null,
      };
      await appendAiMessage(assistantMsg);
      speakText(assistantMsg.text);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to reach BooksOS AI service.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmAllocation = (msgId: string, gamingPercent: number) => {
    updateEnginePolicy({
      gamingPercent,
      miningPercent: 100 - gamingPercent,
      performanceProfile: "custom",
    });
    updateAiMessage(msgId, { confirmationHandled: "approved" });
    void logUserAuditEvent({
      action: "propose_workload_allocation",
      category: "ai_tool",
      detail: `Confirmed ${gamingPercent}% Gaming / ${100 - gamingPercent}% Compute allocation.`,
      outcome: "approved",
    });
    pushNotification(
      "AI Policy Applied",
      `Confirmed BOOKS Engine split: ${gamingPercent}% Gaming / ${100 - gamingPercent}% Compute.`
    );
  };

  const handleApproveIsoConfig = async (
    msgId: string,
    patch: Extract<AiPendingConfirmation, { type: "garuda_iso_config" }>
  ) => {
    await saveGarudaIsoConfig({
      ...garudaIsoConfig,
      isoName: patch.isoName ?? garudaIsoConfig.isoName,
      baseKernel: patch.baseKernel ?? garudaIsoConfig.baseKernel,
      rewireCommand: patch.rewireCommand ?? garudaIsoConfig.rewireCommand,
      buildInstructions: patch.buildInstructions ?? garudaIsoConfig.buildInstructions,
      selectedBundles: patch.selectedBundles ?? garudaIsoConfig.selectedBundles,
    });
    updateAiMessage(msgId, { confirmationHandled: "approved" });
    void logUserAuditEvent({
      action: "propose_garuda_iso_update",
      category: "ai_tool",
      detail: `Applied AI-proposed Garuda ISO update (${patch.isoName || garudaIsoConfig.isoName}).`,
      outcome: "approved",
    });
  };

  const handleApproveModuleOverride = async (
    msgId: string,
    patch: Extract<AiPendingConfirmation, { type: "garuda_module_override" }>
  ) => {
    const base = GARUDA_APP_REWIRING.find((m) => m.moduleId === patch.moduleId);
    const prev = moduleOverrides[patch.moduleId];
    await saveModuleOverride({
      moduleId: patch.moduleId,
      enabled:
        patch.enabled ??
        prev?.enabled ??
        garudaIsoConfig.enabledModules.includes(patch.moduleId),
      systemdUnit: patch.systemdUnit ?? prev?.systemdUnit ?? base?.systemdUnit ?? "booksos-shell.service",
      packagesText: patch.packagesText ?? prev?.packagesText ?? (base?.packages.join(", ") || ""),
      rewiredBehavior: patch.rewiredBehavior ?? prev?.rewiredBehavior ?? base?.rewiredBehavior ?? "",
      instructions: patch.instructions ?? prev?.instructions ?? base?.instructions ?? "",
      isoMountPath: patch.isoMountPath ?? prev?.isoMountPath ?? base?.isoMountPath ?? "/etc/booksos",
    });
    updateAiMessage(msgId, { confirmationHandled: "approved" });
    void logUserAuditEvent({
      action: "propose_module_rewire",
      category: "ai_tool",
      detail: `Applied AI-proposed module rewire on "${patch.moduleId}".`,
      outcome: "approved",
    });
  };

  return (
    <div className="h-full flex flex-col max-w-4xl mx-auto">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-slate-400/15 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-cyan-300 flex items-center justify-center">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white">BooksOS AI Assistant</h3>
              {isAdmin && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/35 text-[10px] font-semibold text-emerald-300">
                  Admin Live-Edit Enabled
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              Gemini Interactions API · Live System & Garuda ISO Editing
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTtsEnabled((v) => !v)}
            title="Toggle Text-to-Speech"
            className={`p-2 rounded-lg text-xs transition-colors ${
              ttsEnabled ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={clearAiMessages}
            title="Clear conversation"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Chat Stream */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {aiMessages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                msg.role === "user"
                  ? "bg-blue-600 text-white"
                  : "bg-slate-900/85 border border-slate-700/60 text-slate-100"
              }`}
            >
              {msg.text}

              {msg.actionsTaken && msg.actionsTaken.length > 0 && (
                <div className="mt-2 pt-2 border-t border-slate-700/60 text-[11px] text-cyan-300 font-mono">
                  {msg.actionsTaken.join(" · ")}
                </div>
              )}

              {msg.pendingConfirmation && !msg.confirmationHandled && (
                <LiveEditConfirmationCard
                  msgId={msg.id}
                  proposal={msg.pendingConfirmation}
                  isAdmin={isAdmin}
                  onSignIn={signIn}
                  onApproveWorkload={handleConfirmAllocation}
                  onApproveIsoConfig={handleApproveIsoConfig}
                  onApproveModuleOverride={handleApproveModuleOverride}
                  onDecline={(id) => {
                    updateAiMessage(id, { confirmationHandled: "declined" });
                    void logUserAuditEvent({
                      action: `decline_${msg.pendingConfirmation?.type || "ai_proposal"}`,
                      category: "ai_tool",
                      detail: "User declined proposed AI tool mutation.",
                      outcome: "declined",
                    });
                  }}
                />
              )}

              {msg.confirmationHandled && (
                <div className="mt-2 text-[11px] font-mono text-slate-400">
                  Live system proposal {msg.confirmationHandled}.
                </div>
              )}
            </div>
          </div>
        ))}

        {!user && (
          <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-400/30 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-slate-200">
              Sign in with Google to authenticate AI requests against your BOOKS OS session.
            </span>
            <button
              type="button"
              onClick={() => void signIn()}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 font-semibold text-white shrink-0"
            >
              Sign in with Google
            </button>
          </div>
        )}

        {loading && (
          <div className="text-xs text-slate-400 font-mono">
            BooksOS AI is reasoning...
          </div>
        )}
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Prompt Suggestions & Composer */}
      <div className="p-4 border-t border-slate-400/15 bg-slate-950/60 space-y-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {SUGGESTED_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => void sendMessage(p)}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/60 text-[11px] text-slate-300 whitespace-nowrap shrink-0"
            >
              {p}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            onClick={toggleVoiceInput}
            aria-label="Voice Input"
            className={`p-2.5 rounded-xl border transition-colors ${
              listening
                ? "bg-rose-600 border-rose-400 text-white"
                : "bg-slate-900 border-slate-700 text-slate-300 hover:text-white"
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <label className="flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer px-2 py-1.5 rounded-lg bg-slate-900/70 border border-slate-800 whitespace-nowrap">
            <input
              type="checkbox"
              checked={autoSendVoice}
              onChange={(e) => setAutoSendVoice(e.target.checked)}
              className="accent-cyan-400"
            />
            <span>Auto-send Voice</span>
          </label>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask BooksOS AI to edit Garuda ISO options, module instructions, or system controls..."
            className="flex-1 min-w-[200px] bg-slate-900/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-400"
          />

          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
