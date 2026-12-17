# BooksOS Security Specification & Invariants

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}` and its subcollections (`workspaces`, `enginePolicy`, `books`, `notes`, `tasks`, `snapshots`, `notifications`, `aiConversations`, `auditEvents`) is readable and writable exclusively by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Admin RBAC Isolation (`systemConfig` & `admins`)**: Only the verified bootstrapped admin (`request.auth.token.email == 'administrator112326@gmail.com' && request.auth.token.email_verified == true`) or a verified admin listed in `/admins/{uid}` may create, update, or delete `/systemConfig/garudaIso` and its `moduleOverrides` / `revisions` / `integrationStatus`. Standard authenticated users may read `/systemConfig/garudaIso` and `moduleOverrides` (which contain zero PII).
3. **Immutable Audit Trails (`auditEvents`)**: Both `/users/{userId}/auditEvents/{eventId}` and `/systemConfig/garudaIso/auditEvents/{eventId}` are append-only (`allow create`, zero `update` or `delete`) with `actorUid == request.auth.uid` / `ownerId == request.auth.uid` and `createdAt == request.time`.
4. **Release Channel Promotion Gates (`releases`)**: `DEVELOPMENT` builds cannot be promoted directly to `PUBLISHED` (`!(existing().channel == 'DEVELOPMENT' && incoming().channel == 'PUBLISHED')`). Promoting to `PUBLISHED` requires Primary Admin authorization plus `securityReviewed == true` and `regressionPassed == true`.
5. **Express AI Server-Side Token & Tool Validation**: `/api/ai/chat` and `/api/ai/read` cryptographically verify the caller's Firebase RS256 ID token against Google securetoken X.509 certificates (`aud`, `iss`, `sub`, `exp`, `email_verified`), verify delegated admin status against Firestore using the caller's own Bearer token, and validate strict schemas for all 4 privileged tools (`propose_garuda_iso_update`, `propose_module_rewire`, `propose_workload_allocation`, `set_system_controls`).
6. **Workload Policy & Thermal/Battery Safety Bounds**: `gamingPercent` + `miningPercent` == `100`, `thermalLimitC` in `[60, 95]`, and `batteryGuardMin` in `[10, 80]`.
7. **No Shadow Fields**: Strict `keys().hasAll(...)` and `keys().hasOnly(...)` on creation plus `affectedKeys().hasOnly(...)` on updates prevent arbitrary property injection.

## 2. Adversarial "Dirty Dozen+" Payloads (Rejected by `firestore.rules` & Express Auth)
1. Unauthenticated read of `/users/uid_123` or `/api/ai/chat` without `Authorization: Bearer`.
2. Cross-tenant read/list of `/users/other_uid/notes` or `/users/other_uid/auditEvents`.
3. Unverified email user attempting to create `/users/{uid}/enginePolicy/default` or call `/api/ai/chat`.
4. Shadow field injection (`isAdmin: true`) during profile creation.
5. Workload policy sum violation (`gamingPercent: 80, miningPercent: 40`).
6. Thermal limit bypass (`thermalLimitC: 150`).
7. Spoofed `ownerId` (`ownerId: "victim_uid"`) inside user subcollection write.
8. Oversized ID injection (`bookId` length > 128 or containing `/`).
9. Oversized note content (`content.size() > 40000`).
10. Client-forged timestamp (`updatedAt` != `request.time`).
11. Mutating immutable `createdAt` or `uid` on profile update, or attempting to update/delete an `auditEvents` record.
12. Unbounded `bookmarks` array (`bookmarks.size() > 50`).
13. Email spoofing attack: user with `email: 'administrator112326@gmail.com'` and `email_verified: false` writing `/systemConfig/garudaIso`.
14. Non-admin verified user attempting to create or list `/admins/{uid}`, spoof `context.isAdmin: true` to `/api/ai/chat`, or modify `/systemConfig/garudaIso/moduleOverrides/engine`.
15. Direct jump from `DEVELOPMENT` to `PUBLISHED` on `/systemConfig/garudaIso/releases/{releaseId}` or publishing without `securityReviewed == true`.
