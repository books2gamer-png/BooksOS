import React, { useEffect, useRef, useState } from "react";
import { Bot, Check, Mic, MicOff, Send, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import type { AiChatMessage, InterfaceMode, ModuleId } from "../../types/booksos";

const SUGGESTED_PROMPTS = [
  "Open my gaming dashboard",
  "Propose 85% Gaming and 15% Compute allocation",
  "Find my downloaded books",
  "Switch to reading mode",
];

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
  const [listening, setListening] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [aiMessages, loading]);

  // Consume quick prompt passed from desktop widget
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
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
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
      const resp = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: aiMessages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          context: {
            activeMode,
            openModules: windows.filter((w) => w.isOpen).map((w) => w.id),
            enginePolicy,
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
    pushNotification(
      "AI Policy Applied",
      `Confirmed BOOKS Engine split: ${gamingPercent}% Gaming / ${100 - gamingPercent}% Compute.`
    );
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
            <h3 className="text-sm font-bold text-white">BooksOS AI Assistant</h3>
            <p className="text-[11px] text-slate-400">
              Gemini Interactions API · Controlled Tool Calling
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
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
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
                <div className="mt-3 p-3 rounded-xl bg-slate-950/80 border border-amber-400/35 space-y-2">
                  <div className="font-semibold text-amber-300">
                    Confirm BOOKS Engine Policy Change
                  </div>
                  <div className="text-slate-300">
                    Set CPU allocation to{" "}
                    <span className="font-mono text-white">
                      {msg.pendingConfirmation.gamingPercent}% Gaming /{" "}
                      {msg.pendingConfirmation.miningPercent}% Compute
                    </span>
                    ?
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        handleConfirmAllocation(
                          msg.id,
                          msg.pendingConfirmation!.gamingPercent
                        )
                      }
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateAiMessage(msg.id, { confirmationHandled: "declined" })
                      }
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Decline</span>
                    </button>
                  </div>
                </div>
              )}

              {msg.confirmationHandled && (
                <div className="mt-2 text-[11px] font-mono text-slate-400">
                  Policy proposal {msg.confirmationHandled} by user.
                </div>
              )}
            </div>
          </div>
        ))}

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
          className="flex items-center gap-2"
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

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask BooksOS AI to navigate, summarize, or adjust system policies..."
            className="flex-1 bg-slate-900/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-400"
          />

          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white text-xs font-medium flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
