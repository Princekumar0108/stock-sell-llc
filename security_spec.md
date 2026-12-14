# Stock'n Sell LLC — Security Specification (Phase 0)

## 1. Data Invariants
1. **Default-Deny Baseline**: Every Firestore path not explicitly matched is denied by `match /{document=**} { allow read, write: if false; }`.
2. **Role-Based Access Control (RBAC)**: Only verified users (`request.auth.token.email_verified == true`) listed in `/admins/{uid}` with `active == true` (or the bootstrapped Super Admin email) hold privileged access across the 7 roles (`Super Admin`, `Admin`, `Manager`, `Sales Executive`, `Consultant`, `Finance Manager`, `Content Manager`).
3. **PII Isolation**: Customer profiles, leads, appointments, payments, invoices, contracts, and sourcing requests are never readable by anonymous visitors or unrelated users (`allow get`/`allow list` enforce `resource.data.customerUid == request.auth.uid` or `isStaff()`).
4. **Public Catalog vs Admin Mutation**: Public homepage catalog collections (`cms_config/live`, `packages`, `services`, `manufacturing_lines`, `translation_rates`, and `Published` `blog_posts`) allow public `read` while restricting `write` strictly to authorized staff/admin roles.
5. **Temporal Integrity & Field Immutability**: All `createdAt` timestamps on authenticated writes enforce `request.time`; `updatedAt` enforces `request.time`; `customerUid` and `createdAt` are immutable after creation; `activity_logs` are append-only (no update/delete).
6. **Payment Safety**: Raw card numbers or CVV fields are strictly forbidden in `payments` (`keys().hasOnly(...)` schema gate).

## 2. The "Dirty Dozen" Attack Payloads
1. **Self-Assigned Admin Role**: Authenticated customer attempts `setDoc(doc(db, 'admins', uid), { role: 'Super Admin', active: true })` -> `PERMISSION_DENIED`.
2. **Unverified Email Admin Spoof**: User with unverified email token matching admin email attempts to read `/customers` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection on Lead**: Public visitor submits lead with `{ ..., isAdmin: true, status: 'Converted' }` -> `PERMISSION_DENIED` (`hasOnly` + `status == 'New'` check).
4. **Cross-Customer PII Read**: Authenticated Customer A calls `getDoc(doc(db, 'customers', customerBId))` -> `PERMISSION_DENIED`.
5. **Unbounded List Scraping**: Authenticated Customer A queries `collection(db, 'payments')` without `where('customerUid', '==', uid)` -> `PERMISSION_DENIED`.
6. **Oversized Document ID Poisoning**: Attacker writes to `/leads/<200-char-id>` or `/leads/bad$id` -> `PERMISSION_DENIED` (`isValidId`).
7. **Package Price Tampering**: Authenticated Customer updates `/packages/silver` `price: 1` -> `PERMISSION_DENIED`.
8. **Audit Log Erasure**: Staff member tries to `deleteDoc` or `updateDoc` in `/activity_logs/{id}` -> `PERMISSION_DENIED`.
9. **Terminal Payment Reversal by Client**: Customer attempts to update `/payments/{id}` `status: 'Refunded'` -> `PERMISSION_DENIED`.
10. **Contract Tampering After Signing**: Customer attempts to alter `termsSummary` on a `'Signed'` contract -> `PERMISSION_DENIED`.
11. **Draft Blog Exposure**: Unauthenticated user queries `/blog_posts` where `status == 'Draft'` -> `PERMISSION_DENIED`.
12. **Timestamp Forgery**: Authenticated user creates a payment with backdated `createdAt` instead of server timestamp -> `PERMISSION_DENIED`.
