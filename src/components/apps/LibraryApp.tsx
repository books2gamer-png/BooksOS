import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  ListTodo,
  NotebookPen,
  RotateCw,
  Sparkles,
  Star,
  Upload,
} from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";

interface Flashcard {
  front: string;
  back: string;
}

interface BookStudyCacheEntry {
  aiResult?: string | null;
  flashcards?: Flashcard[];
  updatedAt?: string;
}

const STUDY_CACHE_KEY = "booksos_library_study_cache";

function readStudyCache(): Record<string, BookStudyCacheEntry> {
  try {
    const raw = localStorage.getItem(STUDY_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, BookStudyCacheEntry>) : {};
  } catch {
    return {};
  }
}

export function LibraryApp() {
  const {
    user,
    signIn,
    books,
    addBook,
    updateBookProgress,
    toggleBookFavorite,
    selectedBookId,
    setSelectedBookId,
    saveNote,
    addTask,
    openModule,
    pushNotification,
  } = useBooksOS();

  const [studyCache, setStudyCache] = useState<Record<string, BookStudyCacheEntry>>(readStudyCache);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [studyViewMode, setStudyViewMode] = useState<"deck" | "grid">("deck");
  const [qaInput, setQaInput] = useState("");
  const [aiError, setAiError] = useState<string | null>(null);

  const selectedBook = books.find((b) => b.id === selectedBookId) ?? books[0];

  useEffect(() => {
    if (!selectedBook) return;
    const cached = studyCache[selectedBook.id];
    setAiResult(cached?.aiResult ?? null);
    setFlashcards(cached?.flashcards ?? []);
    setCardIndex(0);
    setCardFlipped(false);
    setAiError(null);
  }, [selectedBook?.id]);

  const updateBookCache = (bookId: string, patch: BookStudyCacheEntry) => {
    setStudyCache((prev) => {
      const next = {
        ...prev,
        [bookId]: {
          ...(prev[bookId] || {}),
          ...patch,
          updatedAt: new Date().toISOString(),
        },
      };
      try {
        localStorage.setItem(STUDY_CACHE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const handleImportBook = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    await addBook({
      title: file.name.replace(/\.[^.]+$/, ""),
      author: "Imported Local Document",
      category: "User Document",
      progress: 0,
      totalPages: Math.max(1, Math.ceil(text.length / 1800)),
      isFavorite: false,
      content: text.slice(0, 50000),
      bookmarks: [],
    });
  };

  const runReadingAi = async (
    action: "summarize" | "explain" | "flashcards" | "qa"
  ) => {
    if (!selectedBook) return;
    if (!user || !user.emailVerified) {
      setAiError("Sign in with Google to use Intelligent Reading (Gemini).");
      return;
    }
    setAiLoading(true);
    setAiError(null);

    try {
      const idToken = await user.getIdToken();
      const resp = await fetch("/api/ai/read", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          action,
          title: selectedBook.title,
          content: selectedBook.content,
          question: qaInput.trim() || undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Reading AI failed");
      if (action === "flashcards") {
        const cards = Array.isArray(data.flashcards) ? (data.flashcards as Flashcard[]) : [];
        setFlashcards(cards);
        setCardIndex(0);
        setCardFlipped(false);
        updateBookCache(selectedBook.id, { flashcards: cards });
      } else {
        const text = data.text || "";
        setAiResult(text);
        updateBookCache(selectedBook.id, { aiResult: text });
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Failed to analyze document");
    } finally {
      setAiLoading(false);
    }
  };

  const addBookmark = () => {
    if (!selectedBook) return;
    const page = Math.max(1, Math.round((selectedBook.progress / 100) * selectedBook.totalPages));
    const nextBookmarks = Array.from(new Set([...selectedBook.bookmarks, page])).slice(0, 50);
    void updateBookProgress(selectedBook.id, selectedBook.progress, nextBookmarks);
  };

  const handleSaveStudyToNote = async () => {
    if (!selectedBook) return;
    const parts: string[] = [];
    if (aiResult) parts.push(`## Study Notes\n${aiResult}`);
    if (flashcards.length > 0) {
      parts.push(
        `## Flashcards (${flashcards.length})\n` +
          flashcards.map((c, idx) => `${idx + 1}. Q: ${c.front}\n   A: ${c.back}`).join("\n\n")
      );
    }
    if (parts.length === 0) return;

    await saveNote({
      id: `note_study_${selectedBook.id}_${Date.now()}`,
      title: `Study: ${selectedBook.title}`,
      content: parts.join("\n\n"),
      projectId: "proj-library",
      updatedAt: new Date().toISOString(),
    });
    pushNotification("Saved to Notes", `Study output for "${selectedBook.title}" synced to Productivity.`);
  };

  const handleCreateStudyTask = async () => {
    if (!selectedBook) return;
    await addTask(
      `Review ${flashcards.length > 0 ? `${flashcards.length} flashcards` : "summary"}: ${selectedBook.title}`,
      "medium",
      "proj-library"
    );
    pushNotification("Study Task Added", `Created follow-up study task for "${selectedBook.title}".`);
  };

  const activeCard = flashcards[cardIndex] ?? null;

  return (
    <div className="h-full grid grid-cols-1 lg:grid-cols-12">
      {/* Left Bookshelf */}
      <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-400/15 p-4 space-y-3 overflow-y-auto">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">BooksOS Library</h3>
          <label className="cursor-pointer flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white">
            <Upload className="w-3.5 h-3.5" />
            <span>Import</span>
            <input type="file" accept=".txt,.md,.json" onChange={handleImportBook} className="hidden" />
          </label>
        </div>

        <div className="space-y-2">
          {books.map((book) => {
            const hasStudySaved = Boolean(
              studyCache[book.id]?.aiResult || studyCache[book.id]?.flashcards?.length
            );
            return (
              <button
                key={book.id}
                type="button"
                onClick={() => setSelectedBookId(book.id)}
                className={`w-full text-left p-3 rounded-xl border transition-colors flex gap-3 ${
                  selectedBook?.id === book.id
                    ? "bg-blue-600/20 border-blue-400/45"
                    : "bg-slate-900/55 border-slate-700/40 hover:border-slate-600"
                }`}
              >
                <div className="w-12 h-16 rounded-lg overflow-hidden bg-slate-950 shrink-0 border border-slate-700/40">
                  {book.coverUrl ? (
                    <img
                      src={book.coverUrl}
                      alt={book.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-blue-300">
                      <BookOpen className="w-5 h-5" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-white truncate">{book.title}</div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">{book.author}</div>
                  <div className="text-[11px] font-mono tabular-nums text-cyan-300 mt-1.5">
                    {book.progress}% · {book.totalPages} pages
                    {hasStudySaved ? " · AI Saved" : ""}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Reader + Gemini Study Tools */}
      <div className="lg:col-span-8 p-5 space-y-5 overflow-y-auto">
        {selectedBook ? (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-400/15 pb-4">
              <div>
                <h4 className="text-lg font-bold text-white">{selectedBook.title}</h4>
                <div className="text-xs text-slate-400 mt-0.5">
                  {selectedBook.author} · {selectedBook.category}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={addBookmark}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 whitespace-nowrap"
                >
                  <Bookmark className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Bookmark ({selectedBook.bookmarks.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => void toggleBookFavorite(selectedBook.id)}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                  aria-label="Toggle favorite"
                >
                  <Star
                    className={`w-4 h-4 ${
                      selectedBook.isFavorite ? "fill-amber-400 text-amber-400" : ""
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Reading Progress Slider */}
            <div className="flex items-center gap-3 text-xs">
              <span className="text-slate-400 shrink-0">Progress</span>
              <input
                type="range"
                min={0}
                max={100}
                value={selectedBook.progress}
                onChange={(e) =>
                  void updateBookProgress(selectedBook.id, Number(e.target.value))
                }
                className="flex-1 accent-blue-500"
              />
              <span className="font-mono tabular-nums text-white w-10 text-right">
                {selectedBook.progress}%
              </span>
            </div>

            {/* Document Content */}
            <article className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
              {selectedBook.content}
            </article>

            {/* Gemini Reading Intelligence */}
            <div className="p-4 rounded-xl bg-slate-900/65 border border-blue-400/25 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  Intelligent Reading (Gemini)
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void runReadingAi("summarize")}
                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white whitespace-nowrap"
                  >
                    Summarize
                  </button>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void runReadingAi("explain")}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 whitespace-nowrap"
                  >
                    Explain
                  </button>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void runReadingAi("flashcards")}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 whitespace-nowrap"
                  >
                    Flashcards
                  </button>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={qaInput}
                  onChange={(e) => setQaInput(e.target.value)}
                  placeholder="Ask a question about this document..."
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-slate-500"
                />
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void runReadingAi("qa")}
                  className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-medium text-white whitespace-nowrap"
                >
                  Ask
                </button>
              </div>

              {!user && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 bg-slate-950/60 border border-slate-800 rounded-lg px-3 py-2">
                  <span>Sign in with Google to run Gemini study summaries and flashcards.</span>
                  <button
                    type="button"
                    onClick={() => void signIn()}
                    className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium"
                  >
                    Sign In
                  </button>
                </div>
              )}
              {aiLoading && <div className="text-xs font-mono text-slate-400">Analyzing document...</div>}
              {aiError && <div className="text-xs text-rose-300">{aiError}</div>}

              {(aiResult || flashcards.length > 0) && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800">
                  <span className="text-[11px] font-mono text-slate-400">
                    Study outputs auto-cached locally per book
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleSaveStudyToNote()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-cyan-300 whitespace-nowrap"
                    >
                      <NotebookPen className="w-3.5 h-3.5" />
                      <span>Save to Notes</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCreateStudyTask()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-emerald-300 whitespace-nowrap"
                    >
                      <ListTodo className="w-3.5 h-3.5" />
                      <span>Add Study Task</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openModule("productivity")}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-300 whitespace-nowrap"
                    >
                      Open Workspace
                    </button>
                  </div>
                </div>
              )}

              {aiResult && (
                <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {aiResult}
                </div>
              )}

              {flashcards.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-cyan-300">
                      Flashcard Deck ({flashcards.length})
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setStudyViewMode("deck")}
                        className={`px-2 py-1 rounded-md text-[11px] ${
                          studyViewMode === "deck"
                            ? "bg-blue-600 text-white"
                            : "bg-slate-800 text-slate-400 hover:text-white"
                        }`}
                      >
                        Study Mode
                      </button>
                      <button
                        type="button"
                        onClick={() => setStudyViewMode("grid")}
                        className={`px-2 py-1 rounded-md text-[11px] ${
                          studyViewMode === "grid"
                            ? "bg-blue-600 text-white"
                            : "bg-slate-800 text-slate-400 hover:text-white"
                        }`}
                      >
                        All Cards
                      </button>
                    </div>
                  </div>

                  {studyViewMode === "deck" && activeCard ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => setCardFlipped((f) => !f)}
                        className="w-full min-h-[120px] p-4 rounded-xl bg-slate-950/85 border border-cyan-400/35 hover:border-cyan-400/60 text-left transition-colors flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                          <span>{cardFlipped ? "Answer" : "Prompt"} · Tap card to flip</span>
                          <RotateCw className="w-3.5 h-3.5 text-cyan-300" />
                        </div>
                        <div
                          className={`text-xs leading-relaxed ${
                            cardFlipped ? "text-slate-100" : "text-cyan-200 font-semibold"
                          }`}
                        >
                          {cardFlipped ? activeCard.back : activeCard.front}
                        </div>
                      </button>
                      <div className="flex items-center justify-between text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setCardIndex((i) => (i - 1 + flashcards.length) % flashcards.length);
                            setCardFlipped(false);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          <span>Prev</span>
                        </button>
                        <span className="font-mono tabular-nums text-slate-400">
                          {cardIndex + 1} / {flashcards.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setCardIndex((i) => (i + 1) % flashcards.length);
                            setCardFlipped(false);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                        >
                          <span>Next</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {flashcards.map((card, i) => (
                        <div
                          key={i}
                          className="p-3 rounded-lg bg-slate-950/80 border border-slate-700/60 text-xs space-y-1.5"
                        >
                          <div className="font-semibold text-cyan-300">{card.front}</div>
                          <div className="text-slate-300">{card.back}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="text-sm text-slate-400">Select or import a book to start reading.</div>
        )}
      </div>
    </div>
  );
}
