import assert from 'node:assert/strict'
import { approvalNotice, approversFrom } from './approval-notice.ts'

// The submitter and the author never get the note, whatever the letter case; duplicates and blanks are dropped.
assert.deepEqual(approversFrom(['A@x.org', 'a@x.org', 'b@x.org', '', null, 'not-an-email', 'C@x.org'], 'B@X.org', undefined), ['a@x.org', 'c@x.org'])
assert.deepEqual(approversFrom(['a@x.org'], 'a@x.org'), [])
assert.deepEqual(approversFrom(['a@x.org', 'b@x.org'], 'a@x.org', 'b@x.org'), [])

const n = approvalNotice('A governance assessment', 'sam@x.org', 'https://c/app')
assert.equal(n.subject, 'CRAFT: A governance assessment is waiting for your review')
assert.ok(n.text.includes('submitted by sam@x.org') && n.text.includes('https://c/app'))
assert.ok(!n.text.includes('—'), 'no em dash')
console.log('approval notice ok')
