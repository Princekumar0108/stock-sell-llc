// Verification matrix for Firestore security rules invariants (Dirty Dozen)
export const DIRTY_DOZEN_SECURITY_TESTS = [
  { id: 1, name: 'Self-Assigned Admin Role', collection: 'admins', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified Email Admin Spoof', collection: 'customers', operation: 'list', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Shadow Field Injection on Lead', collection: 'leads', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Cross-Customer PII Read', collection: 'customers', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Unbounded List Scraping on Payments', collection: 'payments', operation: 'list', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Oversized Document ID Poisoning', collection: 'leads', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Package Price Tampering by Non-Admin', collection: 'packages', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Audit Log Erasure Attempt', collection: 'activity_logs', operation: 'delete', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Client Payment Status Forgery', collection: 'payments', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Signed Contract Terms Tampering', collection: 'contracts', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Draft Blog Post Unauthenticated Read', collection: 'blog_posts', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Client Backdated Timestamp Injection', collection: 'payments', operation: 'create', expected: 'PERMISSION_DENIED' },
] as const;
