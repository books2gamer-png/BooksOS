# BooksOS Firmware — Initial AOSP Development Plan

**Scope:** Generic AOSP Foundation  
**Device Target:** Undecided  
**Authorized Scope:** Phase 0–1  

## 1. Initial Engineering Decisions

| Component | BooksOS Decision |
| --- | --- |
| Operating system | AOSP |
| Initial build | Cuttlefish virtual Android device |
| AOSP branch | `android17-qpr2-release` |
| Development build | `userdebug` |
| Initial architecture | `x86_64` Cuttlefish |
| System interface | Custom BooksOS System UI |
| AI | Gemini integration |
| Gaming | Native gaming environment and emulator framework |
| Compute | Modular, user-authorized compute |
| Blockchain | Undecided; not a core dependency |
| Physical phone | Not selected |
| Firmware flashing | Blocked pending device qualification |

## 2. Source Manifest Pinning Rule
`android17-qpr2-release` serves as the verified upstream AOSP release branch (`https://android.googlesource.com/platform/manifest`). Every build must capture and pin an exact manifest revision snapshot (`repo manifest -r -o manifest/snapshots/pinned-<branch>-<timestamp>.xml` via `build/scripts/init_aosp.sh`) rather than allowing a floating branch head to silently mutate builds.

## 3. Cuttlefish Baseline vs. Physical Phone Firmware
The initial `aosp_cf_x86_64_only_phone` and `booksos_cf_x86_64` Cuttlefish builds produce genuine bootable virtual Android images for engineering and integration testing, **not** physical phone firmware. Any physical phone port requires its own hardware qualification report (`docs/DEVICE_QUALIFICATION_TEMPLATE.md`), verified device configuration, compatible kernel/GKI match, vendor components, boot sequence, and partition layout.
