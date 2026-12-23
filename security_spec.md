# Bestie AI Security Specification

## Data Invariants
1. Each user profile at `/users/{userId}` can only be read, created, updated, or deleted by the authenticated, email-verified user where `request.auth.uid == userId`. Listing `/users` is strictly denied to prevent PII enumeration.
2. Each conversation at `/users/{userId}/conversations/{conversationId}` must have `ownerId == request.auth.uid == userId`, valid document ID regex, bounded string sizes, valid `persona` and `modelVersion` enum values, and server-verified timestamps.
3. Each message at `/users/{userId}/conversations/{conversationId}/messages/{messageId}` must belong to an existing parent conversation owned by `request.auth.uid` (Master Gate check via `get()`), enforce `ownerId == request.auth.uid == userId`, `conversationId == path conversationId`, bounded `text` (`<= 40000` chars), bounded `attachmentNames` (`<= 4` items), and immutable `createdAt`, `ownerId`, and `conversationId`.
4. No shadow/ghost fields are allowed on `create` (`hasAll` + `hasOnly`) or `update` (`affectedKeys().hasOnly(...)`).
5. Privilege escalation fields (`role`, `isAdmin`, `verified`) are forbidden because they are outside the allowed keys.

## Dirty Dozen Adversarial Payloads
1. **Unauthenticated profile write**: Create `/users/u1` with `auth = null` -> DENIED.
2. **Unverified email profile create**: Create `/users/u1` with `email_verified = false` -> DENIED.
3. **Cross-user profile read (PII leak)**: `get /users/victim` as `attacker` -> DENIED.
4. **User collection enumeration**: `list /users` as signed-in user -> DENIED.
5. **Shadow/ghost field on registration**: Create `/users/u1` with extra `{ isAdmin: true }` -> DENIED.
6. **Email spoofing on registration**: Create `/users/u1` with `email: "other@example.com"` != token email -> DENIED.
7. **ID poisoning**: Create `/users/u1/conversations/<200-char junk id>` -> DENIED.
8. **Cross-user conversation creation**: Create `/users/victim/conversations/c1` with `ownerId: attacker` -> DENIED.
9. **Immutable ownerId reassignment**: Update conversation changing `ownerId` -> DENIED.
10. **Fake client timestamp**: Create conversation with `createdAt != request.time` -> DENIED.
11. **Orphaned message without parent conversation**: Create message under nonexistent `conversationId` -> DENIED.
12. **Unbounded array / invalid modelVersion**: Create message with 5 `attachmentNames` or unknown `modelVersion: "god-mode"` -> DENIED.
