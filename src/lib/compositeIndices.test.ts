// Self-check: run directly with `node src/lib/compositeIndices.test.ts`.
import assert from 'node:assert/strict'
import { COMPOSITE_INDICES, DOMAINS, INDEX_DOMAINS, MOCK_QUESTIONS, computeCompositeIndices } from './data.ts'

const indexed = Object.values(INDEX_DOMAINS).flat()
assert.equal(new Set(indexed).size, indexed.length, 'no domain counts in two indices')
for (const d of indexed) assert.ok(DOMAINS.includes(d), `${d} is a real domain`)
for (const d of ['Mandate & Operating Context', 'Organisational Structure & Roles', 'Operations & Service Delivery', 'Data Governance & Information Management', 'Business Continuity & Resilience', 'Funding Modalities & Disbursement Readiness']) assert.ok(indexed.includes(d), `${d} counts in an index`)
for (const d of ['Strategy & Planning', 'Procurement & Supply Chain', 'Ethics & Anti-Fraud', 'Partnerships & Stakeholders']) assert.ok(indexed.includes(d), `${d} counts in an index`)
for (const name of Object.keys(INDEX_DOMAINS)) assert.ok(COMPOSITE_INDICES.includes(name), name)

// Scoring only a universal domain now moves its index (it moved nothing before).
const only = (domain: string) => Object.fromEntries(MOCK_QUESTIONS.filter((q) => q.domain === domain).map((q) => [q.id, 5]))
const value = (scores: Record<string, number>, name: string) => computeCompositeIndices(scores, { emergency: false, research: false, climate: false } as never).find((i) => i.name === name)!.value
assert.equal(value({}, 'Digital'), 0)
assert.equal(value(only('Data Governance & Information Management'), 'Digital'), 50)
assert.equal(value(only('Business Continuity & Resilience'), 'Risk Mgmt'), 25)
assert.equal(value(only('Procurement & Supply Chain'), 'Fiduciary'), 50)
console.log('compositeIndices: ok')
