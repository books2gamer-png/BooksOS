# BooksOS SELinux Policy Standards

- **Mode**: `enforcing` required on all `user` builds and milestone verification builds (`BOARD_SELINUX_ENFORCING := true`).
- **Rule Hygiene**:
  - Never add broad `permissive` domain exemptions.
  - Never allow untrusted apps (`untrusted_app`) direct access to block devices, `/dev/kvm`, kernel debugfs, or raw compute daemons.
  - System BooksOS components (`BooksOSLauncher`, future privileged services) must run under explicitly scoped SELinux domains (`priv_app` / dedicated service domain) audited via `audit2allow` review.
