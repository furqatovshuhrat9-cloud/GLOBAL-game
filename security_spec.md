# BloxForge Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: User email addresses and privacy settings live exclusively in `/privateAccounts/{userId}` and can only be read or modified by `request.auth.uid == userId`. `/publicProfiles/{userId}` contains zero email/phone/address fields.
2. **Game Ownership**: Only `resource.data.authorId == request.auth.uid` may edit title, description, code, genre, coverKey, controlsHint, mobileReady, or visibility, or delete the game.
3. **Private Game Confidentiality**: Games with `visibility == 'private'` are readable/listable only by their `authorId`.
4. **Counter Bounds**: Non-owners incrementing `playsCount`, `likesCount`, `favoritesCount`, or `downloadsCount` may only change the single targeted field by strictly `+1` or `-1` (`>= 0`).
5. **Social Graph Integrity**: `friendRequests` may only be read/listed where `fromUid == auth.uid || toUid == auth.uid`. Only `fromUid` creates a `pending` request; only `toUid` transitions `pending` to `accepted` or `declined`.
6. **Wallet Safety**: `privateAccounts/{userId}.forgeCoins` can only be mutated by the owner within strict bounded per-write delta checks (`>= 0`, single-step delta `<= 500` on legitimate claims/purchases) and immutable `uid` / `createdAt`.
7. **Orphan Prevention**: Likes, comments, and scores under `/games/{gameId}` verify the parent game exists on create.
8. **Size & Type Hardening**: Every string enforces `.size()` limits, every ID enforces `^[a-zA-Z0-9_\-]+$` (`<= 128`), and every create enforces `keys().hasAll(...) && keys().hasOnly(...)`.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated write to `/games/g1`
2. Shadow field `isAdmin: true` injected on `/publicProfiles/{uid}` create
3. Spoofed `authorId: "other-uid"` on `/games/g2` create
4. Reading another user's `/privateAccounts/{victimUid}`
5. Updating `forgeCoins` from `100` to `999999` on `/privateAccounts/{uid}`
6. Poisoned 200-char document ID `/games/aaaa...`
7. Updating another author's game `code` field
8. Listing private games of another user
9. Self-accepting a friend request where `fromUid == auth.uid`
10. Modifying `createdAt` or `authorId` on game update
11. Injecting a 250,000-byte `code` string exceeding schema cap
12. Deleting another user's comment under `/games/{gameId}/comments/{cid}`
