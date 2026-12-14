import assert from 'node:assert/strict'
import { reportMailProvider, reportMailRequest } from './report-mail.ts'

const KEYS = ['SENDGRID_API_KEY', 'SENDGRID_FROM_EMAIL', 'RESEND_API_KEY', 'COMPLIANCE_FROM_EMAIL', 'REMINDER_FROM_EMAIL', 'INVITE_FROM_EMAIL']
const env = (set: Record<string, string>) => { for (const k of KEYS) delete process.env[k]; Object.assign(process.env, set) }
const mail = { to: ['a@x.org', 'b@x.org'], subject: 'S', html: '<p>h</p>', attachments: [{ filename: 'r.pdf', type: 'application/pdf', content: 'QUJD' }] }

env({})
assert.equal(reportMailProvider(), null)
assert.equal(reportMailRequest(mail), null)

// Resend alone is enough, with any of the sender settings.
env({ RESEND_API_KEY: 'k', INVITE_FROM_EMAIL: 'CRAFT <no-reply@x.org>' })
assert.equal(reportMailProvider(), 'resend')
const rs = reportMailRequest(mail)!
assert.equal(rs.url, 'https://api.resend.com/emails')
assert.deepEqual(rs.body, { from: 'CRAFT <no-reply@x.org>', to: ['a@x.org', 'b@x.org'], subject: 'S', html: '<p>h</p>', attachments: [{ filename: 'r.pdf', content: 'QUJD', content_type: 'application/pdf' }] })
assert.ok(!('attachments' in reportMailRequest({ ...mail, attachments: [] })!.body))

// Resend's development sender is never used.
env({ RESEND_API_KEY: 'k', INVITE_FROM_EMAIL: 'onboarding@resend.dev' })
assert.equal(reportMailProvider(), null)

// SendGrid, when configured, is still used first and in its own shape.
env({ SENDGRID_API_KEY: 's', SENDGRID_FROM_EMAIL: 'r@x.org', RESEND_API_KEY: 'k', INVITE_FROM_EMAIL: 'n@x.org' })
assert.equal(reportMailProvider(), 'sendgrid')
const sg = reportMailRequest(mail)!
assert.equal(sg.url, 'https://api.sendgrid.com/v3/mail/send')
assert.deepEqual(sg.body.personalizations, [{ to: [{ email: 'a@x.org' }, { email: 'b@x.org' }] }])
assert.deepEqual(sg.body.attachments, [{ filename: 'r.pdf', type: 'application/pdf', content: 'QUJD', disposition: 'attachment' }])
env({})
console.log('report mail ok')
