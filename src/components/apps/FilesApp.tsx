import React, { useState } from "react";
import { FileText, Search, Trash2, Upload } from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import type { FileEntry } from "../../types/booksos";

const FILE_CATEGORIES = ["All", "Documents", "Books", "Images", "Games", "Archives", "ISO Images"] as const;

export function FilesApp() {
  const { files, addLocalFile, renameFile, deleteFile } = useBooksOS();
  const [category, setCategory] = useState<string>("All");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(files[0]?.id ?? "");

  const filtered = files.filter((f) => {
    const matchesCat = category === "All" || f.category === category;
    const matchesQuery =
      !query.trim() ||
      f.name.toLowerCase().includes(query.toLowerCase()) ||
      f.path.toLowerCase().includes(query.toLowerCase());
    return matchesCat && matchesQuery;
  });

  const selectedFile = files.find((f) => f.id === selectedId) ?? filtered[0];

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    let previewText: string | undefined;
    if (file.size < 256 * 1024 && !file.type.startsWith("image/")) {
      previewText = (await file.text()).slice(0, 4000);
    }
    const entry: FileEntry = {
      id: `file_${Date.now()}`,
      name: file.name,
      category: file.name.endsWith(".iso") ? "ISO Images" : "Documents",
      sizeLabel:
        file.size > 1024 * 1024
          ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
          : `${Math.max(1, Math.round(file.size / 1024))} KB`,
      path: `/home/books/Imports/${file.name}`,
      favorite: false,
      modified: new Date().toISOString().slice(0, 10),
      previewText,
    };
    addLocalFile(entry);
    setSelectedId(entry.id);
  };

  return (
    <div className="p-5 md:p-6 space-y-4 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-400/15 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white">Files & Storage Center</h3>
          <p className="text-xs text-slate-400 mt-1">
            Scoped browser file workspace · Import local files to inspect metadata and text previews
          </p>
        </div>

        <label className="cursor-pointer flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white">
          <Upload className="w-3.5 h-3.5" />
          <span>Import Local File</span>
          <input type="file" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search files and paths..."
            className="w-full bg-slate-900/70 border border-slate-700/60 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto">
          {FILE_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap ${
                category === c ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white bg-slate-900/60"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 space-y-2">
          {filtered.map((file) => (
            <div
              key={file.id}
              onClick={() => setSelectedId(file.id)}
              className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between gap-3 ${
                selectedFile?.id === file.id
                  ? "bg-blue-600/15 border-blue-400/40"
                  : "bg-slate-900/55 border-slate-700/40 hover:border-slate-600"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <FileText className="w-4 h-4 text-blue-300 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{file.name}</div>
                  <div className="text-[11px] font-mono text-slate-400 truncate">{file.path}</div>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                  {file.sizeLabel}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteFile(file.id);
                  }}
                  aria-label={`Delete ${file.name}`}
                  className="text-slate-500 hover:text-rose-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 p-4 rounded-xl bg-slate-900/65 border border-slate-700/45 space-y-3">
          {selectedFile ? (
            <>
              <div className="text-xs font-bold text-white">File Inspector</div>
              <input
                type="text"
                value={selectedFile.name}
                onChange={(e) => renameFile(selectedFile.id, e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
              />
              <div className="text-[11px] text-slate-400 space-y-1 font-mono">
                <div>Category: {selectedFile.category}</div>
                <div>Size: {selectedFile.sizeLabel}</div>
                <div>Modified: {selectedFile.modified}</div>
              </div>
              {selectedFile.previewText ? (
                <pre className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-300 overflow-x-auto max-h-56">
                  {selectedFile.previewText}
                </pre>
              ) : (
                <div className="text-xs text-slate-400">
                  Binary or media preview unavailable in scoped text inspector.
                </div>
              )}
            </>
          ) : (
            <div className="text-xs text-slate-400">Select a file to inspect its details.</div>
          )}
        </div>
      </div>
    </div>
  );
}
