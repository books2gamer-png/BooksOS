#!/usr/bin/env bash
set -euo pipefail

# BOOKS OS — VMware-Free Direct Android Phone / Tablet Deployer (Linux & macOS)
# Zero VMware, zero root, zero bootloader unlock required.

APP_URL="${APP_URL:-https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app}"
ANDROID_DIR="${ANDROID_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)}"
APK_PATH="${1:-$ANDROID_DIR/app/build/outputs/apk/debug/app-debug.apk}"

if ! command -v adb >/dev/null 2>&1; then
  echo 'ERROR: adb not found. Install Android Platform Tools first.' >&2
  exit 1
fi

echo '==> Checking connected Android devices over USB-C / Wireless ADB...'
DEVICE_COUNT=$(adb devices | awk 'NR>1 && $2=="device" {count++} END {print count+0}')
if [[ "$DEVICE_COUNT" -eq 0 ]]; then
  echo 'ERROR: No authorized Android device detected. Enable USB Debugging and accept the RSA prompt.' >&2
  exit 1
fi

if [[ ! -f "$APK_PATH" ]] && [[ -x "$ANDROID_DIR/gradlew" ]]; then
  echo '==> Building BooksOS Companion APK via Gradle (VMware-free native build)...'
  (cd "$ANDROID_DIR" && ./gradlew assembleDebug)
fi

if [[ -f "$APK_PATH" ]]; then
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$APK_PATH"
  fi
  echo "==> Installing $APK_PATH onto Android device..."
  adb install -r "$APK_PATH"
  adb shell am start -n com.booksos.companion/.MainActivity || true
else
  echo '==> No local APK provided; opening BOOKS OS PWA directly in Android Chrome...'
fi

echo "==> Launching BOOKS OS deep link on Android: $APP_URL"
adb shell am start -a android.intent.action.VIEW -d "$APP_URL"
echo 'OK: BOOKS OS deployed directly to Android (VMware-free).'
