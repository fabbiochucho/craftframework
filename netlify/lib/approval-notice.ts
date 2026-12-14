// One email for every "a second person must approve this" rule: tells the people who can approve that something
// is waiting, and never the person who submitted it (they are the one the rule stops).
import { recordInbox, sendReminderEmail } from './reminder-email.js'

/** Recipients, lower-cased and de-duplicated, without the people who cannot approve (the submitter, the author). */
export function approversFrom(candidates: Array<string | null | undefined>, ...cannotApprove: Array<string | null | undefined>): string[] {
  const out = new Set(cannotApprove.map((e) => (e ?? '').trim().toLowerCase()))
  return [...new Set(candidates.map((e) => (e ?? '').trim().toLowerCase()).filter((e) => /@/.test(e) && !out.has(e)))]
}

export function approvalNotice(what: string, by: string, link: string): { subject: string; text: string } {
  return {
    subject: `CRAFT: ${what} is waiting for your review`,
    text: [
      'Hello,',
      '',
      `${what} was submitted by ${by} and is waiting for review.`,
      '',
      'Why it needs you: the person who submitted it cannot approve it themselves, so it waits for someone else who is allowed to review it. You are one of those people.',
      '',
      `Open it here (sign in first if asked): ${link}`,
      '',
      'Review it only if you have looked at it yourself. Your decision is recorded under your name. If a colleague has already dealt with it, you can ignore this note.',
      '',
      'CRAFT, DiBadili Institute',
    ].join('\n'),
  }
}

export const NOTICE_EVERY_DAYS = 7

/**
 * Send the notice to each approver separately, so they do not see each other's addresses. A mail failure never
 * fails the action that caused it. `key` names the thing waiting: a person is told about the same key at most once
 * every seven days, so a queue that fills up through the week (documents, evidence) produces one note per person,
 * not one per item. The in-app inbox copy is the record of the last note (the email provider only remembers a
 * repeat for a day), so each note also appears there.
 */
export async function tellApprovers(to: string[], what: string, by: string, link: string, key: string): Promise<void> {
  if (!to.length) return
  const notice = approvalNotice(what, by, link)
  const kind = `approval:${key}`
  try {
    const [{ db }, { inboxMessages }, { and, eq, gte, inArray }] = await Promise.all([import('../../db/index.js'), import('../../db/schema.js'), import('drizzle-orm')])
    const since = new Date(Date.now() - NOTICE_EVERY_DAYS * 86_400_000)
    const told = new Set((await db.select({ recipient: inboxMessages.recipient }).from(inboxMessages)
      .where(and(eq(inboxMessages.kind, kind), inArray(inboxMessages.recipient, to), gte(inboxMessages.createdAt, since)))).map((r) => r.recipient))
    for (const recipient of to.filter((r) => !told.has(r))) {
      await recordInbox(recipient, notice.subject, notice.text, kind)
      await sendReminderEmail({ to: recipient, ...notice }, undefined, 'approval_notice', false)
    }
  } catch {
    /* best effort */
  }
}
