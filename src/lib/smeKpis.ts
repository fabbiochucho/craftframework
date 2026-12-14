// Monthly indicator sheet for the Small Business ESG Starter: ten indicators a small business can read off bills,
// logs and payroll, each with a target, the month's figure and a status (on track, watch, act).
// Stored per tenant under `sme:kpis`. Self-check: `node src/lib/smeKpis.test.ts`.

export const SME_KPIS_KEY = 'sme:kpis'

/** lower = at or under target is good; higher = at or over target is good; zero = any occurrence needs action. */
export type KpiDirection = 'lower' | 'higher' | 'zero'
export interface SmeKpi { id: string; pillar: 'Environment' | 'People' | 'Running the business'; name: string; unit: string; source: string; direction: KpiDirection }

export const SME_KPIS: SmeKpi[] = [
  { id: 'electricity', pillar: 'Environment', name: 'Electricity used', unit: 'kWh', source: 'Electricity bill or meter', direction: 'lower' },
  { id: 'fuel', pillar: 'Environment', name: 'Generator and vehicle fuel', unit: 'litres', source: 'Fuel purchase records', direction: 'lower' },
  { id: 'water', pillar: 'Environment', name: 'Water used', unit: 'm³', source: 'Water bill or meter', direction: 'lower' },
  { id: 'waste', pillar: 'Environment', name: 'Waste generated', unit: 'kg', source: 'Waste disposal records', direction: 'lower' },
  { id: 'injuries', pillar: 'People', name: 'Lost-time injuries', unit: 'number', source: 'Incident log', direction: 'zero' },
  { id: 'trained', pillar: 'People', name: 'Staff given safety training this year', unit: '%', source: 'Training records', direction: 'higher' },
  { id: 'minimumWage', pillar: 'People', name: 'Workers paid at or above the legal minimum', unit: '%', source: 'Payroll records', direction: 'higher' },
  { id: 'grievances', pillar: 'People', name: 'Complaints resolved within 30 days', unit: '%', source: 'Complaints register', direction: 'higher' },
  { id: 'breaches', pillar: 'Running the business', name: 'Breaches of legal duties or permits', unit: 'number', source: 'Calendar of legal duties', direction: 'zero' },
  { id: 'ethics', pillar: 'Running the business', name: 'Ethics or misconduct incidents', unit: 'number', source: 'Incident register', direction: 'zero' },
]

export type KpiEntry = { target?: number; actual?: number }
/** month ("2026-12") → indicator id → entry. */
export type SmeKpiState = Record<string, Record<string, KpiEntry>>
export type KpiStatus = 'on-track' | 'watch' | 'act'
export const STATUS_LABEL: Record<KpiStatus, string> = { 'on-track': 'On track', watch: 'Watch', act: 'Act now' }

/** Within ten per cent of the target is "watch"; a "zero" indicator is "act" as soon as anything occurs. */
export function kpiStatus(k: SmeKpi, e?: KpiEntry): KpiStatus | null {
  if (e?.actual == null || Number.isNaN(e.actual)) return null
  if (k.direction === 'zero') return e.actual === 0 ? 'on-track' : 'act'
  if (e.target == null || Number.isNaN(e.target)) return null
  if (k.direction === 'lower') return e.actual <= e.target ? 'on-track' : e.actual <= e.target * 1.1 ? 'watch' : 'act'
  return e.actual >= e.target ? 'on-track' : e.actual >= e.target * 0.9 ? 'watch' : 'act'
}

export interface KpiYearRow { kpi: SmeKpi; months: number; value: number | null; target: number | null; status: KpiStatus | null }

/**
 * One row per indicator for a calendar year. Quantities and counts are added up across the months entered and compared
 * with the sum of their monthly targets; percentages use the latest month entered.
 */
export function yearRows(state: SmeKpiState, year: number): KpiYearRow[] {
  const months = Object.keys(state).filter((m) => m.startsWith(`${year}-`)).sort()
  return SME_KPIS.map((kpi) => {
    const entries = months.map((m) => state[m]?.[kpi.id]).filter((e): e is KpiEntry => e?.actual != null && !Number.isNaN(e.actual))
    if (!entries.length) return { kpi, months: 0, value: null, target: null, status: null }
    const sum = (xs: (number | undefined)[]) => xs.reduce<number>((a, b) => a + (b ?? 0), 0)
    const latest = entries[entries.length - 1]
    const value = kpi.direction === 'higher' ? latest.actual! : sum(entries.map((e) => e.actual))
    const haveTargets = entries.every((e) => e.target != null)
    const target = kpi.direction === 'zero' ? 0 : kpi.direction === 'higher' ? latest.target ?? null : haveTargets ? sum(entries.map((e) => e.target)) : null
    return { kpi, months: entries.length, value, target, status: kpiStatus(kpi, { actual: value, target: target ?? undefined }) }
  })
}
