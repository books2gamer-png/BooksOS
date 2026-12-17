# BOOKS OS — VMware-Free Direct Android Deployer (Windows PowerShell)
# Zero VMware, zero root, zero bootloader unlock required.
param(
  [string]$AppUrl = "https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app",
  [string]$AndroidDir = "$PSScriptRoot",
  [string]$ApkPath = "$PSScriptRoot\app\build\outputs\apk\debug\app-debug.apk"
)

$ErrorActionPreference = 'Stop'

$adbCmd = Get-Command adb -ErrorAction SilentlyContinue
if (-not $adbCmd) {
  Write-Error 'adb.exe not found in PATH. Install Android Platform Tools or add it to PATH.'
}

Write-Host '==> Checking authorized Android devices...' -ForegroundColor Cyan
$devices = adb devices | Select-String '\tdevice$'
if (-not $devices) {
  Write-Error 'No authorized Android device detected. Enable USB debugging and authorize this PC.'
}

if (-not (Test-Path $ApkPath) -and (Test-Path (Join-Path $AndroidDir 'gradlew.bat'))) {
  Write-Host '==> Building debug APK with Gradle...' -ForegroundColor Cyan
  Push-Location $AndroidDir
  try { .\gradlew.bat assembleDebug } finally { Pop-Location }
}

if (Test-Path $ApkPath) {
  $hash = (Get-FileHash -Algorithm SHA256 $ApkPath).Hash
  Write-Host "APK SHA-256: $hash" -ForegroundColor Green
  adb install -r $ApkPath
  adb shell am start -n com.booksos.companion/.MainActivity | Out-Null
} else {
  Write-Host 'No local APK found; opening PWA in Android browser.' -ForegroundColor Yellow
}

adb shell am start -a android.intent.action.VIEW -d $AppUrl
Write-Host 'OK: BOOKS OS deployed directly to Android (VMware-free).' -ForegroundColor Green
