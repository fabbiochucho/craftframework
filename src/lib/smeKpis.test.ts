// Self-check: `node src/lib/smeKpis.test.ts`
import assert from 'node:assert/strict'
import { SME_KPIS, kpiStatus, yearRows } from './smeKpis.ts'

const k = (id: string) => SME_KPIS.find((x) => x.id === id)!
assert.equal(SME_KPIS.length, 10)
// Lower is better: at target is on track, within ten per cent is watch, beyond is act.
assert.deepEqual([2000, 2100, 2200, 2201].map((actual) => kpiStatus(k('electricity'), { target: 2000, actual })), ['on-track', 'watch', 'watch', 'act'])
// Higher is better.
assert.deepEqual([100, 95, 90, 89].map((actual) => kpiStatus(k('trained'), { target: 100, actual })), ['on-track', 'watch', 'watch', 'act'])
// Zero indicators need no target, and one occurrence is enough.
assert.deepEqual([kpiStatus(k('injuries'), { actual: 0 }), kpiStatus(k('injuries'), { actual: 1 }), kpiStatus(k('injuries'), {})], ['on-track', 'act', null])
// No status without a figure, or without a target where one is needed.
assert.deepEqual([kpiStatus(k('water'), { target: 10 }), kpiStatus(k('water'), { actual: 10 })], [null, null])

const state = {
  '2026-01': { electricity: { target: 2000, actual: 1900 }, injuries: { actual: 0 }, trained: { target: 100, actual: 40 } },
  '2026-02': { electricity: { target: 2000, actual: 2300 }, injuries: { actual: 1 }, trained: { target: 100, actual: 95 } },
  '2025-12': { electricity: { target: 2000, actual: 9999 } },
}
const rows = Object.fromEntries(yearRows(state, 2026).map((r) => [r.kpi.id, r]))
assert.deepEqual([rows.electricity.value, rows.electricity.target, rows.electricity.status, rows.electricity.months], [4200, 4000, 'watch', 2], 'quantities add up across the year; other years are left out')
assert.deepEqual([rows.injuries.value, rows.injuries.status], [1, 'act'], 'one injury in the year is not hidden by a clear month')
assert.deepEqual([rows.trained.value, rows.trained.status], [95, 'watch'], 'percentages use the latest month')
assert.deepEqual([rows.water.value, rows.water.status, rows.water.months], [null, null, 0])
console.log('smeKpis: ok')
