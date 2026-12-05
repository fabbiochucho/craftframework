import type { Config } from '@netlify/functions'
import { logger, monitored } from '../lib/logger.js'
import { sweepEngagements } from '../lib/engagement-access.js'
import { runLifecycleMaintenance, sendDueReminders } from '../lib/validation-lifecycle.js'
import { sendEvidenceRequestReminders } from '../lib/evidence-requests.js'
import { notifyRuleChanges } from '../lib/rule-changes.js'

// ============================================================================
// Validator system PR 5 — daily reminders (spec: "Emails to organisation and validator 30 and 7 days
// before each point and before expiry"). Mirrors compliance-alerts.mts: with no RESEND_API_KEY it logs
// instead of sending, and a reminder is recorded only once the provider accepted it, so it is retried
// the next day and never sent twice. Also runs the engagement expiry sweep.
// ============================================================================

const handleRequest = async () => {
  await sweepEngagements()
  // Checkpoints and the status history first (so the reminders see the right points), then the emails.
  const maintenance = await runLifecycleMaintenance()
  const result = await sendDueReminders()
  // Overdue evidence requests (engagement evidence requests): reminders to the organisation.
  const evidence = await sendEvidenceRequestReminders()
  // Rule changes: each accredited validator is told once, and must then confirm (netlify/lib/rule-changes.ts).
  const rules = await notifyRuleChanges()
  if (rules.told) logger.info('validation-reminders', `rule changes: told ${rules.told}`)
  logger.info('validation-reminders', `evidence requests: checked ${evidence.checked}, reminded ${evidence.sent}, failed ${evidence.failed}`)
  logger.info('validation-reminders', `checked ${result.checked}, sent ${result.sent}, failed ${result.failed}, not configured ${result.notConfigured}; checkpoints synced ${maintenance.checkpoints}, status moves ${maintenance.statusMoves}, debrief notices ${maintenance.debriefNotices}`)
  return new Response(JSON.stringify({ ...result, ...maintenance }), { status: result.failed ? 502 : 200, headers: { 'content-type': 'application/json' } })
}

export const config: Config = { schedule: '@daily' }

export default monitored(handleRequest)
