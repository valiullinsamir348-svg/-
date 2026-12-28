# Security Specification — СНПМ Портал выдачи журналов

## 1. Data Invariants
1. **Verified Identity Only**: Every read and write (except denying everything by default) requires `request.auth != null && request.auth.token.email_verified == true`.
2. **RBAC Without Client Claims**: Admin privileges come exclusively from either the bootstrapped Director email (`valiullinsamir348@gmail.com` with `email_verified == true`) or existence of `/admins/{emailKey(request.auth.token.email)}`.
3. **PII Isolation**: `JournalRequest` stores `fullName`, `birthDate`, and `portalEmail`. Only the request's `ownerUid` or an admin may `get` or `list` the document. Teachers cannot scrape other teachers' requests.
4. **No Self-Privilege Escalation**: Teachers can create requests only with `status == 'new'`, `ownerUid == request.auth.uid`, `assignee == ''`, `journalUrl == ''`, and `adminNote == ''`. Teachers cannot create, update, or delete `/admins/*`.
5. **Immutable Audit Fields**: `ownerUid`, `ownerEmail`, `displayCode`, and `createdAt` cannot change on update. Timestamps must equal `request.time`.
6. **Master Gate on Subcollections**: `/requests/{requestId}/history/{entryId}` reads the parent request via `get()` to verify ownership or admin role, and history entries are strictly append-only (no update/delete by non-admins).
7. **Strict Schemas & Size Bounds**: Every create validates `hasAll` + `hasOnly`, every string enforces `.size()` limits, every ID enforces `^[a-zA-Z0-9_\-]+$`, and URLs restrict to `http://` or `https://`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unverified Admin Email Spoof**: Sign in with `email == 'valiullinsamir348@gmail.com'` and `email_verified == false` -> try reading `/requests` -> `PERMISSION_DENIED`.
2. **Self-Assign Admin**: Teacher writes `/admins/teacher_at_example_dot_com` with own email -> `PERMISSION_DENIED`.
3. **Teacher Scrape All Requests**: Teacher executes `list` on `/requests` without `where('ownerUid', '==', uid)` -> `PERMISSION_DENIED`.
4. **Teacher Read Another Teacher's PII**: Teacher reads `/requests/other_req_id` -> `PERMISSION_DENIED`.
5. **Identity Spoofing on Create**: Teacher creates request with `ownerUid: 'someone_else'` -> `PERMISSION_DENIED`.
6. **Status Shortcutting on Create**: Teacher creates request with `status: 'issued'` and `journalUrl: 'https://evil.example'` -> `PERMISSION_DENIED`.
7. **Shadow Field Injection**: Teacher creates request with extra key `isAdmin: true` -> `PERMISSION_DENIED`.
8. **Missing Required Portal Email**: Create request without `portalEmail` or invalid email string -> `PERMISSION_DENIED`.
9. **Malformed Birth Date**: Create request with `birthDate: 'tomorrow'` instead of `YYYY-MM-DD` -> `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: Create request with `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
11. **ID Poisoning**: Write to `/requests/` with 200-char or invalid-character ID (`bad/id$123`) -> `PERMISSION_DENIED`.
12. **Teacher Tamper History / Status**: Teacher updates existing request's `status`, `assignee`, `journalUrl`, or edits a history entry -> `PERMISSION_DENIED`.
