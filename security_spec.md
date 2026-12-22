# Security Specification — Imperio Eterno

## 1. Data Invariants
1. **Owner & Identity Integrity**: A `UserProfile` document at `/users/{userId}` can only be read, created, or updated by `request.auth.uid == userId`. `email` is isolated in `/users/{userId}/private/info`.
2. **Realm Scoping**: Shared `cities` and `marches` documents are strictly bound to `realmId == 'realm_alpha'` and valid document IDs matching `^[a-zA-Z0-9_\-]+$` (`size <= 128`).
3. **Referential Integrity**: A `MarchEntity` can only be created when `ownerId == request.auth.uid`, `status == 'marching'`, and both `sourceCityId` and `targetCityId` exist in `/cities/{cityId}`.
4. **Terminal State Locking**: Once a `MarchEntity` reaches `status == 'resolved'`, no further updates are permitted.
5. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps are strictly enforced to equal `request.time`.
6. **Strict Schema / Zero Shadow Fields**: Every `create` checks `keys().hasAll(...)` and `keys().hasOnly(...)`, every `update` wraps logic in `isValid[Entity](incoming())` and uses `affectedKeys().hasOnly(...)`.

## 2. Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on User Create**: `{ uid: "other-user", ... }` sent by `attacker-uid` -> `PERMISSION_DENIED`.
2. **PII Leak Attempt**: `GET /users/victim-uid/private/info` by `attacker-uid` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection on User**: `{ ...validUser, isAdmin: true }` -> `PERMISSION_DENIED`.
4. **ID Poisoning on City**: Document ID containing spaces or >128 chars -> `PERMISSION_DENIED`.
5. **Fake Timestamp on March Create**: `{ ...validMarch, createdAt: "2020-01-01T00:00:00Z" }` -> `PERMISSION_DENIED`.
6. **Orphaned March Target**: `{ ...validMarch, targetCityId: "city_nonexistent" }` -> `PERMISSION_DENIED`.
7. **March Status Shortcut**: Creating a march directly with `status: "resolved"` -> `PERMISSION_DENIED`.
8. **Resurrecting Resolved March**: Updating a march whose existing `status == "resolved"` back to `"marching"` -> `PERMISSION_DENIED`.
9. **Value Poisoning on SeasonEntry**: Updating `kingdomPoints` to a string or negative number -> `PERMISSION_DENIED`.
10. **Cross-Owner SeasonEntry Forgery**: Writing `/seasons/season_1/entries/victim-uid` as `attacker-uid` -> `PERMISSION_DENIED`.
11. **Oversized Connections Array**: Updating a city's `connections` array with >10 items -> `PERMISSION_DENIED`.
12. **Unauthenticated List Scraping**: `LIST /cities` or `LIST /marches` with `request.auth == null` -> `PERMISSION_DENIED`.
