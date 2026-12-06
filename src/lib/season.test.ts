// Self-check: run directly with `node src/lib/season.test.ts`. Fails loudly if a celebration day gets the wrong greeting.
import assert from 'node:assert/strict'
import { easter, localDay, season } from './season.ts'

const g = (day: string, c = 'NG') => season(day, c, 'Nigeria')?.greeting ?? null

assert.deepEqual([easter(2026), easter(2027), easter(2038)], ['2026-04-05', '2027-03-28', '2038-04-25'])
assert.deepEqual([g('2026-12-25'), g('2026-12-26'), g('2026-12-31'), g('2027-01-01')], ['Merry Christmas', 'Happy Boxing Day', "Happy New Year's Eve", 'Happy New Year'])
assert.deepEqual([g('2026-12-17'), g('2026-12-18'), g('2026-12-28'), g('2027-01-02')], [null, 'Christmas is coming', "Season's greetings", null])
assert.equal(season('2026-12-24', 'NG')!.line, 'Tomorrow is Christmas Day.')
assert.deepEqual([g('2027-03-26'), g('2027-03-28'), g('2027-03-29')], [null, 'Happy Easter', 'Happy Easter Monday']) // Good Friday is quiet
assert.deepEqual([g('2027-10-01'), g('2027-06-12'), g('2027-05-01'), g('2027-05-25'), g('2027-07-15')], ['Happy Independence Day', 'Happy Democracy Day', "Happy Workers' Day", 'Happy Africa Day', null])
assert.equal(season('2027-10-01', 'NG', 'Nigeria')!.line, 'Celebrating with everyone in Nigeria.')

// Each country gets its own days and nobody else's.
assert.deepEqual([g('2027-06-01', 'KE'), g('2027-06-01', 'NG'), g('2027-03-06', 'GH'), g('2027-04-27', 'ZA'), g('2027-07-04', 'US'), g('2027-07-04', 'RW')],
  ['Happy Madaraka Day', null, 'Happy Independence Day', 'Happy Freedom Day', 'Happy Independence Day', 'Happy Liberation Day'])
// A country's own day wins over the Christmas run-up that covers it.
assert.deepEqual([g('2026-12-12', 'KE'), g('2026-12-24', 'LY'), g('2026-12-18', 'NE')], ['Happy Jamhuri Day', 'Happy Independence Day', 'Happy Republic Day'])

// Where Christmas is not a public holiday there is no Christmas or Easter, but New Year and Eid still show.
assert.deepEqual([g('2026-12-25', 'MA'), g('2027-03-28', 'MA'), g('2027-01-01', 'MA'), g('2027-03-10', 'MA'), g('2027-03-11', 'MA'), g('2027-03-12', 'MA')],
  [null, null, 'Happy New Year', 'Eid Mubarak', 'Eid Mubarak', null])
// Ethiopia keeps Christmas on 7 January.
assert.deepEqual([g('2026-12-25', 'ET'), g('2027-01-07', 'ET'), g('2027-01-07', 'NG')], [null, 'Merry Christmas', null])
// Eid only where it is a public holiday.
assert.deepEqual([g('2027-05-17', 'NG'), g('2027-05-17', 'ZA'), g('2027-05-17', 'US')], ['Eid Mubarak', null, null])
// Outside Africa: no Africa Day or 1 May.
assert.deepEqual([g('2027-05-25', 'UK'), g('2027-05-01', 'US'), g('2026-12-25', 'UK')], [null, null, 'Merry Christmas'])
// No country chosen yet: the days everyone shares still show.
assert.deepEqual([g('2026-12-25', ''), g('2027-03-28', ''), g('2027-10-01', ''), g('2027-05-25', '')], ['Merry Christmas', 'Happy Easter', null, null])

// United Nations days: named, never "Happy"; a country's own day on the same date comes first; days of reflection stay still.
assert.deepEqual([g('2026-12-09'), g('2026-12-09', 'TZ'), g('2027-10-24', 'NG'), g('2027-10-24', 'ZM'), g('2027-08-09', 'ZA')],
  ['Today is International Anti-Corruption Day', 'Happy Independence Day', 'Today is United Nations Day', 'Happy Independence Day', "Happy National Women's Day"])
assert.deepEqual([season('2026-12-09', 'NG')!.badge, season('2027-03-08', 'KE')!.pieces.length > 0, season('2026-12-01', 'NG')!.pieces.length, season('2027-06-20', '')!.greeting],
  ['⚖️', true, 0, 'Today is World Refugee Day'])

for (const [d, c] of [['2026-12-25', 'NG'], ['2027-01-01', 'NG'], ['2027-03-28', 'NG'], ['2027-10-01', 'NG'], ['2027-03-10', 'NG'], ['2027-05-25', 'NG']]) {
  const s = season(d, c)!
  assert.ok(s.colours.length === 3 && s.badge && s.tone.includes('bg-'), d)
}
assert.equal(localDay(new Date(2027, 0, 5, 23, 59)), '2027-01-05')
console.log('season: ok')
