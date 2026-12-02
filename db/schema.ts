// ============================================================================
// CRAFT (ICARF) — Netlify Database schema (Drizzle ORM)
// ----------------------------------------------------------------------------
// This is the single source of truth for the platform's persistent data. Every
// table here maps onto a concept that previously lived only in mock data /
// in-memory React context (see src/lib/data.ts, context.tsx). Migrations are
// generated from this file with `drizzle-kit generate` and applied
// automatically by Netlify at deploy time.
//
// Column names are snake_case (Postgres convention); the Drizzle variable names
// stay camelCase so application code reads naturally.
// ============================================================================

import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  jsonb,
  unique,
  index,
  boolean,
  date,
  primaryKey,
  numeric,
  uniqueIndex,
  doublePrecision,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

export { offlineFrameworks, offlineFrameworkReceipts } from './offline-schema.ts'

// --- organizations ----------------------------------------------------------
// A tenant: the institution being assessed. Multi-tenant isolation is enforced
// by scoping every read/write below by `org_id`.
export const organizations = pgTable(
  'organizations',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    country: text('country').notNull().default(''),
    targetDonor: text('target_donor').notNull().default(''),
    email: text('email').notNull().default(''),
    // Email of the Portfolio Reviewer accountable for this institution (if any).
    reviewer: text('reviewer'),
    // Email of the reviewer/admin who created the org — used to scope admin lists.
    createdBy: text('created_by'),
    archetype: text('archetype'),
    sector: text('sector'),
    subsector: text('subsector'),
    // Public benchmarks (src/lib/benchmarks.ts): staff-size band, and the organisation's opt-in. Never included without it.
    sizeBand: text('size_band'),
    benchmarkOptInAt: timestamp('benchmark_opt_in_at', { withTimezone: true }),
    benchmarkOptInBy: text('benchmark_opt_in_by'),
    // Soft-archive flag: 'active' | 'archived'. Archived institutions are retained
    // (with all their data) but hidden from working surfaces and can be restored.
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    lastUpdated: timestamp('last_updated', { withTimezone: true }).defaultNow(),
  },
  // Both columns are filtered on directly in the access-control path
  // (filterAuthorizedOrgIds / the admin org list) — previously unindexed.
  (t) => [index('organizations_created_by_idx').on(t.createdBy), index('organizations_reviewer_idx').on(t.reviewer)],
)

// --- users ------------------------------------------------------------------
// People with access to a workspace. Carries the view level (role) and the
// scope it applies to. Maps onto AuthUser + TeamMember in the front end.
export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    name: text('name').notNull().default(''),
    title: text('title').notNull().default(''),
    orgId: text('org_id'),
    // 'assessor' | 'portfolio' | 'admin'
    role: text('role').notNull().default('assessor'),
    scopeId: text('scope_id'),
    scopeLabel: text('scope_label').notNull().default(''),
    portfolioId: text('portfolio_id'),
    // 'active' | 'invited'
    status: text('status').notNull().default('active'),
    invitedAt: timestamp('invited_at', { withTimezone: true }).defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    // Last time this person authenticated. Recorded on every sign-in so the
    // Super Admin directory can surface everyone who has ever signed in (not
    // only explicitly-assigned staff) and see who is currently active.
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
    // The person's answer to "What brings you to CRAFT?" (src/lib/startChoice.ts), so their menu follows them across devices.
    navChoice: text('nav_choice'),
  },
  (t) => [unique('users_email_unique').on(t.email)],
)

// --- questions --------------------------------------------------------------
// The canonical assessment question bank (the 450-question CRAFT master bank
// plus lens/archetype extensions). Seeded from src/lib/data.ts. The `id` is the
// human-readable question code, e.g. 'GOV-01', 'FIN-13', 'CLIM-04'.
export const questions = pgTable(
  'questions',
  {
    id: text('id').primaryKey(),
    domain: text('domain').notNull(),
    tier: integer('tier').notNull(),
    tierName: text('tier_name').notNull().default(''),
    question: text('question').notNull(),
    insight: text('insight').notNull().default(''),
    evidence: jsonb('evidence').$type<string[]>().notNull().default([]),
    verificationMethod: text('verification_method').notNull().default(''),
    maxScore: integer('max_score').notNull().default(5),
    riskIfWeak: text('risk_if_weak').notNull().default('Moderate'),
    capacityAction: text('capacity_action').notNull().default(''),
    donorLink: text('donor_link').notNull().default(''),
    nationalLink: text('national_link').notNull().default(''),
    priority: text('priority').notNull().default('Moderate'),
    riskCategory: text('risk_category'),
    // Thematic lens: 'climate' | 'emergency' | 'research' | null (Core Foundation).
    lens: text('lens'),
    // Archetypes the question applies to; empty = universal.
    archetypes: jsonb('archetypes').$type<string[]>().notNull().default([]),
    scoringGuide: text('scoring_guide'),
    requiredDataRoomDoc: text('required_data_room_doc'),
    // Who the assessor should interview (universal assessment questions, November 2026).
    interviewee: text('interviewee'),
    // Funding models the question applies to; empty = every organisation.
    modalities: jsonb('modalities').$type<string[]>().notNull().default([]),
    // Evidence-gated level statements (1-5); null = slider scoring.
    levels: jsonb('levels').$type<Record<string, string[]>>(),
  },
  (t) => [index('questions_domain_idx').on(t.domain), index('questions_tier_idx').on(t.tier)],
)

// --- assessments ------------------------------------------------------------
// The container for a single evaluation cycle of an organization. Tracks which
// thematic lenses were active and the workflow status.
export const assessments = pgTable('assessments', {
  id: serial('id').primaryKey(),
  orgId: text('org_id')
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' }),
  version: text('version').notNull().default('v3.0'),
  // 'draft' | 'in_progress' | 'pending_review' | 'verified' | 'archived'
  status: text('status').notNull().default('in_progress'),
  activeLenses: jsonb('active_lenses').$type<string[]>().notNull().default([]),
  startedAt: timestamp('started_at', { withTimezone: true }).defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

// --- responses --------------------------------------------------------------
// The actual assessment data: one row per (organization, question). Holds the
// self-score, the independent assessor score, and the negotiated/validated
// score that drives the Trust Delta logic. Replaces the in-memory
// `scores: Record<orgId, Record<qId, number>>` structure.
export const responses = pgTable(
  'responses',
  {
    id: serial('id').primaryKey(),
    orgId: text('org_id').notNull(),
    questionId: text('question_id').notNull(),
    score: integer('score').notNull().default(0),
    // When the organisation itself answered; null when only an assessor has written to this row (then `score` is not an answer).
    selfAt: timestamp('self_at', { withTimezone: true }),
    assessorScore: integer('assessor_score'),
    // The independent assessor's reason for the score, and when they assessed it.
    assessorNote: text('assessor_note'),
    assessorAt: timestamp('assessor_at', { withTimezone: true }),
    negotiatedScore: integer('negotiated_score'),
    evidenceUrl: text('evidence_url'),
    evidenceName: text('evidence_name'),
    notes: text('notes'),
    updatedBy: text('updated_by'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    unique('responses_org_question_unique').on(t.orgId, t.questionId),
    index('responses_org_idx').on(t.orgId),
  ],
)

// --- capacity_actions -------------------------------------------------------
// The Capacity Improvement Plan (CIP): remediation actions derived from weak
// scores / findings, with a tracked status. Replaces the in-memory
// `cipStatuses: Record<riskId, RiskStatus>` map and CIPItem mock data.
export const capacityActions = pgTable(
  'capacity_actions',
  {
    id: serial('id').primaryKey(),
    orgId: text('org_id').notNull(),
    // The finding / risk id this action remediates (e.g. 'FIN-22').
    riskId: text('risk_id').notNull(),
    questionId: text('question_id'),
    domain: text('domain'),
    gapDescription: text('gap_description'),
    capacityAction: text('capacity_action'),
    owner: text('owner'),
    dueDate: text('due_date'),
    // RiskStatus: 'To-be-Initiated' | 'In-Progress' | 'On-Track' | 'Off-Track' |
    // 'Completed-Validated' | 'Completed-Invalidated'
    status: text('status').notNull().default('To-be-Initiated'),
    evidenceLink: text('evidence_link'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    unique('capacity_actions_org_risk_unique').on(t.orgId, t.riskId),
    index('capacity_actions_org_idx').on(t.orgId),
  ],
)

// --- compliance_items -------------------------------------------------------
// The unified Obligations & Reporting Calendar: donor filings, regulatory
// expiries, and capacity milestones with due dates. Queried by the daily
// compliance-alerts scheduled function for 90/30/overdue warnings. Replaces the
// Obligation mock seed in src/lib/obligations.ts.
export const complianceItems = pgTable(
  'compliance_items',
  {
    id: text('id').primaryKey(),
    orgId: text('org_id').notNull(),
    name: text('name').notNull(),
    // 'reporting' | 'regulatory' | 'capacity'
    stream: text('stream').notNull().default('reporting'),
    // ObligationType, e.g. 'donor_financial', 'regulatory_expiry'
    type: text('type').notNull().default('donor_financial'),
    donorOrAuthority: text('donor_or_authority').notNull().default(''),
    // 'monthly' | 'quarterly' | 'semi-annual' | 'annual' | 'one-off'
    frequency: text('frequency').notNull().default('annual'),
    nextDueDate: text('next_due_date').notNull(),
    country: text('country').notNull().default(''),
    sector: text('sector').notNull().default(''),
    owner: text('owner').notNull().default('Unassigned'),
    // 'pending' | 'submitted' | 'overdue'
    status: text('status').notNull().default('pending'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [index('compliance_items_org_idx').on(t.orgId)],
)

// --- audit_logs -------------------------------------------------------------
// Append-only record of workspace activity for fiduciary integrity. Replaces
// the in-memory `auditLog: AuditEntry[]`.
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    orgId: text('org_id'),
    actor: text('actor').notNull().default('system'),
    action: text('action').notNull(),
    target: text('target').notNull().default(''),
    // AuditEntry category: 'Auth' | 'Assessment' | 'Config' | ...
    category: text('category').notNull().default('Config'),
    // What an admin change replaced and what it set, where the writer records them.
    before: jsonb('before'),
    after: jsonb('after'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [index('audit_logs_org_idx').on(t.orgId), index('audit_logs_actor_idx').on(t.actor), index('audit_logs_created_idx').on(t.createdAt)],
)

// --- financial_triangulations ----------------------------------------------
// Universal donor-agnostic reconciliation records, keyed by organization and
// report context. Lock fields preserve the independent assessor's final action.
// The finance officer and grant manager an organisation names for Finance Triangulation (one of each).
export const financeRoles = pgTable('finance_roles', {
  orgId: text('org_id').notNull(),
  role: text('role').notNull(),
  email: text('email').notNull(),
  assignedBy: text('assigned_by').notNull(),
  assignedAt: timestamp('assigned_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.orgId, t.role] })])

// A funding partner's own grants, report types and streams (entered by its staff) for Finance Triangulation.
export const funderProgrammes = pgTable('funder_programmes', {
  firmId: text('firm_id').primaryKey(),
  grants: jsonb('grants').$type<{ id: string; name: string; types?: string[] }[]>().notNull().default([]),
  reportTypes: jsonb('report_types').$type<{ id: string; name: string }[]>().notNull().default([]),
  streams: jsonb('streams').$type<{ id: string; name: string }[]>().notNull().default([]),
  updatedBy: text('updated_by').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

// Organisations a funder names as beneficiaries of one of its grants (by contact email); they choose whether to add it.
export const grantBeneficiaries = pgTable('grant_beneficiaries', {
  firmId: text('firm_id').notNull(),
  grantId: text('grant_id').notNull(),
  email: text('email').notNull(),
  // The amount allocated to this organisation; seen only by it and the funder.
  amount: numeric('amount'),
  currency: text('currency').notNull().default(''),
  addedBy: text('added_by').notNull(),
  addedAt: timestamp('added_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.firmId, t.grantId, t.email] }), index('grant_beneficiaries_email_idx').on(t.email)])

// What each organisation has been told it finished (netlify/lib/progress.ts).
export const orgProgress = pgTable('org_progress', {
  orgId: text('org_id').primaryKey(),
  notified: jsonb('notified').$type<string[]>().notNull().default([]),
  wizardDoneAt: timestamp('wizard_done_at', { withTimezone: true }),
  congratulatedAt: timestamp('congratulated_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const financialTriangulations = pgTable(
  'financial_triangulations',
  {
    id: text('id').primaryKey(),
    orgId: text('org_id').notNull(),
    contextKey: text('context_key').notNull(),
    donorId: text('donor_id').notNull(),
    grantId: text('grant_id').notNull(),
    reportTypeId: text('report_type_id').notNull(),
    streamId: text('stream_id').notNull(),
    periodId: text('period_id').notNull(),
    openingBalance: integer('opening_balance').notNull().default(0),
    incomeReceived: integer('income_received').notNull().default(0),
    expenditures: integer('expenditures').notNull().default(0),
    adjustments: integer('adjustments').notNull().default(0),
    actualBankBalance: integer('actual_bank_balance').notNull().default(0),
    financeOfficerNotes: text('finance_officer_notes').notNull().default(''),
    grantManagerCommentary: text('grant_manager_commentary').notNull().default(''),
    assessorNotes: text('assessor_notes').notNull().default(''),
    verificationStatus: text('verification_status').notNull().default('verified'),
    status: text('status').notNull().default('draft'),
    lockedBy: text('locked_by'),
    lockedAt: text('locked_at'),
    history: jsonb('history').$type<string[]>().notNull().default([]),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    unique('financial_triangulations_org_context_unique').on(t.orgId, t.contextKey),
    index('financial_triangulations_org_idx').on(t.orgId),
  ],
)

// --- portfolios -------------------------------------------------------------
// A named grouping of institutions a Portfolio Reviewer (or a consulting firm)
// administers. Persists what previously lived only in the in-memory
// `portfolios` state, so a reviewer's book of clients survives reloads. The
// membership is stored in the portfolio_orgs join table below.
export const portfolios = pgTable('portfolios', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  // Email of the reviewer who owns the portfolio (unset for admin-created ones).
  reviewer: text('reviewer'),
  // Optional owning firm — when set, any member of the firm can see it (Phase 5).
  firmId: text('firm_id'),
  createdBy: text('created_by'),
  // Soft-archive flag: 'active' | 'archived' (mirrors organizations.status).
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  lastUpdated: timestamp('last_updated', { withTimezone: true }).defaultNow(),
})

// --- portfolio_orgs ---------------------------------------------------------
// Join table: which institutions belong to which portfolio. Cascades on delete
// so removing a portfolio (or an org) cleans up its memberships.
export const portfolioOrgs = pgTable(
  'portfolio_orgs',
  {
    portfolioId: text('portfolio_id')
      .notNull()
      .references(() => portfolios.id, { onDelete: 'cascade' }),
    orgId: text('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
  },
  (t) => [
    unique('portfolio_orgs_pf_org_unique').on(t.portfolioId, t.orgId),
    index('portfolio_orgs_pf_idx').on(t.portfolioId),
  ],
)

// --- access_grants ----------------------------------------------------------
// The cross-tenant access model. An institution (org_id) grants a firm/reviewer
// (grantee email) scoped, revocable access to its results. Multi-tenant
// isolation is preserved: a reviewer may read a client's rows only while an
// `active` grant exists for (org_id, grantee). Revocation is a status flip, so
// data sovereignty always stays with the client.
export const accessGrants = pgTable(
  'access_grants',
  {
    id: text('id').primaryKey(),
    orgId: text('org_id').notNull(),
    // Email of the firm/reviewer being granted access.
    grantee: text('grantee').notNull(),
    // Email of the client who granted (or will grant) access.
    grantedBy: text('granted_by'),
    // Optional owning firm — grants can be held by a firm rather than one email.
    firmId: text('firm_id'),
    // 'read' | 'write'
    level: text('level').notNull().default('read'),
    // Specialized ecosystem role for time-bound regulator/auditor grants, e.g.
    // 'cbn_examiner' | 'frcn_auditor' | 'sec_analyst' | 'sharia_board_member' |
    // 'rating_agency_analyst' | 'eu_csd_assessor'. Null for ordinary grants.
    role: text('role'),
    // When a time-bound grant expires (null = no expiry).
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    // 'pending' | 'active' | 'revoked'
    status: text('status').notNull().default('pending'),
    // The portfolio the client is added to on accept.
    portfolioId: text('portfolio_id'),
    // Independent assessor grants: the assessor's name as it should print on this organisation's reports
    // (overrides the name on their account).
    reportName: text('report_name'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
  },
  (t) => [
    unique('access_grants_org_grantee_unique').on(t.orgId, t.grantee),
    index('access_grants_org_idx').on(t.orgId),
    index('access_grants_grantee_idx').on(t.grantee),
  ],
)

// --- invitations ------------------------------------------------------------
// Short-lived, tokenised invitations. When a firm invites a client, a row is
// created here and a branded welcome email (with the accept link carrying the
// token) is dispatched. On accept, the invitee provisions their own tenant and
// an access_grant is created back to the inviting reviewer.
export const invitations = pgTable(
  'invitations',
  {
    id: text('id').primaryKey(),
    token: text('token').notNull(),
    email: text('email').notNull(),
    inviter: text('inviter'),
    inviterName: text('inviter_name'),
    // Name the inviter typed for the invitee; greets them in the welcome email.
    inviteeName: text('invitee_name'),
    portfolioId: text('portfolio_id'),
    // 'assessor' | 'portfolio' | 'admin'
    role: text('role').notNull().default('assessor'),
    scopeLabel: text('scope_label').notNull().default(''),
    message: text('message'),
    // 'pending' | 'accepted' | 'expired' | 'revoked'
    status: text('status').notNull().default('pending'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
    // 'member' = join an existing organisation (org_id) with `role`;
    // 'organization' = create your own workspace, then apply the link below.
    kind: text('kind').notNull().default('member'),
    // member: the organisation the invitee joins (null on legacy rows = the inviter's own tenant).
    orgId: text('org_id'),
    // organization: the institution name the inviter typed (the invitee may change it).
    orgName: text('org_name'),
    // organization, from a validator / funder: the engagement proposed once the workspace exists.
    engagement: jsonb('engagement').$type<Record<string, unknown>>(),
    // organization, from a network coordinator: the level the organisation is invited to join.
    networkNodeId: text('network_node_id'),
    // The organisation the invitation was accepted into.
    acceptedOrgId: text('accepted_org_id'),
    // organization: the type chosen in the invitation wizard (archetype, sector, ISO country code).
    orgArchetype: text('org_archetype'),
    orgSector: text('org_sector'),
    orgCountry: text('org_country'),
    // First time the email went out (null = a draft held until someone sends it); who sent it.
    sentAt: timestamp('sent_at', { withTimezone: true }),
    sentBy: text('sent_by'),
    // Resend message id and the latest delivery status its webhook reported (no open tracking).
    emailId: text('email_id'),
    // kind 'funder': the funding-partner firm the invitee joins when they accept.
    firmId: text('firm_id'),
    // Optional subject line written by the inviter; null = the standard subject.
    subject: text('subject'),
    deliveryStatus: text('delivery_status'),
    deliveryAt: timestamp('delivery_at', { withTimezone: true }),
    // Who created it, when that is not the inviter (the Super Admin inviting on someone's behalf).
    createdBy: text('created_by'),
    // organization: the access the organisation gives the inviter on acceptance. null = read-only
    // access; 'independent_assessor' = read-only plus the inviter's own independent scores.
    grantRole: text('grant_role'),
  },
  (t) => [
    unique('invitations_token_unique').on(t.token),
    index('invitations_email_idx').on(t.email),
    index('invitations_inviter_idx').on(t.inviter),
    index('invitations_network_node_idx').on(t.networkNodeId),
  ],
)

// --- firms ------------------------------------------------------------------
// A first-class consulting firm: several consultants sharing one client book,
// instead of a single reviewer email. Portfolios and access grants can be held
// by a firm (firm_id) so any member sees the shared portfolio and its clients.
export const firms = pgTable('firms', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  createdBy: text('created_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  // Directory profile (validator system). null kind = an original consulting
  // firm (client book only, never listed); 'validator_firm' | 'funding_partner'
  // makes it a directory profile whose firm_members are its team / staff.
  kind: text('kind'),
  // Validator firm nature or funding-partner type (src/lib/validatorDirectory.ts).
  nature: text('nature'),
  summary: text('summary').notNull().default(''),
  competencies: jsonb('competencies').$type<string[]>().notNull().default([]),
  countries: jsonb('countries').$type<string[]>().notNull().default([]),
  sectors: jsonb('sectors').$type<string[]>().notNull().default([]),
  ticketSize: text('ticket_size'),
}, (t) => [index('firms_kind_idx').on(t.kind)])

// --- firm_members -----------------------------------------------------------
// Membership of a firm, with a role and independently-revocable status.
export const firmMembers = pgTable(
  'firm_members',
  {
    firmId: text('firm_id')
      .notNull()
      .references(() => firms.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    // 'owner' | 'consultant'
    role: text('role').notNull().default('consultant'),
    // 'active' | 'invited' | 'revoked'
    status: text('status').notNull().default('active'),
    // 'senior' | 'lead': a validator firm's own title for this person, set by the firm's moderator.
    seniority: text('seniority'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    unique('firm_members_firm_email_unique').on(t.firmId, t.email),
    index('firm_members_firm_idx').on(t.firmId),
    index('firm_members_email_idx').on(t.email),
  ],
)

// --- validator_profiles -----------------------------------------------------
// A person's validator profile (open onboarding). The public id is used in
// directory URLs so the email (a contact detail) is never exposed.
// A platform admin can only suspend / reinstate (recorded reason); accreditation itself is earned (accredited_until).
export const validatorProfiles = pgTable('validator_profiles', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  bio: text('bio').notNull().default(''),
  competencies: jsonb('competencies').$type<string[]>().notNull().default([]),
  frameworks: jsonb('frameworks').$type<string[]>().notNull().default([]),
  countries: jsonb('countries').$type<string[]>().notNull().default([]),
  languages: jsonb('languages').$type<string[]>().notNull().default([]),
  // 'registered' | 'accredited' | 'suspended'
  accreditationStatus: text('accreditation_status').notNull().default('registered'),
  accreditationReason: text('accreditation_reason'),
  pilotAccredited: boolean('pilot_accredited').notNull().default(false),
  accreditationChangedBy: text('accreditation_changed_by'),
  accreditationChangedAt: timestamp('accreditation_changed_at', { withTimezone: true }),
  // Training and accreditation (PR 4): set ONLY server-side, by passing the programme
  // (now + 1 year) or by annual renewal. Null = never accredited. Past = lapsed.
  accreditedUntil: timestamp('accredited_until', { withTimezone: true }),
  // 'senior' | 'lead', awarded by the Super Admin (never automatic). Shown only while accreditation is current.
  seniority: text('seniority'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

// Professional memberships: self-declared until a platform admin verifies one
// against the body's public register. Editing = delete + re-add, so a changed
// number can never keep an old verification.
export const validatorCredentials = pgTable(
  'validator_credentials',
  {
    id: text('id').primaryKey(),
    validatorId: text('validator_id').notNull().references(() => validatorProfiles.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    membershipNumber: text('membership_number').notNull(),
    verifiedBy: text('verified_by'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('validator_credentials_validator_idx').on(t.validatorId)],
)

// Specialist accreditation for the specialist CRAFT indices (spec §7): granted only by passing the
// specialist assessment; counts only while the main accreditation is current (src/lib/specialisms.ts).
export const validatorSpecialisms = pgTable('validator_specialisms', {
  email: text('email').notNull(),
  // 'fiduciary' | 'safeguards'
  specialism: text('specialism').notNull(),
  grantedAt: timestamp('granted_at', { withTimezone: true }).notNull().defaultNow(),
  grantedBy: text('granted_by').notNull(),
  attemptId: text('attempt_id'),
}, (t) => [primaryKey({ columns: [t.email, t.specialism] })])

// A validation rule change (src/lib/ruleChanges.ts) a validator was told about, and when they confirmed it
// (read it and passed its short check). Unconfirmed rows hold up starting and finalising independent validations.
export const validatorRuleAcks = pgTable('validator_rule_acks', {
  email: text('email').notNull(),
  changeId: text('change_id').notNull(),
  toldAt: timestamp('told_at', { withTimezone: true }).notNull(),
  confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
}, (t) => [primaryKey({ columns: [t.email, t.changeId] })])

// An organisation's opt-in directory listing (off by default). Name, country
// and sector come from `organizations`; never scores, evidence or comments.
// The random `id` is used in directory URLs because legacy org ids can embed an email.
export const orgDirectoryProfiles = pgTable('org_directory_profiles', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull().unique().references(() => organizations.id, { onDelete: 'cascade' }),
  listed: boolean('listed').notNull().default(false),
  summary: text('summary').notNull().default(''),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

// --- validation_engagements -------------------------------------------------
// Validator system PR 2. An engagement ties an organisation's CRAFT results to
// an independent validation (or a funder's own review). Created by the
// organisation, a funding partner (with the organisation's consent) or a
// validator / validator firm; every required party accepts and the
// organisation always consents. Framework-agnostic: `framework` is a key.
export const validationEngagements = pgTable(
  'validation_engagements',
  {
    id: text('id').primaryKey(),
    framework: text('framework').notNull().default('capital-readiness'),
    scope: jsonb('scope').$type<{ kind: 'whole' } | { kind: 'levels'; levels: number[] }>().notNull().default({ kind: 'whole' }),
    orgId: text('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    // 'independent_validation' | 'funder_review'
    type: text('type').notNull(),
    createdBy: text('created_by').notNull(),
    // 'organization' | 'validator' | 'funder'
    createdBySide: text('created_by_side').notNull(),
    validatorFirmId: text('validator_firm_id').references(() => firms.id, { onDelete: 'set null' }),
    // Lead validator when engaged as an individual rather than through a firm.
    validatorEmail: text('validator_email'),
    // The reviewing funder (funder_review), or the funder that commissioned an independent validation (created_by_side 'funder').
    funderFirmId: text('funder_firm_id').references(() => firms.id, { onDelete: 'set null' }),
    // Each: 'pending' | 'accepted' | 'declined' | 'not_required'
    orgStatus: text('org_status').notNull().default('pending'),
    validatorStatus: text('validator_status').notNull().default('pending'),
    funderStatus: text('funder_status').notNull().default('pending'),
    orgConsentedBy: text('org_consented_by'),
    orgConsentedAt: timestamp('org_consented_at', { withTimezone: true }),
    declinedSide: text('declined_side'),
    declinedBy: text('declined_by'),
    declineReason: text('decline_reason'),
    requiresRereview: boolean('requires_rereview').notNull().default(false),
    accessDays: integer('access_days').notNull().default(90),
    // 'proposed' | 'active' | 'declined' | 'cancelled' | 'expired'
    status: text('status').notNull().default('proposed'),
    inviteExpiresAt: timestamp('invite_expires_at', { withTimezone: true }).notNull(),
    activatedAt: timestamp('activated_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    cancelledBy: text('cancelled_by'),
    cancelReason: text('cancel_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('validation_engagements_org_idx').on(t.orgId),
    index('validation_engagements_validator_firm_idx').on(t.validatorFirmId),
    index('validation_engagements_funder_firm_idx').on(t.funderFirmId),
  ],
)

// Named team members. Firm membership alone grants nothing: a person gets a
// time-limited read-only access_grants row only while they are `named`, the
// organisation has approved them, they signed the declaration and the
// engagement is active (netlify/lib/engagement-access.ts).
export const engagementMembers = pgTable(
  'engagement_members',
  {
    id: text('id').primaryKey(),
    engagementId: text('engagement_id').notNull().references(() => validationEngagements.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    // 'lead' | 'member'
    role: text('role').notNull().default('member'),
    // 'named' | 'declined' | 'removed'
    status: text('status').notNull().default('named'),
    orgApproved: boolean('org_approved').notNull().default(false),
    addedBy: text('added_by').notNull(),
    grantId: text('grant_id'),
    grantedAt: timestamp('granted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('engagement_members_engagement_email_unique').on(t.engagementId, t.email),
    index('engagement_members_email_idx').on(t.email),
  ],
)

// The signed, versioned independence / conflict-of-interest declaration. The
// full text is stored with each signature so a later wording change never
// rewrites what was signed.
export const engagementDeclarations = pgTable(
  'engagement_declarations',
  {
    id: text('id').primaryKey(),
    engagementId: text('engagement_id').notNull().references(() => validationEngagements.id, { onDelete: 'cascade' }),
    memberEmail: text('member_email').notNull(),
    version: text('version').notNull(),
    text: text('text').notNull(),
    fundedDisclosure: boolean('funded_disclosure').notNull().default(false),
    disclosure: text('disclosure').notNull().default(''),
    signedName: text('signed_name').notNull(),
    signedAt: timestamp('signed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('engagement_declarations_unique').on(t.engagementId, t.memberEmail, t.version)],
)

// A consultant's PROPOSED directory listing for an organisation they hold an
// access grant to. Never live until the organisation's own staff approve it;
// one pending proposal per organisation (partial unique index in the migration).
export const orgListingProposals = pgTable(
  'org_listing_proposals',
  {
    id: text('id').primaryKey(),
    orgId: text('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    proposedBy: text('proposed_by').notNull(),
    summary: text('summary').notNull().default(''),
    // 'pending' | 'approved' | 'rejected' | 'withdrawn'
    status: text('status').notNull().default('pending'),
    decidedBy: text('decided_by'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    reason: text('reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('org_listing_proposals_org_idx').on(t.orgId),
    index('org_listing_proposals_proposer_idx').on(t.proposedBy),
    uniqueIndex('org_listing_proposals_one_pending').on(t.orgId).where(sql`${t.status} = 'pending'`),
  ],
)

// --- validation_reviews -----------------------------------------------------
// Validator system PR 3. One review per engagement: the validator's own 0-5
// scores per indicator, method, fieldwork dates, optional debrief, outcome and
// qualifications. Finalising freezes a snapshot (and its SHA-256); later
// self-score changes never alter it, and a finalised review is never edited.
export const validationReviews = pgTable('validation_reviews', {
  id: text('id').primaryKey(),
  engagementId: text('engagement_id').notNull().unique().references(() => validationEngagements.id, { onDelete: 'cascade' }),
  // 'document_review' | 'sample_testing' | 'interviews' | 'site_visit' | 'combined'
  method: text('method'),
  fieldworkStart: date('fieldwork_start', { mode: 'string' }),
  fieldworkEnd: date('fieldwork_end', { mode: 'string' }),
  // 'draft' | 'debrief' | 'finalised'
  status: text('status').notNull().default('draft'),
  // 'validated' | 'validated_with_qualifications' | 'not_validated'
  outcome: text('outcome'),
  outcomeSummary: text('outcome_summary').notNull().default(''),
  validatedRung: integer('validated_rung'),
  snapshot: jsonb('snapshot').$type<Record<string, unknown>>(),
  snapshotSha256: text('snapshot_sha256'),
  finalisedAt: timestamp('finalised_at', { withTimezone: true }),
  finalisedBy: text('finalised_by'),
  // Set once the organisation was emailed that the debrief is open.
  debriefNotifiedAt: timestamp('debrief_notified_at', { withTimezone: true }),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const validationScores = pgTable(
  'validation_scores',
  {
    reviewId: text('review_id').notNull().references(() => validationReviews.id, { onDelete: 'cascade' }),
    indicatorId: text('indicator_id').notNull(),
    score: integer('score').notNull(),
    // 'sufficient' | 'partial' | 'insufficient'
    sufficiency: text('sufficiency').notNull().default('sufficient'),
    comment: text('comment').notNull().default(''),
    evidenceRef: text('evidence_ref').notNull().default(''),
    scoredBy: text('scored_by').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    // The seven control checks behind the score (src/lib/controlChecks.ts): design, authorisation, systemSupport,
    // operating, traceability, adequacy, sustainability → 'yes' | 'no' | 'not_tested'. They cap the score.
    checks: jsonb('checks').$type<Record<string, string>>().notNull().default({}),
    // 'scored' | 'not_evidenced' (recorded as 0; never confirms a level; listed as an evidence limitation)
    // | 'not_applicable' (recorded as 0 but left out of every calculation; `comment` holds the reason).
    result: text('result').notNull().default('scored'),
    // The Lead who agreed a 'not_applicable' (never the person who marked it). Cleared whenever the row is saved again.
    naApprovedBy: text('na_approved_by'),
    naApprovedAt: timestamp('na_approved_at', { withTimezone: true }),
    // The validator's class for a finding (src/lib/controlChecks.ts): 'deficiency' | 'significant_deficiency' | 'material_weakness'. Null = none.
    deficiency: text('deficiency'),
    // The sample tested for this indicator, when one was (src/lib/controlChecks.ts Sampling). Null = no sample recorded.
    sampling: jsonb('sampling').$type<{ population: number; sample: number; method: string; exceptions: number }>(),
  },
  (t) => [primaryKey({ columns: [t.reviewId, t.indicatorId] })],
)

export const validationDebriefs = pgTable(
  'validation_debriefs',
  {
    reviewId: text('review_id').notNull().references(() => validationReviews.id, { onDelete: 'cascade' }),
    indicatorId: text('indicator_id').notNull(),
    orgResponse: text('org_response').notNull().default(''),
    respondedBy: text('responded_by'),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
    negotiatedScore: integer('negotiated_score'),
    negotiatedBy: text('negotiated_by'),
    negotiatedAt: timestamp('negotiated_at', { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.reviewId, t.indicatorId] })],
)

export const validationQualifications = pgTable(
  'validation_qualifications',
  {
    id: text('id').primaryKey(),
    reviewId: text('review_id').notNull().references(() => validationReviews.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    indicatorIds: jsonb('indicator_ids').$type<string[]>().notNull().default([]),
    createdBy: text('created_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('validation_qualifications_review_idx').on(t.reviewId)],
)

// Review follow-ups: the organisation's existing evidence (registry items) linked to ladder indicators of an
// engagement. A reference only; the file stays in the evidence store and is never copied.
export const validationEvidenceLinks = pgTable(
  'validation_evidence_links',
  {
    id: text('id').primaryKey(),
    engagementId: text('engagement_id').notNull().references(() => validationEngagements.id, { onDelete: 'cascade' }),
    indicatorId: text('indicator_id').notNull(),
    evidenceId: integer('evidence_id').notNull().references(() => evidenceRegistry.id, { onDelete: 'cascade' }),
    documentName: text('document_name').notNull(),
    documentType: text('document_type').notNull().default('evidence'),
    sha256: text('sha256'),
    linkedBy: text('linked_by').notNull(),
    linkedAt: timestamp('linked_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('validation_evidence_links_uq').on(t.engagementId, t.indicatorId, t.evidenceId), index('validation_evidence_links_engagement_idx').on(t.engagementId)],
)

// --- engagement evidence requests ---------------------------------------------
// Inside an active engagement, the reviewing side (validator team or funder) asks the organisation for a
// specific piece of evidence by a due date. The organisation links items from its evidence registry and
// marks the request submitted; the reviewer accepts it or asks for more. Overdue requests get reminders.
// 'open' | 'submitted' | 'accepted' | 'more_needed' | 'cancelled'
export const evidenceRequests = pgTable(
  'evidence_requests',
  {
    id: text('id').primaryKey(),
    // Null for a request from the organisation's independent assessor (no engagement; see independent-assessor.ts).
    engagementId: text('engagement_id').references(() => validationEngagements.id, { onDelete: 'cascade' }),
    orgId: text('org_id').notNull(),
    title: text('title').notNull(),
    // Optional ladder indicator / question code the evidence supports.
    indicatorId: text('indicator_id'),
    note: text('note').notNull().default(''),
    dueOn: date('due_on').notNull(),
    status: text('status').notNull().default('open'),
    requestedBy: text('requested_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    submittedBy: text('submitted_by'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    submissionNote: text('submission_note').notNull().default(''),
    reviewedBy: text('reviewed_by'),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    reviewNote: text('review_note').notNull().default(''),
    // Overdue reminders: last sent and how many (capped).
    remindedAt: timestamp('reminded_at', { withTimezone: true }),
    reminderCount: integer('reminder_count').notNull().default(0),
  },
  (t) => [index('evidence_requests_engagement_idx').on(t.engagementId), index('evidence_requests_org_status_idx').on(t.orgId, t.status)],
)

// Evidence-registry items the organisation linked to a request. A reference only (with the SHA-256 at the
// time of linking); the file stays in the evidence store.
export const evidenceRequestItems = pgTable(
  'evidence_request_items',
  {
    id: text('id').primaryKey(),
    requestId: text('request_id').notNull().references(() => evidenceRequests.id, { onDelete: 'cascade' }),
    evidenceId: integer('evidence_id').notNull().references(() => evidenceRegistry.id, { onDelete: 'cascade' }),
    documentName: text('document_name').notNull(),
    sha256: text('sha256'),
    linkedBy: text('linked_by').notNull(),
    linkedAt: timestamp('linked_at', { withTimezone: true }).notNull().defaultNow(),
    // 'allowed' | 'view_only' | 'requested' | 'declined'. Set by the organisation; the reviewer may ask (with a reason).
    downloadAccess: text('download_access').notNull().default('view_only'),
    downloadRequestedBy: text('download_requested_by'),
    downloadRequestedAt: timestamp('download_requested_at', { withTimezone: true }),
    downloadReason: text('download_reason').notNull().default(''),
    downloadDecidedBy: text('download_decided_by'),
    downloadDecidedAt: timestamp('download_decided_at', { withTimezone: true }),
  },
  (t) => [unique('evidence_request_items_uq').on(t.requestId, t.evidenceId), index('evidence_request_items_request_idx').on(t.requestId)],
)
export type EvidenceRequestRow = typeof evidenceRequests.$inferSelect

// --- validations (lifecycle) --------------------------------------------------
// Validator system PR 5. The issued validation that a finalised review produces:
// its validity, follow-up schedule and stored status decisions. 'Follow-up
// overdue' and 'expired' are never stored: they follow the calendar
// (src/lib/validationLifecycle.ts). Reviews and snapshots stay frozen.
export const validations = pgTable(
  'validations',
  {
    id: text('id').primaryKey(),
    reviewId: text('review_id').notNull().unique().references(() => validationReviews.id, { onDelete: 'cascade' }),
    engagementId: text('engagement_id').notNull().references(() => validationEngagements.id, { onDelete: 'cascade' }),
    orgId: text('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    framework: text('framework').notNull(),
    // 'validated' | 'validated_with_qualifications'
    outcome: text('outcome').notNull(),
    validatedRung: integer('validated_rung').notNull(),
    issuedAt: timestamp('issued_at', { withTimezone: true }).notNull(),
    validityMonths: integer('validity_months').notNull(),
    validityReason: text('validity_reason').notNull().default(''),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    surveillanceDueAt: timestamp('surveillance_due_at', { withTimezone: true }),
    surveillanceDoneAt: timestamp('surveillance_done_at', { withTimezone: true }),
    trackedIndicators: jsonb('tracked_indicators').$type<string[]>().notNull().default([]),
    // 'milestone' | 'fixed_3' | 'fixed_6' | 'end_of_plan'
    followUpMode: text('follow_up_mode').notNull().default('milestone'),
    followUpSetBy: text('follow_up_set_by'),
    followUpSetAt: timestamp('follow_up_set_at', { withTimezone: true }),
    // 'current' | 'suspended' | 'withdrawn' | 'superseded'
    status: text('status').notNull().default('current'),
    statusReason: text('status_reason'),
    statusChangedAt: timestamp('status_changed_at', { withTimezone: true }),
    statusChangedBy: text('status_changed_by'),
    supersededBy: text('superseded_by'),
    // Public verification (PR 6): random CRAFT-V-XXXXXXXX, and what the organisation chooses to publish.
    verificationId: text('verification_id'),
    publicOptions: jsonb('public_options').$type<{ registrationNumber?: string; showRungHistory?: boolean; showQualifications?: boolean; devmapperUrl?: string }>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('validations_org_idx').on(t.orgId, t.framework), index('validations_engagement_idx').on(t.engagementId)],
)

export const validationEvents = pgTable(
  'validation_events',
  {
    id: text('id').primaryKey(),
    validationId: text('validation_id').notNull().references(() => validations.id, { onDelete: 'cascade' }),
    eventKey: text('event_key').notNull(),
    details: text('details').notNull().default(''),
    occurredOn: date('occurred_on', { mode: 'string' }).notNull(),
    reportedAt: timestamp('reported_at', { withTimezone: true }).notNull().defaultNow(),
    reportedBy: text('reported_by').notNull(),
    // 'organization' | 'programme'
    reportedBySide: text('reported_by_side').notNull(),
    deadlineOn: date('deadline_on', { mode: 'string' }).notNull(),
    late: boolean('late').notNull().default(false),
    // 'open' | 'reinstated' | 're_scoped' | 'withdrawn'
    status: text('status').notNull().default('open'),
    orgResponse: text('org_response').notNull().default(''),
    orgRespondedAt: timestamp('org_responded_at', { withTimezone: true }),
    decidedBy: text('decided_by'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decisionNote: text('decision_note').notNull().default(''),
  },
  (t) => [index('validation_events_validation_idx').on(t.validationId)],
)

export const validationFollowUps = pgTable(
  'validation_follow_ups',
  {
    id: text('id').primaryKey(),
    validationId: text('validation_id').notNull().references(() => validations.id, { onDelete: 'cascade' }),
    dueOn: date('due_on', { mode: 'string' }).notNull(),
    // 'confirmed' | 'concerns'
    result: text('result').notNull(),
    note: text('note').notNull().default(''),
    completedBy: text('completed_by').notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('validation_follow_ups_due_unique').on(t.validationId, t.dueOn)],
)

export const validationNotifications = pgTable(
  'validation_notifications',
  {
    id: serial('id').primaryKey(),
    validationId: text('validation_id').notNull().references(() => validations.id, { onDelete: 'cascade' }),
    // 'follow_up' | 'expiry' | 'surveillance'
    kind: text('kind').notNull(),
    dueOn: date('due_on', { mode: 'string' }).notNull(),
    offsetDays: integer('offset_days').notNull(),
    recipient: text('recipient').notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('validation_notifications_unique').on(t.validationId, t.kind, t.dueOn, t.offsetDays, t.recipient)],
)

// --- CIP follow-up, funder consent, status history and checkpoints -----------------------
// The organisation's improvement actions for a validation. A done action always has an
// owner, a due date and proof (also enforced by a CHECK). They drive the follow-up schedule:
// the CIP can bring a check forward, never extend validity (src/lib/validationLifecycle.ts).
export const validationCipActions = pgTable(
  'validation_cip_actions',
  {
    id: text('id').primaryKey(),
    validationId: text('validation_id').notNull().references(() => validations.id, { onDelete: 'cascade' }),
    orgId: text('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    indicatorIds: jsonb('indicator_ids').$type<string[]>().notNull().default([]),
    owner: text('owner'),
    dueDate: date('due_date', { mode: 'string' }),
    // 'open' | 'done'
    status: text('status').notNull().default('open'),
    proof: text('proof').notNull().default(''),
    doneAt: timestamp('done_at', { withTimezone: true }),
    doneBy: text('done_by'),
    // The qualification this action answers, when it was created from one.
    qualificationId: text('qualification_id'),
    createdBy: text('created_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('validation_cip_actions_validation_idx').on(t.validationId), index('validation_cip_actions_org_idx').on(t.orgId)],
)

// The organisation lets a funding partner see schedule and progress (counts, dates, status), nothing more.
export const validationFunderConsents = pgTable(
  'validation_funder_consents',
  {
    id: text('id').primaryKey(),
    validationId: text('validation_id').notNull().references(() => validations.id, { onDelete: 'cascade' }),
    funderFirmId: text('funder_firm_id').notNull().references(() => firms.id, { onDelete: 'cascade' }),
    grantedBy: text('granted_by').notNull(),
    grantedAt: timestamp('granted_at', { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    revokedBy: text('revoked_by'),
    shareComments: boolean('share_comments').notNull().default(false),
    funderNote: text('funder_note').notNull().default(''),
    noteUpdatedBy: text('note_updated_by'),
    noteUpdatedAt: timestamp('note_updated_at', { withTimezone: true }),
  },
  (t) => [unique('validation_funder_consents_unique').on(t.validationId, t.funderFirmId), index('validation_funder_consents_firm_idx').on(t.funderFirmId)],
)

export const validationStatusHistory = pgTable(
  'validation_status_history',
  {
    id: text('id').primaryKey(),
    validationId: text('validation_id').notNull().references(() => validations.id, { onDelete: 'cascade' }),
    fromStatus: text('from_status'),
    toStatus: text('to_status').notNull(),
    reason: text('reason').notNull().default(''),
    actor: text('actor').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('validation_status_history_validation_idx').on(t.validationId, t.createdAt)],
)

export const validationCheckpoints = pgTable(
  'validation_checkpoints',
  {
    id: text('id').primaryKey(),
    validationId: text('validation_id').notNull().references(() => validations.id, { onDelete: 'cascade' }),
    // 'surveillance' | 'follow_up'
    kind: text('kind').notNull(),
    dueOn: date('due_on', { mode: 'string' }).notNull(),
    indicatorIds: jsonb('indicator_ids').$type<string[]>().notNull().default([]),
    // 'pending' | 'done'
    state: text('state').notNull().default('pending'),
    // 'confirmed' | 'concerns'
    result: text('result'),
    note: text('note').notNull().default(''),
    doneAt: timestamp('done_at', { withTimezone: true }),
    doneBy: text('done_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('validation_checkpoints_unique').on(t.validationId, t.kind, t.dueOn), index('validation_checkpoints_validation_idx').on(t.validationId)],
)

export const validationStatements = pgTable('validation_statements', {
  validationId: text('validation_id').primaryKey().references(() => validations.id, { onDelete: 'cascade' }),
  pdfBase64: text('pdf_base64').notNull(),
  sha256: text('sha256').notNull(),
  generatedAt: timestamp('generated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const validationConcerns = pgTable(
  'validation_concerns',
  {
    id: text('id').primaryKey(),
    validationId: text('validation_id').notNull().references(() => validations.id, { onDelete: 'cascade' }),
    // 'inaccurate' | 'conduct' | 'material_event' | 'other'
    category: text('category').notNull(),
    message: text('message').notNull(),
    contactName: text('contact_name').notNull().default(''),
    contactEmail: text('contact_email').notNull().default(''),
    // 'new' | 'in_review' | 'closed'
    status: text('status').notNull().default('new'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    handledBy: text('handled_by'),
    handledAt: timestamp('handled_at', { withTimezone: true }),
  },
  (t) => [index('validation_concerns_validation_idx').on(t.validationId)],
)

// --- response_notes ---------------------------------------------------------
// Threaded, multi-author commentary on an assessment answer: one row per note,
// scoped by (org_id, question_id) and OWNED by its author. Unlike the single
// consensus note on `responses.notes`, notes here never overwrite one another,
// so a self-assessor, an independent reviewer, a portfolio reviewer and an admin
// can each explain a score in their own voice — turning an opinionated number
// into attributed, defensible evidence.
//
// Privacy is enforced server-side, not by org scoping alone (staff and an
// external consultant intentionally share one tenant). `author_email` is set
// from the VERIFIED Netlify Identity session on write, and `visibility`
// ('private' | 'shared') plus author ownership drive read filtering, so a
// same-org colleague never sees another person's private note. New notes default
// to private; nothing is exposed by omission.
export const responseNotes = pgTable(
  'response_notes',
  {
    id: serial('id').primaryKey(),
    orgId: text('org_id').notNull(),
    questionId: text('question_id').notNull(),
    authorEmail: text('author_email').notNull().default(''),
    authorName: text('author_name').notNull().default(''),
    // ViewLevel at time of writing: 'assessor' | 'independent' | 'portfolio' | 'admin'
    authorRole: text('author_role').notNull().default('assessor'),
    body: text('body').notNull().default(''),
    // 'private' (author-only, the default) | 'shared' (visible to the whole org)
    visibility: text('visibility').notNull().default('private'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index('response_notes_org_idx').on(t.orgId),
    index('response_notes_org_question_idx').on(t.orgId, t.questionId),
  ],
)

export type OrganizationRow = typeof organizations.$inferSelect
export type UserRow = typeof users.$inferSelect
export type QuestionRow = typeof questions.$inferSelect
export type AssessmentRow = typeof assessments.$inferSelect
export type ResponseRow = typeof responses.$inferSelect
export type CapacityActionRow = typeof capacityActions.$inferSelect
export type ComplianceItemRow = typeof complianceItems.$inferSelect
export type AuditLogRow = typeof auditLogs.$inferSelect
export type FinancialTriangulationRow = typeof financialTriangulations.$inferSelect
export type PortfolioRow = typeof portfolios.$inferSelect
export type PortfolioOrgRow = typeof portfolioOrgs.$inferSelect
export type AccessGrantRow = typeof accessGrants.$inferSelect
export type InvitationRow = typeof invitations.$inferSelect
export type FirmRow = typeof firms.$inferSelect
export type FirmMemberRow = typeof firmMembers.$inferSelect
export type ValidatorProfileRow = typeof validatorProfiles.$inferSelect
export type ValidatorCredentialRow = typeof validatorCredentials.$inferSelect
export type ValidationEngagementRow = typeof validationEngagements.$inferSelect
export type ValidationReviewRow = typeof validationReviews.$inferSelect
export type ValidationRow = typeof validations.$inferSelect
// --- validation_ratings -------------------------------------------------------
// Validator system PR 7. Feedback on the lead validator from a party to a finalised independent
// validation (the organisation, the engaging funding partner): once per party per engagement.
// The validator may reply publicly; a removal (false or abusive feedback) keeps the row and the reason.
export const validationRatings = pgTable(
  'validation_ratings',
  {
    id: text('id').primaryKey(),
    engagementId: text('engagement_id').notNull().references(() => validationEngagements.id, { onDelete: 'cascade' }),
    validationId: text('validation_id').references(() => validations.id, { onDelete: 'set null' }),
    orgId: text('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    // 'organisation' | 'funder'
    party: text('party').notNull(),
    raterEmail: text('rater_email').notNull(),
    validatorEmail: text('validator_email').notNull(),
    validatorFirmId: text('validator_firm_id').references(() => firms.id, { onDelete: 'set null' }),
    stars: integer('stars').notNull(),
    comment: text('comment').notNull().default(''),
    reply: text('reply').notNull().default(''),
    replyBy: text('reply_by'),
    replyAt: timestamp('reply_at', { withTimezone: true }),
    // 'published' | 'removed'
    status: text('status').notNull().default('published'),
    removedBy: text('removed_by'),
    removedAt: timestamp('removed_at', { withTimezone: true }),
    removalGround: text('removal_ground'),
    removalReason: text('removal_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('validation_ratings_one_per_party').on(t.engagementId, t.party),
    index('validation_ratings_validator_idx').on(t.validatorEmail),
    index('validation_ratings_firm_idx').on(t.validatorFirmId),
  ],
)

// --- Independent Review Panel (validator system PR 7b) ---------------------------------------------------------
// Disputes and complaints only. A new panel per case: one convenor and two reviewers from a volunteer roster.
export const panelRoster = pgTable('panel_roster', {
  email: text('email').primaryKey(),
  name: text('name').notNull(),
  // 'senior_validator' | 'external_auditor'
  kind: text('kind').notNull(),
  note: text('note').notNull().default(''),
  active: boolean('active').notNull().default(true),
  addedBy: text('added_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const panelCases = pgTable(
  'panel_cases',
  {
    id: text('id').primaryKey(),
    // 'validation_dispute' | 'validator_complaint' | 'contested_event' | 're_review_challenge' | 'feedback_complaint'
    kind: text('kind').notNull(),
    // 'open' | 'responses' | 'deliberating' | 'decided'
    status: text('status').notNull().default('open'),
    raisedBy: text('raised_by').notNull(),
    // 'organisation' | 'funder' | 'validator' | 'programme'
    raisedSide: text('raised_side').notNull(),
    summary: text('summary').notNull(),
    validationId: text('validation_id').references(() => validations.id, { onDelete: 'set null' }),
    engagementId: text('engagement_id').references(() => validationEngagements.id, { onDelete: 'set null' }),
    orgId: text('org_id').references(() => organizations.id, { onDelete: 'set null' }),
    ratingId: text('rating_id').references(() => validationRatings.id, { onDelete: 'set null' }),
    eventId: text('event_id').references(() => validationEvents.id, { onDelete: 'set null' }),
    concernId: text('concern_id').references(() => validationConcerns.id, { onDelete: 'set null' }),
    subjectValidatorEmail: text('subject_validator_email'),
    appealOf: text('appeal_of'),
    appealReason: text('appeal_reason'),
    convenedAt: timestamp('convened_at', { withTimezone: true }),
    respondBy: date('respond_by', { mode: 'string' }),
    decideBy: date('decide_by', { mode: 'string' }),
    decision: jsonb('decision').$type<{ validation: string; validator: string; feedback: string; feedbackGround?: string }>(),
    decisionReasons: text('decision_reasons'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decidedBy: text('decided_by'),
    decidedLate: boolean('decided_late').notNull().default(false),
    appealBy: date('appeal_by', { mode: 'string' }),
    effects: jsonb('effects').$type<string[]>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('panel_cases_validation_idx').on(t.validationId),
    index('panel_cases_status_idx').on(t.status),
    uniqueIndex('panel_cases_one_appeal').on(t.appealOf).where(sql`${t.appealOf} IS NOT NULL`),
  ],
)

export const panelMembers = pgTable(
  'panel_members',
  {
    id: text('id').primaryKey(),
    caseId: text('case_id').notNull().references(() => panelCases.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    // 'convenor' | 'reviewer'
    role: text('role').notNull(),
    // 'invited' | 'accepted' | 'declined'
    status: text('status').notNull().default('invited'),
    declaration: text('declaration'),
    declinedReason: text('declined_reason'),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
    vote: jsonb('vote').$type<{ validation: string; validator: string; feedback: string; feedbackGround?: string }>(),
    voteReasons: text('vote_reasons'),
    votedAt: timestamp('voted_at', { withTimezone: true }),
    addedBy: text('added_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('panel_members_case_email_unique').on(t.caseId, t.email), index('panel_members_email_idx').on(t.email)],
)

export const panelSubmissions = pgTable(
  'panel_submissions',
  {
    id: text('id').primaryKey(),
    caseId: text('case_id').notNull().references(() => panelCases.id, { onDelete: 'cascade' }),
    // 'organisation' | 'validator' | 'funder' | 'other'
    side: text('side').notNull(),
    author: text('author').notNull(),
    text: text('text').notNull(),
    evidenceRef: text('evidence_ref').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('panel_submissions_case_idx').on(t.caseId)],
)

export type CipActionRow = typeof validationCipActions.$inferSelect
export type CheckpointRow = typeof validationCheckpoints.$inferSelect
export type ValidationEventRow = typeof validationEvents.$inferSelect
export type EngagementMemberRow = typeof engagementMembers.$inferSelect
export type ResponseNoteRow = typeof responseNotes.$inferSelect

// --- section 11 disclosures -------------------------------------------------
// Persisted verification state for the "Section 11: Integrated Reporting &
// Statutory Disclosures" vault (Feature 5). One row per (org, sub-folder), so
// the regulator/auditor vault survives reloads rather than resetting to a demo
// seed. Status mirrors the vault UI: 'Pending' | 'Assessor Verified' |
// 'Rejected (Requires Resubmission)'.
export const section11Disclosures = pgTable(
  'section11_disclosures',
  {
    id: text('id').primaryKey(),
    orgId: text('org_id').notNull(),
    folderKey: text('folder_key').notNull(),
    status: text('status').notNull().default('Pending'),
    updatedBy: text('updated_by'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    unique('section11_org_folder_unique').on(t.orgId, t.folderKey),
    index('section11_org_idx').on(t.orgId),
  ],
)

export type Section11DisclosureRow = typeof section11Disclosures.$inferSelect

// ============================================================================
// Workspace platform (governance, ESG, CAP, evidence, reports, audit)
// ----------------------------------------------------------------------------
// Every workspace-scoped table carries `org_id` so tenant isolation (row-level
// security) can be enforced uniformly: each query is filtered by the org id
// resolved from the verified session — never trusted from the request.
// Tables are prefixed `ws_` to avoid clashing with the legacy tables above.
// ============================================================================

export const wsOrganizations = pgTable('ws_organizations', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  // 'government' | 'ngo' | 'private'
  type: text('type').notNull().default('private'),
  country: text('country').notNull().default(''),
  region: text('region').notNull().default(''),
  contactEmail: text('contact_email').notNull().default(''),
  contactPhone: text('contact_phone').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  // Verification of a restricted organisation type (NPHI): 'not_required' | 'pending' | 'verified' | 'rejected'.
  typeVerification: text('type_verification').notNull().default('not_required'),
  // 'email_domain' (admin's email on a registered NPHI domain) | 'manual' (confirmed by a platform operator)
  typeVerificationMethod: text('type_verification_method'),
  typeVerifiedBy: text('type_verified_by'),
  typeVerifiedAt: timestamp('type_verified_at', { withTimezone: true }),
  typeVerificationNote: text('type_verification_note').notNull().default(''),
  // Members must use multi-factor sign-in to reach this organisation's data.
  requireMfa: boolean('require_mfa').notNull().default(false),
  // The main CRAFT organisation (organizations.id) this institute belongs to (netlify/lib/nphi.ts).
  craftOrgId: text('craft_org_id'),
})

// Multi-factor sign-in (TOTP) per user. The secret is field-encrypted; recovery codes are stored as hashes.
export const userMfa = pgTable('user_mfa', {
  userKey: text('user_key').primaryKey(), // sha256 of the normalised email (netlify/lib/mfa.ts mfaUserKey)
  secret: text('secret'),
  pendingSecret: text('pending_secret'),
  enabled: boolean('enabled').notNull().default(false),
  enabledAt: timestamp('enabled_at', { withTimezone: true }),
  lastStep: integer('last_step').notNull().default(-1),
  recoveryCodes: jsonb('recovery_codes').$type<string[]>().notNull().default([]),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export const wsOrgMembers = pgTable(
  'ws_org_members',
  {
    id: serial('id').primaryKey(),
    userId: text('user_id').notNull(),
    userIdHash: text('user_id_hash'),
    orgId: integer('org_id').notNull(),
    // 'owner' | 'admin' | 'assessor' | 'viewer'
    role: text('role').notNull().default('viewer'),
    permissions: integer('permissions').notNull().default(0),
    joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique('ws_org_members_user_org_uq').on(t.userId, t.orgId),
    unique('ws_org_members_user_hash_org_uq').on(t.userIdHash, t.orgId),
    index('ws_org_members_org_idx').on(t.orgId),
  ],
)

export const workspaces = pgTable(
  'workspaces',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    workspaceName: text('workspace_name').notNull(),
    description: text('description').notNull().default(''),
    // 'active' | 'archived'
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('workspaces_org_idx').on(t.orgId), unique('workspaces_org_id_id_unique').on(t.orgId, t.id)],
)

// --- governance -------------------------------------------------------------
export const governanceAssessments = pgTable(
  'governance_assessments',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    workspaceId: integer('workspace_id').notNull(),
    // 'G2G' | 'ISO' | 'COSO' | 'CRAFT' (ten-pillar CRAFT Governance Scorecard)
    assessmentType: text('assessment_type').notNull().default('G2G'),
    reportingPeriod: text('reporting_period').notNull().default(''),
    // CRAFT scorecard: institution funds or supports innovation → founder-protection criteria apply
    innovationSupport: boolean('innovation_support').notNull().default(false),
    version: integer('version').notNull().default(1),
    // 'draft' | 'in_review' | 'approved'
    status: text('status').notNull().default('draft'),
    createdBy: text('created_by').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    findingsCount: integer('findings_count').notNull().default(0),
  },
  (t) => [index('governance_assessments_ws_idx').on(t.orgId, t.workspaceId)],
)

export const governanceScores = pgTable(
  'governance_scores',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    assessmentId: integer('assessment_id').notNull(),
    pillar: text('pillar').notNull(),
    domain: text('domain').notNull(),
    // Tier 1-5 derived from the 0-5 slider score
    tierLevel: integer('tier_level').notNull().default(1),
    evidenceUploaded: boolean('evidence_uploaded').notNull().default(false),
    // Catalogue assessments: the evidence_registry document behind the score (null = no evidence, or an older row).
    evidenceId: integer('evidence_id'),
    reviewerNotes: text('reviewer_notes').notNull().default(''),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    // Not applicable is distinct from "not answered"; it requires a reason.
    notApplicable: boolean('not_applicable').notNull().default(false),
    naReason: text('na_reason').notNull().default(''),
    updatedAt: timestamp('updated_at', { withTimezone: true }),
  },
  (t) => [unique('governance_scores_uq').on(t.assessmentId, t.pillar, t.domain)],
)

export const governanceFindings = pgTable(
  'governance_findings',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    assessmentId: integer('assessment_id').notNull(),
    domain: text('domain').notNull(),
    // 'critical' | 'high' | 'medium' | 'low'
    severity: text('severity').notNull().default('medium'),
    description: text('description').notNull(),
    sensitive: boolean('sensitive').notNull().default(false),
    recommendation: text('recommendation').notNull().default(''),
    evidenceLink: text('evidence_link'),
    ownerAssignment: text('owner_assignment'),
    dueDate: date('due_date'),
    // 'open' | 'in_progress' | 'resolved'
    status: text('status').notNull().default('open'),
  },
  (t) => [index('governance_findings_assessment_idx').on(t.orgId, t.assessmentId)],
)

// Re-verification of regulatory sources (src/lib/regulatory-sources.ts) before each reporting cycle.
export const regulatorySourceChecks = pgTable(
  'regulatory_source_checks',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    workspaceId: integer('workspace_id').notNull(),
    sourceKey: text('source_key').notNull(),
    // 'confirmed' | 'changed' | 'unreachable'
    outcome: text('outcome').notNull(),
    note: text('note').notNull().default(''),
    checkedBy: text('checked_by').notNull(),
    checkedAt: timestamp('checked_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('regulatory_source_checks_ws_idx').on(t.orgId, t.workspaceId, t.sourceKey)],
)

// Organisational design & diagnosis reviews (CRAFT-OD): answers per section; finalised reviews are frozen.
export const orgDesignReviews = pgTable(
  'org_design_reviews',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    workspaceId: integer('workspace_id').notNull(),
    title: text('title').notNull(),
    methodologyVersion: text('methodology_version').notNull(),
    // sectionId → { fieldKey → value } (validated by src/lib/org-design.ts cleanSection)
    data: jsonb('data').$type<Record<string, Record<string, unknown>>>().notNull().default({}),
    // 'draft' | 'final'
    status: text('status').notNull().default('draft'),
    preparedBy: text('prepared_by').notNull(),
    approvedBy: text('approved_by'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    snapshot: jsonb('snapshot').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('org_design_reviews_ws_idx').on(t.orgId, t.workspaceId)],
)

// Independent (external) validation of an approved CRAFT Governance Scorecard assessment.
export const governanceValidations = pgTable(
  'governance_validations',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    assessmentId: integer('assessment_id').notNull(),
    validatorEmail: text('validator_email').notNull(),
    validatorName: text('validator_name').notNull(),
    validatorOrganisation: text('validator_organisation').notNull().default(''),
    independenceDeclared: boolean('independence_declared').notNull().default(false),
    scope: text('scope').notNull().default(''),
    // 'document_review' | 'sample_testing' | 'interviews' | 'site_visit' | 'combined'
    method: text('method').notNull(),
    // 'validated' | 'validated_with_qualifications' | 'not_validated'
    outcome: text('outcome').notNull(),
    notes: text('notes').notNull().default(''),
    // Optional independent re-scores: criterionId → { score 1–5, evidence, comment }
    scores: jsonb('scores').$type<Record<string, { score: number; evidence: boolean; comment?: string }>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('governance_validations_assessment_idx').on(t.orgId, t.assessmentId)],
)

export const governanceValidationDrafts = pgTable(
  'governance_validation_drafts',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    assessmentId: integer('assessment_id').notNull(),
    validatorEmail: text('validator_email').notNull(),
    payload: text('payload').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [unique('governance_validation_drafts_uq').on(t.assessmentId, t.validatorEmail)],
)

// --- ESG --------------------------------------------------------------------
export const esgFrameworks = pgTable(
  'esg_frameworks',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    workspaceId: integer('workspace_id').notNull(),
    // 'ESRS' | 'ISSB' | 'GRI' | custom
    frameworkName: text('framework_name').notNull(),
    jurisdiction: text('jurisdiction').notNull().default('global'),
    // 'all' | 'sector_specific'
    applicability: text('applicability').notNull().default('all'),
    // 'available' | 'adopted'
    adoptionStatus: text('adoption_status').notNull().default('available'),
    // Plan-generator inputs (e.g. SEC Nigeria plan: entity type, horizon, first reporting year)
    settings: jsonb('settings').$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => [index('esg_frameworks_ws_idx').on(t.orgId, t.workspaceId)],
)

export const esgRequirements = pgTable(
  'esg_requirements',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    frameworkId: integer('framework_id').notNull(),
    requirementId: text('requirement_id').notNull(),
    requirementText: text('requirement_text').notNull(),
    // 'environmental' | 'social' | 'governance'
    category: text('category').notNull().default('governance'),
    priority: text('priority').notNull().default('medium'),
    implementationDeadline: date('implementation_deadline'),
  },
  (t) => [index('esg_requirements_framework_idx').on(t.orgId, t.frameworkId)],
)

export const esgImplementationPlans = pgTable(
  'esg_implementation_plans',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    workspaceId: integer('workspace_id').notNull(),
    requirementId: integer('requirement_id').notNull(),
    owner: text('owner'),
    // 'not_started' | 'in_progress' | 'completed'
    status: text('status').notNull().default('not_started'),
    timelineStart: date('timeline_start'),
    timelineEnd: date('timeline_end'),
    milestone1: text('milestone_1'),
    milestone2: text('milestone_2'),
    milestone3: text('milestone_3'),
    evidenceCount: integer('evidence_count').notNull().default(0),
    // Planner: workstream grouping, dependencies (other plan ids in the workspace) and budget.
    workstream: text('workstream').notNull().default(''),
    dependsOn: jsonb('depends_on').$type<number[]>().notNull().default([]),
    budgetEstimate: numeric('budget_estimate', { precision: 14, scale: 2 }),
    budgetActual: numeric('budget_actual', { precision: 14, scale: 2 }),
    budgetCurrency: text('budget_currency').notNull().default(''),
  },
  (t) => [index('esg_plans_ws_idx').on(t.orgId, t.workspaceId)],
)

export const esgMilestones = pgTable(
  'esg_milestones',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    planId: integer('plan_id').notNull(),
    milestoneNum: integer('milestone_num').notNull(),
    description: text('description').notNull().default(''),
    targetDate: date('target_date'),
    status: text('status').notNull().default('not_started'),
    completionEvidenceLink: text('completion_evidence_link'),
  },
  (t) => [index('esg_milestones_plan_idx').on(t.orgId, t.planId)],
)

// --- Corrective Action Plans -------------------------------------------------
export const capRecords = pgTable(
  'cap_records',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    workspaceId: integer('workspace_id').notNull(),
    // 'governance_finding' | 'esg_requirement' | 'disclosure_finding' | 'manual'
    sourceType: text('source_type').notNull().default('manual'),
    sourceId: integer('source_id'),
    findingDescription: text('finding_description').notNull(),
    severity: text('severity').notNull().default('medium'),
    correctiveAction: text('corrective_action').notNull().default(''),
    assignedTo: text('assigned_to'),
    dueDate: date('due_date'),
    // 'open' | 'in_progress' | 'completed' | 'overdue'
    status: text('status').notNull().default('open'),
    completionDate: timestamp('completion_date', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    rootCause: text('root_cause').notNull().default(''),
    expectedOutcome: text('expected_outcome').notNull().default(''),
    resources: text('resources').notNull().default(''),
    dependencies: text('dependencies').notNull().default(''),
    residualRisk: text('residual_risk').notNull().default(''),
    // 'not_required' | 'pending' | 'effective' | 'not_effective'
    effectivenessStatus: text('effectiveness_status').notNull().default('not_required'),
    effectivenessDue: date('effectiveness_due'),
    effectivenessNotes: text('effectiveness_notes').notNull().default(''),
    effectivenessReviewedBy: text('effectiveness_reviewed_by'),
    effectivenessReviewedAt: timestamp('effectiveness_reviewed_at', { withTimezone: true }),
    reopenedCount: integer('reopened_count').notNull().default(0),
    // The full finding (cause is rootCause), risk before and after controls (1-5 each), escalation category and the
    // management response. Rules in src/lib/riskMatrix.ts.
    criteria: text('criteria').notNull().default(''),
    condition: text('condition').notNull().default(''),
    consequence: text('consequence').notNull().default(''),
    inherentLikelihood: integer('inherent_likelihood'),
    inherentImpact: integer('inherent_impact'),
    residualLikelihood: integer('residual_likelihood'),
    residualImpact: integer('residual_impact'),
    riskCategory: text('risk_category').notNull().default(''),
    managementResponse: text('management_response').notNull().default(''),
    responseStance: text('response_stance').notNull().default(''),
    // Correction (fix this instance now) vs corrective action (remove the cause) vs preventive action (stop it elsewhere).
    immediateCorrection: text('immediate_correction').notNull().default(''),
    preventiveAction: text('preventive_action').notNull().default(''),
    // Duplicate merging: a merged CAP points at the CAP it was merged into; the survivor keeps the provenance.
    mergedInto: integer('merged_into'),
    mergedFrom: jsonb('merged_from').$type<{ capId: number; sourceType: string; sourceId: number | null; findingDescription: string; severity: string; mergedAt: string; mergedBy: string }[]>().notNull().default([]),
    // Escalation: 0 none, 1 workspace admins, 2 organisation owner / executive, 3 board or governing body.
    escalationLevel: integer('escalation_level').notNull().default(0),
    escalatedAt: timestamp('escalated_at', { withTimezone: true }),
    escalatedTo: text('escalated_to'),
    escalationReason: text('escalation_reason').notNull().default(''),
  },
  (t) => [index('cap_records_ws_idx').on(t.orgId, t.workspaceId)],
)

export const actionItems = pgTable(
  'action_items',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    capId: integer('cap_id').notNull(),
    sequenceNum: integer('sequence_num').notNull().default(1),
    actionDescription: text('action_description').notNull(),
    owner: text('owner'),
    targetDate: date('target_date'),
    status: text('status').notNull().default('open'),
    evidenceUploadedAt: timestamp('evidence_uploaded_at', { withTimezone: true }),
    verifiedBy: text('verified_by'),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (t) => [index('action_items_cap_idx').on(t.orgId, t.capId)],
)

export const actionLogs = pgTable(
  'action_logs',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    actionId: integer('action_id').notNull(),
    timestamp: timestamp('timestamp', { withTimezone: true }).defaultNow().notNull(),
    actorId: text('actor_id').notNull(),
    // 'created' | 'updated' | 'assigned' | 'completed'
    event: text('event').notNull(),
    oldValue: text('old_value'),
    newValue: text('new_value'),
  },
  (t) => [index('action_logs_action_idx').on(t.orgId, t.actionId)],
)

// --- Evidence registry --------------------------------------------------------
export const evidenceRegistry = pgTable(
  'evidence_registry',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    workspaceId: integer('workspace_id').notNull(),
    documentName: text('document_name').notNull(),
    // 'assessment' | 'policy' | 'evidence' | 'certification'
    documentType: text('document_type').notNull().default('evidence'),
    uploadedBy: text('uploaded_by').notNull(),
    uploadedAt: timestamp('uploaded_at', { withTimezone: true }).defaultNow().notNull(),
    // Netlify Blobs key (or S3 path)
    filePath: text('file_path').notNull(),
    fileSizeKb: integer('file_size_kb').notNull().default(0),
    mimeType: text('mime_type').notNull().default('application/octet-stream'),
    // What the uploader says the document is (evidence-content DOCUMENT_KINDS id), if chosen.
    declaredKind: text('declared_kind'),
    // Result of reading the document's contents against its name / declared kind (no text stored).
    contentCheck: jsonb('content_check').$type<Record<string, unknown>>(),
    expiryDate: date('expiry_date'),
    // 'pending_review' | 'approved' | 'rejected' | 'expired'
    status: text('status').notNull().default('pending_review'),
    // Added by the CRAFT team (Super Admin support mode) on the organisation's behalf; shown as such.
    addedBySupport: boolean('added_by_support').notNull().default(false),
    // Soft delete
    archivedAt: timestamp('archived_at', { withTimezone: true }),
  },
  (t) => [index('evidence_registry_ws_idx').on(t.orgId, t.workspaceId)],
)

export const evidenceLinks = pgTable(
  'evidence_links',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    evidenceId: integer('evidence_id').notNull(),
    // Polymorphic target: 'cap' | 'assessment' | 'requirement'
    targetType: text('target_type').notNull(),
    targetId: integer('target_id').notNull(),
    // 'supports' | 'verifies'
    linkType: text('link_type').notNull().default('supports'),
    reviewerNotes: text('reviewer_notes').notNull().default(''),
    approvedBy: text('approved_by'),
    approvalDate: timestamp('approval_date', { withTimezone: true }),
  },
  (t) => [index('evidence_links_evidence_idx').on(t.orgId, t.evidenceId), index('evidence_links_target_idx').on(t.targetType, t.targetId)],
)

export const documentApprovals = pgTable(
  'document_approvals',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    evidenceId: integer('evidence_id').notNull(),
    reviewerId: text('reviewer_id').notNull(),
    reviewDate: timestamp('review_date', { withTimezone: true }).defaultNow().notNull(),
    // 'approved' | 'rejected'
    status: text('status').notNull(),
    comments: text('comments').notNull().default(''),
  },
  (t) => [index('document_approvals_evidence_idx').on(t.orgId, t.evidenceId)],
)

// --- Reports ----------------------------------------------------------------------
// --- ESG Report Quality Checklist ----------------------------------------------
// One row per organisation reporting period; the organisation persists across years.
export const qaPeriods = pgTable(
  'qa_periods',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    workspaceId: integer('workspace_id').notNull(),
    label: text('label').notNull(),
    periodStart: date('period_start').notNull(),
    periodEnd: date('period_end').notNull(),
    // QaProfile: jurisdiction, entity category, SEC/MOFI scope, financial activities…
    profile: jsonb('profile').$type<Record<string, unknown>>().notNull().default({}),
    checklistVersion: text('checklist_version').notNull(),
    // 'draft' | 'final' — finalised periods are frozen snapshots
    status: text('status').notNull().default('draft'),
    preparedBy: text('prepared_by').notNull(),
    approvedBy: text('approved_by'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    snapshot: jsonb('snapshot').$type<Record<string, unknown>>(),
    // Corrections to a finalised period create a revised version linked to the original.
    revisionOf: integer('revision_of'),
    revisionReason: text('revision_reason').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('qa_periods_ws_idx').on(t.orgId, t.workspaceId)],
)

export const qaCheckInstances = pgTable(
  'qa_check_instances',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    periodId: integer('period_id').notNull(),
    checkId: text('check_id').notNull(),
    // 'not_started' | 'in_progress' | 'met' | 'partially_met' | 'not_applicable' | 'blocked'
    status: text('status').notNull().default('not_started'),
    owner: text('owner'),
    reviewer: text('reviewer'),
    dueDate: date('due_date'),
    notes: text('notes').notNull().default(''),
    blocker: text('blocker').notNull().default(''),
    evidenceId: integer('evidence_id'),
    naReason: text('na_reason').notNull().default(''),
    naSetBy: text('na_set_by'),
    naApprovedBy: text('na_approved_by'),
    naApprovedAt: timestamp('na_approved_at', { withTimezone: true }),
    updatedBy: text('updated_by'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [unique('qa_check_instances_uq').on(t.periodId, t.checkId), index('qa_check_instances_period_idx').on(t.orgId, t.periodId)],
)

export const reports = pgTable(
  'reports',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    workspaceId: integer('workspace_id').notNull(),
    // 'governance_scorecard' | 'esg_status' | 'cap_summary' | 'compliance_dashboard' | 'audit_trail'
    reportType: text('report_type').notNull(),
    generatedBy: text('generated_by').notNull(),
    generatedAt: timestamp('generated_at', { withTimezone: true }).defaultNow().notNull(),
    dataAsOfDate: date('data_as_of_date').notNull(),
    // { open_findings_by_severity, cap_progress, compliance_percent, expiry_alerts }
    statusSnapshot: jsonb('status_snapshot').notNull().default({}),
  },
  (t) => [index('reports_ws_idx').on(t.orgId, t.workspaceId)],
)

export const reportVersions = pgTable(
  'report_versions',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    reportId: integer('report_id').notNull(),
    versionNum: integer('version_num').notNull().default(1),
    pdfUrl: text('pdf_url'),
    jsonExportUrl: text('json_export_url'),
    emailSentTo: text('email_sent_to'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    viewedAt: timestamp('viewed_at', { withTimezone: true }),
  },
  (t) => [index('report_versions_report_idx').on(t.orgId, t.reportId)],
)

// --- Audit & support ------------------------------------------------------------------
export const wsAuditLog = pgTable(
  'ws_audit_log',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    workspaceId: integer('workspace_id'),
    actorId: text('actor_id').notNull(),
    // 'assessment' | 'cap' | 'evidence' | 'org' | ...
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id'),
    // 'create' | 'read' | 'update' | 'delete'
    action: text('action').notNull(),
    timestamp: timestamp('timestamp', { withTimezone: true }).defaultNow().notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    details: jsonb('details').notNull().default({}),
  },
  (t) => [index('ws_audit_log_org_idx').on(t.orgId, t.workspaceId)],
)

export const supportIssues = pgTable(
  'support_issues',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id'),
    workspaceId: integer('workspace_id'),
    // 'bug' | 'feature' | 'question' | 'documentation'
    category: text('category').notNull().default('question'),
    description: text('description').notNull(),
    contactEmail: text('contact_email').notNull().default(''),
    githubIssueUrl: text('github_issue_url'),
    capId: integer('cap_id'),
    status: text('status').notNull().default('open'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
)

export const supportEscalations = pgTable('support_escalations', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  message: text('message').notNull(),
  contactEmail: text('contact_email').notNull(),
  category: text('category').notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('pending'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const supportIssueResponses = pgTable(
  'support_issue_responses',
  {
    id: serial('id').primaryKey(),
    issueId: integer('issue_id').notNull(),
    responder: text('responder').notNull(),
    message: text('message').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('support_issue_responses_issue_idx').on(t.issueId)],
)

// Internal support tracker (Admin → Support). Super Admin only. subject, body, contactName and contactEmail are
// encrypted at rest; events are an append-only timeline (no update or delete route exists).
export const supportTickets = pgTable(
  'support_tickets',
  {
    id: serial('id').primaryKey(),
    subject: text('subject').notNull(),
    body: text('body').notNull().default(''),
    // 'chat' | 'escalation' | 'private_report' | 'contact_form' | 'email' | 'phone' | 'whatsapp' | 'meeting' | 'other'
    source: text('source').notNull(),
    // e.g. 'issue:12', 'escalation:5'; '' for tickets logged by hand. Unique per source so intake never duplicates.
    sourceRef: text('source_ref').notNull().default(''),
    contactName: text('contact_name').notNull().default(''),
    contactEmail: text('contact_email').notNull().default(''),
    organisation: text('organisation').notNull().default(''),
    category: text('category').notNull().default('question'),
    priority: text('priority').notNull().default('normal'),
    // 'new' | 'open' | 'waiting' | 'resolved' | 'closed'
    status: text('status').notNull().default('new'),
    dueAt: timestamp('due_at', { withTimezone: true }),
    createdBy: text('created_by').notNull().default('system'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('support_tickets_source_ref_uq').on(t.source, t.sourceRef).where(sql`${t.sourceRef} <> ''`),
    index('support_tickets_status_idx').on(t.status, t.updatedAt),
  ],
)

export const supportTicketEvents = pgTable(
  'support_ticket_events',
  {
    id: serial('id').primaryKey(),
    ticketId: integer('ticket_id').notNull(),
    // 'created' | 'note' (internal, never sent) | 'reply' (emailed) | 'change'
    kind: text('kind').notNull(),
    body: text('body').notNull().default(''),
    actor: text('actor').notNull(),
    // replies only: 'accepted' | 'failed' | 'not_configured'
    emailStatus: text('email_status'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('support_ticket_events_ticket_idx').on(t.ticketId, t.id)],
)

export const reportSchedules = pgTable(
  'report_schedules',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    workspaceId: integer('workspace_id').notNull(),
    reportType: text('report_type').notNull(),
    cadence: text('cadence').notNull(),
    recipients: jsonb('recipients').$type<string[]>().notNull().default([]),
    format: text('format').notNull().default('pdf'),
    paused: boolean('paused').notNull().default(false),
    scheduleDay: integer('schedule_day').notNull().default(1),
    nextRunAt: timestamp('next_run_at', { withTimezone: true }).notNull(),
    createdBy: text('created_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('report_schedules_due_idx').on(t.paused, t.nextRunAt), index('report_schedules_workspace_idx').on(t.orgId, t.workspaceId)],
)

export const gdprRequests = pgTable(
  'gdpr_requests',
  {
    id: serial('id').primaryKey(),
    orgId: integer('org_id').notNull(),
    requestedBy: text('requested_by').notNull(),
    requestType: text('request_type').notNull(),
    status: text('status').notNull().default('pending'),
    approvedBy: text('approved_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
  },
  (t) => [index('gdpr_requests_org_idx').on(t.orgId, t.status)],
)

export const rateLimits = pgTable(
  'rate_limits',
  {
    key: text('key').notNull(),
    windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
    count: integer('count').notNull().default(0),
    // Set for long-lived counters (hourly budgets, per-invitation caps); null = per-minute window, purged after 2 min.
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
)

// --- validator training and accreditation (PR 4) ------------------------------
// Programme content is DATA the CRAFT programme team edits without a code change.
// Seeded once from src/lib/trainingContent.ts plus the private answer key (see src/lib/trainingAnswers.ts).

// Who may edit content / mark besides the platform admin: 'programme_team' edits and marks;
// 'lead_validator' only marks (until Lead Validator can be derived from validation history).
export const trainingStaff = pgTable('training_staff', {
  email: text('email').primaryKey(),
  role: text('role').notNull(),
  addedBy: text('added_by').notNull(),
  addedAt: timestamp('added_at', { withTimezone: true }).notNull().defaultNow(),
})

export const trainingSettings = pgTable('training_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
})

export type TrainingExercise = Record<string, unknown> & { type: string; title: string }
export type TrainingScenario = { prompt: string; choices: Array<{ text: string; consequence: string; feedback: string; best: boolean }> }

export const trainingModules = pgTable('training_modules', {
  id: text('id').primaryKey(),
  position: integer('position').notNull(),
  title: text('title').notNull(),
  outcome: text('outcome').notNull().default(''),
  script: text('script').notNull().default(''),
  // Unlisted video on youtube.com/@DiBadiliTV; null until recorded (the script is shown).
  youtubeUrl: text('youtube_url'),
  // The video's length in seconds, entered with the link; the server credits watching against it (src/lib/videoWatch.ts).
  videoSeconds: integer('video_seconds'),
  // Bumped when the script or video changes (shown to the programme team); watching counts once per renewal year.
  revision: integer('revision').notNull().default(1),
  exercises: jsonb('exercises').$type<TrainingExercise[]>().notNull().default([]),
  scenario: jsonb('scenario').$type<TrainingScenario | null>(),
  reflectionPrompt: text('reflection_prompt').notNull().default(''),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const trainingQuestions = pgTable('training_questions', {
  id: text('id').primaryKey(),
  moduleId: text('module_id'),
  topic: text('topic').notNull().default(''),
  prompt: text('prompt').notNull(),
  options: jsonb('options').$type<string[]>().notNull(),
  correctIndex: integer('correct_index').notNull(),
  explanation: text('explanation').notNull().default(''),
  forCheck: boolean('for_check').notNull().default(false),
  forExam: boolean('for_exam').notNull().default(false),
  active: boolean('active').notNull().default(true),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const trainingCases = pgTable('training_cases', {
  id: text('id').primaryKey(),
  position: integer('position').notNull(),
  title: text('title').notNull(),
  topic: text('topic').notNull().default(''),
  prompt: text('prompt').notNull(),
  modelAnswer: text('model_answer').notNull().default(''),
  active: boolean('active').notNull().default(true),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const trainingCapstones = pgTable('training_capstones', {
  id: text('id').primaryKey(),
  position: integer('position').notNull(),
  title: text('title').notNull(),
  brief: text('brief').notNull(),
  evidence: jsonb('evidence').$type<Array<{ title: string; body: string }>>().notNull().default([]),
  referenceScores: jsonb('reference_scores').$type<Record<string, number>>().notNull().default({}),
  modelAnswer: text('model_answer').notNull().default(''),
  rubric: jsonb('rubric').$type<Array<{ key: string; name: string; weight: string; mustMeet: boolean; meets: string }>>().notNull(),
  active: boolean('active').notNull().default(true),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const trainingCalibrationItems = pgTable('training_calibration_items', {
  id: text('id').primaryKey(),
  statement: text('statement').notNull(),
  referenceScore: integer('reference_score').notNull(),
  active: boolean('active').notNull().default(true),
})

export const trainingBadges = pgTable('training_badges', {
  key: text('key').primaryKey(),
  position: integer('position').notNull(),
  name: text('name').notNull(),
  criteria: text('criteria').notNull().default(''),
  active: boolean('active').notNull().default(true),
})

// A completed step: 'watch' | 'try' | 'decide' | 'check' | 'reflect' (plus 'try:<n>' per exercise).
export const trainingProgress = pgTable('training_progress', {
  email: text('email').notNull(),
  moduleId: text('module_id').notNull(),
  step: text('step').notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }).notNull().defaultNow(),
  revision: integer('revision').notNull().default(1),
  detail: jsonb('detail').$type<Record<string, unknown>>().notNull().default({}),
}, (t) => [primaryKey({ columns: [t.email, t.moduleId, t.step] })])

// Pre- and post-tests for the explainer videos (src/lib/trainingBaseline.ts). Practice only: never accreditation.
export const trainingBaselineAttempts = pgTable('training_baseline_attempts', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  moduleId: text('module_id').notNull(),
  kind: text('kind').$type<'pre' | 'post'>().notNull(),
  score: integer('score').notNull(),
  total: integer('total').notNull(),
  answers: jsonb('answers').$type<number[]>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('training_baseline_attempts_email_idx').on(t.email), index('training_baseline_attempts_module_idx').on(t.moduleId),
  // the first pre-test is the baseline, so each learner takes it once per module
  uniqueIndex('training_baseline_attempts_one_pre').on(t.email, t.moduleId).where(sql`${t.kind} = 'pre'`),
])

// One playthrough of a module video, credited on the server from position reports (src/lib/videoWatch.ts).
export const trainingWatchSessions = pgTable('training_watch_sessions', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  moduleId: text('module_id').notNull(),
  videoId: text('video_id').notNull(),
  videoSeconds: integer('video_seconds').notNull(),
  lastPos: doublePrecision('last_pos').notNull().default(0),
  lastAt: timestamp('last_at', { withTimezone: true }).notNull().defaultNow(),
  buckets: jsonb('buckets').$type<number[]>().notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('training_watch_sessions_email_module_idx').on(t.email, t.moduleId)])

export const trainingActivity = pgTable('training_activity', {
  email: text('email').notNull(),
  day: date('day').notNull(),
}, (t) => [primaryKey({ columns: [t.email, t.day] })])

export const trainingDrills = pgTable('training_drills', {
  id: serial('id').primaryKey(),
  email: text('email').notNull(),
  purpose: text('purpose').notNull(),
  within: integer('within').notNull(),
  total: integer('total').notNull(),
  pct: integer('pct').notNull(),
  takenAt: timestamp('taken_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('training_drills_email_idx').on(t.email)])

export const trainingExamAttempts = pgTable('training_exam_attempts', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  deadline: timestamp('deadline', { withTimezone: true }).notNull(),
  submittedAt: timestamp('submitted_at', { withTimezone: true }),
  // 'knowledge' (the main exam) | 'fiduciary' | 'safeguards' (specialist assessments)
  assessment: text('assessment').notNull().default('knowledge'),
  questionIds: jsonb('question_ids').$type<string[]>().notNull(),
  answers: jsonb('answers').$type<Record<string, number>>().notNull().default({}),
  // 'in_progress' | 'submitted' | 'expired'
  status: text('status').notNull().default('in_progress'),
  score: integer('score'),
  total: integer('total').notNull(),
  passed: boolean('passed').notNull().default(false),
  // Set when the bank had fewer than 40 questions and all were drawn.
  note: text('note'),
}, (t) => [index('training_exam_attempts_email_idx').on(t.email)])

// A written case (kind 'case', contentId = case id) or a capstone (kind 'capstone').
export const trainingSubmissions = pgTable('training_submissions', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  kind: text('kind').notNull(),
  contentId: text('content_id').notNull(),
  attempt: integer('attempt').notNull(),
  body: jsonb('body').$type<Record<string, unknown>>().notNull(),
  submittedAt: timestamp('submitted_at', { withTimezone: true }).notNull().defaultNow(),
  // 'pending' | 'passed' | 'failed'
  status: text('status').notNull().default('pending'),
  resultPercent: numeric('result_percent', { precision: 5, scale: 1 }),
}, (t) => [unique('training_submissions_attempt_unique').on(t.email, t.kind, t.contentId, t.attempt), index('training_submissions_status_idx').on(t.status)])

export const trainingMarks = pgTable('training_marks', {
  id: serial('id').primaryKey(),
  submissionId: text('submission_id').notNull().references(() => trainingSubmissions.id, { onDelete: 'cascade' }),
  marker: text('marker').notNull(),
  // case: { percent }; capstone: { criteria: { key: 0..3 } }
  scores: jsonb('scores').$type<Record<string, unknown>>().notNull(),
  comment: text('comment').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique('training_marks_submission_marker_unique').on(t.submissionId, t.marker)])

export const trainingCpd = pgTable('training_cpd', {
  id: serial('id').primaryKey(),
  email: text('email').notNull(),
  hours: numeric('hours', { precision: 5, scale: 1 }).notNull(),
  activity: text('activity').notNull(),
  occurredOn: date('occurred_on').notNull(),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('training_cpd_email_idx').on(t.email)])

export const trainingDeclarations = pgTable('training_declarations', {
  id: serial('id').primaryKey(),
  email: text('email').notNull(),
  clients: text('clients').notNull().default(''),
  signedAt: timestamp('signed_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('training_declarations_email_idx').on(t.email)])
export type RatingRow = typeof validationRatings.$inferSelect
export type PanelCaseRow = typeof panelCases.$inferSelect
export type PanelMemberRow = typeof panelMembers.$inferSelect

// Re-review: a Senior Validator from a different firm reads the frozen review and records stands, amended or
// withdrawn. A following funding partner may request one; the programme team opens it. At most one in progress
// per validation.
export const validationRereviews = pgTable(
  'validation_rereviews',
  {
    id: text('id').primaryKey(),
    validationId: text('validation_id').notNull().references(() => validations.id, { onDelete: 'cascade' }),
    orgId: text('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    // 'funder_required' | 'flagged' | 'programme'
    reason: text('reason').notNull(),
    note: text('note').notNull().default(''),
    // Null while only requested.
    reviewerEmail: text('reviewer_email'),
    requestedBy: text('requested_by'),
    // 'requested' | 'assigned' | 'decided'
    status: text('status').notNull().default('assigned'),
    // 'stands' | 'amended' | 'withdrawn'
    outcome: text('outcome'),
    reasons: text('reasons'),
    effects: jsonb('effects').$type<string[]>(),
    openedBy: text('opened_by'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('validation_rereviews_validation_idx').on(t.validationId),
    index('validation_rereviews_reviewer_idx').on(t.reviewerEmail),
    uniqueIndex('validation_rereviews_one_open').on(t.validationId).where(sql`${t.status} <> 'decided'`),
  ],
)
export type RereviewRow = typeof validationRereviews.$inferSelect

// --- Super Admin analytics and resume-onboarding nudges -----------------------
// Step numbers and names only: the form contents of /onboarding are never stored here.
export const onboardingProgress = pgTable('onboarding_progress', {
  email: text('email').primaryKey(),
  step: integer('step').notNull(),
  stepName: text('step_name').notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  lastActivityAt: timestamp('last_activity_at', { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  // Set when the welcome email is claimed (once per person); outcome: 'accepted' | 'failed' | 'not_configured'.
  welcomeEmailSentAt: timestamp('welcome_email_sent_at', { withTimezone: true }),
  welcomeEmailOutcome: text('welcome_email_outcome'),
})

export const onboardingNudges = pgTable('onboarding_nudges', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  sentBy: text('sent_by').notNull(),
  sentAt: timestamp('sent_at', { withTimezone: true }).notNull().defaultNow(),
  step: integer('step').notNull(),
  stepName: text('step_name').notNull(),
  hasNote: boolean('has_note').notNull().default(false),
  // 'pending' | 'accepted' | 'failed' | 'not_configured'
  outcome: text('outcome').notNull().default('pending'),
}, (t) => [index('onboarding_nudges_email_idx').on(t.email, t.sentAt)])

export const onboardingOptouts = pgTable('onboarding_optouts', {
  email: text('email').primaryKey(),
  optedOutAt: timestamp('opted_out_at', { withTimezone: true }).notNull().defaultNow(),
})

export const dailyActive = pgTable('daily_active', {
  day: date('day', { mode: 'string' }).notNull(),
  email: text('email').notNull(),
}, (t) => [primaryKey({ columns: [t.day, t.email] })])

export const emailLog = pgTable('email_log', {
  id: serial('id').primaryKey(),
  kind: text('kind').notNull(),
  outcome: text('outcome').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('email_log_created_idx').on(t.createdAt)])

// In-app inbox: a copy of each notification email, for its recipient to read on the platform.
export const inboxMessages = pgTable('inbox_messages', {
  id: serial('id').primaryKey(),
  recipient: text('recipient').notNull(),
  kind: text('kind').notNull(),
  subject: text('subject').notNull(),
  body: text('body').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  readAt: timestamp('read_at', { withTimezone: true }),
  // Set when another person wrote the message; null for system notifications.
  sender: text('sender'),
}, (t) => [index('inbox_messages_recipient_idx').on(t.recipient, t.createdAt), index('inbox_messages_sender_idx').on(t.sender, t.createdAt)])

export const directorySearchLog = pgTable('directory_search_log', {
  id: serial('id').primaryKey(),
  type: text('type').notNull(),
  query: text('query').notNull(),
  resultCount: integer('result_count').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('directory_search_log_created_idx').on(t.createdAt)])

export const directoryProfileViews = pgTable('directory_profile_views', {
  kind: text('kind').notNull(),
  profileId: text('profile_id').notNull(),
  day: date('day', { mode: 'string' }).notNull(),
  views: integer('views').notNull().default(0),
}, (t) => [primaryKey({ columns: [t.kind, t.profileId, t.day] })])

// Laws register approvals: a Super Admin approves all of a jurisdiction's entries after founder or counsel review.
export const lawApprovals = pgTable('law_approvals', {
  jurisdiction: text('jurisdiction').primaryKey(),
  approvedBy: text('approved_by').notNull(),
  registerVersion: text('register_version').notNull(),
  approvedAt: timestamp('approved_at', { withTimezone: true }).notNull().defaultNow(),
})

// --- Lifecycle emails and the in-app survey -------------------------------------------------------------------
// See netlify/lib/lifecycle.ts. One row per lifecycle email; the idempotency key makes each kind/occurrence
// exist once per recipient. outcome: 'pending' | 'accepted' | 'failed' | 'not_configured' | 'skipped'.
export const lifecycleEmails = pgTable('lifecycle_emails', {
  id: text('id').primaryKey(),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  userId: text('user_id').notNull(),
  email: text('email').notNull(),
  orgId: text('org_id').notNull(),
  kind: text('kind').notNull(),
  occurrence: integer('occurrence').notNull(),
  variant: text('variant').notNull().default('default'),
  outcome: text('outcome').notNull().default('pending'),
  skipReason: text('skip_reason'),
  attempts: integer('attempts').notNull().default(0),
  subject: text('subject').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  clickedAt: timestamp('clicked_at', { withTimezone: true }),
  unsubscribedAt: timestamp('unsubscribed_at', { withTimezone: true }),
}, (t) => [index('lifecycle_emails_email_idx').on(t.email, t.sentAt), index('lifecycle_emails_kind_idx').on(t.kind, t.occurrence)])

export const lifecyclePreferences = pgTable('lifecycle_preferences', {
  email: text('email').primaryKey(),
  checkinsOptedOutAt: timestamp('checkins_opted_out_at', { withTimezone: true }),
  celebrationsOptedOutAt: timestamp('celebrations_opted_out_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const lifecycleSettings = pgTable('lifecycle_settings', {
  id: text('id').primaryKey(),
  paused: boolean('paused').notNull().default(false),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const lifecycleOrgBaselines = pgTable('lifecycle_org_baselines', {
  orgId: text('org_id').primaryKey(),
  startRung: integer('start_rung').notNull(),
  recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
})

export const surveyResponses = pgTable('survey_responses', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  orgId: text('org_id'),
  occurrence: text('occurrence').notNull(),
  lifecycleEmailId: text('lifecycle_email_id'),
  nps: integer('nps').notNull(),
  ease: integer('ease').notNull(),
  usedMost: jsonb('used_most').$type<string[]>().notNull().default([]),
  improve: text('improve').notNull().default(''),
  wantsCall: boolean('wants_call').notNull().default(false),
  callTimes: text('call_times').notNull().default(''),
  callNotifiedAt: timestamp('call_notified_at', { withTimezone: true }),
  callHandledAt: timestamp('call_handled_at', { withTimezone: true }),
  callHandledBy: text('call_handled_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique('survey_responses_email_occurrence_uq').on(t.email, t.occurrence), index('survey_responses_created_idx').on(t.createdAt)])

// --- Civil society networks -------------------------------------------------------------------------------------
// A network is a tree of levels (src/lib/networks.ts). Members join a level by accepting an invitation and choose
// 'aggregate' (counted, never named) or 'full' (named to coordinators at their level and above).
export const networks = pgTable('networks', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  status: text('status').notNull().default('active'),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  verified: boolean('verified').notNull().default(false),
  kind: text('kind').notNull().default('network'),
  secretariatOrgId: text('secretariat_org_id'),
})

export const networkNodes = pgTable('network_nodes', {
  id: text('id').primaryKey(),
  networkId: text('network_id').notNull(),
  parentId: text('parent_id'),
  level: text('level').notNull(),
  name: text('name').notNull(),
  geoCode: text('geo_code').notNull().default(''),
  status: text('status').notNull().default('active'), // 'active' | 'archived'
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('network_nodes_network_idx').on(t.networkId)])

export const networkMembers = pgTable('network_members', {
  id: text('id').primaryKey(),
  nodeId: text('node_id').notNull(),
  orgId: text('org_id').notNull(),
  status: text('status').notNull().default('invited'),
  sharing: text('sharing').notNull().default('aggregate'),
  invitedBy: text('invited_by').notNull(),
  invitedAt: timestamp('invited_at', { withTimezone: true }).notNull().defaultNow(),
  decidedBy: text('decided_by'),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
}, (t) => [unique('network_members_node_org_uq').on(t.nodeId, t.orgId), index('network_members_org_idx').on(t.orgId)])

export const networkAdmins = pgTable('network_admins', {
  nodeId: text('node_id').notNull(),
  email: text('email').notNull(),
  role: text('role').notNull().default('coordinator'),
  addedBy: text('added_by').notNull(),
  addedAt: timestamp('added_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.nodeId, t.email] }), index('network_admins_email_idx').on(t.email)])

export const networkRounds = pgTable('network_rounds', {
  id: text('id').primaryKey(),
  networkId: text('network_id').notNull(),
  nodeId: text('node_id').notNull(),
  name: text('name').notNull(),
  instrument: text('instrument').notNull(),
  opensOn: date('opens_on').notNull(),
  closesOn: date('closes_on').notNull(),
  perspectives: boolean('perspectives').notNull().default(false),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  closedAt: timestamp('closed_at', { withTimezone: true }),
  lastRemindedAt: timestamp('last_reminded_at', { withTimezone: true }),
}, (t) => [index('network_rounds_network_idx').on(t.networkId)])

export const networkRoundSubmissions = pgTable('network_round_submissions', {
  roundId: text('round_id').notNull(),
  orgId: text('org_id').notNull(),
  scores: jsonb('scores').$type<Record<string, number>>().notNull(),
  submittedBy: text('submitted_by').notNull(),
  submittedAt: timestamp('submitted_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.roundId, t.orgId] })])

export const networkRoundPerspectives = pgTable('network_round_perspectives', {
  roundId: text('round_id').notNull(),
  orgId: text('org_id').notNull(),
  perspective: text('perspective').notNull(),
  scores: jsonb('scores').$type<Record<string, number>>().notNull(),
  enteredBy: text('entered_by').notNull(),
  enteredAt: timestamp('entered_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.roundId, t.orgId, t.perspective] })])

export const networkValueResponses = pgTable('network_value_responses', {
  roundId: text('round_id').notNull(),
  orgId: text('org_id').notNull(),
  answers: jsonb('answers').$type<{ used: Record<string, number>; recommend: number }>().notNull(),
  answeredBy: text('answered_by').notNull(),
  answeredAt: timestamp('answered_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.roundId, t.orgId] })])

export const networkExchanges = pgTable('network_exchanges', {
  id: text('id').primaryKey(),
  networkId: text('network_id').notNull(),
  nodeId: text('node_id').notNull(),
  type: text('type').notNull(),
  title: text('title').notNull(),
  heldOn: date('held_on').notNull(),
  location: text('location').notNull().default(''),
  instrument: text('instrument').notNull(),
  areas: jsonb('areas').$type<string[]>().notNull().default([]),
  orgIds: jsonb('org_ids').$type<string[]>().notNull().default([]),
  people: integer('people').notNull().default(0),
  followUp: text('follow_up').notNull().default(''),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('network_exchanges_network_idx').on(t.networkId)])

export const programmeScorecards = pgTable('programme_scorecards', {
  id: text('id').primaryKey(),
  networkId: text('network_id').notNull(),
  nodeId: text('node_id').notNull(),
  unitLevel: text('unit_level').notNull(),
  template: text('template').notNull(),
  name: text('name').notNull(),
  opensOn: date('opens_on').notNull(),
  closesOn: date('closes_on').notNull(),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('programme_scorecards_network_idx').on(t.networkId)])

export const programmeScorecardEntries = pgTable('programme_scorecard_entries', {
  scorecardId: text('scorecard_id').notNull(),
  nodeId: text('node_id').notNull(),
  scores: jsonb('scores').$type<Record<string, number>>().notNull(),
  enteredBy: text('entered_by').notNull(),
  enteredAt: timestamp('entered_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.scorecardId, t.nodeId] })])

// Feature switches (Admin → Features). One row per feature and target; the rules live in src/lib/features.ts.
// scope: 'global' | 'archetype' | 'country' | 'network' | 'org' | 'user'; scopeId is '' for global.
export const featureSwitches = pgTable('feature_switches', {
  id: serial('id').primaryKey(),
  feature: text('feature').notNull(),
  scope: text('scope').notNull(),
  scopeId: text('scope_id').notNull().default(''),
  enabled: boolean('enabled').notNull(),
  reason: text('reason').notNull(),
  setBy: text('set_by').notNull(),
  setAt: timestamp('set_at', { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
}, (t) => [unique('feature_switches_target_uq').on(t.feature, t.scope, t.scopeId)])

// CRAFT Capacity Assessment (src/lib/cca). One per organisation, module and year (and award for grant-lifecycle
// modules). Scores are computed from `responses` by the engine, never stored.
export const ccaAssessments = pgTable('cca_assessments', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),
  module: text('module').notNull(),
  year: integer('year').notNull(),
  awardRef: text('award_ref').notNull().default(''),
  region: text('region').notNull().default(''), // government modules: state or region ('' = whole body)
  district: text('district').notNull().default(''), // government modules: district or local government area
  status: text('status').notNull().default('draft'), // 'draft' | 'complete'
  assessor: text('assessor').notNull().default(''),
  orgLead: text('org_lead').notNull().default(''),
  responses: jsonb('responses').$type<Record<string, { met: boolean; evidence: string }>>().notNull().default({}),
  votes: jsonb('votes').$type<Record<string, number[]>>().notNull().default({}),
  consensus: jsonb('consensus').$type<Record<string, { agreed: number; note: string }>>().notNull().default({}), // Approach II per domain
  swot: jsonb('swot').$type<Record<string, string[]>>().notNull().default({}),
  plan: jsonb('plan').$type<{ domainId: string; costs?: number; lines?: Record<string, number>; timeline?: string; responsible?: string }[]>().notNull().default([]),
  notAssessed: jsonb('not_assessed').$type<Record<string, string>>().notNull().default({}), // domain id -> reason
  domainIds: jsonb('domain_ids').$type<string[]>(), // domains covered, set at completion
  planReviewNotes: jsonb('plan_review_notes').$type<Record<string, string>>().notNull().default({}), // missed plan target -> explanation
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
}, (t) => [unique('cca_assessments_one_per_year').on(t.orgId, t.module, t.year, t.awardRef, t.region, t.district), index('cca_assessments_org_idx').on(t.orgId)])

export const assessmentRevisions = pgTable('assessment_revisions', {
  id: serial('id').primaryKey(),
  source: text('source').notNull(),
  orgId: text('org_id').notNull(),
  assessmentId: text('assessment_id').notNull(),
  recordKey: text('record_key').notNull(),
  period: text('period'),
  actor: text('actor').notNull(),
  savedAt: timestamp('saved_at', { withTimezone: true }).notNull().defaultNow(),
  snapshot: text('snapshot').notNull(),
}, (t) => [index('assessment_revisions_actor_idx').on(t.actor, t.id), index('assessment_revisions_scope_idx').on(t.source, t.assessmentId)])

// Exclusion, debarment and sanctions screening results (src/lib/screening.ts).
export const screenings = pgTable('screenings', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),
  awardId: text('award_id'),
  subjectName: text('subject_name').notNull(),
  subjectType: text('subject_type').notNull(),
  country: text('country').notNull().default(''),
  provider: text('provider').notNull(),
  status: text('status').notNull(),
  matches: jsonb('matches').$type<{ id: string; caption: string; score: number; datasets: string[] }[]>().notNull().default([]),
  checkedBy: text('checked_by').notNull(),
  checkedAt: timestamp('checked_at', { withTimezone: true }).notNull().defaultNow(),
  review: text('review').notNull().default(''),
  reviewNote: text('review_note').notNull().default(''),
  reviewedBy: text('reviewed_by'),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
}, (t) => [index('screenings_org_idx').on(t.orgId)])
// Desk review: one row per organisation and document from the src/lib/dataroom.ts requirement list.
export const deskReviewItems = pgTable('desk_review_items', {
  orgId: text('org_id').notNull(),
  requirementId: text('requirement_id').notNull(),
  status: text('status').notNull().default('missing'), // missing | uploaded | verified | flagged | not_available
  evidenceRef: text('evidence_ref').notNull().default(''), // link, or where the document is held
  approvedOn: date('approved_on', { mode: 'string' }),
  evidenceOfUse: text('evidence_of_use').notNull().default(''),
  notAvailableReason: text('not_available_reason').notNull().default(''),
  custodian: text('custodian').notNull().default(''),
  dueDate: date('due_date', { mode: 'string' }),
  assessorNote: text('assessor_note').notNull().default(''),
  providedBy: text('provided_by'),
  verifiedBy: text('verified_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ name: 'desk_review_items_pk', columns: [t.orgId, t.requirementId] })])

// Fieldwork log: interviews, walkthroughs, sample tests and site visits during a review.
export const fieldworkEntries = pgTable('fieldwork_entries', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),
  kind: text('kind').notNull(), // interview | walkthrough | sample_test | site_visit
  heldOn: date('held_on', { mode: 'string' }).notNull(),
  people: text('people').notNull().default(''),
  requirementId: text('requirement_id'),
  domainRef: text('domain_ref'),
  summary: text('summary').notNull(),
  result: text('result').notNull().default(''),
  recordedBy: text('recorded_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('fieldwork_entries_org_idx').on(t.orgId)])

// Quick pre-award screens (src/lib/cca/quickScreen.ts): one per organisation and award. The outcome is kept at
// completion so a later change to the questions never rewrites a past decision.
export const ccaScreens = pgTable('cca_screens', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),
  awardRef: text('award_ref').notNull(),
  status: text('status').notNull().default('draft'), // 'draft' | 'complete'
  answers: jsonb('answers').$type<Record<string, string>>().notNull().default({}),
  notes: text('notes').notNull().default(''),
  score: integer('score'),
  maxScore: integer('max_score'),
  outcome: text('outcome'),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
}, (t) => [unique('cca_screens_one_per_award').on(t.orgId, t.awardRef), index('cca_screens_org_idx').on(t.orgId)])

// Awards, funder measures, the organisation-level issue register and consented sharing (src/lib/awards.ts).
export const awards = pgTable('awards', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),
  title: text('title').notNull(),
  funderName: text('funder_name').notNull().default(''),
  funderEmail: text('funder_email').notNull().default(''),
  agreementRef: text('agreement_ref').notNull().default(''),
  value: numeric('value'),
  // The value is an estimate (non-cash support such as technical assistance or in-kind), not cash received.
  valueEstimated: boolean('value_estimated').notNull().default(false),
  currency: text('currency').notNull().default(''),
  modality: text('modality').notNull().default(''),
  // The funder's own grant on CRAFT this award is (funder_programmes), when the funder has entered it.
  funderFirmId: text('funder_firm_id'),
  funderGrantId: text('funder_grant_id'),
  // What kind of support it is (src/lib/supportTypes.ts): technical assistance, project grant, core funding, ...
  supportTypes: jsonb('support_types').$type<string[]>().notNull().default([]),
  startDate: date('start_date', { mode: 'string' }),
  endDate: date('end_date', { mode: 'string' }),
  status: text('status').notNull().default('active'),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  closedAt: timestamp('closed_at', { withTimezone: true }),
}, (t) => [index('awards_org_idx').on(t.orgId)])

// Which award (grant) each of an organisation's assessments is for: 'craft-onc', 'wizard' or 'cca:<id>'.
export const assessmentLinks = pgTable('assessment_links', {
  orgId: text('org_id').notNull(),
  assessment: text('assessment').notNull(),
  awardId: text('award_id').notNull(),
  linkedBy: text('linked_by').notNull(),
  linkedAt: timestamp('linked_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.orgId, t.assessment] })])

// Milestone register and verification pack (src/lib/milestones.ts).
export const awardMilestones = pgTable('award_milestones', {
  id: text('id').primaryKey(),
  awardId: text('award_id').notNull(),
  orgId: text('org_id').notNull(),
  title: text('title').notNull(),
  owner: text('owner').notNull().default(''),
  indicator: text('indicator').notNull().default(''),
  baseline: text('baseline').notNull().default(''),
  target: text('target').notNull().default(''),
  verificationMeans: text('verification_means').notNull().default(''),
  dueDate: date('due_date', { mode: 'string' }),
  status: text('status').notNull().default('planned'),
  approvedBy: text('approved_by'),
  funderNote: text('funder_note').notNull().default(''),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('award_milestones_award_idx').on(t.awardId)])

export const milestoneEvidence = pgTable('milestone_evidence', {
  id: text('id').primaryKey(),
  milestoneId: text('milestone_id').notNull(),
  orgId: text('org_id').notNull(),
  description: text('description').notNull(),
  ref: text('ref').notNull(),
  addedBy: text('added_by').notNull(),
  addedAt: timestamp('added_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('milestone_evidence_milestone_idx').on(t.milestoneId)])

export const awardMeasures = pgTable('award_measures', {
  id: text('id').primaryKey(),
  awardId: text('award_id').notNull(),
  kind: text('kind').notNull(),
  description: text('description').notNull(),
  liftedWhen: text('lifted_when').notNull().default(''),
  status: text('status').notNull().default('active'),
  imposedAt: timestamp('imposed_at', { withTimezone: true }).notNull().defaultNow(),
  liftedAt: timestamp('lifted_at', { withTimezone: true }),
  createdBy: text('created_by').notNull(),
})

export const orgIssues = pgTable('org_issues', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),
  awardId: text('award_id'),
  source: text('source').notNull(),
  type: text('type').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  verified: boolean('verified').notNull().default(false),
  verifiedBy: text('verified_by'),
  orgResponse: text('org_response').notNull().default(''),
  status: text('status').notNull().default('open'),
  dueDate: date('due_date', { mode: 'string' }),
  openedAt: timestamp('opened_at', { withTimezone: true }).notNull().defaultNow(),
  closedAt: timestamp('closed_at', { withTimezone: true }),
  fixHeld: boolean('fix_held'),
  recurrenceOf: text('recurrence_of'),
  createdBy: text('created_by').notNull(),
}, (t) => [index('org_issues_org_idx').on(t.orgId)])

export const issueShares = pgTable('issue_shares', {
  orgId: text('org_id').notNull(),
  viewerEmail: text('viewer_email').notNull(),
  level: text('level').notNull(),
  grantedBy: text('granted_by').notNull(),
  grantedAt: timestamp('granted_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.orgId, t.viewerEmail] })])

// NPHI / JEE / SPAR: the independent assessor's level per item, beside the institute's governance_scores (netlify/lib/nphi.ts).
export const catalogueIndependentScores = pgTable('catalogue_independent_scores', {
  assessmentId: integer('assessment_id').notNull(),
  domain: text('domain').notNull(),
  score: integer('score'),
  notApplicable: boolean('not_applicable').notNull().default(false),
  note: text('note').notNull().default(''),
  assessor: text('assessor').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.assessmentId, t.domain] })])

// The independent assessor's declaration of independence, required before they score an assessment.
export const catalogueIndependence = pgTable('catalogue_independence', {
  assessmentId: integer('assessment_id').notNull(),
  assessor: text('assessor').notNull(),
  organisation: text('organisation').notNull().default(''),
  declaredAt: timestamp('declared_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.assessmentId, t.assessor] })])

// Nightly public benchmark statistics (netlify/functions/benchmarks-refresh.mts). Aggregates only, never per organisation.
export const benchmarkSnapshots = pgTable('benchmark_snapshots', {
  id: serial('id').primaryKey(),
  computedAt: timestamp('computed_at', { withTimezone: true }).notNull().defaultNow(),
  data: jsonb('data').$type<import('../src/lib/benchmarks.ts').BenchmarkData>().notNull(),
})

// Gap-to-Action Copilot (src/lib/copilot.ts). The template library is curated here, not in the public repository, so
// licensed or confidential sources stay private; a template is used only after a second person approves it.
export const actionTemplates = pgTable('action_templates', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  kind: text('kind').notNull(),
  domains: jsonb('domains').$type<string[]>().notNull().default([]),
  keywords: jsonb('keywords').$type<string[]>().notNull().default([]),
  archetypes: jsonb('archetypes').$type<string[]>().notNull().default([]),
  countries: jsonb('countries').$type<string[]>().notNull().default([]),
  body: text('body').notNull(),
  source: text('source').notNull(),
  licence: text('licence').notNull().default(''),
  status: text('status').notNull().default('draft'),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  approvedBy: text('approved_by'),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
})

// Every Copilot request: 'drafted' (from templates; the draft is encrypted), or 'routed' to a human expert and then
// 'answered'. Kept so experts see what the library is missing and the organisation sees the answer.
export const copilotRequests = pgTable('copilot_requests', {
  id: serial('id').primaryKey(),
  orgId: text('org_id').notNull(),
  askedBy: text('asked_by').notNull(),
  module: text('module').notNull(),
  domainId: text('domain_id').notNull(),
  domainName: text('domain_name').notNull(),
  note: text('note').notNull().default(''),
  status: text('status').notNull(),
  templateIds: jsonb('template_ids').$type<number[]>().notNull().default([]),
  draft: text('draft').notNull().default(''),
  answer: text('answer').notNull().default(''),
  answeredBy: text('answered_by'),
  answeredAt: timestamp('answered_at', { withTimezone: true }),
  // Asked from Telegram: the expert's answer is sent back to this chat.
  telegramChatId: text('telegram_chat_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('copilot_requests_org_idx').on(t.orgId, t.id), index('copilot_requests_status_idx').on(t.status)])

// Telegram (src/lib/telegramBot.ts): a chat linked to a CRAFT account by a one-time code from Settings. `state` holds a
// quick screen in progress. Codes are stored hashed and expire after 15 minutes.
export const telegramLinks = pgTable('telegram_links', {
  chatId: text('chat_id').primaryKey(),
  email: text('email').notNull(),
  linkedAt: timestamp('linked_at', { withTimezone: true }).notNull().defaultNow(),
  state: jsonb('state').$type<{ answers: Record<string, string> } | null>(),
}, (t) => [index('telegram_links_email_idx').on(t.email)])
export const telegramLinkCodes = pgTable('telegram_link_codes', {
  codeHash: text('code_hash').primaryKey(),
  email: text('email').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
})
