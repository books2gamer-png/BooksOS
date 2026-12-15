import React, { useState } from "react";
import { BookOpen, Bookmark, Sparkles, Star, Upload } from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";

interface Flashcard {
  front: string;
  back: string;
}

export function LibraryApp() {
  const { books, addBook, updateBookProgress, toggleBookFavorite } = useBooksOS();
  const [selectedId, setSelectedId] = useState<string>(books[0]?.id ?? "");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [qaInput, setQaInput] = useState("");
  const [aiError, setAiError] = useState<string | null>(null);

  const selectedBook = books.find((b) => b.id === selectedId) ?? books[0];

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
    setAiLoading(true);
    setAiError(null);
    setAiResult(null);
    setFlashcards([]);

    try {
      const resp = await fetch("/api/ai/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
        setFlashcards(Array.isArray(data.flashcards) ? data.flashcards : []);
      } else {
        setAiResult(data.text || "");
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
          {books.map((book) => (
            <button
              key={book.id}
              type="button"
              onClick={() => {
                setSelectedId(book.id);
                setAiResult(null);
                setFlashcards([]);
              }}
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
                </div>
              </div>
            </button>
          ))}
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
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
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
                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
                  >
                    Summarize
                  </button>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void runReadingAi("explain")}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
                  >
                    Explain
                  </button>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void runReadingAi("flashcards")}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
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
                  className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-medium text-white"
                >
                  Ask
                </button>
              </div>

              {aiLoading && <div className="text-xs font-mono text-slate-400">Analyzing document...</div>}
              {aiError && <div className="text-xs text-rose-300">{aiError}</div>}
              {aiResult && (
                <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {aiResult}
                </div>
              )}
              {flashcards.length > 0 && (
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
          </>
        ) : (
          <div className="text-sm text-slate-400">Select or import a book to start reading.</div>
        )}
      </div>
    </div>
  );
}
