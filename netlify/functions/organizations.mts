import type { Config } from '@netlify/functions'
import { and, desc, eq, inArray, ne, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/index.js'
import {
  organizations, responses, capacityActions, complianceItems, auditLogs, assessmentRevisions,
  accessGrants, networkMembers, users, ccaAssessments, ccaScreens, copilotRequests,
} from '../../db/schema.js'
import { legacyWorkspaceState } from '../../db/legacy-schema.js'
import { canAccessOrg, resolveCaller, forbidden, tenantOrgId, unauthorized, mfaRequired } from '../lib/auth.js'
import { logger, monitored } from '../lib/logger.js'

// An email address, in a form both Postgres and JavaScript read the same way.
const EMAIL_RE = '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}'

const orgFieldsSchema = z.object({
  id: z.string().trim().max(200).optional(),
  name: z.string().trim().max(300).optional(),
  country: z.string().trim().max(100).optional(),
  targetDonor: z.string().trim().max(300).optional(),
  email: z.string().trim().email().max(320).or(z.literal('')).optional(),
  reviewer: z.string().trim().email().max(320).or(z.literal('')).nullable().optional(),
  archetype: z.string().max(200).nullable().optional(),
  sector: z.string().max(200).nullable().optional(),
  subsector: z.string().max(200).nullable().optional(),
})

// /api/organizations. Institutions (tenants) a reviewer/admin administers. The
// caller is resolved from the verified Identity session; the `createdBy` used to
// scope lists and stamp new rows comes from that session, never the client, and
// every mutation of an existing institution is gated by tenant access.
const handleRequest = async (req: Request) => {
  try {
    const caller = await resolveCaller()
    if (!caller) return unauthorized()
    const mfaBlock = await mfaRequired(req, caller)
    if (mfaBlock) return mfaBlock

    if (req.method === 'GET') {
      // Non-admins may only ever list their own administered institutions, so the
      // scope is forced to the verified caller regardless of any supplied param.
      // Only the platform Super Admin may inspect another creator's institutions.
      const createdBy = caller.role === 'super_admin' ? new URL(req.url).searchParams.get('createdBy') : caller.email
      // Plus (for the caller themselves) institutions that granted them active access, e.g. an
      // organisation that accepted their portfolio invitation, so it shows by name in their book.
      const granted = createdBy && createdBy === caller.email
        ? (await db.select({ orgId: accessGrants.orgId }).from(accessGrants)
            .where(and(eq(accessGrants.grantee, caller.email), eq(accessGrants.status, 'active')))).map((g) => g.orgId)
        : []
      const rows = createdBy
        ? await db
            .select()
            .from(organizations)
            .where(granted.length ? or(eq(organizations.createdBy, createdBy), inArray(organizations.id, granted)) : eq(organizations.createdBy, createdBy))
            .orderBy(desc(organizations.createdAt))
        : await db.select().from(organizations).orderBy(desc(organizations.createdAt))
      return Response.json(rows)
    }

    if (req.method === 'POST') {
      const parsed = orgFieldsSchema.safeParse(await req.json())
      if (!parsed.success) return Response.json({ error: 'Invalid request body', details: parsed.error.flatten() }, { status: 400 })
      const body = parsed.data
      const id: string = body.id || `org_${crypto.randomUUID()}`
      // Updating an existing institution requires access to it; creating a new one
      // is open to any signed-in caller but is always stamped to them.
      const [existing] = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.id, id)).limit(1)
      if (existing && !(await canAccessOrg(caller, id))) return forbidden()
      // A self-registered tenant id is derived from its owner's email (self_<email>). Only that owner
      // may create it; otherwise anyone could claim someone else's future workspace and, as its
      // creator of record, hold write access to it.
      if (!existing && id.startsWith('self_') && id !== tenantOrgId(caller.email) && caller.role !== 'super_admin') return forbidden()
      const [row] = await db
        .insert(organizations)
        .values({
          id,
          name: String(body.name ?? '').trim(),
          country: String(body.country ?? '').trim(),
          targetDonor: String(body.targetDonor ?? '').trim(),
          email: String(body.email ?? '').trim(),
          reviewer: body.reviewer ?? null,
          createdBy: caller.email,
          archetype: body.archetype ?? null,
          sector: body.sector ?? null,
          subsector: body.subsector ?? null,
        })
        .onConflictDoUpdate({
          target: organizations.id,
          set: { name: String(body.name ?? '').trim(), lastUpdated: new Date() },
        })
        .returning()
      return Response.json(row, { status: 201 })
    }

    // PUT. Edit an existing institution's profile fields. Only the keys present
    // in the body are written, so a partial edit never blanks other columns.
    if (req.method === 'PUT') {
      const parsed = orgFieldsSchema.safeParse(await req.json())
      if (!parsed.success) return Response.json({ error: 'Invalid request body', details: parsed.error.flatten() }, { status: 400 })
      const body = parsed.data
      const id: string = body.id ?? ''
      if (!id) return Response.json({ error: 'id required' }, { status: 400 })
      if (!(await canAccessOrg(caller, id))) return forbidden()
      const has = (k: keyof typeof body) => body[k] !== undefined && body[k] !== null
      const set: Record<string, unknown> = { lastUpdated: new Date() }
      if (has('name')) set.name = String(body.name).trim()
      if (has('country')) set.country = String(body.country).trim()
      if (has('targetDonor')) set.targetDonor = String(body.targetDonor).trim()
      if (has('email')) set.email = String(body.email).trim()
      if (has('reviewer')) set.reviewer = body.reviewer
      if (has('archetype')) set.archetype = body.archetype
      if (has('sector')) set.sector = body.sector
      if (has('subsector')) set.subsector = body.subsector
      const [row] = await db
        .update(organizations)
        .set(set)
        .where(eq(organizations.id, id))
        .returning()
      return Response.json(row ?? null)
    }

    // PATCH. Soft-archive or restore an institution (status only). Keeps the
    // record and all its data; it is simply hidden from the working surfaces.
    if (req.method === 'PATCH') {
      const body = await req.json()
      const id: string = String(body.id ?? '').trim()
      const status: string = String(body.status ?? '').trim()
      if (!id || (status !== 'active' && status !== 'archived')) {
        return Response.json({ error: 'id and status (active|archived) required' }, { status: 400 })
      }
      if (!(await canAccessOrg(caller, id))) return forbidden()
      const [row] = await db
        .update(organizations)
        .set({ status, lastUpdated: new Date() })
        .where(eq(organizations.id, id))
        .returning()
      return Response.json(row ?? null)
    }

    // DELETE. Permanently remove an institution and CASCADE across every record
    // scoped to it. The join table (portfolio_orgs) and assessments cascade at
    // the database level via foreign keys; the remaining org-scoped tables carry
    // a plain text org_id (no FK), so they are cleaned up explicitly here. This
    // is the hard-delete the Super Admin / Portfolio Reviewer triggers, applying
    // uniformly across all user types' data for that institution.
    if (req.method === 'DELETE') {
      const id = new URL(req.url).searchParams.get('id')
      if (!id) return Response.json({ error: 'id required' }, { status: 400 })
      if (!(await canAccessOrg(caller, id))) return forbidden()
      await db.delete(responses).where(eq(responses.orgId, id))
      await db.delete(assessmentRevisions).where(and(eq(assessmentRevisions.orgId, id), ne(assessmentRevisions.source, 'workspace')))
      await db.delete(capacityActions).where(eq(capacityActions.orgId, id))
      await db.delete(complianceItems).where(eq(complianceItems.orgId, id))
      // The audit trail outlives the institution, without its people: entries about it, or made by its people, stay,
      // with those people shown as "removed person", every email address in the text removed, and the recorded
      // before/after values dropped. Other actors (CRAFT admins, validators) keep their names: their accounts remain.
      // Must run before the users are deleted. ponytail: redacts emails only; names typed into free text stay.
      const [contact] = await db.select({ email: organizations.email }).from(organizations).where(eq(organizations.id, id))
      const people = [...(await db.select({ email: users.email }).from(users).where(eq(users.orgId, id))).map((u) => u.email), contact?.email].filter((e): e is string => !!e)
      const theirs = people.length ? inArray(auditLogs.actor, people) : sql`false`
      const noEmail = (col: typeof auditLogs.action | typeof auditLogs.target | typeof auditLogs.orgId) => sql<string>`regexp_replace(${col}, ${EMAIL_RE}, '[removed]', 'g')`
      await db.update(auditLogs).set({
        actor: sql<string>`CASE WHEN ${theirs} THEN 'removed person' ELSE ${auditLogs.actor} END`,
        action: noEmail(auditLogs.action), target: noEmail(auditLogs.target), orgId: noEmail(auditLogs.orgId), before: null, after: null,
      }).where(or(eq(auditLogs.orgId, id), theirs))
      await db.delete(accessGrants).where(eq(accessGrants.orgId, id))
      await db.delete(users).where(eq(users.orgId, id))
      // Also the workspace state and network memberships kept under this institution's id.
      await db.delete(legacyWorkspaceState).where(eq(legacyWorkspaceState.orgId, id))
      await db.delete(networkMembers).where(eq(networkMembers.orgId, id))
      // Its capacity assessments, quick screens and Copilot requests are the institution's own working data.
      // ponytail: the validation, award, network-round and lifecycle tables that carry org_id are not cleaned here;
      // decide with the DPO which of those are kept as records before adding them.
      await db.delete(ccaAssessments).where(eq(ccaAssessments.orgId, id))
      await db.delete(ccaScreens).where(eq(ccaScreens.orgId, id))
      await db.delete(copilotRequests).where(eq(copilotRequests.orgId, id))
      await db.delete(organizations).where(eq(organizations.id, id))
      await db.insert(auditLogs).values({ actor: caller.email, action: 'Deleted institution', target: id.replace(new RegExp(EMAIL_RE, 'g'), '[removed]'), category: 'Config' })
      return Response.json({ ok: true })
    }

    return new Response('Method Not Allowed', { status: 405 })
  } catch (err) {
    logger.error("/api/organizations", "failed", err)
    return Response.json({ error: 'Organization request failed' }, { status: 500 })
  }
}

export const config: Config = {
  path: '/api/organizations',
}

export default monitored(handleRequest)
