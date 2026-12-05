// CRAFT Capacity Assessment: run an assessment, see the dashboard, radar and growth levels, build the improvement
// plan, capture the SWOT debrief, and read the yearly, mid-term and five-year reports. Scoring rules live in
// src/lib/cca/engine.ts; the server stores only the responses.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from '@tanstack/react-router'
import { Line, LineChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Legend } from 'recharts'
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Tabs } from '../components/ui'
import { useAuthCtx, useWorkspace } from '../lib/context'
import { readDraft as vaultRead, removeDraft, writeDraft as vaultWrite } from '../lib/draftVault'
import { cn } from '../lib/utils'
import {
  availableReports, awardReadiness, cascade, ccaCsv, rollup, weakestDomains, COST_LINES, dashboard, effectiveNotAssessed, domainAnswered, level1Key, domainScore, improvementPlan, READINESS_LABEL, resolveVotes, swotSeed, resolveConsensus, planReview, previousAssessment, reassessmentsDue, unexplainedMisses,
  type CcaModule, type CostLines, type NotAssessed, type PlanEntry, type Responses, type Score, type Swot,
} from '../lib/cca/engine'
import { CCA_MODULES, isAwardModule, isGovernmentModule, placeLabel } from '../lib/cca/modules'
import { ScreeningCard } from '../components/ScreeningCard'
import { QuickScreenCard } from '../components/QuickScreenCard'
import { BenchmarkConsentCard } from '../components/BenchmarkConsentCard'
import { CopilotDraft } from '../components/CopilotDraft'
import { ASSESSMENT_SCRIPT, ORIENTATION_AGENDA } from '../lib/cca/facilitatorGuide'
import { DeskReviewPanel, deskRequirements, useDeskReview } from '../components/DeskReviewPanel'
import { documentsForDomain, STATUS_META } from '../lib/dataroom'

type Assessment = {
  id: string; orgId: string; module: string; year: number; awardRef: string; region: string; district: string; status: 'draft' | 'complete'; assessor: string; orgLead: string
  responses: Responses; notAssessed: NotAssessed; domainIds: string[] | null; planReviewNotes: Record<string, string>; votes: Record<string, number[]>; consensus: Record<string, { agreed: number; note: string }>; swot: Partial<Swot>; plan: PlanEntry[]; completedAt: string | null; updatedAt?: string
}

async function api<T>(path: string, init?: { method: string; body?: unknown }): Promise<T> {
  const res = await fetch(`/api/cca${path}`, init && { method: init.method, headers: { 'content-type': 'application/json' }, body: init.body === undefined ? undefined : JSON.stringify(init.body) })
  const body = await res.json().catch(() => ({})) as T & { error?: string }
  if (!res.ok) throw new Error(res.status === 401 ? SIGNED_OUT
    : body.error === 'mfa_required' ? 'Confirm your two-step sign-in, then try again.' : body.error ?? `Request failed (${res.status})`)
  return body
}
const SIGNED_OUT = 'Your sign-in has expired, so this was not saved to CRAFT. Your answers are kept on this computer: sign in again, open this assessment, and they will come back. Then click Save.'

// Answers not yet saved to CRAFT, kept on this device per assessment, so an expired sign-in or a dropped connection
// never loses them. Cleared once CRAFT has them. ponytail: one browser only; a second device starts from CRAFT's copy.
// `base` is the saved version (updatedAt) the draft was edited from: a draft is applied automatically only while CRAFT
// still holds that version; if anyone saved since, it is set aside under `superseded` until the user restores or discards it.
type Draft = { at: string; base?: string; responses: Responses; notAssessed: NotAssessed; votes: Record<string, number[]>; consensus: Record<string, { agreed: number; note: string }>; plan: PlanEntry[]; swot: Swot; reviewNotes: Record<string, string>; meta: { assessor: string; orgLead: string } }
// Drafts are encrypted at rest (draftVault): they survive sign-out but only the same person can read them.
const draftKey = (id: string) => `cca-draft-${id}`
const supersededKey = (id: string) => `cca-draft-superseded-${id}`
const writeDraft = (email: string, id: string, d: Draft) => { void vaultWrite(email, draftKey(id), d).catch(() => { /* storage full or blocked: CRAFT's copy still stands */ }) }
const dropDraft = (id: string) => { void removeDraft(draftKey(id)) }
async function loadDrafts(email: string, id: string, updatedAt: string): Promise<{ restored: Draft | null; superseded: Draft | null }> {
  const read = async (name: string) => { try { return await vaultRead<Draft>(email, name) } catch { return null } }
  const draft = await read(draftKey(id))
  const older = await read(supersededKey(id))
  if (!draft) return { restored: null, superseded: older }
  if (draft.base !== undefined && draft.base === updatedAt) return { restored: draft, superseded: older }
  await vaultWrite(email, supersededKey(id), draft).catch(() => {})
  await removeDraft(draftKey(id))
  return { restored: null, superseded: draft }
}

const LEVEL_STYLE: Record<string, string> = { Nascent: 'bg-rose-100 text-rose-800', Emerging: 'bg-amber-100 text-amber-800', Expanding: 'bg-sky-100 text-sky-800', Mature: 'bg-emerald-100 text-emerald-800', 'Not assessed': 'bg-slate-100 text-slate-600' }
/** What to leave out when scoring a stored assessment (skipped domains, and domains added after completion). */
const skips = (mod: CcaModule, a: Assessment) => effectiveNotAssessed(mod, a.notAssessed ?? {}, a.domainIds)
const fmt = (x: { average: number; percent: number }) => `${x.average.toFixed(2)} · ${x.percent}%`

export function CapacityAssessmentPage() {
  const { currentOrg } = useWorkspace()
  const [modules, setModules] = useState<CcaModule[] | null>(null)
  const [list, setList] = useState<Assessment[]>([])
  const [canWrite, setCanWrite] = useState(false)
  const [moduleId, setModuleId] = useState<string>('community')
  const [openId, setOpenId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const orgId = currentOrg?.id ?? ''

  const load = useCallback(async () => {
    if (!orgId) return
    try {
      const result = await api<{ assessments: Assessment[]; canWrite: boolean }>(`?orgId=${encodeURIComponent(orgId)}`)
      setList(result.assessments); setCanWrite(result.canWrite); setError(null)
    } catch (e) { setCanWrite(false); setError((e as Error).message) }
  }, [orgId])
  useEffect(() => { api<{ modules: CcaModule[] }>('/modules').then((b) => setModules(b.modules)).catch((e) => setError((e as Error).message)) }, [])
  useEffect(() => { void load() }, [load])

  const mod = modules?.find((m) => m.id === moduleId)
  const mine = list.filter((a) => a.module === moduleId)
  const open = list.find((a) => a.id === openId) ?? null

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-emerald-900">Capacity Assessment</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">Score each domain from 1 to 4. A level counts only when every statement in it, and in the levels below, is met and backed by evidence you have seen. Each capacity area counts equally in the overall score, read as a growth level: Nascent up to 25% of the maximum, Emerging up to 50%, Expanding up to 75%, Mature above. The results show an improvement plan for the next 12 months, and your progress over five years.</p>
      </div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {orgId && !openId && <BenchmarkConsentCard orgId={orgId} />}
      <div className="flex flex-wrap gap-2">
        {CCA_MODULES.map((m) => (
          <button key={m.id} type="button" onClick={() => { setModuleId(m.id); setOpenId(null) }}
            className={cn('rounded-full border px-3 py-1 text-xs font-semibold', moduleId === m.id ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300', !modules?.some((x) => x.id === m.id) && 'opacity-50')}
            title={m.audience}>{m.name}</button>
        ))}
        <button type="button" onClick={() => { setModuleId('desk'); setOpenId(null) }}
          className={cn('rounded-full border px-3 py-1 text-xs font-semibold', moduleId === 'desk' ? 'border-sky-700 bg-sky-700 text-white' : 'border-sky-200 bg-white text-sky-800 hover:border-sky-400')}
          title="Documents, custodians, due dates and the fieldwork log">Desk review</button>
        <button type="button" onClick={() => { setModuleId('guide'); setOpenId(null) }}
          className={cn('rounded-full border px-3 py-1 text-xs font-semibold', moduleId === 'guide' ? 'border-slate-700 bg-slate-700 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500')}
          title="Orientation agenda and assessment script">Facilitator guide</button>
      </div>
      {moduleId === 'guide' ? <FacilitatorGuide />
        : moduleId === 'desk' ? (orgId ? <DeskReviewPanel orgId={orgId} modules={modules ?? []} /> : null)
        : !modules ? <p className="text-sm text-slate-500">{error ? '' : 'Loading…'}</p>
        : !mod ? <Card><CardContent className="py-8 text-sm text-slate-600">The {CCA_MODULES.find((m) => m.id === moduleId)?.name} module is being prepared and will be available soon.</CardContent></Card>
        : open ? <AssessmentView key={open.id} a={open} mod={mod} canWrite={canWrite} history={mine.filter((x) => placeLabel(x) === placeLabel(open))} onBack={() => setOpenId(null)} onChanged={load} />
        : <ModuleHome mod={mod} items={mine} orgId={orgId} canWrite={canWrite} onOpen={setOpenId} onCreated={async (id) => { await load(); setOpenId(id) }} />}
    </div>
  )
}

function ModuleHome({ mod, items, orgId, canWrite, onOpen, onCreated }: { mod: CcaModule; items: Assessment[]; orgId: string; canWrite: boolean; onOpen: (id: string) => void; onCreated: (id: string) => void }) {
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [award, setAward] = useState('')
  const [place, setPlace] = useState({ region: '', district: '' })
  const gov = isGovernmentModule(mod.id)
  const [error, setError] = useState<string | null>(null)
  const [awards, setAwards] = useState<{ id: string; title: string }[]>([])
  const award_ = isAwardModule(mod.id)
  useEffect(() => {
    if (award_ && orgId) fetch(`/api/awards?orgId=${encodeURIComponent(orgId)}`).then((r) => (r.ok ? r.json() : { awards: [] })).then((b) => setAwards(b.awards ?? [])).catch(() => setAwards([]))
  }, [award_, orgId])
  const awardTitle = (ref: string) => awards.find((a) => a.id === ref)?.title ?? ref
  const start = async () => {
    try { onCreated((await api<{ id: string }>('', { method: 'POST', body: { orgId, module: mod.id, year: Number(year), ...(award_ ? { awardRef: award } : {}), ...(gov ? place : {}) } })).id) } catch (e) { setError((e as Error).message) }
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>{mod.name}</CardTitle><p className="text-sm text-slate-500">{mod.audience}</p></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Year" type="number" value={year} onChange={(e) => setYear(e.target.value)} />
            {award_ && (awards.length
              ? <Select label="Grant or contract" placeholder="Choose an award" value={award} onChange={setAward} options={awards.map((a) => ({ value: a.id, label: a.title }))} />
              : <p className="self-end text-sm text-slate-600">Add the grant or contract in <Link to="/awards" className="text-emerald-700 underline">Awards &amp; Issues</Link> first.</p>)}
            {gov && <>
              <Input label="State or region (optional)" value={place.region} onChange={(e) => setPlace({ ...place, region: e.target.value })} />
              <Input label="District or local government area (optional)" value={place.district} onChange={(e) => setPlace({ ...place, district: e.target.value })} />
            </>}
          </div>
          {gov && <p className="text-xs text-slate-500">Leave both empty to assess the whole body. Name a place to assess an office or area within it; results can then be compared by place.</p>}
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          {!canWrite && <p role="status" className="text-sm text-slate-600">You have read-only access to this organisation's capacity assessments.</p>}
          <Button onClick={start} disabled={!canWrite || !orgId || (award_ && !award.trim())}>Start assessment</Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Assessments</CardTitle></CardHeader>
        <CardContent>
          {items.length === 0 ? <p className="text-sm text-slate-500">None yet.</p> : (
            <ul className="divide-y divide-slate-100">
              {items.map((a) => {
                const d = dashboard(mod, a.responses, skips(mod, a))
                return (
                  <li key={a.id}><button type="button" onClick={() => onOpen(a.id)} className="flex w-full items-center justify-between py-2 text-left text-sm hover:text-emerald-700">
                    <span>{a.year}{a.awardRef && ` · ${awardTitle(a.awardRef)}`}{placeLabel(a) && ` · ${placeLabel(a)}`} · {a.status === 'complete' ? 'Complete' : 'Draft'}</span>
                    <span className={cn('rounded px-2 py-0.5 text-xs font-semibold', LEVEL_STYLE[d.level])}>{fmt(d)} {d.level}</span>
                  </button></li>
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>
      <ReassessmentDue mod={mod} items={items} />
      {gov && <ByPlace mod={mod} items={items} />}
      {mod.id === 'pre_award' && <QuickScreenCard orgId={orgId} awards={awards} />}
    </div>
  )
}

/** The latest completed assessment for each place, side by side, when a body has assessed more than one place. */
function ByPlace({ mod, items }: { mod: CcaModule; items: Assessment[] }) {
  const latest = new Map<string, Assessment>()
  for (const a of items.filter((x) => x.status === 'complete').sort((x, y) => x.year - y.year)) latest.set(placeLabel(a), a)
  if (latest.size < 2) return null
  const rows = [...latest.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([place, a]) => ({ place, a, d: dashboard(mod, a.responses, skips(mod, a)) }))
  const ru = rollup(rows.map(({ a, d }) => ({ region: a.region || 'No region named', district: a.district, dashboard: d })))
  const groups = ru.overall ? [...ru.byRegion, { ...ru.overall, region: 'All places' }] : []
  return (
    <Card className="lg:col-span-2">
      <CardHeader><CardTitle>By place</CardTitle><p className="text-sm text-slate-500">The latest completed assessment for each place.</p></CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-slate-500"><th className="py-1">Place</th><th>Year</th>{mod.areas.map((x) => <th key={x.id} className="px-1">{x.name}</th>)}<th>Overall</th></tr></thead>
          <tbody>{rows.map(({ place, a, d }) => (
            <tr key={place} className="border-t border-slate-100">
              <td className="py-1.5">{place || 'Whole body'}</td><td>{a.year}</td>
              {d.areas.map((x) => <td key={x.id} className="px-1 tabular-nums">{x.level === 'Not assessed' ? '–' : `${x.percent}%`}</td>)}
              <td><span className={cn('rounded px-2 py-0.5 text-xs font-semibold', LEVEL_STYLE[d.level])}>{fmt(d)} {d.level}</span></td>
            </tr>
          ))}</tbody>
        </table>
        <RollupTable mod={mod} groups={groups} places={rows.map(({ place, a, d }) => ({ place, region: a.region || 'No region named', year: a.year, d }))} />
      </CardContent>
    </Card>
  )
}

/** Roll-up of the places above: per region (state) and for the whole body; areas count equally, places count equally. */
type PlaceRow = { place: string; region: string; year: number; d: ReturnType<typeof dashboard> }

function RollupTable({ mod, groups, places }: { mod: CcaModule; groups: ReturnType<typeof rollup>['byRegion']; places: PlaceRow[] }) {
  const [sheet, setSheet] = useState<string | null>(null)
  if (!groups.length) return null
  const open = groups.find((g) => g.region === sheet)
  return (
    <div className="mt-4">
      <p className="text-sm font-medium text-slate-800">Roll-up</p>
      <p className="text-xs text-slate-500">Each area is the average of the places that assessed it; every place counts equally.</p>
      <table className="mt-1 w-full text-sm">
        <thead><tr className="text-left text-xs text-slate-500"><th className="py-1">Region</th><th>Places</th>{mod.areas.map((x) => <th key={x.id} className="px-1">{x.name}</th>)}<th>Overall</th><th><span className="sr-only">Factsheet</span></th></tr></thead>
        <tbody>{groups.map((g) => (
          <tr key={g.region} className={cn('border-t border-slate-100', g.region === 'All places' && 'border-t-2 border-slate-300 font-semibold')}>
            <td className="py-1.5">{g.region}</td><td>{g.places}</td>
            {g.areas.map((x) => <td key={x.id} className="px-1 tabular-nums">{x.level === 'Not assessed' ? '–' : `${x.percent}%`}</td>)}
            <td><span className={cn('rounded px-2 py-0.5 text-xs font-semibold', LEVEL_STYLE[g.level])}>{fmt(g)} {g.level}</span></td>
            <td><Button size="sm" variant="ghost" onClick={() => setSheet(g.region)}>Factsheet</Button></td>
          </tr>
        ))}</tbody>
      </table>
      {open && createPortal(
        <Factsheet mod={mod} group={open} places={open.region === 'All places' ? places : places.filter((p) => p.region === open.region)} onClose={() => setSheet(null)} />,
        document.body,
      )}
    </div>
  )
}

/** A one-page, printable factsheet for a region (or all places): results by area, weakest domains and each place. */
function Factsheet({ mod, group, places, onClose }: { mod: CcaModule; group: ReturnType<typeof rollup>['byRegion'][number]; places: PlaceRow[]; onClose: () => void }) {
  const weak = weakestDomains(places.map((p) => p.d))
  const years = [...new Set(places.map((p) => p.year))].sort()
  return (
    <div className="factsheet-print fixed inset-0 z-50 overflow-y-auto bg-white p-6 text-sm text-slate-800">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">CRAFT Capacity Assessment factsheet</p>
            <h2 className="font-display text-2xl font-bold text-emerald-900">{mod.name}: {group.region}</h2>
            <p className="text-slate-600">{group.places} place(s) · assessment year(s) {years.join(', ')} · printed {new Date().toLocaleDateString()}</p>
          </div>
          <div className="flex gap-2 print:hidden"><Button size="sm" variant="outline" onClick={() => window.print()}>Print / Save as PDF</Button><Button size="sm" variant="ghost" onClick={onClose}>Close</Button></div>
        </div>
        <p className="text-base">Overall: <span className={cn('rounded px-2 py-0.5 font-semibold', LEVEL_STYLE[group.level])}>{group.level}</span> ({fmt(group)} of 4)</p>
        <table className="w-full">
          <thead><tr className="text-left text-xs text-slate-500"><th className="py-1">Capacity area</th><th>% of maximum</th><th>Growth level</th></tr></thead>
          <tbody>{group.areas.map((x) => (
            <tr key={x.id} className="border-t border-slate-100"><td className="py-1">{x.name}</td><td>{x.level === 'Not assessed' ? '–' : `${x.percent}%`}</td><td>{x.level}</td></tr>
          ))}</tbody>
        </table>
        {weak.length > 0 && <div><p className="font-semibold">Weakest domains across places</p>
          <ol className="list-decimal pl-5">{weak.map((w) => <li key={w.id}>{w.name}: average {w.average.toFixed(2)} of 4 ({w.places} place{w.places === 1 ? '' : 's'})</li>)}</ol></div>}
        <div><p className="font-semibold">Places</p>
          <table className="w-full"><tbody>{places.map((p) => (
            <tr key={p.place} className="border-t border-slate-100"><td className="py-1">{p.place || 'Whole body'}</td><td>{p.year}</td><td>{fmt(p.d)}</td><td>{p.d.level}</td></tr>
          ))}</tbody></table></div>
        <p className="text-xs text-slate-500">Each area is the average of the places that assessed it; every place counts equally. Scores count only evidence that was seen.</p>
      </div>
    </div>
  )
}

/** Banner when a module and place were last assessed a year or more ago and no new assessment has started. */
function ReassessmentDue({ mod, items }: { mod: CcaModule; items: Assessment[] }) {
  const due = reassessmentsDue(items, new Date().toISOString().slice(0, 10))
  if (!due.length) return null
  return (
    <Card className="border-amber-300 lg:col-span-2">
      <CardContent className="space-y-1 py-4 text-sm text-amber-900">
        <p className="font-semibold">Reassessment due</p>
        {due.map(({ last, dueOn }) => <p key={last.id}>{mod.name}{placeLabel(last) && ` · ${placeLabel(last)}`}: last completed for {last.year}; due since {dueOn}. Start the {last.year + 1} assessment. You will review progress on the {last.year} improvement plan as part of it.</p>)}
      </CardContent>
    </Card>
  )
}

/** Last year's improvement plan against this assessment's scores; every missed target needs an explanation to complete. */
function LastYearPlan({ a, mod, history, current, notes, setNotes, locked, onSave }: {
  a: Assessment; mod: CcaModule; history: Assessment[]; current: ReturnType<typeof dashboard>
  notes: Record<string, string>; setNotes: (n: Record<string, string>) => void; locked: boolean; onSave: () => void
}) {
  const prev = previousAssessment(history, a)
  if (!prev) return null
  const rows = improvementPlan(mod, prev.responses, prev.plan, skips(mod, prev)).rows
  const review = planReview(rows, current)
  const names = new Map(mod.areas.flatMap((x) => x.domains.map((dd) => [dd.id, dd.name] as const)))
  const open = unexplainedMisses(review, notes)
  return (
    <Card className="mb-4">
      <CardHeader><CardTitle>Progress on the {prev.year} improvement plan</CardTitle>
        <p className="text-sm text-slate-500">{review.filter((r) => r.met).length} of {review.length} targets reached. Explain each target not reached before completing this assessment.</p></CardHeader>
      <CardContent className="space-y-2 text-sm">
        {review.map((r) => (
          <div key={r.domainId} className="grid gap-2 sm:grid-cols-[1fr_10rem_2fr] sm:items-center">
            <span>{names.get(r.domainId) ?? r.domainId}</span>
            <span className={cn('rounded px-2 py-0.5 text-xs font-semibold', r.met ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800')}>{r.met ? 'Reached' : 'Not reached'}: {r.reached} of {r.envisioned}</span>
            {!r.met && <Input aria-label={`Why the target for ${names.get(r.domainId)} was not reached`} placeholder="Why it was not reached" maxLength={1000} value={notes[r.domainId] ?? ''} disabled={locked} onChange={(e) => setNotes({ ...notes, [r.domainId]: e.target.value })} />}
          </div>
        ))}
        {!locked && <div className="flex items-center gap-3"><Button size="sm" variant="outline" onClick={onSave}>Save</Button>{open.length > 0 && <span className="text-xs text-amber-700">{open.length} still to explain.</span>}</div>}
      </CardContent>
    </Card>
  )
}

/** Approach II for one domain: the score the group agreed, checked against the evidence, with a note when they differ. */
function ConsensusRow({ name, evidenced, value, locked, onChange }: {
  name: string; evidenced: Score; value?: { agreed: number; note: string }; locked: boolean; onChange: (c: { agreed: number; note: string } | null) => void
}) {
  const r = value ? resolveConsensus(value.agreed as Score, evidenced) : null
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
      <span>Group consensus (1–4):</span>
      <select aria-label={`Score the group agreed for ${name}`} className="rounded border border-slate-300 px-1 py-0.5" disabled={locked} value={value?.agreed ?? ''}
        onChange={(e) => onChange(e.target.value ? { agreed: Number(e.target.value), note: value?.note ?? '' } : null)}>
        <option value="">Not used</option>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
      {r && value && (r.steppedDown
        ? <><span className="text-amber-700">The evidence supports {r.final}, not {value.agreed}.</span>
            <input aria-label={`Why the group agreed a higher score for ${name}`} placeholder="Why the group differed" maxLength={1000} disabled={locked} value={value.note}
              className={cn('w-64 rounded border px-2 py-0.5', value.note.trim().length < 3 ? 'border-amber-400' : 'border-slate-300')}
              onChange={(e) => onChange({ ...value, note: e.target.value })} /></>
        : <span>Agreed score stands: <b>{r.final}</b></span>)}
    </div>
  )
}

/** Facilitator orientation agenda and the script for each assessment session. */
function FacilitatorGuide() {
  const total = ORIENTATION_AGENDA.reduce((t, x) => t + x.minutes, 0)
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Orientation agenda</CardTitle><p className="text-sm text-slate-500">For facilitators and the organisation’s team before the first session: about {Math.round(total / 60 * 10) / 10} hours.</p></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {ORIENTATION_AGENDA.map((x) => (
            <div key={x.title}><p className="font-medium text-slate-900">{x.title} <span className="text-xs font-normal text-slate-500">({x.minutes} min)</span></p>
              <ul className="list-disc pl-5 text-slate-700">{x.points.map((p) => <li key={p}>{p}</li>)}</ul></div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Assessment script</CardTitle><p className="text-sm text-slate-500">What to say and do in each session.</p></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {ASSESSMENT_SCRIPT.map((x) => (
            <div key={x.title}><p className="font-medium text-slate-900">{x.title}</p>
              <p className="mt-1 rounded bg-slate-50 p-2 italic text-slate-700">“{x.say}”</p>
              <ul className="mt-1 list-disc pl-5 text-slate-700">{x.do.map((p) => <li key={p}>{p}</li>)}</ul></div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

function AssessmentView({ a, mod, canWrite, history, onBack, onChanged }: { a: Assessment; mod: CcaModule; canWrite: boolean; history: Assessment[]; onBack: () => void; onChanged: () => void }) {
  const currentOrgName = useWorkspace().currentOrg?.name ?? ''
  const { currentUser } = useAuthCtx()
  const email = currentUser?.email ?? ''
  const [superseded, setSuperseded] = useState<Draft | null>(null)
  const [responses, setResponses] = useState<Responses>(a.responses)
  const [notAssessed, setNotAssessed] = useState<NotAssessed>(() => skips(mod, a))
  const [votes, setVotes] = useState<Record<string, number[]>>(a.votes)
  const [consensus, setConsensus] = useState<Record<string, { agreed: number; note: string }>>(a.consensus ?? {})
  const [plan, setPlan] = useState<PlanEntry[]>(a.plan)
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>(a.planReviewNotes ?? {})
  const [swot, setSwot] = useState<Swot>(() => {
    const seed = swotSeed(dashboard(mod, a.responses, skips(mod, a)))
    return { strengths: a.swot.strengths ?? seed.strengths, weaknesses: a.swot.weaknesses ?? seed.weaknesses, opportunities: a.swot.opportunities ?? [], threats: a.swot.threats ?? [] }
  })
  const [meta, setMeta] = useState({ assessor: a.assessor, orgLead: a.orgLead })
  const [tab, setTab] = useState('assess')
  // Gap-to-Action Copilot: whether drafting is switched on, and expert answers to earlier questions.
  const [copilot, setCopilot] = useState<{ enabled: boolean; requests: Array<{ id: number; domainId: string; status: string; answer: string }> } | null>(null)
  useEffect(() => {
    fetch(`/api/copilot/requests?orgId=${encodeURIComponent(a.orgId)}`).then((r) => (r.ok ? r.json() : null)).then(setCopilot).catch(() => {})
  }, [a.orgId])
  const [message, setMessage] = useState<string | null>(null)
  const [completing, setCompleting] = useState(false)
  const completingRef = useRef(false)
  const locked = a.status === 'complete' || !canWrite || completing
  // The independent assessor or the Super Admin can reopen a completed assessment, saying why (logged).
  const canReopen = a.status === 'complete' && (currentUser?.role === 'super_admin' || currentUser?.role === 'independent')
  const [reopenReason, setReopenReason] = useState('')
  const reopen = async () => {
    try { await api(`/${a.id}/reopen`, { method: 'POST', body: { reason: reopenReason } }); setMessage('Reopened: the organisation can answer it again.'); setReopenReason(''); onChanged() } catch (e) { setMessage((e as Error).message) }
  }
  const d = useMemo(() => dashboard(mod, responses, notAssessed), [mod, responses, notAssessed])
  // Desk review documents behind each domain, so the evidence already gathered is in front of the assessor.
  const desk = useDeskReview(a.orgId)
  const deskReqs = useMemo(() => deskRequirements(desk.data?.profile ?? null), [desk.data])
  const deskStatus = (id: string) => desk.data?.items.find((i) => i.requirementId === id)?.status ?? 'missing'
  const canSkip = !isAwardModule(mod.id)
  const snapshot = useMemo(() => ({ responses, notAssessed, votes, consensus, plan, swot, reviewNotes, meta }), [responses, notAssessed, votes, consensus, plan, swot, reviewNotes, meta])
  const latestSnapshot = useRef(snapshot)
  latestSnapshot.current = snapshot
  const writes = useRef(Promise.resolve())
  const [savedAt, setSavedAt] = useState(a.updatedAt ?? '')
  const serverAt = useRef(a.updatedAt ?? '')
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  /** Save to CRAFT; true when CRAFT has it. Quiet saves (autosave) do not reload the list or announce success. */
  const save = async (extra: Record<string, unknown> = {}, quiet = false): Promise<boolean> => {
    if (!canWrite || a.status === 'complete') return false
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current)
    const saving = latestSnapshot.current
    const request = writes.current.then(async () => {
      try {
        const result = await api<{ savedAt?: string }>(`/${a.id}`, { method: 'PUT', body: { responses: saving.responses, votes: saving.votes, consensus: saving.consensus, replaceConsensus: true, plan: saving.plan, swot: saving.swot, planReviewNotes: saving.reviewNotes, ...(canSkip ? { notAssessed: saving.notAssessed } : {}), ...saving.meta, ...extra } })
        if (result.savedAt) { setSavedAt(result.savedAt); serverAt.current = result.savedAt }
        // An earlier request must not discard edits made while it was in flight; they now build on what was just saved.
        if (latestSnapshot.current === saving) { dropDraft(a.id); setMessage('Saved.') }
        else writeDraft(email, a.id, { at: new Date().toISOString(), base: serverAt.current, ...latestSnapshot.current })
        if (!quiet) onChanged()
        return true
      } catch (e) { setMessage((e as Error).message); return false }
    })
    writes.current = request.then(() => {})
    return request
  }
  const applyDraft = (d: Draft) => {
    setResponses(d.responses); setNotAssessed(d.notAssessed); setVotes(d.votes); setConsensus(d.consensus); setPlan(d.plan)
    setSwot(d.swot); setReviewNotes(d.reviewNotes); setMeta(d.meta)
  }
  // Unsaved answers kept on this device come back first (only while the assessment is still open).
  const edited = useRef(false)
  useEffect(() => {
    if (a.status === 'complete' || !canWrite || !email) return
    let off = false
    void loadDrafts(email, a.id, a.updatedAt ?? '').then(({ restored, superseded }) => {
      if (off) return
      if (restored && !edited.current) {
        applyDraft(restored)
        setMessage(`Restored answers from ${new Date(restored.at).toLocaleString()} that had not reached CRAFT. Saving them now.`)
      }
      // Typing began before the draft loaded: keep the draft aside rather than overwrite either.
      const aside = restored && edited.current ? restored : superseded
      if (aside) { if (aside === restored) void vaultWrite(email, supersededKey(a.id), aside).catch(() => {}); setSuperseded(aside) }
    })
    return () => { off = true }
  }, [a.id, email]) // eslint-disable-line react-hooks/exhaustive-deps
  // Every change is kept on this device at once, and saved to CRAFT a few seconds after the last change.
  const first = useRef(true)
  useEffect(() => {
    if (locked) return
    if (first.current) { first.current = false; return }
    edited.current = true
    writeDraft(email, a.id, { at: new Date().toISOString(), base: serverAt.current, responses, notAssessed, votes, consensus, plan, swot, reviewNotes, meta })
    autosaveTimer.current = setTimeout(() => { if (!completingRef.current) void save({}, true) }, 3000)
    return () => { if (autosaveTimer.current) clearTimeout(autosaveTimer.current) }
  }, [snapshot, canWrite, a.status]) // eslint-disable-line react-hooks/exhaustive-deps
  const forgetSuperseded = () => { void removeDraft(supersededKey(a.id)); setSuperseded(null) }
  const restoreSuperseded = () => {
    if (!superseded) return
    applyDraft(superseded)
    forgetSuperseded()
    setMessage('Restored your unsaved answers. Saving them now.')
  }
  const discardSuperseded = () => { forgetSuperseded(); setMessage(null) }
  const complete = async () => {
    if (locked || completingRef.current) return
    completingRef.current = true
    setCompleting(true)
    // Never complete on top of a failed save: that is how assessments were completed with nothing in them.
    try {
      if (!(await save())) return
      await api(`/${a.id}/complete`, { method: 'POST' }); setMessage('Assessment completed.'); await onChanged()
    } catch (e) { setMessage((e as Error).message) }
    finally { completingRef.current = false; setCompleting(false) }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>← All assessments</Button>
        <h2 className="font-display text-lg font-bold text-emerald-900">{mod.name} · {a.year}{a.awardRef && ` · ${a.awardRef}`}{placeLabel(a) && ` · ${placeLabel(a)}`}</h2>
        <span className={cn('rounded px-2 py-0.5 text-xs font-semibold', LEVEL_STYLE[d.level])}>Overall {fmt(d)} · {d.level}</span>
        <a className="text-sm font-semibold text-emerald-700 underline" download={`capacity-assessment-${a.year}.csv`} href={`data:text/csv;charset=utf-8,${encodeURIComponent(ccaCsv(mod, responses, plan, notAssessed))}`}>Download results (CSV)</a>
        {canReopen && <div className="ml-auto flex flex-wrap items-end gap-2"><div className="w-72"><Input aria-label="Why reopen" placeholder="Why reopen (for example: completed with nothing answered)" value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} /></div><Button size="sm" variant="outline" disabled={!reopenReason.trim()} onClick={() => void reopen()}>Reopen assessment</Button></div>}
        {!locked && <div className="ml-auto flex gap-2"><Button size="sm" variant="outline" onClick={() => void save()}>Save</Button><Button size="sm" onClick={() => void complete()}>Complete assessment</Button></div>}
      </div>
      {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
      {superseded && !locked && (
        <p role="status" className="text-sm text-amber-800">
          Answers from {new Date(superseded.at).toLocaleString()} on this device were not applied, because this assessment was saved after them{a.updatedAt ? ` (${new Date(a.updatedAt).toLocaleString()})` : ''}. The saved version is shown.{' '}
          <button type="button" className="underline" onClick={restoreSuperseded}>Restore my unsaved answers</button>{' · '}
          <button type="button" className="underline" onClick={discardSuperseded}>Discard them</button>
        </p>
      )}
      <p className="text-xs text-slate-500">{savedAt && `Last saved ${new Date(savedAt).toLocaleString()}. `}<Link to="/assessment-archive" className="underline">My saved revisions by period</Link></p>
      {!canWrite && <p role="status" className="text-sm text-slate-600">You have read-only access to this organisation's capacity assessments.</p>}
      <Tabs tabs={[{ id: 'assess', label: 'Assess' }, { id: 'dashboard', label: 'Dashboard' }, { id: 'plan', label: 'Improvement plan' }, { id: 'swot', label: 'SWOT debrief' }, { id: 'reports', label: 'Reports' }, ...(mod.id === 'pre_award' ? [{ id: 'screening', label: 'Screening' }] : [])]} active={tab} onChange={setTab} />

      {tab === 'assess' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Assessor" maxLength={200} value={meta.assessor} disabled={locked} onChange={(e) => setMeta({ ...meta, assessor: e.target.value })} />
            <Input label="Organisation lead" maxLength={200} value={meta.orgLead} disabled={locked} onChange={(e) => setMeta({ ...meta, orgLead: e.target.value })} />
          </div>
          {mod.areas.map((area) => (
            <Card key={area.id}>
              <CardHeader><CardTitle className="flex flex-wrap items-center gap-2">{area.name}
                {a.status !== 'complete' && <span className={cn('rounded px-2 py-0.5 text-xs font-medium', area.domains.every((d) => domainAnswered(d, responses, notAssessed)) ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600')}>
                  {area.domains.filter((d) => domainAnswered(d, responses, notAssessed)).length} of {area.domains.length} answered
                </span>}
              </CardTitle></CardHeader>
              <CardContent className="space-y-5">
                {area.domains.map((dom) => {
                  const score = domainScore(dom, responses)
                  const answered = domainAnswered(dom, responses, notAssessed)
                  const v = (votes[dom.id] ?? []) as Score[]
                  const skipped = notAssessed[dom.id] !== undefined
                  const toggleSkip = () => {
                    const { [dom.id]: _, ...rest } = notAssessed
                    setNotAssessed(skipped ? rest : { ...notAssessed, [dom.id]: '' })
                  }
                  return (
                    <div key={dom.id} className={cn('rounded-lg border border-slate-200 p-3', skipped && 'bg-slate-50')}>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-slate-900">{dom.name}</p>
                        {dom.critical && <span className="rounded bg-rose-50 px-1.5 text-xs text-rose-700">Critical</span>}
                        {a.status !== 'complete' && <span className={cn('rounded px-1.5 text-xs', answered ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600')}>{answered ? '✓ Answered' : 'No answers yet'}</span>}
                        {canSkip && <label className="ml-auto flex items-center gap-1 text-xs text-slate-600"><input type="checkbox" checked={skipped} disabled={locked} onChange={toggleSkip} />Not assessed</label>}
                        <span className={cn('rounded px-2 py-0.5 text-sm font-semibold', skipped ? 'bg-slate-100 text-slate-600' : 'bg-emerald-50 text-emerald-800', !canSkip && 'ml-auto')}>{skipped ? 'Not assessed' : `Score ${score}`}</span>
                      </div>
                      {skipped && (
                        <input aria-label={`Why ${dom.name} is not assessed`} placeholder="Why it is not assessed (left out of the averages)" maxLength={300} value={notAssessed[dom.id]} disabled={locked}
                          className={cn('mt-2 w-full rounded border px-2 py-1 text-xs', notAssessed[dom.id].trim().length < 3 ? 'border-amber-400' : 'border-slate-300')}
                          onChange={(e) => setNotAssessed({ ...notAssessed, [dom.id]: e.target.value })} />
                      )}
                      <p className="mt-1 text-xs text-slate-500"><b>Level 1:</b> {dom.level1}</p>
                      {!skipped && score === 1 && (
                        <label className="mt-1 flex items-start gap-2 text-sm text-slate-800">
                          <input type="checkbox" className="mt-1" checked={!!responses[level1Key(dom.id)]?.met} disabled={locked}
                            onChange={(e) => setResponses({ ...responses, [level1Key(dom.id)]: { met: e.target.checked, evidence: '' } })} />
                          <span>Confirm level 1: we have looked at this and none of the levels below is fully met yet. <span className="text-xs text-slate-500">This is a valid answer and does not change the score.</span></span>
                        </label>
                      )}
                      {documentsForDomain(deskReqs, mod.id, dom.id).length > 0 && (
                        <p className="mt-1 text-xs text-slate-600">Desk review: {documentsForDomain(deskReqs, mod.id, dom.id).map((r) => `${r.documentName} (${STATUS_META[deskStatus(r.id)].label.toLowerCase()})`).join(' · ')}</p>
                      )}
                      {!skipped && ([2, 3, 4] as const).map((l) => (
                        <fieldset key={l} className={cn('mt-2 rounded border p-2', score >= l ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-100')}>
                          <legend className="px-1 text-xs font-semibold text-slate-600">Level {l}: all must be met with evidence seen</legend>
                          {dom.levels[l].map((s) => {
                            const r = responses[s.id] ?? { met: false, evidence: '' }
                            return (
                              <div key={s.id} className="grid gap-2 py-1 sm:grid-cols-[1fr_16rem] sm:items-center">
                                <label className="flex items-start gap-2 text-sm text-slate-800">
                                  <input type="checkbox" className="mt-1" checked={r.met} disabled={locked} onChange={() => setResponses({ ...responses, [s.id]: { ...r, met: !r.met } })} />
                                  {s.text}
                                </label>
                                <input aria-label={`Evidence seen for: ${s.text}`} placeholder="Evidence seen (document, date)" maxLength={1000} value={r.evidence} disabled={locked}
                                  className={cn('rounded border px-2 py-1 text-xs', r.met && !r.evidence.trim() ? 'border-amber-400' : 'border-slate-300')}
                                  onChange={(e) => setResponses({ ...responses, [s.id]: { ...r, evidence: e.target.value } })} />
                              </div>
                            )
                          })}
                        </fieldset>
                      ))}
                      {!skipped && <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        <span>Facilitated votes (anonymous, 1–4):</span>
                        <input className="w-40 rounded border border-slate-300 px-2 py-1" placeholder="e.g. 3, 4, 3, 2" disabled={locked} defaultValue={v.join(', ')}
                          onBlur={(e) => setVotes({ ...votes, [dom.id]: e.target.value.split(/[ ,]+/).map(Number).filter((n) => n >= 1 && n <= 4) })} />
                        {v.length > 0 && <span>Highest vote the evidence supports: <b>{resolveVotes(v, score)}</b></span>}
                      </div>}
                      {!skipped && <ConsensusRow name={dom.name} evidenced={score} value={consensus[dom.id]} locked={locked}
                        onChange={(c) => { const { [dom.id]: _, ...rest } = consensus; setConsensus(c ? { ...consensus, [dom.id]: c } : rest) }} />}
                      {copilot?.requests.filter((r) => r.domainId === dom.id && r.status === 'answered').map((r) => (
                        <p key={r.id} className="mt-2 rounded bg-sky-50 p-2 text-sm text-slate-700"><b>CRAFT expert:</b> {r.answer}</p>
                      ))}
                      {!skipped && canWrite && copilot?.enabled && score <= 2 && <CopilotDraft orgId={a.orgId} module={mod.id} domainId={dom.id} domainName={dom.name} />}
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === 'dashboard' && <DashboardView d={d} mod={mod} responses={responses} />}

      {tab === 'plan' && <LastYearPlan a={a} mod={mod} history={history} current={d} notes={reviewNotes} setNotes={setReviewNotes} locked={locked} onSave={() => void save()} />}
      {tab === 'plan' && <PlanView mod={mod} responses={responses} notAssessed={notAssessed} plan={plan} setPlan={setPlan} locked={locked} onSave={() => void save()} />}

      {tab === 'swot' && (
        <div className="grid gap-4 md:grid-cols-2">
          {(['strengths', 'weaknesses', 'opportunities', 'threats'] as const).map((k) => (
            <label key={k} className="block text-sm font-medium capitalize text-slate-700">{k}
              <textarea rows={5} disabled={locked} className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm" value={swot[k].join('\n')}
                onChange={(e) => setSwot({ ...swot, [k]: e.target.value.split('\n') })} />
            </label>
          ))}
        </div>
      )}

      {tab === 'reports' && <ReportsView mod={mod} history={history} />}

      {tab === 'screening' && <ScreeningCard orgId={a.orgId} orgName={currentOrgName} awardId={a.awardRef || undefined} />}
    </div>
  )
}

function DashboardView({ d, mod, responses }: { d: ReturnType<typeof dashboard>; mod: CcaModule; responses: Responses }) {
  const readiness = isAwardModule(mod.id) ? awardReadiness(mod, responses) : null
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Dashboard</CardTitle></CardHeader>
        <CardContent>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-500"><th className="py-1">Capacity area</th><th>Total</th><th>Average · % of max</th><th>Growth level</th></tr></thead>
            <tbody>
              {d.areas.map((a) => (
                <tr key={a.id} className="border-t border-slate-100"><td className="py-1.5">{a.name}</td><td>{a.total}</td><td>{a.level === 'Not assessed' ? '–' : fmt(a)}</td><td><span className={cn('rounded px-2 py-0.5 text-xs font-semibold', LEVEL_STYLE[a.level])}>{a.level}</span></td></tr>
              ))}
              <tr className="border-t-2 border-slate-300 font-semibold"><td className="py-1.5">Overall</td><td>{d.total}</td><td>{fmt(d)}</td><td><span className={cn('rounded px-2 py-0.5 text-xs', LEVEL_STYLE[d.level])}>{d.level}</span></td></tr>
            </tbody>
          </table>
          {readiness && (
            <div className="mt-4 rounded-lg border border-slate-200 p-3 text-sm">
              <p className="font-semibold">Award readiness: {READINESS_LABEL[readiness.rating]}</p>
              {readiness.conditions.length > 0 && <ul className="mt-1 list-disc pl-5 text-slate-700">{readiness.conditions.map((c) => <li key={c.domainId}>{c.domain} (score {c.score}): {c.actions.join('; ') || 'review'}</li>)}</ul>}
            </div>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Radar</CardTitle></CardHeader>
        <CardContent className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={d.areas.map((a) => ({ area: a.name, average: a.average }))}>
              <PolarGrid /><PolarAngleAxis dataKey="area" tick={{ fontSize: 11 }} /><PolarRadiusAxis domain={[0, 4]} tickCount={5} />
              <Radar dataKey="average" stroke="#059669" fill="#10b981" fillOpacity={0.35} /><Tooltip />
            </RadarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  )
}

function PlanView({ mod, responses, notAssessed, plan, setPlan, locked, onSave }: { mod: CcaModule; responses: Responses; notAssessed: NotAssessed; plan: PlanEntry[]; setPlan: (p: PlanEntry[]) => void; locked: boolean; onSave: () => void }) {
  const p = improvementPlan(mod, responses, plan, notAssessed)
  const upd = (domainId: string, patch: Partial<PlanEntry>) => {
    const cur = plan.find((e) => e.domainId === domainId) ?? { domainId }
    setPlan([...plan.filter((e) => e.domainId !== domainId), { ...cur, ...patch }])
  }
  // A plan saved with a single cost figure starts its lines from that figure as technical assistance.
  const lineOf = (domainId: string): CostLines => {
    const e = plan.find((x) => x.domainId === domainId)
    return e?.lines ?? (e?.costs ? { technicalAssistance: e.costs } : {})
  }
  const setLine = (domainId: string, patch: CostLines) => upd(domainId, { lines: { ...lineOf(domainId), ...patch }, costs: undefined })
  return (
    <Card>
      <CardHeader><CardTitle>Improvement plan (next 12 months)</CardTitle><p className="text-sm text-slate-500">Each domain below 4 aims one level up. The actions are the statements not yet met; add the timeline, who is responsible and the costs by kind.</p></CardHeader>
      <CardContent className="space-y-3">
        {p.rows.length === 0 ? <p className="text-sm text-slate-500">Every domain is at 4. Keep the evidence current.</p> : p.rows.map((r) => (
          <div key={r.domainId} className="rounded-lg border border-slate-200 p-3 text-sm">
            <p className="font-medium">{r.domain}: {r.current} → <b>{r.envisioned}</b></p>
            <ul className="mt-1 list-disc pl-5 text-slate-700">{r.actions.map((x) => <li key={x}>{x}</li>)}</ul>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <Input label="Timeline (e.g. weeks 2–6, June)" maxLength={200} value={r.timeline} disabled={locked} onChange={(e) => upd(r.domainId, { timeline: e.target.value })} />
              <Input label="Responsible (by role)" maxLength={200} value={r.responsible} disabled={locked} onChange={(e) => upd(r.domainId, { responsible: e.target.value })} />
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {COST_LINES.map((c) => (
                <Input key={c.id} label={c.label} type="number" min={0} value={lineOf(r.domainId)[c.id] || ''} disabled={locked}
                  onChange={(e) => setLine(r.domainId, { [c.id]: Number(e.target.value) || 0 })} />
              ))}
              <Input label="Participants" type="number" min={0} value={lineOf(r.domainId).participants || ''} disabled={locked}
                onChange={(e) => setLine(r.domainId, { participants: Math.floor(Number(e.target.value)) || 0 })} />
            </div>
            <p className="mt-1 text-right text-xs text-slate-600">Domain total: <b>{r.cost.toLocaleString()}</b></p>
          </div>
        ))}
        {p.toAssess.length > 0 && <div className="rounded-lg border border-dashed border-slate-300 p-3 text-sm"><p className="font-medium">Yet to be assessed: assess these next time</p><ul className="mt-1 list-disc pl-5 text-slate-700">{p.toAssess.map((x) => <li key={x.domainId}>{x.domain}{x.reason && ` (${x.reason})`}</li>)}</ul></div>}
        <div className="rounded-lg bg-slate-50 p-3 text-sm">
          <p className="font-semibold">Total cost of capacity improvement: {p.totalCost.toLocaleString()}</p>
          <ul className="mt-1 grid gap-x-6 text-slate-700 sm:grid-cols-2">
            {COST_LINES.map((c) => <li key={c.id}>{c.label === 'Training, per participant' ? 'Training' : c.label}: {p.byLine[c.id].toLocaleString()}</li>)}
            {mod.areas.filter((a) => p.byArea[a.id]).map((a) => <li key={a.id}>{a.name}: {p.byArea[a.id].toLocaleString()}</li>)}
          </ul>
        </div>
        {!locked && <Button size="sm" variant="outline" onClick={onSave}>Save plan</Button>}
      </CardContent>
    </Card>
  )
}

function ReportsView({ mod, history }: { mod: CcaModule; history: Assessment[] }) {
  const records = history.filter((a) => a.status === 'complete' && !a.awardRef).map((a) => ({ year: a.year, dashboard: dashboard(mod, a.responses, skips(mod, a)) }))
  const latest = [...records].sort((x, y) => y.year - x.year)[0]
  const kinds = availableReports(records)
  const [kind, setKind] = useState<string>('yearly')
  const c = cascade(records)
  const years = [...new Set(records.map((r) => r.year))].sort()
  const data = years.map((y) => Object.fromEntries([['year', y], ...c.map((a) => [a.name, a.series.find((s) => s.year === y)?.average ?? null])]))
  const COLORS = ['#059669', '#0284c7', '#d97706', '#7c3aed', '#dc2626', '#0d9488', '#4f46e5', '#ca8a04']
  return (
    <Card>
      <CardHeader><CardTitle>Reports</CardTitle><p className="text-sm text-slate-500">Yearly needs one completed assessment; mid-term three consecutive years; five-year five consecutive years.</p></CardHeader>
      <CardContent className="space-y-3">
        <div className="w-60"><Select label="Report" value={kind} onChange={setKind} options={[{ value: 'yearly', label: 'Yearly' }, { value: 'mid_term', label: 'Mid-term' }, { value: 'five_year', label: 'Five-year' }]} /></div>
        {!kinds.includes(kind as never) ? <p className="text-sm text-slate-500">Not available yet: complete more yearly assessments.</p> : (
          <>
            {latest && <p className="text-sm">Current assessment year <b>{latest.year}</b> · current rating <span className={cn('rounded px-2 py-0.5 text-xs font-semibold', LEVEL_STYLE[latest.dashboard.level])}>{latest.dashboard.level}</span> ({fmt(latest.dashboard)})</p>}
            <ul className="text-sm">{c.map((a) => <li key={a.areaId}>{a.name}: {a.series.map((s) => `${s.year} ${s.average.toFixed(2)}`).join(' → ')} (<b>{a.trend}</b>)</li>)}</ul>
            {kind !== 'yearly' && (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="year" /><YAxis domain={[1, 4]} /><Tooltip /><Legend />
                    {c.map((a, i) => <Line key={a.areaId} type="monotone" dataKey={a.name} stroke={COLORS[i % COLORS.length]} />)}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
