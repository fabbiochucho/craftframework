// Self-check: run directly with `node src/lib/ruleChanges.test.ts`.
import assert from 'node:assert/strict'
import { RULE_CHANGES, publicChange, wrongAnswers } from './ruleChanges.ts'

for (const c of RULE_CHANGES) {
  assert.match(c.date, /^\d{4}-\d{2}-\d{2}$/)
  assert.ok(c.summary.length && c.quiz.length, c.id)
  for (const q of c.quiz) assert.ok(q.answer >= 0 && q.answer < q.options.length, q.question)
  const right = c.quiz.map((q) => q.answer)
  assert.deepEqual(wrongAnswers(c, right), [])
  assert.deepEqual(wrongAnswers(c, right.map((a, i) => (i === 1 ? a + 1 : a))), [1])
  assert.equal(wrongAnswers(c, null).length, c.quiz.length)
  assert.ok(!JSON.stringify(publicChange(c)).includes('"answer"'), 'answers are never sent')
}
assert.equal(new Set(RULE_CHANGES.map((c) => c.id)).size, RULE_CHANGES.length)
console.log('ruleChanges: ok')
