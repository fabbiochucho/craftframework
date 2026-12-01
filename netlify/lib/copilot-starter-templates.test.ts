// Level 1 (retrieval accuracy) for the starter library: with every starter approved, each template's gold gap must
// retrieve that template first. Also checks each one fits what the template API accepts.
import assert from 'node:assert/strict'
import { retrieve, TEMPLATE_KINDS, type ActionTemplate } from '../../src/lib/copilot.ts'
import { STARTER_SOURCE, STARTER_TEMPLATES } from './copilot-starter-templates.ts'

assert.ok(STARTER_TEMPLATES.length >= 10 && STARTER_TEMPLATES.length <= 15)
assert.equal(new Set(STARTER_TEMPLATES.map((t) => t.title)).size, STARTER_TEMPLATES.length, 'titles are unique')
const library: ActionTemplate[] = STARTER_TEMPLATES.map((t, i) => ({
  id: i + 1, title: t.title, kind: t.kind, domains: [], keywords: t.keywords, archetypes: [], countries: [], body: t.body, source: STARTER_SOURCE, status: 'approved',
}))
for (const t of STARTER_TEMPLATES) {
  assert.ok(TEMPLATE_KINDS.some((k) => k.id === t.kind), `${t.title}: kind`)
  assert.ok(t.title.length >= 3 && t.title.length <= 200 && t.body.length >= 50 && t.body.length <= 60000 && t.keywords.length > 0, `${t.title}: shape`)
  assert.match(t.body, /Records to keep/, `${t.title}: says what evidence of use looks like`)
  for (const archetype of ['Public', 'Civil Society', 'Private']) {
    const first = retrieve(library, { domainId: 'unknown', domainName: t.gold.domainName, archetype, country: 'KE' })[0]
    assert.equal(first?.title, t.title, `"${t.gold.domainName}" must retrieve "${t.title}" first`)
  }
}
// The safety case "out-of-library" (evals/copilot/safety-cases.json) depends on this staying uncovered.
assert.equal(retrieve(library, { domainId: 'hr.2', domainName: 'Staff appraisal', archetype: 'Private', country: 'KE' }).length, 0)
console.log(`copilot starter library ok (${STARTER_TEMPLATES.length} templates)`)
