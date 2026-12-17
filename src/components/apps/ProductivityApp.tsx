import React, { useEffect, useState } from "react";
import { CheckCircle2, Circle, Clock, Plus, Trash2 } from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import type { TaskItem } from "../../types/booksos";

export function ProductivityApp() {
  const {
    notes,
    saveNote,
    deleteNote,
    tasks,
    addTask,
    cycleTaskStatus,
    deleteTask,
    setUnsavedWork,
  } = useBooksOS();

  const [tab, setTab] = useState<"tasks" | "notes">("tasks");
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState<TaskItem["priority"]>("medium");

  const [activeNoteId, setActiveNoteId] = useState<string>(notes[0]?.id ?? "");
  const activeNote = notes.find((n) => n.id === activeNoteId) ?? notes[0];
  const [noteTitle, setNoteTitle] = useState(activeNote?.title ?? "");
  const [noteContent, setNoteContent] = useState(activeNote?.content ?? "");

  const isNoteDirty = Boolean(
    activeNote && (noteTitle !== activeNote.title || noteContent !== activeNote.content)
  );

  useEffect(() => {
    setUnsavedWork("notes", isNoteDirty);
    return () => setUnsavedWork("notes", false);
  }, [isNoteDirty, setUnsavedWork]);

  useEffect(() => {
    if (!activeNote) {
      setNoteTitle("");
      setNoteContent("");
      return;
    }
    if (!isNoteDirty) {
      setNoteTitle(activeNote.title);
      setNoteContent(activeNote.content);
    }
  }, [activeNote?.id, activeNote?.title, activeNote?.content]);

  const handleSelectNote = (id: string) => {
    const found = notes.find((n) => n.id === id);
    if (!found) return;
    setActiveNoteId(found.id);
    setNoteTitle(found.title);
    setNoteContent(found.content);
  };

  const handleNewNote = async () => {
    const id = `note_${Date.now()}`;
    await saveNote({
      id,
      title: "Untitled Engineering Note",
      content: "",
      projectId: "proj_booksos_v1",
      updatedAt: new Date().toISOString(),
    });
    setActiveNoteId(id);
    setNoteTitle("Untitled Engineering Note");
    setNoteContent("");
  };

  const doneCount = tasks.filter((t) => t.status === "done").length;

  return (
    <div className="p-5 md:p-6 space-y-5 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-400/15 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white">BOOKS Productivity Workspace</h3>
          <p className="text-xs text-slate-400 mt-1">
            {doneCount} of {tasks.length} tasks completed · {notes.length} workspace notes
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-700/50">
          <button
            type="button"
            onClick={() => setTab("tasks")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              tab === "tasks" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Tasks & Projects
          </button>
          <button
            type="button"
            onClick={() => setTab("notes")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              tab === "notes" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Markdown Notes
          </button>
        </div>
      </div>

      {tab === "tasks" && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newTaskTitle.trim()) return;
              await addTask(newTaskTitle, newTaskPriority);
              setNewTaskTitle("");
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Add a project task or milestone deliverable..."
              className="flex-1 min-w-[220px] bg-slate-900/80 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-500"
            />
            <select
              value={newTaskPriority}
              onChange={(e) => setNewTaskPriority(e.target.value as TaskItem["priority"])}
              className="bg-slate-900/80 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200"
            >
              <option value="low">Low Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="high">High Priority</option>
            </select>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Task</span>
            </button>
          </form>

          <div className="space-y-2">
            {tasks.map((task) => (
              <div
                key={task.id}
                className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-700/45 flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => void cycleTaskStatus(task.id)}
                  className="flex items-center gap-3 text-left flex-1 min-w-0"
                >
                  {task.status === "done" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : task.status === "in_progress" ? (
                    <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                  <span
                    className={`text-xs truncate ${
                      task.status === "done" ? "line-through text-slate-500" : "text-slate-100"
                    }`}
                  >
                    {task.title}
                  </span>
                </button>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[11px] font-mono text-slate-400 capitalize">
                    {task.priority} · {task.status.replace("_", " ")}
                  </span>
                  <button
                    type="button"
                    onClick={() => void deleteTask(task.id)}
                    aria-label={`Delete ${task.title}`}
                    className="text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "notes" && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-4 space-y-2">
            <button
              type="button"
              onClick={() => void handleNewNote()}
              className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Note</span>
            </button>
            {notes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => handleSelectNote(n.id)}
                className={`w-full text-left p-3 rounded-xl border text-xs ${
                  activeNote?.id === n.id
                    ? "bg-blue-600/20 border-blue-400/45 text-white"
                    : "bg-slate-900/55 border-slate-700/40 text-slate-300"
                }`}
              >
                <div className="font-semibold truncate">{n.title}</div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                  {n.content.slice(0, 50) || "Empty note"}
                </div>
              </button>
            ))}
          </div>

          <div className="md:col-span-8 space-y-3">
            {activeNote ? (
              <>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    className="flex-1 bg-slate-900/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm font-semibold text-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void saveNote({
                        ...activeNote,
                        title: noteTitle || "Untitled Note",
                        content: noteContent,
                      })
                    }
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteNote(activeNote.id)}
                    aria-label="Delete note"
                    className="p-2 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={12}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  className="w-full bg-slate-950/70 border border-slate-700/70 rounded-xl p-3.5 text-xs font-mono text-slate-200 leading-relaxed"
                />
              </>
            ) : (
              <div className="text-xs text-slate-400">Create a note to get started.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
