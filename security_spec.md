# VELYO.LEDGER Security Specification (Phase 0)

## Data Invariants
1. **Strict Workspace Isolation**: Personal data lives exclusively under `/personalProfiles/{uid}/...` and Business data lives exclusively under `/businessProfiles/{uid}/...`. No cross-workspace reads, writes, or Owner Overview links exist.
2. **Owner-Only Access**: Every document requires `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.uid == uid` on the parent path AND `ownerId == request.auth.uid` inside the document payload.
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot change after creation; `createdAt == request.time` on create and `updatedAt == request.time` on update.
4. **Master Gate**: Every subcollection requires the corresponding parent profile (`personalProfiles/{uid}` or `businessProfiles/{uid}`) to exist via `exists()` (or `existsAfter` where created atomically).
5. **Append-Only Audit Logs**: `/businessProfiles/{uid}/auditLogs/{logId}` allows `create` and `read` by owner only; `update` and `delete` are denied to preserve audit integrity.
6. **ID & Size Hardening**: All document IDs validate `^[a-zA-Z0-9_\-]+$` and `<= 128` chars; all strings and arrays enforce strict size bounds.
7. **PII Isolation**: Phone, GSTIN, address, customer phone, and supplier contact data live strictly inside owner-only documents — zero blanket `isSignedIn()` reads exist.
8. **No Shadow Fields**: `hasAll` and `hasOnly` reject undocumented fields on create; `affectedKeys().hasOnly(...)` restricts update mutations to allowed fields.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-user Personal read**: User B attempts `get /personalProfiles/{userA}/transactions/tx1`.
2. **Cross-user Business list**: User B attempts `list /businessProfiles/{userA}/invoices`.
3. **Unverified email write**: User with `email_verified: false` writes to `/personalProfiles/{uid}/transactions/tx1`.
4. **Identity spoofing on create**: User A creates transaction with `ownerId: "userB"`.
5. **Immutable `ownerId` tamper**: User A updates transaction changing `ownerId` to `"userB"`.
6. **Shadow field injection**: User A creates `PersonalTransaction` with extra field `isAdmin: true`.
7. **Client timestamp forgery**: User A creates `PersonalProfile` with `createdAt` set to a past date instead of `request.time`.
8. **Poisoned document ID**: User A writes to `/personalProfiles/{uid}/transactions/bad$id/..`.
9. **Negative / zero amount**: User A creates `PersonalTransaction` with `amount: -500`.
10. **Oversized string**: User A creates `PersonalTransaction` with `description` length > 200.
11. **Audit log tampering**: User A attempts `update` or `delete` on `/businessProfiles/{uid}/auditLogs/log1`.
12. **Orphaned subcollection write**: User A creates `/businessProfiles/{uid}/products/p1` before `/businessProfiles/{uid}` exists.
