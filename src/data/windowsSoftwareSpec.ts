import { PUBLISHED_APP_URL } from "../lib/appUrls.ts";
import { sanitizeIsoFilename } from "../lib/validation.ts";
import { buildTarArchive } from "../utils/tarExport.ts";
import {
  buildAndroidAdbDeployBash,
  buildAndroidAdbDeployPowerShell,
  buildAndroidKvmLauncherScript,
  buildTermuxBooksOsScript,
  buildVmwareFreeAndroidReadme,
  buildWaydroidBooksOsScript,
  normalizeAndroidDeployOptions,
} from "./androidDeploySpec.ts";

export interface WindowsSoftwareDownloadItem {
  id: string;
  name: string;
  category: "Desktop App" | "Android & USB" | "Hypervisors" | "Gaming & Emulators";
  filename?: string;
  downloadUrl: string;
  external?: boolean;
  summary: string;
}

export interface WindowsDownloadOptions {
  appUrl?: string;
  garudaIsoName?: string;
  androidIsoName?: string;
}

function sanitizeUrl(raw?: string): string {
  return normalizeAndroidDeployOptions({ appUrl: raw }).appUrl || PUBLISHED_APP_URL;
}

function sanitizeGarudaIso(raw?: string): string {
  return sanitizeIsoFilename(raw || "booksos-garuda-gaming-1.0-x86_64.iso");
}

export function buildWindowsDesktopInstallerPs1(opts: WindowsDownloadOptions = {}): string {
  const appUrl = sanitizeUrl(opts.appUrl);
  return [
    "# BOOKS OS — Windows 10/11 Standalone Desktop App Installer",
    "# Creates a borderless Microsoft Edge / Google Chrome Desktop & Start Menu app shortcut.",
    "param(",
    `  [string]$AppUrl = "${appUrl}",`,
    '  [string]$AppName = "BOOKS OS"',
    ")",
    "",
    "$ErrorActionPreference = 'Stop'",
    "",
    "$browserCandidates = @(",
    '  "${env:ProgramFiles(x86)}\\Microsoft\\Edge\\Application\\msedge.exe",',
    '  "${env:ProgramFiles}\\Microsoft\\Edge\\Application\\msedge.exe",',
    '  "${env:ProgramFiles}\\Google\\Chrome\\Application\\chrome.exe",',
    '  "${env:ProgramFiles(x86)}\\Google\\Chrome\\Application\\chrome.exe"',
    ")",
    "$browserExe = $browserCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1",
    "",
    "$desktopDir = [Environment]::GetFolderPath('Desktop')",
    "$startMenuDir = Join-Path ([Environment]::GetFolderPath('Programs')) $AppName",
    "New-Item -ItemType Directory -Force -Path $startMenuDir | Out-Null",
    "",
    "if ($browserExe) {",
    '  $wsh = New-Object -ComObject WScript.Shell',
    '  foreach ($dir in @($desktopDir, $startMenuDir)) {',
    '    $lnkPath = Join-Path $dir "$AppName.lnk"',
    '    $shortcut = $wsh.CreateShortcut($lnkPath)',
    '    $shortcut.TargetPath = $browserExe',
    '    $shortcut.Arguments = "--app=$AppUrl --window-size=1440,900"',
    '    $shortcut.Description = "BOOKS OS Desktop & Cloud Environment"',
    '    $shortcut.Save()',
    "  }",
    '  Write-Host "OK: Created standalone Windows desktop app shortcuts via $browserExe" -ForegroundColor Green',
    '  Start-Process -FilePath $browserExe -ArgumentList "--app=$AppUrl --window-size=1440,900"',
    "} else {",
    '  $urlFile = Join-Path $desktopDir "$AppName.url"',
    '  Set-Content -Path $urlFile -Value "[InternetShortcut]`r`nURL=$AppUrl`r`n"',
    '  Write-Host "Edge/Chrome not found; created Desktop shortcut at $urlFile" -ForegroundColor Yellow',
    "  Start-Process $AppUrl",
    "}",
    "",
  ].join("\r\n");
}

export function buildWindowsDesktopLauncherBat(opts: WindowsDownloadOptions = {}): string {
  const appUrl = sanitizeUrl(opts.appUrl);
  return [
    "@echo off",
    "setlocal",
    "REM BOOKS OS — One-Click Windows Desktop App Launcher",
    `set "BOOKSOS_URL=${appUrl}"`,
    "",
    'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (',
    '  start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app=%BOOKSOS_URL% --window-size=1440,900',
    "  exit /b 0",
    ")",
    'if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (',
    '  start "" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" --app=%BOOKSOS_URL% --window-size=1440,900',
    "  exit /b 0",
    ")",
    'if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (',
    '  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app=%BOOKSOS_URL% --window-size=1440,900',
    "  exit /b 0",
    ")",
    'start "" "%BOOKSOS_URL%"',
    "",
  ].join("\r\n");
}

export function buildWindowsInternetShortcutUrl(opts: WindowsDownloadOptions = {}): string {
  const appUrl = sanitizeUrl(opts.appUrl);
  return [
    "[InternetShortcut]",
    `URL=${appUrl}`,
    "IconIndex=0",
    "",
  ].join("\r\n");
}

export function buildWindowsToolingWingetPs1(): string {
  return [
    "# BOOKS OS — Windows Companion & Gaming Software Installer (via Microsoft winget)",
    "# Installs Android, Hypervisor, and Emulator tools referenced in BOOKS OS directly on Windows 10/11.",
    "param(",
    "  [switch]$IncludeGamingEmulators,",
    "  [switch]$IncludeHypervisors",
    ")",
    "",
    "$ErrorActionPreference = 'Stop'",
    "",
    "if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {",
    '  Write-Error "winget is required (included in Windows 10/11 App Installer from Microsoft Store)."',
    "}",
    "",
    "$packages = @(",
    '  "Google.PlatformTools",',
    '  "Google.AndroidStudio"',
    ")",
    "",
    "if ($IncludeHypervisors) {",
    '  $packages += @("Oracle.VirtualBox", "SoftwareFreedomConservancy.QEMU")',
    "}",
    "",
    "if ($IncludeGamingEmulators) {",
    '  $packages += @("Libretro.RetroArch", "DolphinEmulator.Dolphin", "Valve.Steam")',
    "}",
    "",
    "foreach ($id in $packages) {",
    '  Write-Host "==> Installing $id..." -ForegroundColor Cyan',
    '  winget install --id $id --exact --accept-package-agreements --accept-source-agreements',
    "}",
    "",
    'Write-Host "OK: Windows companion software setup complete." -ForegroundColor Green',
    "",
  ].join("\r\n");
}

export function buildWindowsVirtualBoxPs1(opts: WindowsDownloadOptions = {}): string {
  const isoFile = sanitizeGarudaIso(opts.garudaIsoName);
  return [
    "# BOOKS OS — Windows VirtualBox UEFI VM Provisioner",
    "param(",
    `  [string]$VmName = "BooksOS-Garuda-VM",`,
    `  [string]$IsoPath = ".\\BooksOS-Linux-ISO\\out\\${isoFile}"`,
    ")",
    "",
    "$ErrorActionPreference = 'Stop'",
    '$vboxManage = "${env:ProgramFiles}\\Oracle\\VirtualBox\\VBoxManage.exe"',
    'if (-not (Test-Path $vboxManage)) { $vboxManage = "VBoxManage" }',
    "",
    'if (-not (Test-Path $IsoPath)) { Write-Error "ISO not found: $IsoPath" }',
    "",
    '$diskPath = Join-Path $HOME "VirtualBox VMs\\$VmName\\$VmName.vdi"',
    '& $vboxManage createvm --name $VmName --ostype ArchLinux_64 --register',
    '& $vboxManage modifyvm $VmName --firmware efi --cpus 4 --memory 8192 --vram 128 --graphicscontroller vmsvga --accelerate3d on --clipboard-mode bidirectional --nic1 nat --boot1 dvd --boot2 disk',
    '& $vboxManage createmedium disk --filename $diskPath --size 65536 --format VDI',
    '& $vboxManage storagectl $VmName --name "SATA" --add sata --controller IntelAhci',
    '& $vboxManage storageattach $VmName --storagectl "SATA" --port 0 --device 0 --type hdd --medium $diskPath',
    '& $vboxManage storageattach $VmName --storagectl "SATA" --port 1 --device 0 --type dvddrive --medium $IsoPath',
    '& $vboxManage startvm $VmName',
    "",
  ].join("\r\n");
}

export function buildWindowsQemuLauncherPs1(opts: WindowsDownloadOptions = {}): string {
  const isoFile = sanitizeGarudaIso(opts.garudaIsoName);
  const androidIso = sanitizeIsoFilename(opts.androidIsoName || "bliss-os.iso");
  return [
    "# BOOKS OS — Windows QEMU Launcher (Zero VMware, uses WHPX or TCG)",
    "param(",
    `  [ValidateSet("garuda", "android")]`,
    `  [string]$Target = "android",`,
    `  [string]$IsoPath = "",`,
    "  [int]$MemoryMb = 4096,",
    "  [int]$Cpus = 4,",
    "  [int]$AdbPort = 5555",
    ")",
    "",
    "$ErrorActionPreference = 'Stop'",
    'if (-not $IsoPath) {',
    `  $IsoPath = if ($Target -eq "garuda") { ".\\BooksOS-Linux-ISO\\out\\${isoFile}" } else { ".\\${androidIso}" }`,
    "}",
    '$qemuExe = "${env:ProgramFiles}\\qemu\\qemu-system-x86_64.exe"',
    'if (-not (Test-Path $qemuExe)) { $qemuExe = "qemu-system-x86_64.exe" }',
    "",
    'if (-not (Test-Path $IsoPath)) { Write-Error "ISO not found: $IsoPath" }',
    "",
    '$diskPath = Join-Path $env:LOCALAPPDATA "BooksOS\\$Target-disk.qcow2"',
    'New-Item -ItemType Directory -Force -Path (Split-Path $diskPath) | Out-Null',
    'if (-not (Test-Path $diskPath)) {',
    '  & qemu-img create -f qcow2 $diskPath 32G',
    "}",
    "",
    '$netArg = if ($Target -eq "android") { "user,id=net0,hostfwd=tcp:127.0.0.1:$AdbPort-:5555" } else { "user,id=net0" }',
    '& $qemuExe -m $MemoryMb -smp $Cpus -vga virtio -display sdl,gl=on -netdev $netArg -device virtio-net-pci,netdev=net0 -drive "file=$diskPath,if=virtio,format=qcow2" -cdrom $IsoPath',
    "",
  ].join("\r\n");
}

export function buildWindowsVmxStub(opts: WindowsDownloadOptions = {}): string {
  const isoFile = sanitizeGarudaIso(opts.garudaIsoName);
  return [
    `.encoding = "UTF-8"`,
    `config.version = "8"`,
    `virtualHW.version = "21"`,
    `displayName = "BOOKS OS — Garuda Linux Gaming"`,
    `guestOS = "other6xlinux-64"`,
    `firmware = "efi"`,
    `numvcpus = "4"`,
    `cpuid.coresPerSocket = "4"`,
    `memsize = "8192"`,
    `mks.enable3d = "TRUE"`,
    `svga.present = "TRUE"`,
    `svga.vramSize = "268435456"`,
    `vhv.enable = "TRUE"`,
    `scsi0.present = "TRUE"`,
    `scsi0.virtualDev = "pvscsi"`,
    `sata0.present = "TRUE"`,
    `sata0:1.present = "TRUE"`,
    `sata0:1.deviceType = "cdrom-image"`,
    `sata0:1.fileName = "./BooksOS-Linux-ISO/out/${isoFile}"`,
    `sata0:1.startConnected = "TRUE"`,
    `ethernet0.present = "TRUE"`,
    `ethernet0.connectionType = "nat"`,
    `ethernet0.virtualDev = "vmxnet3"`,
    `usb_xhci.present = "TRUE"`,
    `sound.present = "TRUE"`,
    `sound.autoDetect = "TRUE"`,
    `isolation.tools.copy.disable = "FALSE"`,
    `isolation.tools.paste.disable = "FALSE"`,
  ].join("\r\n");
}

export function buildWindowsSoftwareReadme(opts: WindowsDownloadOptions = {}): string {
  const appUrl = sanitizeUrl(opts.appUrl);
  const isoFile = sanitizeGarudaIso(opts.garudaIsoName);
  return [
    "# BOOKS OS — Windows Software Suite",
    "",
    `Active App URL: ${appUrl}`,
    `Target Garuda ISO: ${isoFile}`,
    "",
    "## Included Downloadable Files",
    "1. `Install-BooksOS-Windows-App.ps1` — Installs BOOKS OS as a standalone Windows 10/11 desktop app shortcut (Edge/Chrome `--app`).",
    "2. `Launch-BooksOS-Desktop.bat` — One-click Windows batch launcher.",
    "3. `BOOKS-OS-Windows.url` — Windows Desktop/Taskbar Internet Shortcut.",
    "4. `deploy_android_adb.ps1` — Builds/sideloads `BooksOS-Android-App/` to Android over USB debugging on Windows.",
    "5. `Install-Windows-Tooling.ps1` — Winget installer for Android Studio, Platform Tools (ADB), VirtualBox, QEMU, RetroArch, Dolphin, and Steam.",
    "6. `Setup-VirtualBox-Windows.ps1` — Windows `VBoxManage.exe` UEFI + 3D VM provisioner.",
    "7. `Launch-QEMU-Windows.ps1` — Zero-VMware Windows QEMU launcher for Bliss OS / Android-x86 or Garuda ISO.",
    "8. `booksos-garuda.vmx` — VMware Workstation for Windows `.vmx` guest definition.",
    "",
  ].join("\r\n");
}

export function buildWindowsSoftwareSuiteTar(opts: WindowsDownloadOptions = {}): Uint8Array {
  return buildTarArchive([
    {
      name: "Install-BooksOS-Windows-App.ps1",
      content: buildWindowsDesktopInstallerPs1(opts),
    },
    {
      name: "Launch-BooksOS-Desktop.bat",
      content: buildWindowsDesktopLauncherBat(opts),
    },
    {
      name: "BOOKS-OS-Windows.url",
      content: buildWindowsInternetShortcutUrl(opts),
    },
    {
      name: "deploy_android_adb.ps1",
      content: buildAndroidAdbDeployPowerShell({ appUrl: sanitizeUrl(opts.appUrl) }),
    },
    {
      name: "Install-Windows-Tooling.ps1",
      content: buildWindowsToolingWingetPs1(),
    },
    {
      name: "Setup-VirtualBox-Windows.ps1",
      content: buildWindowsVirtualBoxPs1(opts),
    },
    {
      name: "Launch-QEMU-Windows.ps1",
      content: buildWindowsQemuLauncherPs1(opts),
    },
    {
      name: "booksos-garuda.vmx",
      content: buildWindowsVmxStub(opts) + "\r\n",
    },
    {
      name: "README_WINDOWS_SOFTWARE.md",
      content: buildWindowsSoftwareReadme(opts),
    },
  ]);
}

export function buildVmwareFreeAndroidKitTar(opts: WindowsDownloadOptions = {}): Uint8Array {
  const androidOpts = {
    appUrl: sanitizeUrl(opts.appUrl),
    androidIsoName: opts.androidIsoName || "bliss-os.iso",
  };
  return buildTarArchive([
    {
      name: "deploy_android_adb.sh",
      content: buildAndroidAdbDeployBash(androidOpts),
      executable: true,
    },
    {
      name: "deploy_android_adb.ps1",
      content: buildAndroidAdbDeployPowerShell(androidOpts),
    },
    {
      name: "deploy_termux_booksos.sh",
      content: buildTermuxBooksOsScript(androidOpts),
      executable: true,
    },
    {
      name: "setup_waydroid_booksos.sh",
      content: buildWaydroidBooksOsScript(androidOpts),
      executable: true,
    },
    {
      name: "launch_android_kvm.sh",
      content: buildAndroidKvmLauncherScript(androidOpts),
      executable: true,
    },
    {
      name: "README_VMWARE_FREE_ANDROID.md",
      content: buildVmwareFreeAndroidReadme(androidOpts),
    },
  ]);
}

export function getWindowsSoftwareCatalog(
  garudaIsoName = "booksos-garuda-gaming-1.0-x86_64.iso"
): WindowsSoftwareDownloadItem[] {
  const isoParam = encodeURIComponent(sanitizeGarudaIso(garudaIsoName));
  return [
    {
      id: "win_suite_tar",
      name: "BOOKS OS Windows Software Suite (.tar)",
      category: "Desktop App",
      filename: "booksos-windows-software-suite.tar",
      downloadUrl: `/api/downloads/booksos-windows-software-suite.tar?iso=${isoParam}`,
      summary: "All-in-one archive with desktop app installer, .bat launcher, ADB deployer, Winget setup, VirtualBox, QEMU, and VMware configs.",
    },
    {
      id: "win_app_ps1",
      name: "Windows Desktop App Installer (.ps1)",
      category: "Desktop App",
      filename: "Install-BooksOS-Windows-App.ps1",
      downloadUrl: "/api/downloads/Install-BooksOS-Windows-App.ps1",
      summary: "Creates Windows Desktop & Start Menu shortcuts launching BOOKS OS as a standalone Edge/Chrome desktop window.",
    },
    {
      id: "win_app_bat",
      name: "Windows Quick App Launcher (.bat)",
      category: "Desktop App",
      filename: "Launch-BooksOS-Desktop.bat",
      downloadUrl: "/api/downloads/Launch-BooksOS-Desktop.bat",
      summary: "Double-click Windows batch file that launches BOOKS OS in standalone app mode without changing PowerShell policy.",
    },
    {
      id: "win_app_url",
      name: "Windows Desktop App Shortcut (.url)",
      category: "Desktop App",
      filename: "BOOKS-OS-Windows.url",
      downloadUrl: "/api/downloads/BOOKS-OS-Windows.url",
      summary: "Standard Windows Internet Shortcut file ready to drag onto your Desktop or Taskbar.",
    },
    {
      id: "win_winget_ps1",
      name: "Windows Winget Tooling Installer (.ps1)",
      category: "Desktop App",
      filename: "Install-Windows-Tooling.ps1",
      downloadUrl: "/api/downloads/Install-Windows-Tooling.ps1",
      summary: "Installs Android Studio, ADB Platform Tools, VirtualBox, QEMU, RetroArch, Dolphin, and Steam via winget.",
    },
    {
      id: "win_android_src",
      name: "BooksOS Android Companion Source (.tar)",
      category: "Android & USB",
      filename: "BooksOS-Android-App.tar",
      downloadUrl: "/api/downloads/BooksOS-Android-App.tar",
      summary: "Complete Kotlin/Gradle project (`BooksOS-Android-App/`) ready to extract and open in Android Studio on Windows.",
    },
    {
      id: "win_adb_ps1",
      name: "Windows Android USB Deployer (.ps1)",
      category: "Android & USB",
      filename: "deploy_android_adb.ps1",
      downloadUrl: "/api/downloads/deploy_android_adb.ps1",
      summary: "Zero-VMware PowerShell script that builds, verifies SHA-256, and sideloads the companion APK via adb.exe.",
    },
    {
      id: "win_android_studio",
      name: "Android Studio for Windows (Official)",
      category: "Android & USB",
      downloadUrl: "https://developer.android.com/studio#downloads",
      external: true,
      summary: "Official Windows IDE & Gradle builder for compiling BooksOS-Android-App into an APK.",
    },
    {
      id: "win_platform_tools",
      name: "Android SDK Platform-Tools Windows (.zip)",
      category: "Android & USB",
      downloadUrl: "https://dl.google.com/android/repository/platform-tools-latest-windows.zip",
      external: true,
      summary: "Official Google direct Windows ZIP download containing adb.exe and fastboot.exe.",
    },
    {
      id: "win_vbox_ps1",
      name: "Windows VirtualBox Provisioner (.ps1)",
      category: "Hypervisors",
      filename: "Setup-VirtualBox-Windows.ps1",
      downloadUrl: `/api/downloads/Setup-VirtualBox-Windows.ps1?iso=${isoParam}`,
      summary: "Windows PowerShell VBoxManage.exe script configuring UEFI + VMSVGA 3D + 64 GB VDI for Garuda ISO.",
    },
    {
      id: "win_qemu_ps1",
      name: "Windows QEMU Launcher (.ps1)",
      category: "Hypervisors",
      filename: "Launch-QEMU-Windows.ps1",
      downloadUrl: `/api/downloads/Launch-QEMU-Windows.ps1?iso=${isoParam}`,
      summary: "Zero-VMware Windows QEMU script supporting Bliss OS / Android-x86 (with ADB port 5555) or Garuda ISO.",
    },
    {
      id: "win_vmx",
      name: "VMware Workstation Profile (.vmx)",
      category: "Hypervisors",
      filename: "booksos-garuda.vmx",
      downloadUrl: `/api/downloads/booksos-garuda.vmx?iso=${isoParam}`,
      summary: "Pre-configured UEFI + SVGA 3D + vmxnet3 guest descriptor for VMware Workstation Pro on Windows.",
    },
    {
      id: "win_vmware_phone_ps1",
      name: "Windows VMware Phone Bridge (.ps1)",
      category: "Hypervisors",
      filename: "Start-VMware-Phone-Bridge.ps1",
      downloadUrl: "/api/downloads/Start-VMware-Phone-Bridge.ps1",
      summary: "Starts VMware Workstation vmrest API & enables VNC remote display so your phone can control desktop VMs.",
    },
    {
      id: "win_vmware_phone_tar",
      name: "Phone VMware App & Bridge Kit (.tar)",
      category: "Hypervisors",
      filename: "booksos-vmware-phone-app-kit.tar",
      downloadUrl: `/api/downloads/booksos-vmware-phone-app-kit.tar?iso=${isoParam}`,
      summary: "Complete bundle with Windows/Linux VMware phone bridge scripts, Termux .vmdk phone runner, and VNC .vmx profile.",
    },
    {
      id: "win_vbox_ext",
      name: "Oracle VirtualBox for Windows",
      category: "Hypervisors",
      downloadUrl: "https://www.virtualbox.org/wiki/Downloads",
      external: true,
      summary: "Official Windows installer for VirtualBox (free open-source x86_64 hypervisor).",
    },
    {
      id: "win_qemu_ext",
      name: "QEMU 64-bit Windows Installer",
      category: "Hypervisors",
      downloadUrl: "https://qemu.weilnetz.de/w64/",
      external: true,
      summary: "Official 64-bit Windows QEMU binaries linked from qemu.org for VMware-free virtualization.",
    },
    {
      id: "win_vmware_ext",
      name: "VMware Workstation Pro (Windows)",
      category: "Hypervisors",
      downloadUrl: "https://www.vmware.com/products/desktop-hypervisor/workstation-and-fusion",
      external: true,
      summary: "Broadcom VMware Desktop Hypervisor download page for Windows.",
    },
    {
      id: "win_retroarch_ext",
      name: "RetroArch for Windows",
      category: "Gaming & Emulators",
      downloadUrl: "https://www.retroarch.com/?page=platforms",
      external: true,
      summary: "Official Windows 64-bit installer for the cross-platform emulation hub.",
    },
    {
      id: "win_dolphin_ext",
      name: "Dolphin Emulator (Windows x64)",
      category: "Gaming & Emulators",
      downloadUrl: "https://dolphin-emu.org/download/",
      external: true,
      summary: "Official GameCube & Wii emulator Windows builds.",
    },
    {
      id: "win_pcsx2_ext",
      name: "PCSX2 (Windows Installer)",
      category: "Gaming & Emulators",
      downloadUrl: "https://pcsx2.net/downloads/",
      external: true,
      summary: "Official PlayStation 2 emulator Windows builds.",
    },
    {
      id: "win_rpcs3_ext",
      name: "RPCS3 (Windows 64-bit)",
      category: "Gaming & Emulators",
      downloadUrl: "https://rpcs3.net/download",
      external: true,
      summary: "Official PlayStation 3 emulator Windows builds.",
    },
    {
      id: "win_steam_ext",
      name: "Steam for Windows",
      category: "Gaming & Emulators",
      downloadUrl: "https://store.steampowered.com/about/",
      external: true,
      summary: "Official Steam Windows client download.",
    },
  ];
}
