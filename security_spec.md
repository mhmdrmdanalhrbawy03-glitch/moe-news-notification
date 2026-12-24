# Security Specification — أخبار التعليم (moe-news)

## 1. Data Invariants
1. **Master Default-Deny**: Every path not explicitly matched is denied (`allow read, write: if false`).
2. **Admin Authorization**: Admin rights require EITHER a verified bootstrap owner email (`moajjj34@gmail.com` or `mhmdrmdanalhrbawy03@gmail.com` with `request.auth.token.email_verified == true`) OR existence of `/admins/$(request.auth.uid)`. Never trust client claims or unverified emails.
3. **Portal Settings (`/settings/portal`)**: Publicly readable (`get` only). Only admins can create/update. Arrays are strictly bounded (`breaking <= 5`, `pinnedIds <= 20`, `hiddenIds <= 100`).
4. **Articles (`/articles/{articleId}`)**: Published articles (`status == 'published'`) are readable (`get` and `list`). Drafts are readable only by admins. Only admins can create, update, or delete. `authorId` and `createdAt` are immutable.
5. **PII Isolation (`/users/{userId}`)**: Contains `email`. Only `isOwner(userId)` or `isAdmin()` can `get`, `create`, or `update`. `list` is restricted strictly to `isAdmin()`. Users cannot inject role or privilege shadow fields.
6. **Bookmarks (`/users/{userId}/bookmarks/{articleId}`)**: Strictly owned by `userId`. Requires matching parent `userId == request.auth.uid` and `incoming().userId == request.auth.uid`. Verified email required for writes.
7. **Comments (`/comments/{commentId}`)**: Publicly readable when `status == 'visible'` (or admin can read all). Verified signed-in users can create with `status == 'visible'` and `authorId == request.auth.uid`. Only admin can toggle moderation `status` (`visible`/`hidden`). Only comment author or admin can delete.
8. **Admins (`/admins/{uid}`)**: Only existing admins can list/create/delete. Self can `get` own doc to verify status.
9. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must strictly equal `request.time`.
10. **Path Variable Hardening**: Every single-doc rule checks `isValidId(id)` matching `^[a-zA-Z0-9_\-]+$` and length `<= 128`.

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Unverified Admin Spoof**: `email == "moajjj34@gmail.com"` or `"mhmdrmdanalhrbawy03@gmail.com"`, `email_verified == false` writing to `/settings/portal`.
2. **Self-Assigned Admin**: Regular user creating `/admins/{theirUid}`.
3. **Shadow Field Injection on User**: User writing `{ uid, displayName, email, photoURL, updatedAt, isAdmin: true }` to `/users/{uid}`.
4. **PII Cross-Read**: User A calling `get` on `/users/{userB}`.
5. **Blanket User List**: Non-admin user calling `list` on `/users`.
6. **Cross-User Bookmark Write**: User A creating `/users/{userB}/bookmarks/art1`.
7. **Client Timestamp Forgery**: Creating a comment with `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`.
8. **Pre-Hidden / Spoofed Comment**: Regular user creating a comment with `status: "hidden"` or `authorId: "other-uid"`.
9. **Oversized Breaking Array**: Admin sending 20 items in `settings/portal.breaking` (cap is 5).
10. **Value Poisoning on Article**: Admin creating an article with `title` length 500 or invalid `category` enum.
11. **ID Poisoning**: Creating `/comments/<200-char-invalid-string>` with spaces/slashes.
12. **Draft Leak**: Unauthenticated user calling `get` or `list` without `status == 'published'` on `/articles`.
