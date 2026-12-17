# Installing BOOKS OS Companion Launcher on Your Android Phone (Windows USB Debugging)

This standalone user-space Android project (`com.booksos.companion`) runs safely on stock Android (tested layout target: Android 15 / SDK 35, `minSdk = 26`), including the **NUU N21**, **without unlocking the bootloader, rooting, or flashing system partitions**.

## Option A — Fastest Install (PWA via Chrome on Your Phone)
1. Open this URL in **Chrome** on your phone:
   `https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app`
2. Tap **Install BOOKS OS App** inside the taskbar / tray (or Chrome menu **⋮** -> **Add to Home screen** -> **Install**).

## Option B — Build & Sideload the Android Launcher APK from Windows
1. Open the `BooksOS-Android-App` folder in **Android Studio** on Windows (download Project Files / sync locally).
2. Let Gradle sync, then run **Build -> Build Bundle(s) / APK(s) -> Build APK(s)** (or in PowerShell inside `BooksOS-Android-App`: `.\gradlew.bat assembleDebug`).
3. Make sure your phone is connected via USB with **USB debugging** authorized (`adb devices` shows `device`).
4. Install the APK onto your phone from Windows PowerShell:

```powershell
adb install -r app\build\outputs\apk\debug\app-debug.apk
```

5. Open **BOOKS OS** on your phone. Optionally, press your phone's Home button or visit **Settings -> Apps -> Default apps -> Home app** to select **BOOKS OS** as your launcher without modifying Android system firmware.

## Option C — One-Command VMware-Free Deploy Script
Run directly from `BooksOS-Android-App/` with USB debugging connected (no VMware, no root):
- **Windows PowerShell**: `.\deploy_android_adb.ps1`
- **Linux / macOS**: `bash ./deploy_android_adb.sh`

For **Termux (self-hosted on phone)**, **Waydroid (native Linux Android container)**, or **QEMU/KVM (Bliss OS / Android-x86)**, download `booksos-vmware-free-android-kit.tar` inside **BOOKS Mobile → VMware-Free Deploy Kit**.

