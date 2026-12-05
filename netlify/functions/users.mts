import type { Config } from '@netlify/functions'
import { and, asc, eq, inArray, or, sql } from 'drizzle-orm'
import { admin } from '@netlify/identity'
import { z } from 'zod'
import { db } from '../../db/index.js'
import {
  accessGrants, auditLogs, dailyActive, engagementMembers, firmMembers, invitations, networkAdmins, panelRoster, users, validatorProfiles,
  validatorSpecialisms, wsOrgMembers, assessmentRevisions, governanceValidationDrafts,
} from '../../db/schema.js'
import { fieldLookupHashes } from '../lib/crypto.js'
import type { UserRow } from '../../db/schema.js'
import { inboxMessages } from '../../db/schema.js'
import { canAccessOrg, filterAuthorizedOrgIds, isSuperAdmin, resolveCaller, forbidden, unauthorized, mfaRequired, type Caller } from '../lib/auth.js'
import { logger, monitored } from '../lib/logger.js'
import { START_CHOICES } from '../../src/lib/startChoice.js'

const LAST_ADMIN = 'An organisation must keep at least one Administrator (its moderator). Make someone else Administrator first.'

/** True when `email` is the only active Administrator of their organisation and the change would end that. */
async function losesLastAdmin(email: string, next: { orgId: string | null; role: string; status: string } | null): Promise<boolean> {
  const [cur] = await db.select().from(users).where(eq(users.email, email)).limit(1)
  if (!cur?.orgId || cur.role !== 'admin' || cur.status !== 'active') return false
  if (next && next.orgId === cur.orgId && next.role === 'admin' && next.status === 'active') return false
  const admins = await db.select({ email: users.email }).from(users)
    .where(and(eq(users.orgId, cur.orgId), eq(users.role, 'admin'), eq(users.status, 'active')))
  return admins.every((a) => a.email === email)
}

function isAdmin(role: string): boolean {
  return role === 'admin' || role === 'super_admin'
}

// An ordinary Administrator manages people only inside organisations they may write: they can
// neither place someone (themselves included) into another tenant nor take a person away from one.
// Only the platform Super Admin works across every organisation.
async function mayManage(caller: Caller, orgId: string | null | undefined): Promise<boolean> {
  if (caller.role === 'super_admin') return true
  if (!orgId) return true
  return canAccessOrg(caller, orgId, 'write')
}
const RANK: Record<string, number> = { assessor: 1, independent: 1, portfolio: 2, admin: 3 }

/**
 * Super Admin "delete person": remove them from every kind of role on CRAFT. Directory assignment
 * (assessor, independent assessor, portfolio reviewer, administrator), validator profile and
 * specialisms, validator-firm / funding-partner membership, network coordinator or viewer, review-panel
 * roster, workspace memberships, access grants they hold, named seats on engagements (marked removed,
 * so the engagement history stays) and pending invitations to them. Audit logs, finalised validations
 * and other history are kept.
 */
async function removeFromEveryRole(email: string) {
  const hashes = fieldLookupHashes(email)
  await db.delete(assessmentRevisions).where(eq(assessmentRevisions.actor, email))
  await db.delete(governanceValidationDrafts).where(eq(governanceValidationDrafts.validatorEmail, email))
  await db.delete(users).where(eq(users.email, email))
  await db.delete(validatorProfiles).where(eq(validatorProfiles.email, email)) // credentials cascade
  await db.delete(validatorSpecialisms).where(eq(validatorSpecialisms.email, email))
  await db.delete(firmMembers).where(eq(firmMembers.email, email))
  await db.delete(networkAdmins).where(eq(networkAdmins.email, email))
  await db.delete(panelRoster).where(eq(panelRoster.email, email))
  await db.delete(wsOrgMembers).where(hashes.length ? or(inArray(wsOrgMembers.userIdHash, hashes), eq(wsOrgMembers.userId, email))! : eq(wsOrgMembers.userId, email))
  await db.update(engagementMembers).set({ status: 'removed', grantId: null, grantedAt: null })
    .where(and(eq(engagementMembers.email, email), eq(engagementMembers.status, 'named')))
  await db.delete(accessGrants).where(eq(accessGrants.grantee, email))
  await db.delete(inboxMessages).where(or(eq(inboxMessages.recipient, email), eq(inboxMessages.sender, email)))
  await db.update(invitations).set({ status: 'revoked', respondedAt: new Date() })
    .where(and(eq(invitations.email, email), eq(invitations.status, 'pending')))
}

// `role` is deliberately not enum-locked here — it's shared with the
// specialized-ecosystem grant roles (cbn_examiner, frcn_auditor, etc.), so a
// fixed list would either miss one or need to be kept in sync from two places.
// `clampRole()` already prevents self-escalation to super_admin regardless of
// what's sent. `status` has exactly two valid values per the schema comment.
const userAssignmentSchema = z.object({
  email: z.string().trim().email().max(320),
  id: z.string().trim().max(200).optional(),
  role: z.string().trim().max(100).optional(),
  name: z.string().max(300).optional(),
  title: z.string().max(300).optional(),
  orgId: z.string().max(200).nullable().optional(),
  scopeId: z.string().max(200).nullable().optional(),
  scopeLabel: z.string().max(300).optional(),
  portfolioId: z.string().max(200).nullable().optional(),
  status: z.enum(['active', 'invited']).optional(),
})

// The platform `super_admin` (Super Admin) tier is reserved for the single
// allowlisted operator. Nobody else can be persisted with it: a request
// assigning `super_admin` to any other email is clamped to `admin` (the highest
// assignable role), so the directory can never mint a second Super Admin. The
// ordinary `admin` (Administrator) tier is freely assignable to anyone.
function clampRole(email: string, requested: string): string {
  const role = requested.trim() || 'assessor'
  if (role === 'super_admin' && !isSuperAdmin(email)) return 'admin'
  return role
}

// Pull EVERY registered Netlify Identity account, not just the ones we've written
// a directory row for. A person exists in Identity the moment they sign up (and
// confirm their email), but our `users` table only gains a row once they sign in
// (see IdentityBridge.recordSignIn) or an admin assigns them. That gap means a
// self-registrant who hasn't yet signed into the app is invisible to the Super
// Admin — so the admin can't place them. Merging the Identity roster in closes
// the gap: registration alone is enough to appear in the directory.
//
// Server-only (needs the operator token, injected by the Netlify runtime). It is
// paginated, so we page until a short/empty page. Any failure — Identity not
// enabled, no operator token (e.g. under `netlify dev`), transient error — is
// swallowed so the directory still returns the database rows.
async function listIdentityUsers(): Promise<Array<{ id: string; email: string; name: string }>> {
  const out: Array<{ id: string; email: string; name: string }> = []
  const perPage = 200
  try {
    for (let page = 1; page <= 50; page++) {
      const batch = await admin.listUsers({ page, perPage })
      for (const u of batch) {
        if (u.email) out.push({ id: u.id, email: u.email, name: u.name ?? '' })
      }
      if (batch.length < perPage) break
    }
  } catch (err) {
    console.warn('/api/users: could not list Identity accounts, returning directory only', err)
  }
  return out
}

// A UserDirectoryRow-shaped stand-in for a registered Identity account that has
// no database row yet: unassigned (no org, no scope) and never seen in-app. When
// the admin assigns it, upsertUser writes a real row keyed on the email.
function unassignedRowFor(u: { id: string; email: string; name: string }): UserRow {
  return {
    id: u.id,
    email: u.email.trim().toLowerCase(),
    name: u.name,
    title: '',
    orgId: null,
    role: 'assessor',
    scopeId: null,
    scopeLabel: '',
    portfolioId: null,
    status: 'active',
    invitedAt: null,
    createdAt: null,
    lastSeenAt: null,
    navChoice: null,
  }
}

// /api/users — the user directory. This is the backend "who is who" table that
// maps a person (by email) to the organisation they belong to and the role
// (view level) they hold. Sign-in consults it so that a user's org_id and role
// are ASSIGNED here, not derived from their email address. The Super Admin
// portal writes to it to onboard staff and consultants onto a shared tenant.
const handleRequest = async (req: Request) => {
  try {
    const caller = await resolveCaller()
    if (!caller) return unauthorized()
    const mfaBlock = await mfaRequired(req, caller)
    if (mfaBlock) return mfaBlock

    if (req.method === 'GET') {
      const email = new URL(req.url).searchParams.get('email')
      if (email) {
        // Directory lookup used by sign-in: a caller may resolve their own row;
        // looking up someone else's is an admin-only directory operation.
        const target = email.trim().toLowerCase()
        if (target !== caller.email && !isAdmin(caller.role)) return forbidden()
        const [row] = await db
          .select()
          .from(users)
          .where(eq(users.email, target))
          .limit(1)
        return Response.json(row ?? null)
      }
      if (!isAdmin(caller.role)) return forbidden()
      if (caller.role !== 'super_admin') {
        // An Administrator sees only the people of the organisations they administer.
        const rows = await db.select().from(users).orderBy(asc(users.email))
        const orgIds = [...new Set(rows.map((r) => r.orgId).filter((x): x is string => !!x))]
        const allowed = new Set(await filterAuthorizedOrgIds(caller, orgIds, 'write'))
        return Response.json(rows.filter((r) => r.orgId && allowed.has(r.orgId)))
      }
      // No email → the full directory for the admin management screen. Union the
      // database rows (which carry each admin's role/org assignments) with every
      // registered Identity account, so a person who signed up but hasn't signed
      // into the app yet still shows up as an assignable, unassigned entry. The
      // database row always wins on a shared email — an admin's assignment is
      // never masked by the Identity placeholder.
      const rows = await db.select().from(users).orderBy(asc(users.email))
      const known = new Set(rows.map(r => r.email.toLowerCase()))
      const identityUsers = await listIdentityUsers()
      const extras = identityUsers
        .filter(u => !known.has(u.email.trim().toLowerCase()))
        .map(unassignedRowFor)
      return Response.json([...rows, ...extras])
    }

    // POST — upsert one person (create or edit). Keyed on the unique email so
    // re-inviting the same address updates the existing row rather than
    // duplicating it. Only the supplied keys are written.
    if (req.method === 'POST') {
      const body = await req.json()
      const email = String(body.email ?? '').trim().toLowerCase()
      if (!email) return Response.json({ error: 'email required' }, { status: 400 })

      // Sign-in "touch": every time a person authenticates the IdentityBridge
      // records it here so the Super Admin directory lists EVERYONE who has ever
      // signed in — not only staff an admin has explicitly assigned. This must
      // never overwrite an admin's assignment, so on an existing row it updates
      // only last_seen_at (and backfills a blank name); a brand-new signer is
      // inserted as an unassigned, active person the admin can then place.
      if (body.touch) {
        // A touch may only record the caller's OWN sign-in.
        if (email !== caller.email) return forbidden()
        const now = new Date()
        const id: string = body.id?.trim() || `usr_${crypto.randomUUID()}`
        // navChoice is a choice just made (it replaces the saved one); navChoiceKnown is what this device remembers (it only fills a blank).
        const choice = (v: unknown) => ((START_CHOICES as readonly string[]).includes(String(v)) ? String(v) : null)
        const chosen = choice(body.navChoice), known = choice(body.navChoiceKnown)
        const [row] = await db
          .insert(users)
          .values({
            id,
            email,
            name: String(body.name ?? '').trim(),
            role: clampRole(email, String(body.role ?? 'assessor')),
            status: 'active',
            lastSeenAt: now,
            navChoice: chosen ?? known,
          })
          .onConflictDoUpdate({
            target: users.email,
            set: {
              lastSeenAt: now,
              ...(chosen ? { navChoice: chosen } : known ? { navChoice: sql`coalesce(${users.navChoice}, ${known})` } : {}),
              // Only fill in a name the admin hasn't set; never clobber it.
              name: sql`case when ${users.name} = '' then ${String(body.name ?? '').trim()} else ${users.name} end`,
            },
          })
          .returning()
        // One row per person per day, so the Super Admin analytics have activity history.
        await db.insert(dailyActive).values({ day: now.toISOString().slice(0, 10), email }).onConflictDoNothing().catch(() => undefined)
        return Response.json(row, { status: 201 })
      }

      // Assigning a role/org/scope to a directory entry is an admin-only action.
      if (!isAdmin(caller.role)) return forbidden()

      const parsed = userAssignmentSchema.safeParse(body)
      if (!parsed.success) return Response.json({ error: 'Invalid request body', details: parsed.error.flatten() }, { status: 400 })
      const assign = parsed.data

      const role = clampRole(email, assign.role ?? 'assessor')
      if (caller.role !== 'super_admin') {
        const [current] = await db.select({ orgId: users.orgId }).from(users).where(eq(users.email, email)).limit(1)
        if (!(await mayManage(caller, assign.orgId)) || !(await mayManage(caller, current?.orgId))) return forbidden()
        if ((RANK[role] ?? 9) > (RANK[caller.role] ?? 0)) return forbidden()
      }
      const id: string = assign.id || `usr_${crypto.randomUUID()}`
      const status = assign.status ?? 'active'
      // An organisation must keep one moderator (an active Administrator): someone else is made
      // Administrator first. The Super Admin is the safety net and may override.
      if (caller.role !== 'super_admin' && (await losesLastAdmin(email, { orgId: assign.orgId ?? null, role, status }))) {
        return Response.json({ error: LAST_ADMIN }, { status: 409 })
      }

      const [row] = await db
        .insert(users)
        .values({
          id,
          email,
          name: (assign.name ?? '').trim(),
          title: (assign.title ?? '').trim(),
          orgId: assign.orgId ?? null,
          role,
          scopeId: assign.scopeId ?? null,
          scopeLabel: (assign.scopeLabel ?? '').trim(),
          portfolioId: assign.portfolioId ?? null,
          status,
        })
        .onConflictDoUpdate({
          target: users.email,
          set: {
            name: (assign.name ?? '').trim(),
            title: (assign.title ?? '').trim(),
            orgId: assign.orgId ?? null,
            role,
            scopeId: assign.scopeId ?? null,
            scopeLabel: (assign.scopeLabel ?? '').trim(),
            portfolioId: assign.portfolioId ?? null,
            status,
          },
        })
        .returning()
      return Response.json(row, { status: 201 })
    }

    // DELETE — revoke a person's directory entry (by email or id).
    if (req.method === 'DELETE') {
      if (!isAdmin(caller.role)) return forbidden()
      const url = new URL(req.url)
      const email = url.searchParams.get('email')
      const id = url.searchParams.get('id')
      if (!email && !id) return Response.json({ error: 'email or id required' }, { status: 400 })
      // ?account=1 (Super Admin only): also delete the person's sign-in account, so someone who only
      // registered (no directory row) disappears for good instead of coming back from Identity.
      const account = url.searchParams.get('account') === '1'
      if (account) {
        if (caller.role !== 'super_admin') return forbidden()
        if (!email) return Response.json({ error: 'email required to delete an account' }, { status: 400 })
        const target = email.trim().toLowerCase()
        if (target === caller.email || isSuperAdmin(target)) return Response.json({ error: 'The Super Admin account cannot be deleted here' }, { status: 400 })
        const identity = (await listIdentityUsers()).find((u) => u.email.trim().toLowerCase() === target)
        if (identity) {
          try {
            await admin.deleteUser(identity.id)
          } catch (err) {
            logger.error('/api/users', 'identity delete failed', err)
            return Response.json({ error: 'The sign-in account could not be deleted. Nothing was changed.' }, { status: 502 })
          }
        }
        await removeFromEveryRole(target)
        await db.insert(auditLogs).values({ actor: caller.email, action: 'Deleted person', target: `${target}${identity ? ' · sign-in account deleted' : ''} · removed from every role`, category: 'Auth' })
        return Response.json({ ok: true, accountDeleted: !!identity })
      }
      if (caller.role !== 'super_admin') {
        const [target] = await db.select({ orgId: users.orgId }).from(users)
          .where(email ? eq(users.email, email.trim().toLowerCase()) : eq(users.id, id!)).limit(1)
        if (target && !(await mayManage(caller, target.orgId))) return forbidden()
        const [row] = await db.select({ email: users.email }).from(users)
          .where(email ? eq(users.email, email.trim().toLowerCase()) : eq(users.id, id!)).limit(1)
        if (row && (await losesLastAdmin(row.email, null))) return Response.json({ error: LAST_ADMIN }, { status: 409 })
      }
      await db
        .delete(users)
        .where(email ? eq(users.email, email.trim().toLowerCase()) : eq(users.id, id!))
      return Response.json({ ok: true })
    }

    return new Response('Method Not Allowed', { status: 405 })
  } catch (err) {
    logger.error("/api/users", "failed", err)
    return Response.json({ error: 'User request failed' }, { status: 500 })
  }
}

export const config: Config = {
  path: '/api/users',
}

export default monitored(handleRequest)
