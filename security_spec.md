# BooksOS Security Specification & Invariants

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}` and its subcollections (`enginePolicy`, `books`, `notes`, `tasks`, `snapshots`, `aiConversations`) is readable and writable exclusively by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Workload Policy Conservation**: In `enginePolicy`, `gamingPercent` and `miningPercent` must be integers in `[0, 100]` and must always sum to exactly `100`.
3. **Thermal & Battery Safety Bounds**: `thermalLimitC` must remain within `[60, 95]` and `batteryGuardMin` within `[10, 80]`.
4. **Temporal & Identity Integrity**: Every `ownerId` / `uid` field must match `request.auth.uid` on create and remain immutable on update. Server timestamps (`request.time`) are enforced on `createdAt` and `updatedAt`.
5. **No Shadow Fields**: Strict `keys().hasAll(...)` and `keys().hasOnly(...)` on creation plus `affectedKeys().hasOnly(...)` on updates prevent arbitrary property injection.

## 2. Adversarial "Dirty Dozen" Payloads (Rejected by `firestore.rules`)
1. Unauthenticated read of `/users/uid_123`.
2. Cross-tenant read/list of `/users/other_uid/notes`.
3. Unverified email user attempting to create `/users/{uid}/enginePolicy/default`.
4. Shadow field injection (`isAdmin: true`) during profile creation.
5. Workload policy sum violation (`gamingPercent: 80, miningPercent: 40`).
6. Thermal limit bypass (`thermalLimitC: 150`).
7. Spoofed `ownerId` (`ownerId: "victim_uid"`) inside user subcollection write.
8. Oversized ID injection (`bookId` length > 128 or containing `/`).
9. Oversized note content (`content.size() > 40000`).
10. Client-forged timestamp (`updatedAt` != `request.time`).
11. Mutating immutable `createdAt` or `uid` on profile update.
12. Unbounded `bookmarks` array (`bookmarks.size() > 50`).
