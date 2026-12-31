# EWVO Vengara Security Specification (Payload-First TDD)

## 1. Data Invariants
1. Default-deny catch-all at `/databases/{database}/documents/{document=**}`.
2. Public visitors may `get` only `/site/config` and individual `/media/{mediaId}` documents with valid IDs (`^[a-zA-Z0-9_\-]+$`, max 128 chars). Collection listing (`list`) is disabled on `/site`, `/media`, and `/admins` to prevent scraping.
3. Only a verified-email admin (`email_verified == true` and email matches `adnankappil39@gmail.com` or UID exists in `/admins/{uid}`) may create, update, or delete `/site/config` or `/media/{mediaId}`.
4. Client writes to `/admins/{uid}` are strictly forbidden to prevent self-assigned privilege escalation.
5. Every `create` and `update` passes a standalone validation helper (`isValidSiteConfig` or `isValidMediaAsset`) checking exact allowed/required keys, string/list/map types, strict size bounds, `updatedBy == request.auth.uid`, and `updatedAt == request.time`.
6. Uploaded photos live in `/media/{mediaId}` capped at `600000` characters so every Firestore document stays well beneath the 1 MB limit.
7. Updates explicitly declare allowed modified fields via `incoming().diff(existing()).affectedKeys().hasOnly([...])`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated write to `/site/config`** -> `PERMISSION_DENIED`
2. **Non-admin verified user write to `/site/config`** -> `PERMISSION_DENIED`
3. **Spoofed admin email with `email_verified: false`** -> `PERMISSION_DENIED`
4. **Self-assigned admin document write to `/admins/{uid}`** -> `PERMISSION_DENIED`
5. **Shadow field injection on `/site/config` (`{ ..., isSuperAdmin: true }`)** -> `PERMISSION_DENIED`
6. **Shadow field injection on `/media/{id}` (`{ ..., ownerOverride: true }`)** -> `PERMISSION_DENIED`
7. **ID poisoning with 200-char or slash-containing `mediaId`** -> `PERMISSION_DENIED`
8. **Oversized `brandTitle` (> 80 chars) on `/site/config`** -> `PERMISSION_DENIED`
9. **Oversized `dataUrl` (> 600000 chars) on `/media/{id}`** -> `PERMISSION_DENIED`
10. **Forged `updatedBy` UID mismatch on `/site/config` or `/media/{id}`** -> `PERMISSION_DENIED`
11. **Forged client timestamp (`updatedAt != request.time`)** -> `PERMISSION_DENIED`
12. **Blanket collection `list` query on `/media` or `/site` or `/admins`** -> `PERMISSION_DENIED`
