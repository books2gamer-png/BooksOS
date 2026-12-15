# Physical Device Hardware Porting & Qualification Strategy (Phase 5+)

Physical phone porting **cannot start** until a target device is explicitly selected. BooksOS follows this mandatory 5-stage hardware compatibility process without fabricating device trees, kernels, drivers, or partition tables.

## Stage 1 — Identify Device and Bootloader
- **OEM / Model:** `[Pending selection]`
- **Exact Codename / Variant:** `[Pending selection]`
- **Launch Android Version / SoC:** `[Pending selection]`
- [ ] Verify official bootloader unlock eligibility (no exploit-based unlocking).
- [ ] Archive verified factory/stock firmware package and confirmed recovery/restore procedure before any testing.

## Stage 2 — Qualify Kernel and Vendor Support
- [ ] Locate upstream/OEM GPL kernel source, device tree, vendor components, and compatible HAL/VINTF interfaces.
- [ ] Verify GKI (`Generic Kernel Image`) and vendor kernel modules match the actual supported kernel interface (KMI).
- [ ] Confirm driver support for cellular (RIL/IMS), Wi-Fi, Bluetooth, GPU (Vulkan), camera, audio, and biometrics.

## Stage 3 — Map Partitions and Boot Architecture
- [ ] Inspect actual stock firmware to map `boot`, `vendor_boot`, `init_boot`, `system`, `vendor`, and A/B dynamic (`super`) partitions where present.
- [ ] Confirm AVB rollback indices, slot metadata, and custom key (`avb_custom_key`) relocking behavior.

## Stage 4 — Build and Test Device Firmware
- [ ] Create qualified device/vendor manifests referencing verified hardware sources only.
- [ ] Compile firmware, execute controlled test boots on a dedicated test device, validate hardware subsystems, and inspect `logcat` / `dmesg` / SELinux denials.

## Stage 5 — Secure and Release
- [ ] Validate Android Verified Boot (AVB 2.0) and SELinux `enforcing` mode.
- [ ] Sign target-files and OTA packages with release keys (never committed to source control).
- [ ] Verify recovery flow, A/B OTA updates, and compatibility test suite (CTS/VTS) results prior to release.
