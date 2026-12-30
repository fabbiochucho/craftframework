// Self-check. Run directly with `node netlify/lib/workspace.test.ts`.
import assert from 'node:assert/strict'
import { consolidatedEvidenceKey, evidenceManifestSchema, legacyEvidenceStore } from './evidence-consolidation.ts'
import {
  buildScorecard, canAssignRole, capCloseBlockers, csvEscape, effectiveCapStatus, evidenceExpiryState,
  capLifecycle, hasMinRole, isRateLimitedCount, isVerificationEvidence, isVerifiedOrgEmailDomain, mayCreateOrg, nextReportRun, rateLimitWindowStart, severityFromTier, summarizeCaps, tierFromScore,
} from './workspace.ts'

const migrationEntry = {
  legacyOrgId: 'tenant-abc', sourceKey: 'tenant-abc/policy/file.pdf',
  orgId: 1, workspaceId: 2, uploadedBy: 'assessor@example.org', sha256: 'a'.repeat(64),
}
const manifest = { version: 1, reviewedBy: 'reviewer@example.org', entries: [migrationEntry] }
assert.ok(evidenceManifestSchema.safeParse(manifest).success)
assert.equal(legacyEvidenceStore('tenant-abc'), 'data-room-tenant-abc')
assert.equal(consolidatedEvidenceKey(migrationEntry), consolidatedEvidenceKey({ ...migrationEntry }))
assert.notEqual(consolidatedEvidenceKey(migrationEntry), consolidatedEvidenceKey({ ...migrationEntry, workspaceId: 3 }))
assert.ok(!evidenceManifestSchema.safeParse({ ...manifest, entries: [migrationEntry, migrationEntry] }).success)
assert.ok(!evidenceManifestSchema.safeParse({ ...manifest, entries: [{ ...migrationEntry, sourceKey: 'other/file.pdf' }] }).success)
assert.ok(!evidenceManifestSchema.safeParse({ ...manifest, entries: [{ ...migrationEntry, orgId: 'tenant-abc' }] }).success)

assert.ok(hasMinRole('owner', 'admin'))
assert.ok(hasMinRole('assessor', 'assessor'))
assert.ok(!hasMinRole('viewer', 'assessor'))
assert.ok(!hasMinRole(undefined, 'viewer'))
assert.ok(!hasMinRole('superuser', 'viewer'))

assert.ok(canAssignRole('owner', 'owner'))
assert.ok(canAssignRole('admin', 'assessor'))
assert.ok(!canAssignRole('admin', 'owner'))
assert.ok(!canAssignRole('assessor', 'viewer'))
assert.ok(!canAssignRole('owner', 'bogus'))

assert.ok(isVerifiedOrgEmailDomain('a@ministry.go.ke'))
assert.ok(!isVerifiedOrgEmailDomain('a@gmail.com'))
assert.ok(!isVerifiedOrgEmailDomain('not-an-email'))
assert.ok(mayCreateOrg('a+b-org@gmail.com', 'QA – B – Acme Trust', true), 'a tester may create a QA organization during the test')
assert.ok(!mayCreateOrg('a@gmail.com', 'QA – B – Acme Trust', false), 'not once the test is over')
assert.ok(!mayCreateOrg('a@gmail.com', 'Acme Trust', true) && !mayCreateOrg('a@gmail.com', 'Qatar Fund', true), 'only QA-named organizations')
assert.ok(!mayCreateOrg('not-an-email', 'QA – x', true) && mayCreateOrg('a@ministry.go.ke', 'Acme', false))

assert.equal(tierFromScore(0), 1)
assert.equal(tierFromScore(7), 5)
assert.equal(tierFromScore(2.6), 3)
assert.equal(severityFromTier(1), 'critical')
assert.equal(severityFromTier(2), 'high')
assert.equal(severityFromTier(4), null)

const sc = buildScorecard(
  [
    { pillar: 'Governance', domain: 'A', tierLevel: 2 },
    { pillar: 'Governance', domain: 'B', tierLevel: 4 },
    { pillar: 'Fiduciary', domain: 'C', tierLevel: 5 },
  ],
  [{ severity: 'high', status: 'open' }, { severity: 'high', status: 'resolved' }],
)
assert.equal(sc.pillars.Governance.avgTier, 3)
assert.equal(sc.findingsBySeverity.high, 1)
assert.equal(sc.risk, 'Moderate')

const now = new Date('2026-10-10T00:00:00Z')
assert.equal(effectiveCapStatus('open', '2026-10-01', now), 'overdue')
assert.equal(effectiveCapStatus('completed', '2026-10-01', now), 'completed')
assert.equal(effectiveCapStatus('open', '2026-10-20', now), 'open')

assert.equal(capCloseBlockers([]).length, 1)
assert.equal(capCloseBlockers([{ status: 'done', evidenceUploadedAt: new Date(), verifiedBy: 'x' }]).length, 0)
assert.equal(capCloseBlockers([{ status: 'done', evidenceUploadedAt: new Date(), verifiedBy: null }]).length, 1)

const sum = summarizeCaps(
  [
    { status: 'open', severity: 'high', dueDate: '2026-10-01', createdAt: now, completionDate: null },
    { status: 'completed', severity: 'low', dueDate: null, createdAt: now, completionDate: new Date('2026-10-12T00:00:00Z') },
  ],
  now,
)
assert.equal(sum.overdue, 1)
assert.equal(sum.percentComplete, 50)
assert.equal(sum.avgDaysToClose, 2)

assert.equal(evidenceExpiryState('2026-10-01', now), 'expired')
assert.equal(evidenceExpiryState('2026-10-25', now), 'expiring')
assert.equal(evidenceExpiryState('2027-01-01', now), 'valid')
assert.equal(evidenceExpiryState(null, now), 'none')
assert.ok(isVerificationEvidence({ status: 'approved', archivedAt: null, expiryDate: null }, now))
assert.ok(isVerificationEvidence({ status: 'approved', archivedAt: null, expiryDate: '2026-10-10' }, now))
for (const evidence of [
  { status: 'pending_review', archivedAt: null, expiryDate: null },
  { status: 'rejected', archivedAt: null, expiryDate: null },
  { status: 'approved', archivedAt: now, expiryDate: null },
  { status: 'approved', archivedAt: null, expiryDate: '2026-10-09' },
]) assert.ok(!isVerificationEvidence(evidence, now))

assert.equal(csvEscape('=cmd()'), "'=cmd()")
assert.equal(csvEscape('a,b'), '"a,b"')

assert.equal(rateLimitWindowStart(0), 0)
assert.equal(rateLimitWindowStart(59_999), 0)
assert.equal(rateLimitWindowStart(60_000), 60_000)
assert.ok(!isRateLimitedCount(2, 2))
assert.ok(isRateLimitedCount(3, 2))
assert.equal(nextReportRun('weekly', new Date('2026-10-10T12:00:00Z')).toISOString(), '2026-10-17T12:00:00.000Z')
assert.equal(nextReportRun('monthly', new Date('2026-01-31T12:00:00Z')).toISOString(), '2026-02-28T12:00:00.000Z')
assert.equal(nextReportRun('monthly', new Date('2026-02-28T12:00:00Z'), 31).toISOString(), '2026-03-31T12:00:00.000Z')
assert.equal(nextReportRun('quarterly', new Date('2026-10-10T12:00:00Z')).toISOString(), '2027-01-10T12:00:00.000Z')

// Corrective Action & Evidence Hub lifecycle: closure with/without an effectiveness check,
// a failed review reopens, and nothing can be reviewed or reopened while still open.
const open = { status: 'in_progress', effectivenessStatus: 'not_required', reopenedCount: 0 }
assert.deepEqual(capLifecycle(open, { type: 'close', effectivenessRequired: false }), { patch: { status: 'completed', effectivenessStatus: 'not_required', reopenedCount: 0, reopened: false } })
const pending = { status: 'completed', effectivenessStatus: 'pending', reopenedCount: 0 }
assert.deepEqual(capLifecycle(open, { type: 'close', effectivenessRequired: true }), { patch: { ...pending, reopened: false } })
assert.deepEqual(capLifecycle(pending, { type: 'review', result: 'effective' }), { patch: { status: 'completed', effectivenessStatus: 'effective', reopenedCount: 0, reopened: false } })
assert.deepEqual(capLifecycle(pending, { type: 'review', result: 'not_effective' }), { patch: { status: 'in_progress', effectivenessStatus: 'not_effective', reopenedCount: 1, reopened: true } })
assert.ok('error' in capLifecycle({ ...pending, effectivenessStatus: 'effective' }, { type: 'review', result: 'effective' }))
assert.ok('error' in capLifecycle(open, { type: 'review', result: 'effective' }))
assert.ok('error' in capLifecycle(open, { type: 'reopen' }))
assert.ok('error' in capLifecycle(pending, { type: 'close', effectivenessRequired: false }))
assert.equal((capLifecycle({ ...pending, reopenedCount: 2 }, { type: 'reopen' }) as any).patch.reopenedCount, 3)
const hub = summarizeCaps([
  { status: 'completed', severity: 'high', dueDate: null, createdAt: new Date(), completionDate: new Date(), effectivenessStatus: 'pending', reopenedCount: 0 },
  { status: 'in_progress', severity: 'high', dueDate: null, createdAt: new Date(), completionDate: null, effectivenessStatus: 'not_effective', reopenedCount: 1 },
])
assert.equal(hub.effectivenessPending, 1)
assert.equal(hub.notEffective, 1)
assert.equal(hub.reopened, 1)

console.log('workspace.test.ts: all assertions passed')
