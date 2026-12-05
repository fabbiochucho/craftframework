// Rule changes validators must confirm (src/lib/ruleChanges.ts). The duty starts when CRAFT has told the validator
// (a row with told_at), so nobody is held to a change they were never told about.
import { and, eq, isNull } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { validatorProfiles, validatorRuleAcks } from '../../db/schema.js'
import { RULE_CHANGES, ruleChangeById, type RuleChange } from '../../src/lib/ruleChanges.js'
import { effectiveAccreditation } from '../../src/lib/validatorDirectory.js'
import { publicBaseUrl } from './public-validation.js'
import { notify } from './validation-lifecycle.js'

/** Changes this person was told about and has not yet confirmed. */
export async function pendingRuleChanges(email: string): Promise<RuleChange[]> {
  const rows = await db.select({ changeId: validatorRuleAcks.changeId }).from(validatorRuleAcks)
    .where(and(eq(validatorRuleAcks.email, email), isNull(validatorRuleAcks.confirmedAt)))
  return rows.map((r) => ruleChangeById(r.changeId)).filter((c): c is RuleChange => !!c)
}

/** The sentence that stops a review step, or null when nothing is pending. */
export async function ruleChangeBlock(email: string): Promise<string | null> {
  const pending = await pendingRuleChanges(email)
  return pending.length ? `Read and confirm the rule change first: ${pending[0].title} (on your Engagements page)` : null
}

/**
 * Tell every currently accredited validator about each change they have not been told about (once each).
 * A validator who registered on or after the day the change took effect is not asked: they trained under the new rules.
 */
export async function notifyRuleChanges(now = new Date()): Promise<{ told: number }> {
  let told = 0
  const validators = (await db.select().from(validatorProfiles)).filter((v) => effectiveAccreditation(v, now) === 'accredited')
  const known = new Set((await db.select({ email: validatorRuleAcks.email, changeId: validatorRuleAcks.changeId }).from(validatorRuleAcks)).map((r) => `${r.email}|${r.changeId}`))
  for (const c of RULE_CHANGES) {
    for (const v of validators) {
      if (known.has(`${v.email}|${c.id}`) || v.createdAt.toISOString().slice(0, 10) >= c.date) continue
      await notify([v.email], `CRAFT: validation rules changed: ${c.title}`,
        `The validation rules changed on ${c.date}.\n\n${c.summary.map((s) => `- ${s}`).join('\n')}\n\nRead the change, confirm it and answer ${c.quiz.length} short questions before you start or finalise another independent validation:\n${publicBaseUrl()}/engagements`)
      // Recorded whatever the email provider said: the notice is also shown in the app.
      await db.insert(validatorRuleAcks).values({ email: v.email, changeId: c.id, toldAt: now }).onConflictDoNothing()
      told++
    }
  }
  return { told }
}
