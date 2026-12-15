# BooksOS-Firmware — AOSP Foundation Repository

**Project:** BooksOS (`BOOKSOS`)
**Verified Base Branch:** `android17-qpr2-release` (Android 17 QPR2, API 37.2)
**Initial Virtual Target:** `aosp_cf_x86_64_only_phone` (Generic Cuttlefish)
**Physical Device Target:** UNDECIDED (Blocked pending Device Qualification Report)

## Modular Architecture
- `manifest/`: AOSP `repo` manifest overlays and snapshot pinning workflow.
- `build/`: Reproducible AOSP initialization, unmodified Cuttlefish baseline build, boot verification, and BooksOS product Makefiles.
- `device/booksos/generic/`: Cuttlefish-inherited generic product target (`booksos_cf_x86_64`) without fabricated hardware/vendor/kernel binaries.
- `packages/apps/`: Independently maintainable BooksOS user-space system apps (`BooksOSLauncher`, and future `BooksOSAI`, `BooksOSGaming`, `BooksOSLibrary`, `BooksOSProductivity`, `BooksOSCompute`).
- `frameworks/booksos/`: Resource overlays for BooksOS SystemUI & branding.
- `security/`: SELinux enforcing rules, AVB 2.0 policy, and release signing documentation.
- `docs/`: Authorized `INITIAL_DEVELOPMENT_PLAN.md`, hardware qualification gate, build reports, milestone tracker, and security policy.

> Blockchain remains undecided and is excluded from core OS dependencies.
