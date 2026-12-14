// Report and workspace support emails (HTML, with optional attachments). SendGrid when it is configured, as before;
// otherwise Resend, which carries every other CRAFT email. So a site with only Resend set up still delivers these.

export type MailAttachment = { filename: string; type: string; content: string /* base64 */ }
export type ReportMail = { to: string[]; subject: string; html: string; attachments?: MailAttachment[] }

const sendgrid = () => {
  const key = process.env.SENDGRID_API_KEY, from = process.env.SENDGRID_FROM_EMAIL
  return key && from ? { key, from } : null
}
const resend = () => {
  const key = process.env.RESEND_API_KEY
  const from = process.env.COMPLIANCE_FROM_EMAIL || process.env.REMINDER_FROM_EMAIL || process.env.INVITE_FROM_EMAIL
  // Never Resend's development-only sender (same rule as reminder-email.ts).
  return key && from && !/@resend\.dev\b/i.test(from) ? { key, from } : null
}

export const reportMailProvider = (): 'sendgrid' | 'resend' | null => (sendgrid() ? 'sendgrid' : resend() ? 'resend' : null)

/** The provider request for an email: pure, so the two shapes can be checked without a network call. */
export function reportMailRequest(mail: ReportMail): { url: string; key: string; body: Record<string, unknown> } | null {
  const sg = sendgrid()
  if (sg) return {
    url: 'https://api.sendgrid.com/v3/mail/send', key: sg.key,
    body: {
      personalizations: [{ to: mail.to.map((email) => ({ email })) }],
      from: { email: sg.from }, subject: mail.subject,
      content: [{ type: 'text/html', value: mail.html }],
      ...(mail.attachments?.length ? { attachments: mail.attachments.map((a) => ({ ...a, disposition: 'attachment' })) } : {}),
    },
  }
  const rs = resend()
  if (rs) return {
    url: 'https://api.resend.com/emails', key: rs.key,
    body: {
      from: rs.from, to: mail.to, subject: mail.subject, html: mail.html,
      ...(mail.attachments?.length ? { attachments: mail.attachments.map((a) => ({ filename: a.filename, content: a.content, content_type: a.type })) } : {}),
    },
  }
  return null
}

/** Sends it. `status` is 0 when no provider is configured or nobody is addressed. Throws only on a network error or timeout. */
export async function sendReportMail(mail: ReportMail, timeoutMs = 15_000): Promise<{ ok: boolean; status: number }> {
  const request = mail.to.length ? reportMailRequest(mail) : null
  if (!request) return { ok: false, status: 0 }
  const res = await fetch(request.url, {
    method: 'POST', signal: AbortSignal.timeout(timeoutMs),
    headers: { Authorization: `Bearer ${request.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(request.body),
  })
  return { ok: res.ok, status: res.status }
}
