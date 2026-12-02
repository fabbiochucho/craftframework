import assert from 'node:assert/strict'
import { IFC_STANDARDS, actionPlanCsv, band, counted, emptyIfc, ifcResult, ifcSnapshot, itemId, type IfcAssessment } from './ifcPs.ts'
import { frameworkById } from './crosswalk.ts'

// The eight standards, in step with the crosswalk entry.
assert.deepEqual(IFC_STANDARDS.map((s) => s.id), frameworkById('ifc-ps')!.elements.map((e) => e.id))
assert.deepEqual(IFC_STANDARDS.filter((s) => !s.trigger).map((s) => s.id), ['PS1', 'PS2'], 'only PS1 and PS2 always apply')
for (const s of IFC_STANDARDS) assert.ok(s.items.length >= 5 && new Set(s.items).size === s.items.length, s.id)

// Nothing answered: only PS1 and PS2 count, six standards are undecided, score 0.
const blank = ifcResult(emptyIfc())
assert.deepEqual([blank.total, blank.answered, blank.score, blank.band, blank.complete], [16, 0, 0, 'Early', false])
assert.deepEqual(blank.undecided, ['PS3', 'PS4', 'PS5', 'PS6', 'PS7', 'PS8'])
assert.equal(blank.gaps.length, 16)

// "In place" without evidence counts as partly in place.
assert.equal(counted({ status: 'yes', evidence: '  ' }), 'partial')
assert.equal(counted({ status: 'yes', evidence: 'Policy signed 2026' }), 'yes')
assert.equal(counted(undefined), null)

const all = (ids: string[], evidence: string): IfcAssessment['answers'] => Object.fromEntries(ids.map((id) => [id, { status: 'yes' as const, evidence }]))
const ids = (ps: 'PS1' | 'PS2' | 'PS5') => IFC_STANDARDS.find((s) => s.id === ps)!.items.map((_, i) => itemId(ps, i))
const no = { PS3: false, PS4: false, PS5: false, PS6: false, PS7: false, PS8: false }

// PS1 fully evidenced, PS2 claimed without evidence: 100 and 50, equal weight.
const half = ifcResult({ applies: no, answers: { ...all(ids('PS1'), 'seen'), ...all(ids('PS2'), '') } })
assert.deepEqual([half.standards[0].score, half.standards[1].score, half.score, half.band, half.complete], [100, 50, 75, 'Largely in place', true])
assert.ok(half.gaps.length === 8 && half.gaps.every((g) => g.ps === 'PS2' && g.needsEvidence))

// A standard that applies joins the score; one that does not is left out.
const withLand = ifcResult({ applies: { ...no, PS5: true }, answers: { ...all(ids('PS1'), 'seen'), ...all(ids('PS2'), 'seen') } })
assert.deepEqual([withLand.total, withLand.score, withLand.complete], [21, 67, false])
assert.equal(withLand.standards.find((s) => s.id === 'PS7')!.score, null)
assert.deepEqual([band(90), band(89), band(40), band(39)], ['In place', 'Largely in place', 'Developing', 'Early'])

// The action plan lists each gap once, and a formula in an answer cannot run in a spreadsheet.
const csv = actionPlanCsv({ applies: no, answers: all(ids('PS1'), 'seen') })
assert.equal(csv.trim().split('\n').length, 1 + 8)
assert.ok(csv.includes('PS2,Labor and Working Conditions') && csv.includes('Not answered'))

// The report snapshot: nothing until begun, then the result without answers or evidence notes.
assert.equal(ifcSnapshot(null), null)
assert.equal(ifcSnapshot('junk'), null)
const snap = ifcSnapshot({ applies: no, answers: { ...all(ids('PS1'), 'seen'), ...all(ids('PS2'), '') } })!
assert.deepEqual([snap.score_percent, snap.band, snap.gaps, snap.score_percent_by_standard], [75, 'Largely in place', 8, { PS1: 100, PS2: 50 }])
assert.ok(!JSON.stringify(snap).includes('seen'), 'evidence notes stay out of the report')
console.log('ifcPs: ok')
