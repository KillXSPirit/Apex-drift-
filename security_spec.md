# Apex Drift Firestore Security Specification

## 1. Data Invariants
1. A `PlayerSave` document at `/players/{playerId}` can ONLY be read (`get`), created, or updated by the authenticated, email-verified user whose `request.auth.uid == playerId`.
2. `ownerId` MUST strictly equal `request.auth.uid` on create and remain immutable on update.
3. Collection-wide listing (`list`) and document deletion (`delete`) on `/players` are denied to prevent enumeration or accidental progress wiping.
4. Every string field is bounded with explicit `.size()` limits; ID fields match `^[a-zA-Z0-9_\-]+$`; numeric progress fields (`coins`, `level`, `mapSeed`, `bestTimeMs`, `bestDriftScore`, `schemaVersion`) are validated within strict bounds.
5. Array fields (`unlockedCarIds`, `unlockedTitleIds`, `ownedAccessoryIds`, `ownedWinEffectIds`, `unlockedSpecialAbilities`, `unlockedCharacterIds`) are strictly size-bounded and type-checked on element `0` when non-empty.
6. `createdAt` and `updatedAt` are server-enforced via `request.time`; `createdAt` is immutable on update.
7. `hasOnly(...)` + `hasAll(...)` on create and `affectedKeys().hasOnly(...)` on update block all shadow/ghost fields.

## 2. The Dirty Dozen Adversarial Payloads
1. **Unauthenticated Create/Read**: `auth = null` attempting `get` or `create` on `/players/userA` -> `PERMISSION_DENIED`.
2. **Cross-User Read**: `auth.uid = "userB"` attempting `get` on `/players/userA` -> `PERMISSION_DENIED`.
3. **Cross-User Write**: `auth.uid = "userB"` attempting `update` on `/players/userA` -> `PERMISSION_DENIED`.
4. **Collection Scraping (`list`)**: `auth.uid = "userA"` attempting `list` on `/players` -> `PERMISSION_DENIED`.
5. **Unverified Email Spoof**: `auth = { uid: "userA", token: { email_verified: false } }` attempting `create`/`update` -> `PERMISSION_DENIED`.
6. **Identity Spoofing**: `auth.uid = "userA"` sending `{ ownerId: "userB", ... }` to `/players/userA` -> `PERMISSION_DENIED`.
7. **Shadow / Ghost Field Injection**: Sending extra `{ isAdmin: true }` on `create` or `update` -> `PERMISSION_DENIED`.
8. **Path ID Poisoning**: Attempting `create` at `/players/bad$id..123` or `>128` chars -> `PERMISSION_DENIED`.
9. **Resource Exhaustion String**: Sending 5KB `equippedCarId` or `displayName` -> `PERMISSION_DENIED`.
10. **Unbounded Array / Wrong Type**: Sending `unlockedCarIds: [123]` or `>32` entries -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Sending client `updatedAt` or changing `createdAt` on `update` -> `PERMISSION_DENIED`.
12. **Out-of-Range Progress Manipulation**: Sending negative `coins: -50` or `level: 0` or wrong type -> `PERMISSION_DENIED`.
