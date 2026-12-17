import React from "react";
import {
  Activity,
  Bot,
  BookOpen,
  Cpu,
  FolderOpen,
  Gamepad2,
  HardDriveDownload,
  Layers,
  MonitorPlay,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
  Wifi,
  CheckSquare,
  RotateCcw,
} from "lucide-react";
import type { AppWindowId } from "../../types/booksos";

export function ModuleIcon({ id, className = "w-5 h-5" }: { id: AppWindowId; className?: string }) {
  switch (id) {
    case "engine":
      return <Activity className={className} />;
    case "assistant":
      return <Bot className={className} />;
    case "gaming":
      return <Gamepad2 className={className} />;
    case "mining":
      return <Cpu className={className} />;
    case "library":
      return <BookOpen className={className} />;
    case "productivity":
      return <CheckSquare className={className} />;
    case "files":
      return <FolderOpen className={className} />;
    case "connectivity":
      return <Wifi className={className} />;
    case "security":
      return <ShieldCheck className={className} />;
    case "recovery":
      return <RotateCcw className={className} />;
    case "mobile":
      return <Smartphone className={className} />;
    case "installer":
      return <HardDriveDownload className={className} />;
    case "hub":
      return <Layers className={className} />;
    case "vmware":
      return <MonitorPlay className={className} />;
    case "linux":
      return <Terminal className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}
