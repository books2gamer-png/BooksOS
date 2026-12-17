import React from "react";
import { BooksOSProvider, useBooksOS } from "./context/BooksOSContext";
import { DesktopCanvas } from "./components/shell/DesktopCanvas";
import { LeftTaskbar } from "./components/shell/LeftTaskbar";
import { StartMenu } from "./components/shell/StartMenu";
import { DesktopWindow } from "./components/shell/DesktopWindow";
import { UniversalSearchModal } from "./components/shell/UniversalSearchModal";
import { OfflineIndicator, PWAUpdateBanner } from "./components/shell/PWAInstallButton";
import { BooksEngineApp } from "./components/apps/BooksEngineApp";
import { GamingCenterApp } from "./components/apps/GamingCenterApp";
import { MiningCenterApp } from "./components/apps/MiningCenterApp";
import { BooksAssistantApp } from "./components/apps/BooksAssistantApp";
import { LibraryApp } from "./components/apps/LibraryApp";
import { ProductivityApp } from "./components/apps/ProductivityApp";
import { FilesApp } from "./components/apps/FilesApp";
import { ConnectivityApp } from "./components/apps/ConnectivityApp";
import { BooksMobileApp } from "./components/apps/BooksMobileApp";
import { InstallerApp } from "./components/apps/InstallerApp";
import { SecurityApp } from "./components/apps/SecurityApp";
import { RecoveryApp } from "./components/apps/RecoveryApp";
import { BooksHubApp } from "./components/apps/BooksHubApp";
import { VmwareApp } from "./components/apps/VmwareApp";
import { LinuxSuiteApp } from "./components/apps/LinuxSuiteApp";
import type { AppWindowId } from "./types/booksos";

class OsErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-screen bg-[#070c18] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md p-6 rounded-2xl books-glass-strong space-y-3">
            <h1 className="text-lg font-bold text-white">BOOKS OS Recovery Notice</h1>
            <p className="text-xs text-slate-300 font-mono break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-blue-600 text-xs font-medium text-white"
            >
              Reload Desktop
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function renderModuleContent(id: AppWindowId) {
  switch (id) {
    case "engine":
      return <BooksEngineApp />;
    case "assistant":
      return <BooksAssistantApp />;
    case "gaming":
      return <GamingCenterApp />;
    case "mining":
      return <MiningCenterApp />;
    case "library":
      return <LibraryApp />;
    case "productivity":
      return <ProductivityApp />;
    case "files":
      return <FilesApp />;
    case "connectivity":
      return <ConnectivityApp />;
    case "mobile":
      return <BooksMobileApp />;
    case "installer":
      return <InstallerApp />;
    case "security":
      return <SecurityApp />;
    case "recovery":
      return <RecoveryApp />;
    case "hub":
      return <BooksHubApp />;
    case "vmware":
      return <VmwareApp />;
    case "linux":
      return <LinuxSuiteApp />;
    default:
      return null;
  }
}

function BooksOSShell() {
  const { windows } = useBooksOS();

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#070c18]">
      <DesktopCanvas />
      <LeftTaskbar />
      <StartMenu />
      <UniversalSearchModal />
      <OfflineIndicator />
      <PWAUpdateBanner />
      {windows.map((win) => (
        <DesktopWindow key={win.id} win={win}>
          {renderModuleContent(win.id)}
        </DesktopWindow>
      ))}
    </main>
  );
}

export default function App() {
  return (
    <OsErrorBoundary>
      <BooksOSProvider>
        <BooksOSShell />
      </BooksOSProvider>
    </OsErrorBoundary>
  );
}
