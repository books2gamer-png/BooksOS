import React, { useRef } from "react";
import { Maximize2, Minimize2, Minus, X } from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";
import type { OsWindowState } from "../../types/booksos";
import { ModuleIcon } from "./ModuleIcon";

interface DesktopWindowProps {
  win: OsWindowState;
  children: React.ReactNode;
}

export function DesktopWindow({ win, children }: DesktopWindowProps) {
  const {
    activeWindowId,
    focusWindow,
    minimizeWindow,
    toggleMaximizeWindow,
    closeWindow,
    moveWindow,
  } = useBooksOS();

  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  if (!win.isOpen || win.isMinimized) return null;

  const isActive = activeWindowId === win.id;

  const onPointerDownTitle = (e: React.PointerEvent<HTMLDivElement>) => {
    if (win.isMaximized || window.innerWidth < 768) return;
    if ((e.target as HTMLElement).closest("button")) return;
    focusWindow(win.id);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
    };
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  };

  const onPointerMoveTitle = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextX = Math.max(72, Math.min(window.innerWidth - 260, dragRef.current.origX + dx));
    const nextY = Math.max(8, Math.min(window.innerHeight - 120, dragRef.current.origY + dy));
    moveWindow(win.id, nextX, nextY);
  };

  const onPointerUpTitle = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
  };

  const desktopStyle: React.CSSProperties = win.isMaximized
    ? {
        left: "72px",
        top: "10px",
        right: "10px",
        bottom: "10px",
        zIndex: win.zIndex,
      }
    : {
        left: `${win.x}px`,
        top: `${win.y}px`,
        width: `min(${win.width}px, calc(100vw - 92px))`,
        height: `min(${win.height}px, calc(100vh - 28px))`,
        zIndex: win.zIndex,
      };

  return (
    <section
      aria-label={win.title}
      onMouseDown={() => focusWindow(win.id)}
      style={typeof window !== "undefined" && window.innerWidth >= 768 ? desktopStyle : { zIndex: win.zIndex }}
      className={`fixed inset-x-2 top-2 bottom-16 md:inset-auto rounded-2xl books-glass-strong flex flex-col overflow-hidden transition-shadow ${
        isActive
          ? "border-blue-400/35 shadow-2xl shadow-black/60"
          : "border-slate-500/20 shadow-xl shadow-black/40"
      }`}
    >
      {/* Draggable Title Bar */}
      <header
        onPointerDown={onPointerDownTitle}
        onPointerMove={onPointerMoveTitle}
        onPointerUp={onPointerUpTitle}
        onDoubleClick={() => toggleMaximizeWindow(win.id)}
        className="h-11 shrink-0 px-4 border-b border-slate-400/15 bg-slate-950/60 flex items-center justify-between gap-4 cursor-grab active:cursor-grabbing select-none"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-blue-300 shrink-0">
            <ModuleIcon id={win.id} className="w-4 h-4" />
          </span>
          <h2 className="text-sm font-semibold text-slate-100 truncate">
            {win.title}
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => minimizeWindow(win.id)}
            aria-label={`Minimize ${win.title}`}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => toggleMaximizeWindow(win.id)}
            aria-label={win.isMaximized ? `Restore ${win.title}` : `Maximize ${win.title}`}
            className="hidden md:flex w-8 h-8 rounded-lg items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
          >
            {win.isMaximized ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => closeWindow(win.id)}
            aria-label={`Close ${win.title}`}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-300 hover:bg-rose-500/20 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Module Body */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden bg-[#081020]/70">
        {children}
      </div>
    </section>
  );
}
