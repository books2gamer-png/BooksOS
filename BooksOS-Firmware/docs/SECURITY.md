# BooksOS Firmware Security Architecture

1. **SELinux**: Enforcing mode (`BOARD_SELINUX_ENFORCING := true`) across system, vendor, and BooksOS user-space domains.
2. **Android Verified Boot (AVB 2.0)**: `dm-verity` and hashtree verification remain enabled. Release keys are never checked into source control.
3. **Bootloader Lock State Disclosure**:
   - Unlocked bootloader (`ORANGE` state): Required only during development/flashing; user-visible warning shown on boot.
   - Relocked bootloader (`YELLOW` state): Supported only on devices verified to accept custom AVB root keys (`avb_custom_key`) without destructive wipe loops or anti-rollback bricks.
4. **Module Isolation**:
   - AI, Gaming, Emulators, Library, Productivity, and optional Compute run as sandboxed user-space packages/services with explicit user permission gates.
   - Blockchain features remain undecided and excluded from core OS TCB.
5. **No Automated Flashing**: No scripts inside `BooksOS-Firmware/` invoke `fastboot flash` or `fastboot flashing unlock`.
