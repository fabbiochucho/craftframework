// ============================================================================
// Client-side data access - thin fetch wrappers over the /api/* server routes
// backed by the Netlify Database (Drizzle). Every call is resilient: on any
// failure it logs and returns a safe fallback so the UI keeps working even when
// the database is briefly unreachable. These run only in the browser (event
// handlers / effects), never during SSR.
// ============================================================================

import type { Organization, AuditEntry, RiskStatus, Question, Portfolio } from './data'
import type { Obligation } from './obligations'
import { readStartChoice, saveStartChoice, START_CHOICES, type StartChoice } from './startChoice'

export async function fetchLegacyState<T>(orgId: string, key: string, signal?: AbortSignal): Promise<T | null> {
  const response = await jsonOrThrow(await fetch(`/api/legacy-state?orgId=${encodeURIComponent(orgId)}&key=${encodeURIComponent(key)}`, { cache: 'no-store', signal }))
  return response.value as T | null
}

export async function saveLegacyState<T>(orgId: string, key: string, value: T, signal?: AbortSignal): Promise<void> {
  await jsonOrThrow(await fetch('/api/legacy-state', {
    method: 'PUT',
    signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ orgId, key, value }),
  }))
}

// Records the step reached in /onboarding (number and name only, never form contents). Fire-and-forget:
// tracking must never get in the way of finishing onboarding.
export function saveOnboardingProgress(step: number, completed = false): void {
  void fetch('/api/onboarding-progress', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(completed ? { step, completed: true } : { step }),
  }).catch((err) => console.warn('[api] saveOnboardingProgress failed', err))
}

export async function fetchResponseRecords(orgId: string): Promise<{ scores: Record<string, number>; details: Record<string, ResponseDetail> }> {
  return jsonOrThrow(await fetch(`/api/responses?orgId=${encodeURIComponent(orgId)}`, { cache: 'no-store' }))
}

async function jsonOrThrow(res: Response) {
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  return res.json()
}

// --- Questions --------------------------------------------------------------
export async function fetchQuestions(): Promise<Question[] | null> {
  try {
    return (await jsonOrThrow(await fetch('/api/questions'))) as Question[]
  } catch (err) {
    console.warn('[api] fetchQuestions failed, using in-code bank', err)
    return null
  }
}

// --- Organizations ----------------------------------------------------------
export async function fetchOrganizations(createdBy?: string): Promise<Organization[]> {
  try {
    const qs = createdBy ? `?createdBy=${encodeURIComponent(createdBy)}` : ''
    const rows = (await jsonOrThrow(await fetch(`/api/organizations${qs}`))) as any[]
    return rows.map(normalizeOrg)
  } catch (err) {
    console.warn('[api] fetchOrganizations failed', err)
    return []
  }
}

export async function upsertOrganization(input: {
  id: string
  name: string
  country?: string
  targetDonor?: string
  email?: string
  reviewer?: string
  createdBy?: string
}): Promise<Organization | null> {
  try {
    const row = await jsonOrThrow(
      await fetch('/api/organizations', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
    return normalizeOrg(row)
  } catch (err) {
    console.warn('[api] upsertOrganization failed', err)
    return null
  }
}

export async function updateOrganization(input: {
  id: string
  name?: string
  country?: string
  targetDonor?: string
  email?: string
  reviewer?: string
}): Promise<Organization | null> {
  try {
    const row = await jsonOrThrow(
      await fetch('/api/organizations', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
    return row ? normalizeOrg(row) : null
  } catch (err) {
    console.warn('[api] updateOrganization failed', err)
    return null
  }
}

async function deleteRequest(url: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch(url, { method: 'DELETE' })
    if (res.ok) return { ok: true }
    const body = await res.json().catch(() => ({}))
    return { ok: false, error: String(body?.error ?? (res.status === 403 ? 'You are not allowed to delete this.' : `Delete failed (${res.status}).`)) }
  } catch {
    return { ok: false, error: 'Network error. Nothing was deleted.' }
  }
}

/** Permanently delete an institution and its data. Resolves with the server's answer. */
export function deleteOrganization(id: string) {
  return deleteRequest(`/api/organizations?id=${encodeURIComponent(id)}`)
}

function normalizeOrg(row: any): Organization {
  const date = (v: any) => (typeof v === 'string' ? v.slice(0, 10) : '')
  return {
    id: row.id,
    name: row.name,
    country: row.country ?? '',
    targetDonor: row.targetDonor ?? row.target_donor ?? '',
    email: row.email ?? '',
    createdAt: date(row.createdAt ?? row.created_at),
    lastUpdated: date(row.lastUpdated ?? row.last_updated),
    scores: {},
    reviewer: row.reviewer ?? undefined,
    status: (row.status as 'active' | 'archived') ?? 'active',
  }
}

// PATCH an institution's soft-archive status ('active' | 'archived'). Retains
// the record and its data; used by the archive/restore controls.
export function setOrganizationStatus(id: string, status: 'active' | 'archived'): void {
  void fetch('/api/organizations', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id, status }),
  }).catch(err => console.warn('[api] setOrganizationStatus failed', err))
}

// --- User directory ---------------------------------------------------------
// The persistent "who is who" table (backed by /api/users). A person's org and
// role are assigned here, and sign-in reads it — see IdentityBridge.
export interface UserDirectoryRow {
  id: string
  email: string
  name: string
  title: string
  orgId: string | null
  role: string
  scopeId: string | null
  scopeLabel: string
  portfolioId: string | null
  status: string
  // ISO timestamp of the person's most recent sign-in (null if never recorded).
  lastSeenAt?: string | null
}

export async function fetchUserByEmail(email: string): Promise<UserDirectoryRow | null> {
  try {
    const row = await jsonOrThrow(await fetch(`/api/users?email=${encodeURIComponent(email)}`))
    return (row as UserDirectoryRow) ?? null
  } catch (err) {
    console.warn('[api] fetchUserByEmail failed', err)
    return null
  }
}

export async function fetchUsers(): Promise<UserDirectoryRow[]> {
  try {
    return (await jsonOrThrow(await fetch('/api/users'))) as UserDirectoryRow[]
  } catch (err) {
    console.warn('[api] fetchUsers failed', err)
    return []
  }
}

export async function upsertUser(input: {
  id?: string
  email: string
  name?: string
  title?: string
  orgId?: string | null
  role?: string
  scopeId?: string | null
  scopeLabel?: string
  portfolioId?: string | null
  status?: string
}): Promise<UserDirectoryRow | null> {
  try {
    const row = await jsonOrThrow(
      await fetch('/api/users', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
    return row as UserDirectoryRow
  } catch (err) {
    console.warn('[api] upsertUser failed', err)
    return null
  }
}

/** Remove a person's directory entry; with `account` (Super Admin only) also delete their sign-in account. */
export function deleteUser(email: string, opts: { account?: boolean } = {}) {
  return deleteRequest(`/api/users?email=${encodeURIComponent(email)}${opts.account ? '&account=1' : ''}`)
}

// Record a sign-in in the user directory. Called by the IdentityBridge on every
// authenticated session so the Super Admin can see everyone who has signed in —
// not only people explicitly assigned. This never overwrites an admin's role/org
// assignment: the server only stamps last_seen_at (and backfills a blank name),
// or inserts a fresh unassigned row for a first-time signer.
export function recordSignIn(input: { email: string; name?: string; role?: string }): void {
  void fetch('/api/users', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...input, touch: true, navChoiceKnown: readStartChoice() }),
  })
    // The answer to "What brings you to CRAFT?" follows the person: a new device picks up the saved one.
    .then(async (r) => { const saved = r.ok ? (await r.json())?.navChoice : null; if ((START_CHOICES as readonly string[]).includes(saved)) saveStartChoice(saved) })
    .catch(err => console.warn('[api] recordSignIn failed', err))
}

/** Save a newly made "What brings you to CRAFT?" answer to the person's account as well as this browser. */
export function rememberStartChoice(email: string | undefined, choice: StartChoice): void {
  saveStartChoice(choice)
  if (!email) return
  void fetch('/api/users', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, touch: true, navChoice: choice }) })
    .catch(err => console.warn('[api] rememberStartChoice failed', err))
}

// --- Responses (scores) -----------------------------------------------------
export async function fetchScores(orgId: string): Promise<Record<string, number>> {
  try {
    const data = await jsonOrThrow(await fetch(`/api/responses?orgId=${encodeURIComponent(orgId)}`))
    return (data?.scores as Record<string, number>) ?? {}
  } catch (err) {
    console.warn('[api] fetchScores failed', err)
    return {}
  }
}

// The Trust Delta detail fields stored alongside each self-score: the
// independent assessor score, the negotiated/validated score, and the
// mandatory consensus note recorded during a Facilitated Debrief.
export interface ResponseDetail {
  assessorScore?: number
  /** The independent assessor's reason for the score ('' clears it). */
  assessorNote?: string
  /** Day the independent assessor assessed it (YYYY-MM-DD); read-only. */
  assessorAt?: string
  negotiatedScore?: number
  notes?: string
  evidenceUrl?: string
  evidenceName?: string
  // Attribution: the email of whoever last set the score for this question.
  updatedBy?: string
}

export async function fetchResponseDetails(orgId: string): Promise<Record<string, ResponseDetail>> {
  try {
    const data = await jsonOrThrow(await fetch(`/api/responses?orgId=${encodeURIComponent(orgId)}`))
    return (data?.details as Record<string, ResponseDetail>) ?? {}
  } catch (err) {
    console.warn('[api] fetchResponseDetails failed', err)
    return {}
  }
}

/** The independent assessment of an organisation: scores, notes, who assessed and when (for the NHOCAT report). */
export type AssessorView = { scores: Record<string, number>; notes: Record<string, string>; assessor: { email: string; name: string } | null; assessedOn: string | null }
export async function fetchAssessorView(orgId: string): Promise<AssessorView> {
  const out: AssessorView = { scores: {}, notes: {}, assessor: null, assessedOn: null }
  try {
    const data = await jsonOrThrow(await fetch(`/api/responses?orgId=${encodeURIComponent(orgId)}`))
    for (const [q, d] of Object.entries((data?.details ?? {}) as Record<string, ResponseDetail>)) {
      if (d.assessorScore != null) out.scores[q] = d.assessorScore
      if (d.assessorNote) out.notes[q] = d.assessorNote
    }
    out.assessor = data?.assessor ?? null
    out.assessedOn = data?.assessedOn ?? null
  } catch (err) {
    console.warn('[api] fetchAssessorView failed', err)
  }
  return out
}

/** Set the name an organisation's independent assessor prints under on its reports ('' = the name on their account). */
export async function saveAssessorReportName(orgId: string, grantee: string, reportName: string): Promise<void> {
  await jsonOrThrow(await fetch('/api/access-grants', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ orgId, grantee, reportName }),
  }))
}

// Persist Trust Delta / debrief detail for a single question without disturbing
// the self-score (the server only writes the keys present in the body).
export async function saveResponseDetail(
  orgId: string,
  questionId: string,
  detail: ResponseDetail,
  updatedBy?: string,
): Promise<void> {
  await jsonOrThrow(await fetch('/api/responses', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ orgId, questionId, ...detail, updatedBy }),
  }))
}

export function saveScore(orgId: string, questionId: string, score: number, updatedBy?: string): void {
  void fetch('/api/responses', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ orgId, questionId, score, updatedBy }),
  }).catch((err) => console.warn('[api] saveScore failed', err))
}

export function saveScoresBulk(orgId: string, scores: Record<string, number>): void {
  void fetch('/api/responses', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ orgId, scores }),
  }).catch((err) => console.warn('[api] saveScoresBulk failed', err))
}

// Batch score read — load every institution's scores for a Portfolio Reviewer in
// a single round-trip. Server-side access grants gate which orgs are returned, so
// `requester` (the reviewer's email) must be supplied for cross-tenant reads.
export async function fetchScoresForOrgs(
  orgIds: string[],
  requester?: string,
): Promise<Record<string, Record<string, number>>> {
  if (!orgIds.length) return {}
  try {
    const qs = new URLSearchParams({ orgIds: orgIds.join(',') })
    if (requester) qs.set('requester', requester)
    const data = await jsonOrThrow(await fetch(`/api/responses?${qs.toString()}`))
    return (data?.scoresByOrg as Record<string, Record<string, number>>) ?? {}
  } catch (err) {
    console.warn('[api] fetchScoresForOrgs failed', err)
    return {}
  }
}

// --- Audit log --------------------------------------------------------------
export async function fetchAudit(orgId: string): Promise<AuditEntry[]> {
  try {
    return (await jsonOrThrow(await fetch(`/api/audit?orgId=${encodeURIComponent(orgId)}`))) as AuditEntry[]
  } catch (err) {
    console.warn('[api] fetchAudit failed', err)
    return []
  }
}

export function postAudit(entry: {
  orgId?: string
  actor: string
  action: string
  target: string
  category: string
}): void {
  void fetch('/api/audit', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(entry),
  }).catch((err) => console.warn('[api] postAudit failed', err))
}

// --- Response notes (threaded, multi-author rationale) ----------------------
// Per-answer commentary, one row per note, owned by its author. The server
// derives the author from the verified Netlify Identity session (sent via the
// same-origin `nf_jwt` cookie), so these helpers never pass an author: a read
// returns only the caller's own notes plus notes explicitly shared, and a write
// is always attributed to the signed-in caller. Resilient like the rest of api.
export interface ResponseNote {
  id: number
  questionId: string
  authorEmail: string
  authorName: string
  authorRole: string
  body: string
  visibility: 'private' | 'shared'
  createdAt: string
}

export async function fetchResponseNotes(orgId: string, questionId?: string): Promise<ResponseNote[]> {
  try {
    const qs = new URLSearchParams({ orgId })
    if (questionId) qs.set('questionId', questionId)
    return (await jsonOrThrow(await fetch(`/api/response-notes?${qs.toString()}`))) as ResponseNote[]
  } catch (err) {
    console.warn('[api] fetchResponseNotes failed', err)
    return []
  }
}

export async function postResponseNote(input: {
  orgId: string
  questionId: string
  body: string
  visibility?: 'private' | 'shared'
}): Promise<ResponseNote | null> {
  try {
    return (await jsonOrThrow(
      await fetch('/api/response-notes', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )) as ResponseNote
  } catch (err) {
    console.warn('[api] postResponseNote failed', err)
    return null
  }
}

// --- Capacity Improvement Plan ---------------------------------------------
export async function fetchCapacityStatuses(orgId: string): Promise<Record<string, RiskStatus>> {
  try {
    const data = await jsonOrThrow(await fetch(`/api/capacity-actions?orgId=${encodeURIComponent(orgId)}`))
    return (data?.statuses as Record<string, RiskStatus>) ?? {}
  } catch (err) {
    console.warn('[api] fetchCapacityStatuses failed', err)
    return {}
  }
}

export function saveCapacityStatus(orgId: string, riskId: string, status: RiskStatus): void {
  void fetch('/api/capacity-actions', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ orgId, riskId, status }),
  }).catch((err) => console.warn('[api] saveCapacityStatus failed', err))
}

// --- Compliance / Obligations ----------------------------------------------
export async function fetchCompliance(orgId: string): Promise<Obligation[]> {
  try {
    const rows = (await jsonOrThrow(await fetch(`/api/compliance?orgId=${encodeURIComponent(orgId)}`))) as any[]
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      stream: r.stream,
      type: r.type,
      donorOrAuthority: r.donorOrAuthority ?? r.donor_or_authority ?? '',
      frequency: r.frequency,
      nextDueDate: r.nextDueDate ?? r.next_due_date,
      country: r.country ?? '',
      sector: r.sector ?? '',
      owner: r.owner ?? 'Unassigned',
      status: r.status,
      notes: r.notes ?? undefined,
    })) as Obligation[]
  } catch (err) {
    console.warn('[api] fetchCompliance failed', err)
    return []
  }
}

export function saveCompliance(items: (Obligation & { orgId: string })[]): void {
  void fetch('/api/compliance', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ items }),
  }).catch((err) => console.warn('[api] saveCompliance failed', err))
}

export function updateComplianceStatus(id: string, status: string, nextDueDate?: string): void {
  void fetch('/api/compliance', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id, status, nextDueDate }),
  }).catch((err) => console.warn('[api] updateComplianceStatus failed', err))
}

// --- Financial Triangulation -----------------------------------------------
export interface FinancialTriangulationPayload {
  id: string
  orgId?: string
  contextKey?: string
  donorId?: string
  grantId?: string
  reportTypeId?: string
  streamId?: string
  periodId?: string
  openingBalance: number
  incomeReceived: number
  expenditures: number
  adjustments: number
  actualBankBalance: number
  financeOfficerNotes: string
  grantManagerCommentary: string
  assessorNotes: string
  verificationStatus: 'verified' | 'qualified' | 'rejected'
  status: 'draft' | 'pending_review' | 'pending_assessor' | 'locked'
  lockedBy?: string
  lockedAt?: string
  history: string[]
}

export type FinanceRoles = { myRole: string; named: { org_finance_officer: string; org_grant_manager: string } }
/** The caller's finance workflow role in an organisation, and who it named as finance officer and grant manager. */
export async function fetchFinanceRoles(orgId: string): Promise<FinanceRoles> {
  return (await jsonOrThrow(await fetch(`/api/financial-triangulation?roles=1&orgId=${encodeURIComponent(orgId)}`))) as FinanceRoles
}
/** Name (or, with '', clear) an organisation's finance officer or grant manager. */
export async function saveFinanceRole(orgId: string, role: 'org_finance_officer' | 'org_grant_manager', email: string): Promise<FinanceRoles['named']> {
  const res = await fetch('/api/financial-triangulation', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ orgId, role, email }) })
  return ((await jsonOrThrow(res)) as { named: FinanceRoles['named'] }).named
}

export async function fetchFinancialTriangulation(orgId: string, contextKey: string, strict = false): Promise<FinancialTriangulationPayload | null> {
  try {
    const qs = `?orgId=${encodeURIComponent(orgId)}&contextKey=${encodeURIComponent(contextKey)}`
    return (await jsonOrThrow(await fetch(`/api/financial-triangulation${qs}`))) as FinancialTriangulationPayload | null
  } catch (err) {
    if (strict) throw err
    console.warn('[api] fetchFinancialTriangulation failed', err)
    return null
  }
}

export async function saveFinancialTriangulation(input: FinancialTriangulationPayload): Promise<FinancialTriangulationPayload | null> {
  try {
    return (await jsonOrThrow(
      await fetch('/api/financial-triangulation', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )) as FinancialTriangulationPayload
  } catch (err) {
    console.warn('[api] saveFinancialTriangulation failed', err)
    return null
  }
}

// --- Portfolios -------------------------------------------------------------
export async function fetchPortfolios(reviewer?: string): Promise<Portfolio[]> {
  try {
    const qs = reviewer ? `?reviewer=${encodeURIComponent(reviewer)}` : ''
    const rows = (await jsonOrThrow(await fetch(`/api/portfolios${qs}`))) as any[]
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      orgIds: Array.isArray(r.orgIds) ? r.orgIds : [],
      reviewer: r.reviewer ?? undefined,
      firmId: r.firmId ?? undefined,
      status: (r.status as 'active' | 'archived') ?? 'active',
    })) as Portfolio[]
  } catch (err) {
    console.warn('[api] fetchPortfolios failed', err)
    return []
  }
}

export async function savePortfolio(input: {
  id?: string
  name: string
  orgIds: string[]
  reviewer?: string
  firmId?: string
  createdBy?: string
}): Promise<Portfolio | null> {
  try {
    const row = await jsonOrThrow(
      await fetch('/api/portfolios', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
    return {
      id: row.id,
      name: row.name,
      orgIds: Array.isArray(row.orgIds) ? row.orgIds : input.orgIds,
      reviewer: row.reviewer ?? undefined,
    } as Portfolio
  } catch (err) {
    console.warn('[api] savePortfolio failed', err)
    return null
  }
}

/** Delete a portfolio (the institutions in it are kept). Resolves with the server's answer. */
export function deletePortfolio(id: string) {
  return deleteRequest(`/api/portfolios?id=${encodeURIComponent(id)}`)
}

// PATCH a portfolio's name and/or soft-archive status without disturbing its
// institution membership (used by the rename and archive/restore controls).
export function updatePortfolio(input: { id: string; name?: string; status?: 'active' | 'archived' }): void {
  void fetch('/api/portfolios', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  }).catch((err) => console.warn('[api] updatePortfolio failed', err))
}

// --- Access grants ----------------------------------------------------------
export interface AccessGrant {
  id: string
  orgId: string
  grantee: string
  grantedBy?: string
  firmId?: string
  level: 'read' | 'write'
  status: 'pending' | 'active' | 'revoked'
  portfolioId?: string
}

export async function fetchAccessGrants(query: { grantee?: string; orgId?: string }): Promise<AccessGrant[]> {
  try {
    const qs = new URLSearchParams()
    if (query.grantee) qs.set('grantee', query.grantee)
    if (query.orgId) qs.set('orgId', query.orgId)
    return (await jsonOrThrow(await fetch(`/api/access-grants?${qs.toString()}`))) as AccessGrant[]
  } catch (err) {
    console.warn('[api] fetchAccessGrants failed', err)
    return []
  }
}

export async function saveAccessGrant(input: {
  orgId: string
  grantee: string
  grantedBy?: string
  firmId?: string
  level?: 'read' | 'write'
  status?: 'pending' | 'active' | 'revoked'
  portfolioId?: string
}): Promise<AccessGrant | null> {
  try {
    return (await jsonOrThrow(
      await fetch('/api/access-grants', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )) as AccessGrant
  } catch (err) {
    console.warn('[api] saveAccessGrant failed', err)
    return null
  }
}

export function updateAccessGrantStatus(orgId: string, grantee: string, status: 'active' | 'revoked'): void {
  void fetch('/api/access-grants', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ orgId, grantee, status }),
  }).catch((err) => console.warn('[api] updateAccessGrantStatus failed', err))
}

// --- Invitations ------------------------------------------------------------
export interface Invitation {
  id: string
  token?: string
  email: string
  inviter?: string
  inviterName?: string
  portfolioId?: string
  role: string
  scopeLabel: string
  message?: string
  /** 'member' = join an existing organisation; 'organization' = bring an institution onto CRAFT. */
  kind?: 'member' | 'organization' | 'funder'
  orgId?: string
  orgName?: string
  /** organization: what accepting sets up, in plain words. */
  purpose?: string
  /** organization: what it links to. */
  link?: 'portfolio' | 'engagement' | 'network' | 'independent_assessor'
  inviteeName?: string
  createdAt?: string
  /** First sent (absent = a draft not sent yet). */
  sentAt?: string
  /** Latest delivery status from Resend: 'sent' | 'delivered' | 'delayed' | 'bounced' | 'complained'. */
  deliveryStatus?: string
  deliveryAt?: string
  respondedAt?: string
  sentBy?: string
  createdBy?: string
  status: 'pending' | 'accepted' | 'expired' | 'revoked'
}

/** The invitation email exactly as it will be sent (inviter, creator or Super Admin). */
export async function previewInvitation(id: string): Promise<{ subject: string; html: string; replyTo?: string; to: string } | { error: string }> {
  const res = await fetch(`/api/invitations?preview=${encodeURIComponent(id)}`, { cache: 'no-store' })
  const body = await res.json().catch(() => ({}))
  return res.ok ? body : { error: String(body?.error ?? `Request failed (${res.status})`) }
}

/** Invite a funding partner's staff member into the funder's one shared account (e.g. GIZ). Draft unless `send`. */
export async function inviteFunderByEmail(input: { email: string; funderName: string; inviteeName?: string; message?: string; subject?: string; send?: boolean; onBehalfOf?: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/invitations', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'funder', ...input }) })
    const body = await res.json().catch(() => ({}))
    return res.ok ? { ok: true } : { ok: false, error: String(body?.error ?? `Request failed (${res.status})`) }
  } catch {
    return { ok: false, error: 'Network error. Please try again.' }
  }
}

/** Correct the email of a draft, or of a sent invitation that bounced (it then needs sending again). */
export async function setInvitationEmail(id: string, email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await fetch('/api/invitations', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, email }) })
  const body = await res.json().catch(() => ({}))
  return res.ok ? { ok: true } : { ok: false, error: String(body?.error ?? `Request failed (${res.status})`) }
}

/** Change an unsent draft's subject line ('' = the standard subject). */
export async function setInvitationSubject(id: string, subject: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await fetch('/api/invitations', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, subject }) })
  const body = await res.json().catch(() => ({}))
  return res.ok ? { ok: true } : { ok: false, error: String(body?.error ?? `Request failed (${res.status})`) }
}

/** Withdraw a pending invitation (inviter, creator or Super Admin); its link stops working. */
export async function revokeInvitation(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await fetch('/api/invitations', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, status: 'revoked' }) })
  const body = await res.json().catch(() => ({}))
  return res.ok ? { ok: true } : { ok: false, error: String(body?.error ?? `Request failed (${res.status})`) }
}

/** Send (or resend) an invitation by id. The caller must be its inviter or the Super Admin. */
export async function sendInvitation(invitationId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/send-invite', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ invitationId }) })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, error: String(body?.error ?? `Send failed (${res.status})`) }
    if (body?.dispatched === false && body?.reason) return { ok: false, error: body.reason === 'no_mail_provider_configured' ? 'Email is not configured on this server' : 'The email provider refused it' }
    return { ok: true }
  } catch {
    return { ok: false, error: 'Network error. Nothing was sent.' }
  }
}

/** All invitations (Super Admin) or those sent by `inviter`. */
export async function fetchAllInvitations(): Promise<Invitation[]> {
  try {
    return (await jsonOrThrow(await fetch('/api/invitations'))) as Invitation[]
  } catch {
    return []
  }
}

export async function fetchInvitationByToken(token: string): Promise<Invitation | null> {
  try {
    return (await jsonOrThrow(await fetch(`/api/invitations?token=${encodeURIComponent(token)}`))) as Invitation | null
  } catch (err) {
    console.warn('[api] fetchInvitationByToken failed', err)
    return null
  }
}

export async function fetchInvitations(inviter: string): Promise<Invitation[]> {
  try {
    return (await jsonOrThrow(await fetch(`/api/invitations?inviter=${encodeURIComponent(inviter)}`))) as Invitation[]
  } catch (err) {
    console.warn('[api] fetchInvitations failed', err)
    return []
  }
}

export async function createInvitation(input: {
  email: string
  inviter?: string
  inviterName?: string
  inviteeName?: string
  portfolioId?: string
  role?: string
  scopeLabel?: string
  message?: string
  /** member: the organisation to join (default: the inviter's own). */
  orgId?: string
  /** Email it now (server-rendered). */
  send?: boolean
}): Promise<Invitation | null> {
  try {
    return (await jsonOrThrow(
      await fetch('/api/invitations', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )) as Invitation
  } catch (err) {
    console.warn('[api] createInvitation failed', err)
    return null
  }
}

/**
 * Invite an organisation that is not on CRAFT yet (it gets its own workspace). With a portfolio the
 * new organisation joins it and the inviter gets read-only access it can revoke. Emailed straight away.
 */
export async function inviteOrganizationByEmail(input: {
  email: string
  orgName: string
  inviteeName?: string
  message?: string
  /** Subject line; omitted = the standard one. */
  subject?: string
  portfolioId?: string
  orgArchetype?: string
  orgSector?: string
  orgCountry?: string
  /** false = save as a draft to send later. */
  send?: boolean
  /** Super Admin: in this person's name. */
  onBehalfOf?: string
  /** 'independent_assessor' names the inviter the organisation's independent assessor. */
  grantRole?: 'independent_assessor'
}): Promise<{ ok: true; invitation: Invitation & { email?: { dispatched?: boolean } } } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/invitations', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind: 'organization', ...input }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, error: String(body?.error ?? (res.status === 403 ? 'You cannot send this invitation' : `Request failed (${res.status})`)) }
    return { ok: true, invitation: body }
  } catch {
    return { ok: false, error: 'Network error. Please try again.' }
  }
}

export type AcceptOutcome = { ok: true; next: string; warning?: string } | { ok: false; status: number; error: string }

/** Accept an invitation as the signed-in invitee (the session email must be the invited email). */
export async function acceptInvitation(token: string, orgName?: string): Promise<AcceptOutcome> {
  try {
    const res = await fetch('/api/invitations/accept', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, orgName }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, status: res.status, error: String(body?.error ?? `Request failed (${res.status})`) }
    return { ok: true, next: typeof body.next === 'string' ? body.next : '/dashboard', warning: body.warning }
  } catch {
    return { ok: false, status: 0, error: 'Network error. Please try again.' }
  }
}

export function updateInvitationStatus(token: string, status: 'revoked'): void {
  void fetch('/api/invitations', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token, status }),
  }).catch((err) => console.warn('[api] updateInvitationStatus failed', err))
}

// Ask the server to dispatch the branded welcome email for an invitation the
// caller created. Recipient, subject and body are rendered server-side from the
// stored invitation; the client can only name the invitation. Degrades
// gracefully when no mail provider is configured (the invitation still exists).
export function sendInviteEmail(input: { invitationId: string }): void {
  void fetch('/api/send-invite', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  }).catch((err) => console.warn('[api] sendInviteEmail failed', err))
}

// --- Firms ------------------------------------------------------------------
export interface FirmSeat {
  email: string
  role: 'owner' | 'consultant'
  status: 'active' | 'invited' | 'revoked'
}
export interface Firm {
  id: string
  name: string
  createdBy?: string
  members: FirmSeat[]
}

export async function fetchFirms(email: string): Promise<Firm[]> {
  try {
    return (await jsonOrThrow(await fetch(`/api/firms?email=${encodeURIComponent(email)}`))) as Firm[]
  } catch (err) {
    console.warn('[api] fetchFirms failed', err)
    return []
  }
}

export async function createFirm(name: string, createdBy: string): Promise<Firm | null> {
  try {
    const row = await jsonOrThrow(
      await fetch('/api/firms', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, createdBy }),
      }),
    )
    return { id: row.id, name: row.name, createdBy: row.createdBy ?? undefined, members: [] }
  } catch (err) {
    console.warn('[api] createFirm failed', err)
    return null
  }
}

export function saveFirmMember(input: {
  firmId: string
  email: string
  role?: 'owner' | 'consultant'
  status?: 'active' | 'invited' | 'revoked'
}): void {
  void fetch('/api/firms', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  }).catch((err) => console.warn('[api] saveFirmMember failed', err))
}

/** Make a firm member its moderator (owner) or not. The server keeps at least one moderator. */
export async function setFirmSeatRole(firmId: string, email: string, role: 'owner' | 'consultant'): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await fetch('/api/firms', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ firmId, email, role }) })
  const body = await res.json().catch(() => ({}))
  return res.ok ? { ok: true } : { ok: false, error: String(body?.error ?? `Request failed (${res.status})`) }
}

export function deleteFirmMember(firmId: string, email: string): void {
  void fetch(`/api/firms?firmId=${encodeURIComponent(firmId)}&email=${encodeURIComponent(email)}`, {
    method: 'DELETE',
  }).catch((err) => console.warn('[api] deleteFirmMember failed', err))
}

// Derive a stable, per-tenant organization id for an authenticated "self"
// workspace. Netlify Identity logins all arrive as SELF_ORG_ID, so without this
// every signed-in institution would collide on one shared tenant. Hashing the
// email into the id gives each account its own isolated row set in the database.
export function tenantOrgId(email: string): string {
  return `self_${email.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')}`
}

// --- Super Admin analytics and resume-onboarding emails (/api/admin-analytics; Super Admin only) -----------------
export class AdminAnalyticsError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message) }
}

async function adminAnalyticsRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/admin-analytics${path}`, { cache: 'no-store', ...init })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new AdminAnalyticsError(res.status, String(body?.error ?? ''), String(body?.error ?? `Request failed (${res.status})`))
  return body as T
}

export const fetchAdminAnalytics = <T>(range: string) => adminAnalyticsRequest<T>(`?range=${encodeURIComponent(range)}`)

export const nudgeRequest = <T>(action: 'preview' | 'send', emails: string[], note: string) =>
  adminAnalyticsRequest<T>(`/nudges/${action}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ emails, note: note.trim() || undefined }),
  })

// --- Laws register approvals (/api/law-approvals; changes are Super Admin only) ------------------------------------
/** `approvedBy` is only sent to Super Admins. */
export interface LawApproval { jurisdiction: string; approvedBy?: string; registerVersion: string; approvedAt: string }

export async function fetchLawApprovals(signal?: AbortSignal): Promise<LawApproval[]> {
  try {
    const body = (await jsonOrThrow(await fetch('/api/law-approvals', { cache: 'no-store', signal }))) as { approvals: LawApproval[] }
    return body.approvals
  } catch (err) {
    if (!signal?.aborted) console.error('fetchLawApprovals failed', err)
    return []
  }
}

/** Approve (or, with `approve: false`, revoke) a jurisdiction's law entries. Throws with the server message on failure. */
export async function setLawApproval(jurisdiction: string, approve: boolean, registerVersion: string): Promise<void> {
  const res = approve
    ? await fetch('/api/law-approvals', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jurisdiction, registerVersion }) })
    : await fetch(`/api/law-approvals/${encodeURIComponent(jurisdiction)}`, { method: 'DELETE' })
  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as { error?: string }
    throw new Error(body.error === 'mfa_required' ? 'Confirm your two-step sign-in, then try again.' : body.error ?? `Request failed (${res.status})`)
  }
}

/** Super Admin: upload reviewed translations of network-assessment strings (english → translation). */
export async function uploadReviewedTranslations(lang: string, entries: { english: string; translation: string }[]): Promise<number> {
  const res = await fetch('/api/translation-review', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lang, entries }) })
  const body = await res.json().catch(() => ({})) as { error?: string; saved?: number }
  if (!res.ok) throw new Error(body.error === 'mfa_required' ? 'Confirm your two-step sign-in, then try again.' : body.error ?? `Request failed (${res.status})`)
  return body.saved ?? 0
}

/** Super Admin: the internal support tracker (Admin → Support). Throws with the server message on failure. */
export async function supportTickets<T = unknown>(path = '', init?: { method: string; body?: unknown }): Promise<T> {
  const res = await fetch(`/api/support-tickets${path}`, init && {
    method: init.method, headers: { 'content-type': 'application/json' }, body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
  const body = await res.json().catch(() => ({})) as T & { error?: string }
  if (!res.ok) throw new Error(body.error === 'mfa_required' ? 'Confirm your two-step sign-in, then try again.' : body.error ?? `Request failed (${res.status})`)
  return body
}

/** Super Admin: feature switches (Admin → Features). Throws with the server message on failure. */
export async function featureAdmin<T = unknown>(path: string, init?: { method: string; body?: unknown }): Promise<T> {
  const res = await fetch(`/api/features/${path}`, init && {
    method: init.method, headers: { 'content-type': 'application/json' }, body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
  const body = await res.json().catch(() => ({})) as T & { error?: string }
  if (!res.ok) throw new Error(body.error === 'mfa_required' ? 'Confirm your two-step sign-in, then try again.' : body.error ?? `Request failed (${res.status})`)
  return body
}
