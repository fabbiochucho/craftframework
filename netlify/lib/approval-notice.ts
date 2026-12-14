// One email for every "a second person must approve this" rule: tells the people who can approve that something
// is waiting, and never the person who submitted it (they are the one the rule stops).
import { sendReminderEmail } from './reminder-email.js'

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

/**
 * Send the notice to each approver separately, so they do not see each other's addresses. A mail failure never
 * fails the action that caused it. `key` names the thing waiting: the same key on the same day sends once, so a
 * queue that fills up through the day (documents, evidence) produces one note per person, not one per item.
 * `inbox: false` for those queues, so the in-app inbox is not filled either.
 */
export async function tellApprovers(to: string[], what: string, by: string, link: string, key: string, inbox = true): Promise<void> {
  const notice = approvalNotice(what, by, link)
  const day = new Date().toISOString().slice(0, 10)
  for (const recipient of to) {
    try {
      await sendReminderEmail({ to: recipient, ...notice }, `approval/${key}/${recipient}/${day}`, 'approval_notice', inbox)
    } catch {
      /* best effort */
    }
  }
}
