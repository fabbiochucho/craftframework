import type { Config } from '@netlify/functions'
import { and, eq } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { auditLogs, validatorRuleAcks } from '../../db/schema.js'
import { resolveCaller, unauthorized } from '../lib/auth.js'
import { logger, monitored } from '../lib/logger.js'
import { pendingRuleChanges } from '../lib/rule-changes.js'
import { publicChange, ruleChangeById, wrongAnswers } from '../../src/lib/ruleChanges.js'

// /api/rule-changes — validation rule changes a validator must read and confirm (src/lib/ruleChanges.ts).
//   GET                      the caller's pending changes (summary and questions, never the answers)
//   POST /:id/confirm        { read: true, answers: number[] } — confirms once every answer is right

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })

const handleRequest = async (req: Request) => {
  try {
    const caller = await resolveCaller()
    if (!caller) return unauthorized()
    const [id, sub] = new URL(req.url).pathname.replace(/^\/api\/rule-changes\/?/, '').split('/').filter(Boolean)

    if (req.method === 'GET' && !id) return json({ pending: (await pendingRuleChanges(caller.email)).map(publicChange) })

    if (req.method === 'POST' && id && sub === 'confirm') {
      const change = ruleChangeById(id)
      const mine = and(eq(validatorRuleAcks.email, caller.email), eq(validatorRuleAcks.changeId, id))
      const [row] = change ? await db.select().from(validatorRuleAcks).where(mine) : []
      if (!change || !row) return json({ error: 'Not found' }, 404)
      if (row.confirmedAt) return json({ ok: true })
      const body = (await req.json().catch(() => null)) as { read?: unknown; answers?: unknown } | null
      if (body?.read !== true) return json({ error: 'Confirm that you have read the change' }, 400)
      const wrong = wrongAnswers(change, body.answers)
      if (wrong.length) return json({ error: `${wrong.length} answer(s) are not right. Read the change again and retry.`, wrong }, 400)
      // The confirmation and its audit row stand or fall together.
      await db.transaction(async (tx) => {
        await tx.update(validatorRuleAcks).set({ confirmedAt: new Date() }).where(mine)
        await tx.insert(auditLogs).values({ actor: caller.email, action: `Confirmed rule change ${id}`, target: id, category: 'Accreditation' })
      })
      return json({ ok: true })
    }

    return json({ error: 'Not found' }, 404)
  } catch (err) {
    logger.error('rule-changes', 'request failed', err)
    return json({ error: 'Something went wrong.' }, 500)
  }
}

export const config: Config = { path: ['/api/rule-changes', '/api/rule-changes/*'] }

export default monitored(handleRequest)
