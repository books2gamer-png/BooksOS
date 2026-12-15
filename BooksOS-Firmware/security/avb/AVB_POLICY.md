# BooksOS Verified Boot (AVB 2.0) Policy

## Core Rules
1. **Verified Boot Preservation**: BooksOS never ships firmware or scripts that disable `dm-verity` or AVB verification on release builds.
2. **Key Separation**:
   - Generic Cuttlefish `userdebug` builds use standard AOSP test keys strictly for local virtual-device testing.
   - Public/beta `user` releases must be signed with hardware-backed or offline-stored BooksOS release keys (`avbtool`, `sign_target_files_apks`).
   - Private signing keys must never be committed to Git.
3. **Rollback Protection**: Increment `avb_rollback_index` monotonically for every signed OTA release once physical target bring-up begins.
