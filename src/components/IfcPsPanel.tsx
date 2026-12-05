import { Download, ShieldCheck } from 'lucide-react'
import { Badge, Card, CardContent, CardHeader, CardTitle, Input, ProgressBar, Select } from './ui'
import { useWorkspace } from '../lib/context'
import { useLegacyAssessment } from '../lib/legacy-assessment'
import { LegacySaveStatus } from '../lib/legacy-state'
import {
  IFC_PS_KEY, IFC_PS_SOURCE, IFC_STANDARDS, STATUS_LABEL, actionPlanCsv, applies, emptyIfc, ifcResult, itemId,
  type IfcAnswer, type IfcAssessment, type IfcStatus, type PsId,
} from '../lib/ifcPs'

const STATUSES = (['no', 'partial', 'yes'] as IfcStatus[]).map((s) => ({ value: s, label: STATUS_LABEL[s] }))

// IFC Performance Standards readiness: per standard, whether it applies, each requirement's status and the evidence
// seen; a score per standard and overall; and the gaps as an action plan to download. Saved per organisation.
export function IfcPsPanel() {
  const { readOnly } = useWorkspace()
  const [saved, setSaved, status] = useLegacyAssessment<IfcAssessment>(IFC_PS_KEY, emptyIfc)
  const a: IfcAssessment = { ...emptyIfc(), ...(saved && typeof saved === 'object' ? saved : {}) }
  const r = ifcResult(a)
  const setApplies = (ps: PsId, v: boolean) => setSaved({ ...a, applies: { ...a.applies, [ps]: v } })
  const setAnswer = (id: string, patch: Partial<IfcAnswer>) => setSaved({ ...a, answers: { ...a.answers, [id]: { ...(a.answers[id] ?? { status: 'no', evidence: '' }), ...patch } } })

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-600" /> IFC Performance Standards readiness</CardTitle>
          <p className="text-sm text-slate-600">
            Check how ready you are for the eight IFC Performance Standards on Environmental and Social Sustainability (2012), which
            IFC and many development finance institutions and banks apply to what they finance. Standards 1 and 2 apply to everyone;
            say whether each of the others applies to you. The requirement lines are CRAFT's short summaries, not IFC's text:
            read <a className="underline" href={IFC_PS_SOURCE} target="_blank" rel="noreferrer">the standards themselves</a> before
            relying on them. This is a readiness check, not an IFC appraisal, and IFC has not reviewed or endorsed it.
          </p>
          <LegacySaveStatus status={status} />
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-3xl font-bold text-emerald-900">{r.score}%</p>
            <Badge className="bg-emerald-100 text-emerald-800">{r.band}</Badge>
            <p className="text-slate-600">{r.answered} of {r.total} requirements answered{r.undecided.length ? ` · ${r.undecided.length} standard${r.undecided.length === 1 ? '' : 's'} not yet marked as applying or not` : ''}</p>
          </div>
          <ProgressBar value={r.score} />
          <p className="text-xs text-slate-600">Each standard that applies counts equally. A requirement marked "In place" with no evidence noted counts as partly in place, and an unanswered one as not in place.</p>
          {r.gaps.length > 0 && (
            <a className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline" download="ifc-performance-standards-action-plan.csv"
              href={`data:text/csv;charset=utf-8,${encodeURIComponent(actionPlanCsv(a))}`}>
              <Download className="h-3.5 w-3.5" /> Download the {r.gaps.length} gap{r.gaps.length === 1 ? '' : 's'} as an action plan (CSV)
            </a>
          )}
        </CardContent>
      </Card>

      {IFC_STANDARDS.map((s) => {
        const res = r.standards.find((x) => x.id === s.id)!
        const on = applies(a, s)
        return (
          <Card key={s.id}>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm text-slate-500">{s.id}</span> {s.name}
                {on && <span className={`rounded px-1.5 text-xs font-semibold ${res.answered === res.total ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{res.answered} of {res.total} answered · {res.score}%</span>}
              </CardTitle>
              {s.trigger && (
                <fieldset disabled={readOnly} className="text-sm">
                  <legend className="text-slate-700">{s.trigger}</legend>
                  <div className="mt-1 flex gap-4">
                    {([['Yes, it applies', true], ['No, it does not apply', false]] as const).map(([label, v]) => (
                      <label key={label} className="flex items-center gap-2"><input type="radio" className="h-4 w-4 accent-emerald-600" name={`applies-${s.id}`} checked={a.applies[s.id] === v} onChange={() => setApplies(s.id, v)} />{label}</label>
                    ))}
                  </div>
                </fieldset>
              )}
            </CardHeader>
            {on && (
              <CardContent>
                <fieldset disabled={readOnly}>
                  <ul className="space-y-3 text-sm">
                    {s.items.map((text, i) => {
                      const id = itemId(s.id, i)
                      const ans = a.answers[id]
                      return (
                        <li key={id} className="rounded border border-slate-200 p-3">
                          <p className="text-slate-800"><span className="font-mono text-xs text-slate-500">{id}</span> {text}</p>
                          <div className="mt-2 grid gap-2 sm:grid-cols-[14rem_1fr]">
                            <Select label="Status" value={ans?.status ?? ''} placeholder="Not answered" onChange={(v) => setAnswer(id, { status: v as IfcStatus })} options={STATUSES} />
                            <Input label="Evidence seen (document, date, where it is kept)" value={ans?.evidence ?? ''} onChange={(e) => setAnswer(id, { evidence: e.target.value })} />
                          </div>
                          {ans?.status === 'yes' && !ans.evidence.trim() && <p className="mt-1 text-xs text-amber-800">Counts as partly in place until the evidence is noted.</p>}
                        </li>
                      )
                    })}
                  </ul>
                </fieldset>
              </CardContent>
            )}
          </Card>
        )
      })}
    </div>
  )
}
