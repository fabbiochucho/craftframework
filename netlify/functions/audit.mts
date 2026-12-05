import type { Config } from '@netlify/functions'
import { and, count, desc, eq, gte, ilike, lt } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { auditLogs } from '../../db/schema.js'
import { canAccessOrg, resolveCaller, forbidden, unauthorized, mfaRequired } from '../lib/auth.js'
import { logger, monitored } from '../lib/logger.js'

function stamp(d: Date | null): string {
  const t = d ?? new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())} ${p(t.getHours())}:${p(t.getMinutes())}:${p(t.getSeconds())}`
}

const PAGE_SIZE = 50
// A filter is plain text: % and _ typed by the admin are matched literally.
const contains = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`
const day = (s: string | null) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00Z`) : null)

// /api/audit — append-only workspace activity log. Reads and writes are scoped to
// the verified caller: an org-scoped request must name a tenant the caller may
// access, and only the platform Super Admin can read the unscoped, cross-tenant
// global log.
const handleRequest = async (req: Request) => {
  try {
    const caller = await resolveCaller()
    if (!caller) return unauthorized()
    const mfaBlock = await mfaRequired(req, caller)
    if (mfaBlock) return mfaBlock

    if (req.method === 'GET') {
      const orgId = new URL(req.url).searchParams.get('orgId')
      if (orgId && !(await canAccessOrg(caller, orgId, 'read'))) return forbidden()
      if (!orgId && caller.role !== 'super_admin') return forbidden()
      // Paged mode (?page=): filters for actor, action, target, category and a date range; 50 per page, newest first.
      const q = new URL(req.url).searchParams
      if (q.has('page')) {
        const from = day(q.get('from')), to = day(q.get('to'))
        const where = and(
          orgId ? eq(auditLogs.orgId, orgId) : undefined,
          q.get('actor') ? ilike(auditLogs.actor, contains(q.get('actor')!)) : undefined,
          q.get('action') ? ilike(auditLogs.action, contains(q.get('action')!)) : undefined,
          q.get('target') ? ilike(auditLogs.target, contains(q.get('target')!)) : undefined,
          q.get('category') ? eq(auditLogs.category, q.get('category')!) : undefined,
          from ? gte(auditLogs.createdAt, from) : undefined,
          to ? lt(auditLogs.createdAt, new Date(to.getTime() + 86_400_000)) : undefined,
        )
        const page = Math.max(1, Math.floor(Number(q.get('page'))) || 1)
        const [{ total }] = await db.select({ total: count() }).from(auditLogs).where(where)
        const found = await db.select().from(auditLogs).where(where).orderBy(desc(auditLogs.id)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE)
        return Response.json({
          total, page, pageSize: PAGE_SIZE,
          rows: found.map((r) => ({ id: `A-${r.id}`, timestamp: stamp(r.createdAt), actor: r.actor, action: r.action, target: r.target, category: r.category, before: r.before ?? null, after: r.after ?? null })),
        }, { headers: { 'Cache-Control': 'private, no-store' } })
      }
      const rows = orgId
        ? await db.select().from(auditLogs).where(eq(auditLogs.orgId, orgId)).orderBy(desc(auditLogs.id))
        : await db.select().from(auditLogs).orderBy(desc(auditLogs.id))
      return Response.json(
        rows.map((r) => ({
          id: `A-${r.id}`,
          timestamp: stamp(r.createdAt),
          actor: r.actor,
          action: r.action,
          target: r.target,
          category: r.category,
        })),
      )
    }

    // POST — append an entry. body: { orgId?, actor, action, target, category }
    // The actor is stamped from the verified caller (never the request body), and
    // an org-scoped entry must name a tenant the caller may access.
    if (req.method === 'POST') {
      const { orgId, action, target, category } = await req.json()
      if (!action) return Response.json({ error: 'action required' }, { status: 400 })
      if (orgId && !(await canAccessOrg(caller, orgId))) return forbidden()
      const [row] = await db
        .insert(auditLogs)
        .values({
          orgId: orgId ?? null,
          actor: caller.email,
          action,
          target: target ?? '',
          category: category ?? 'Config',
        })
        .returning()
      return Response.json(
        {
          id: `A-${row.id}`,
          timestamp: stamp(row.createdAt),
          actor: row.actor,
          action: row.action,
          target: row.target,
          category: row.category,
        },
        { status: 201 },
      )
    }

    return new Response('Method Not Allowed', { status: 405 })
  } catch (err) {
    logger.error("/api/audit", "failed", err)
    return Response.json({ error: 'Audit request failed' }, { status: 500 })
  }
}

export const config: Config = {
  path: '/api/audit',
}

export default monitored(handleRequest)
