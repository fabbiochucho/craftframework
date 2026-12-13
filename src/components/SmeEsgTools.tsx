// Tools shown with the Small Business ESG Starter: a monthly indicator sheet with a status for each line, and two
// printable summaries built from the organisation's own answers and figures (one page for a bank or buyer, and a
// yearly summary). Everything printed is self-reported and says so.
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Button, Card, CardContent, CardHeader, CardTitle } from './ui'
import { useWorkspace } from '../lib/context'
import { useLegacyAssessment } from '../lib/legacy-assessment'
import { LegacySaveStatus } from '../lib/legacy-state'
import { SME_KPIS, SME_KPIS_KEY, STATUS_LABEL, kpiStatus, yearRows, type KpiStatus, type SmeKpiState } from '../lib/smeKpis'

const TONE: Record<KpiStatus, string> = {
  'on-track': 'border-emerald-300 bg-emerald-50 text-emerald-900',
  watch: 'border-amber-300 bg-amber-50 text-amber-900',
  act: 'border-rose-300 bg-rose-50 text-rose-900',
}
const Status = ({ s }: { s: KpiStatus | null }) => s
  ? <span className={`inline-block rounded-full border px-2 py-0.5 text-xs font-semibold ${TONE[s]}`}>{STATUS_LABEL[s]}</span>
  : <span className="text-xs text-slate-500">No figure yet</span>

export interface SmeSummaryData {
  org: string
  band: string | null
  composite: number | null
  answered: number
  total: number
  dimensions: { name: string; score: number | null }[]
  strengths: string[]
  priorities: { topic: string; action: string }[]
}

const thisMonth = () => new Date().toISOString().slice(0, 7)

export function SmeEsgTools({ summary }: { summary: SmeSummaryData }) {
  const { readOnly } = useWorkspace()
  const [saved, setSaved, saveStatus] = useLegacyAssessment<SmeKpiState>(SME_KPIS_KEY, {})
  const state: SmeKpiState = saved && typeof saved === 'object' ? saved : {}
  const [month, setMonth] = useState(thisMonth)
  const [sheet, setSheet] = useState<'bank' | 'annual' | null>(null)
  const set = (id: string, field: 'target' | 'actual', raw: string) => {
    if (readOnly) return
    const value = raw === '' ? undefined : Number(raw)
    setSaved({ ...state, [month]: { ...state[month], [id]: { ...state[month]?.[id], [field]: value } } })
  }
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Monthly indicator sheet</CardTitle>
          <p className="text-sm text-slate-500">
            Ten figures you can read off bills, logs and payroll. Enter a target and the month's figure; each line shows whether it is on track,
            needs watching (within ten per cent of the target) or needs action. Injuries, breaches and misconduct need action as soon as one occurs.
          </p>
          <LegacySaveStatus status={saveStatus} />
        </CardHeader>
        <CardContent className="space-y-3">
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            Month
            <input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1 text-sm" />
          </label>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th scope="col" className="py-1.5 pr-3">Indicator</th><th scope="col" className="pr-3">Unit</th>
                  <th scope="col" className="pr-3">Target</th><th scope="col" className="pr-3">This month</th><th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {SME_KPIS.map(k => {
                  const e = state[month]?.[k.id]
                  return (
                    <tr key={k.id} className="border-b border-slate-100">
                      <th scope="row" className="py-1.5 pr-3 font-medium text-slate-800">{k.name}<span className="block text-xs font-normal text-slate-500">{k.pillar} · from {k.source.toLowerCase()}</span></th>
                      <td className="pr-3 text-slate-600">{k.unit}</td>
                      <td className="pr-3">
                        {k.direction === 'zero' ? <span className="text-slate-600">0</span> : (
                          <input type="number" min={0} step="any" aria-label={`Target for ${k.name}`} disabled={readOnly} value={e?.target ?? ''}
                            onChange={ev => set(k.id, 'target', ev.target.value)} className="w-24 rounded-lg border border-slate-300 px-2 py-1 tabular-nums disabled:bg-slate-50" />
                        )}
                      </td>
                      <td className="pr-3">
                        <input type="number" min={0} step="any" aria-label={`This month's figure for ${k.name}`} disabled={readOnly} value={e?.actual ?? ''}
                          onChange={ev => set(k.id, 'actual', ev.target.value)} className="w-24 rounded-lg border border-slate-300 px-2 py-1 tabular-nums disabled:bg-slate-50" />
                      </td>
                      <td><Status s={kpiStatus(k, e)} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Summaries to share</CardTitle>
          <p className="text-sm text-slate-500">Built from your own answers and figures. Each one says it is self-reported and not verified, so check the numbers before you send it.</p>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => setSheet('bank')}>One-page summary for a bank or buyer</Button>
          <Button variant="outline" onClick={() => setSheet('annual')}>Yearly ESG summary</Button>
        </CardContent>
      </Card>

      {sheet && createPortal(<SummarySheet kind={sheet} summary={summary} state={state} year={Number(month.slice(0, 4))} onClose={() => setSheet(null)} />, document.body)}
    </>
  )
}

function SummarySheet({ kind, summary: s, state, year, onClose }: { kind: 'bank' | 'annual'; summary: SmeSummaryData; state: SmeKpiState; year: number; onClose: () => void }) {
  const rows = yearRows(state, year)
  const entered = rows.filter(r => r.value != null)
  const fmt = (n: number | null) => (n == null ? 'Not entered' : n.toLocaleString('en'))
  return (
    <div className="factsheet-print fixed inset-0 z-50 overflow-y-auto bg-white p-6 text-sm text-slate-800" role="dialog" aria-modal="true" aria-label={kind === 'bank' ? 'One-page ESG summary' : 'Yearly ESG summary'}>
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">{kind === 'bank' ? 'ESG management statement' : `ESG summary ${year}`}</h1>
            <p className="text-slate-600">{s.org}</p>
          </div>
          <div className="flex gap-2 print:hidden">
            <Button size="sm" variant="outline" onClick={() => window.print()}>Print / Save as PDF</Button>
            <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
          </div>
        </div>

        <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          Self-reported by the business using CRAFT's Small Business ESG Starter Index. Not verified, audited or certified by CRAFT or anyone else.
          {s.answered < s.total ? ` ${s.answered} of ${s.total} indicators answered.` : ''}
        </p>

        <section>
          <h2 className="font-semibold text-slate-900">Where we stand</h2>
          {s.composite == null ? <p className="text-slate-600">The self-assessment has not been started.</p> : (
            <>
              <p>Overall: <strong>{s.composite.toFixed(1)} of 5</strong>{s.band ? `, ${s.band}` : ''}.</p>
              <table className="mt-2 w-full text-left">
                <tbody>
                  {s.dimensions.map(d => <tr key={d.name} className="border-b border-slate-100"><th scope="row" className="py-1 pr-3 font-medium">{d.name}</th><td className="tabular-nums">{d.score == null ? 'Not answered' : `${d.score.toFixed(1)} of 5`}</td></tr>)}
                </tbody>
              </table>
            </>
          )}
        </section>

        {s.strengths.length > 0 && (
          <section>
            <h2 className="font-semibold text-slate-900">What is in place</h2>
            <ul className="ml-5 list-disc">{s.strengths.slice(0, kind === 'bank' ? 5 : 8).map(x => <li key={x}>{x}</li>)}</ul>
          </section>
        )}

        <section>
          <h2 className="font-semibold text-slate-900">{kind === 'bank' ? 'Priorities for the next 12 months' : 'What we will improve next'}</h2>
          {s.priorities.length === 0 ? <p className="text-slate-600">No gaps below level 3 among the indicators answered.</p> : (
            <ol className="ml-5 list-decimal space-y-1">{s.priorities.slice(0, kind === 'bank' ? 3 : 5).map(p => <li key={p.topic}><strong>{p.topic}:</strong> {p.action}</li>)}</ol>
          )}
        </section>

        <section>
          <h2 className="font-semibold text-slate-900">Figures for {year}</h2>
          {entered.length === 0 ? <p className="text-slate-600">No monthly figures have been entered for {year}.</p> : (
            <table className="mt-1 w-full text-left">
              <thead><tr className="border-b border-slate-200 text-xs font-semibold text-slate-500"><th scope="col" className="py-1 pr-3">Indicator</th><th scope="col" className="pr-3">Target</th><th scope="col" className="pr-3">Result</th><th scope="col" className="pr-3">Months</th><th scope="col">Status</th></tr></thead>
              <tbody>
                {entered.map(r => (
                  <tr key={r.kpi.id} className="border-b border-slate-100">
                    <th scope="row" className="py-1 pr-3 font-medium">{r.kpi.name} ({r.kpi.unit})</th>
                    <td className="pr-3 tabular-nums">{r.kpi.direction === 'zero' ? '0' : fmt(r.target)}</td>
                    <td className="pr-3 tabular-nums">{fmt(r.value)}</td>
                    <td className="pr-3 tabular-nums">{r.months}</td>
                    <td>{r.status ? STATUS_LABEL[r.status] : 'No target set'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mt-1 text-xs text-slate-500">Quantities and counts are totals for the months entered. Percentages are the latest month entered.</p>
        </section>

        {kind === 'annual' && (
          <section>
            <h2 className="font-semibold text-slate-900">Challenges and what we learned</h2>
            <p className="text-slate-600">Write two or three honest sentences here before sharing: what was harder than expected, why, and what you changed.</p>
            <div className="mt-2 h-24 rounded-lg border border-dashed border-slate-300" />
          </section>
        )}

        <section className="grid gap-4 sm:grid-cols-2">
          <div><p className="font-semibold text-slate-900">Signed</p><div className="mt-8 border-t border-slate-400 pt-1 text-xs text-slate-600">Name and title</div></div>
          <div><p className="font-semibold text-slate-900">Date</p><div className="mt-8 border-t border-slate-400 pt-1 text-xs text-slate-600">Contact</div></div>
        </section>
      </div>
    </div>
  )
}
