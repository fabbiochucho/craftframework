import { useCallback, useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { CheckCircle2, Clock, Download, Eye, FileText, Inbox, Paperclip, RefreshCw, Send, Upload, X } from 'lucide-react'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from './ui'
import { EvidenceViewer } from './EvidenceViewer'

// Evidence requests inside an engagement (/api/evidence-requests). The reviewing side asks for a document
// by a due date; the organisation links items from its Evidence registry and submits; the reviewer opens
// what was submitted and accepts it or asks for more.

export type EvidenceRequest = {
  id: string; engagementId: string | null; orgId: string; title: string; indicatorId: string | null; note: string; dueOn: string
  status: 'open' | 'submitted' | 'accepted' | 'more_needed' | 'cancelled'; overdue: boolean
  requestedBy: string; createdAt: string; submittedBy: string | null; submittedAt: string | null; submissionNote: string
  reviewedBy: string | null; reviewedAt: string | null; reviewNote: string
  items: EvidenceItem[]
}
type DownloadAccess = 'allowed' | 'view_only' | 'requested' | 'declined'
type EvidenceItem = {
  evidenceId: number; name: string; sha256: string | null; linkedBy: string; linkedAt: string
  downloadAccess: DownloadAccess; downloadReason: string; downloadRequestedBy: string | null; downloadDecidedBy: string | null
}
type Option = { id: number; name: string; documentType: string; status: string }

const ACCESS: Record<DownloadAccess, { label: string; cls: string }> = {
  allowed: { label: 'Download allowed', cls: 'bg-emerald-50 text-emerald-800' },
  view_only: { label: 'View only', cls: 'bg-slate-100 text-slate-700' },
  requested: { label: 'Download asked', cls: 'bg-amber-100 text-amber-900' },
  declined: { label: 'View only (download declined)', cls: 'bg-slate-100 text-slate-700' },
}

/** One linked document: view (always, watermarked), download when allowed, ask / allow / decline, remove. */
function ItemRow({ i, base, side, active, canRemove, submitted, onView, act }: {
  i: EvidenceItem; base: string; side: 'organization' | 'reviewer' | 'observer'; active: boolean; canRemove: boolean; submitted: boolean
  onView: () => void; act: (fn: () => Promise<unknown>, ok: string) => Promise<void>
}) {
  const [asking, setAsking] = useState(false)
  const [reason, setReason] = useState('')
  const url = `${base}/items/${i.evidenceId}`
  const link = 'inline-flex items-center gap-1 text-emerald-700 underline'
  return (
    <li className="space-y-1 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Paperclip className="h-3.5 w-3.5 text-slate-400" /> {i.name}
        <Badge className={ACCESS[i.downloadAccess].cls}>{ACCESS[i.downloadAccess].label}</Badge>
        {side === 'reviewer' && submitted && (
          <>
            <button type="button" className={link} title="View a copy stamped with your name and the time" onClick={onView}><Eye className="h-3.5 w-3.5" /> View</button>
            {i.downloadAccess === 'allowed'
              ? <a className={link} href={`${url}/download`}><Download className="h-3.5 w-3.5" /> Download</a>
              : active && (i.downloadAccess === 'view_only' || i.downloadAccess === 'declined') && !asking
                && <button type="button" className="text-xs text-slate-600 underline" onClick={() => setAsking(true)}>Ask to download</button>}
          </>
        )}
        {side === 'organization' && active && i.downloadAccess !== 'requested' && (
          <button type="button" className="text-xs text-slate-600 underline"
            onClick={() => void act(() => call(`${url}/download-access`, { method: 'POST', json: { allow: i.downloadAccess !== 'allowed' } }),
              i.downloadAccess === 'allowed' ? 'Now view only' : 'Download allowed')}>
            {i.downloadAccess === 'allowed' ? 'Make view only' : 'Allow download'}
          </button>
        )}
        {side === 'organization' && canRemove && active && (
          <button type="button" aria-label={`Remove ${i.name}`} className="text-slate-400 hover:text-rose-600"
            onClick={() => void act(() => call(url, { method: 'DELETE' }), 'Removed')}><X className="h-3.5 w-3.5" /></button>
        )}
      </div>
      {i.downloadAccess === 'requested' && (
        <div className="ml-5 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
          <p><strong>{i.downloadRequestedBy}</strong> asked to download the original: {i.downloadReason}</p>
          {side === 'organization' && active && (
            <div className="mt-1 flex gap-2">
              <Button size="sm" onClick={() => void act(() => call(`${url}/download-access`, { method: 'POST', json: { allow: true } }), 'Download allowed. They have been told.')}>Allow</Button>
              <Button size="sm" variant="outline" onClick={() => void act(() => call(`${url}/download-access`, { method: 'POST', json: { allow: false } }), 'Declined. They can still view it.')}>Decline</Button>
            </div>
          )}
          {side === 'reviewer' && <p className="mt-1">Waiting for the organisation. You can view it meanwhile.</p>}
        </div>
      )}
      {asking && (
        <div className="ml-5 flex flex-wrap items-end gap-2">
          <div className="min-w-[16rem] flex-1"><Input label="Why do you need the original file?" value={reason} onChange={(e) => setReason(e.target.value)} /></div>
          <Button size="sm" disabled={reason.trim().length < 10}
            onClick={() => void act(() => call(`${url}/download-request`, { method: 'POST', json: { reason } }).then(() => { setAsking(false); setReason('') }), 'Asked. The organisation has been told.')}>Send</Button>
          <Button size="sm" variant="ghost" onClick={() => setAsking(false)}>Cancel</Button>
        </div>
      )}
    </li>
  )
}

async function call<T = any>(path: string, init?: { method?: string; json?: unknown }): Promise<T> {
  const res = await fetch(path, {
    method: init?.method, cache: 'no-store',
    headers: init?.json !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: init?.json !== undefined ? JSON.stringify(init.json) : undefined,
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new Error(body?.error === 'mfa_required' ? 'Multi-factor sign-in required' : body?.error || `Request failed (${res.status})`)
  return body as T
}

const STATUS: Record<EvidenceRequest['status'], { label: string; cls: string }> = {
  open: { label: 'Waiting for evidence', cls: 'bg-amber-100 text-amber-800' },
  more_needed: { label: 'More needed', cls: 'bg-rose-100 text-rose-800' },
  submitted: { label: 'Submitted · to review', cls: 'bg-indigo-100 text-indigo-800' },
  accepted: { label: 'Accepted', cls: 'bg-emerald-100 text-emerald-800' },
  cancelled: { label: 'Withdrawn', cls: 'bg-slate-100 text-slate-600' },
}
const fmt = (d: string | null) => (d ? new Date(d.length === 10 ? `${d}T00:00:00` : d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '')
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)

export function EvidenceRequests({ engagementId }: { engagementId: string }) {
  const [data, setData] = useState<{ side: 'organization' | 'reviewer'; engagementStatus: string; requests: EvidenceRequest[] } | null>(null)
  const [options, setOptions] = useState<Option[]>([])
  const [error, setError] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const load = useCallback(() => call(`/api/evidence-requests?engagementId=${encodeURIComponent(engagementId)}`).then(setData, (e) => setError(e.message)), [engagementId])
  const loadOptions = useCallback(() => call<{ options: Option[] }>(`/api/evidence-requests/options?engagementId=${encodeURIComponent(engagementId)}`)
    .then((o) => setOptions(o.options), () => {}), [engagementId])
  useEffect(() => { void load() }, [load])
  useEffect(() => { if (data?.side === 'organization') void loadOptions() }, [data?.side, loadOptions])

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setMsg(null)
    try { await fn(); setMsg({ ok: true, text: ok }); await load() } catch (e) { setMsg({ ok: false, text: (e as Error).message }) }
  }
  if (error) return null // not a party to this engagement's requests: show nothing
  if (!data) return null
  const active = data.engagementStatus === 'active'
  const open = data.requests.filter((r) => r.status !== 'cancelled')
  const waiting = open.filter((r) => (data.side === 'organization' ? r.status === 'open' || r.status === 'more_needed' : r.status === 'submitted')).length

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          <Inbox className="h-4 w-4 text-emerald-600" /> Evidence requests
          {waiting > 0 && <Badge className="bg-amber-100 text-amber-800">{waiting} {data.side === 'organization' ? 'waiting for you' : 'to review'}</Badge>}
        </CardTitle>
        <p className="text-sm text-slate-500">
          {data.side === 'organization'
            ? 'Documents the reviewers asked for. Upload them to your Evidence registry (or pick ones already there), link them here and submit. Reviewers can open only what you submit to a request.'
            : 'Ask the organisation for specific documents by a due date. You can open only what it submits to your requests; every view is logged.'}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {data.side === 'reviewer' && active && <NewRequest onDone={load} send={(f) => call('/api/evidence-requests', { method: 'POST', json: { engagementId, ...f } })} />}
        {data.side === 'reviewer' && active && engagementId && <FromScope engagementId={engagementId} onDone={load} />}
        {!active && <p className="text-sm text-slate-500">This engagement is not active, so requests cannot change.</p>}
        {!open.length && <p className="text-sm text-slate-500">No evidence requested yet.</p>}
        <ul className="space-y-3">
          {data.requests.map((r) => (
            <RequestRow key={r.id} r={r} side={data.side} active={active} options={options} onRefreshOptions={loadOptions} act={act} />
          ))}
        </ul>
        {msg && <p role={msg.ok ? 'status' : 'alert'} className={msg.ok ? 'text-sm text-emerald-700' : 'text-sm text-rose-700'}>{msg.text}</p>}
      </CardContent>
    </Card>
  )
}

// Starts the list from the engagement's scope: one request per indicator in scope that has none yet.
function FromScope({ engagementId, onDone }: { engagementId: string; onDone: () => void }) {
  const [dueOn, setDueOn] = useState(inDays(14))
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <form className="flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 p-3" onSubmit={async (e) => {
      e.preventDefault()
      if (!window.confirm('Ask for evidence on every indicator in scope that has no request yet? The organisation gets one email covering all of them. You can withdraw any you do not need.')) return
      setBusy(true); setMsg(null)
      try {
        const r = await call('/api/evidence-requests', { method: 'POST', json: { engagementId, fromScope: true, dueOn } }) as { created: number; alreadyAsked: number; leftOut: number }
        setMsg({ ok: true, text: `${r.created} request(s) created${r.alreadyAsked ? `; ${r.alreadyAsked} indicator(s) already had one` : ''}${r.leftOut ? `; ${r.leftOut} left out (an engagement can have at most 100 requests)` : ''}.` }); onDone()
      } catch (err) { setMsg({ ok: false, text: (err as Error).message }) } finally { setBusy(false) }
    }}>
      <p className="w-full text-sm font-medium text-slate-700">Start the list from the engagement's scope</p>
      <div className="w-44"><Input label="Due date" type="date" min={inDays(0)} max={inDays(365)} value={dueOn} onChange={(e) => setDueOn(e.target.value)} /></div>
      <Button type="submit" size="sm" variant="outline" disabled={busy || !dueOn}>Request evidence for every indicator in scope</Button>
      {msg && <p role="status" className={`w-full text-xs ${msg.ok ? 'text-emerald-700' : 'text-rose-700'}`}>{msg.text}</p>}
    </form>
  )
}

type RequestFields = { title: string; indicatorId?: string; dueOn: string; note?: string }

/** The request form. `send` posts it (to one engagement, or to several organisations); `children` adds fields above it. */
function NewRequest({ send, onDone, children, startOpen = false, ready = true }: {
  send: (f: RequestFields) => Promise<unknown>; onDone: () => void; children?: React.ReactNode; startOpen?: boolean; ready?: boolean
}) {
  const [open, setOpen] = useState(startOpen)
  const [f, setF] = useState({ title: '', indicatorId: '', dueOn: inDays(14), note: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  if (!open) return <Button size="sm" onClick={() => setOpen(true)}><FileText className="h-4 w-4" /> Request evidence</Button>
  return (
    <form className="grid gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 sm:grid-cols-2" onSubmit={async (e) => {
      e.preventDefault()
      setBusy(true); setErr('')
      try {
        await send({ title: f.title, indicatorId: f.indicatorId || undefined, dueOn: f.dueOn, note: f.note || undefined })
        setF({ title: '', indicatorId: '', dueOn: inDays(14), note: '' }); setOpen(startOpen); onDone()
      } catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
    }}>
      {children && <div className="sm:col-span-2">{children}</div>}
      <div className="sm:col-span-2"><Input label="What do you need?" placeholder="Audited accounts 2025, signed by the auditor" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
      <Input label="Indicator or question (optional)" placeholder="e.g. L2-FIN-03" value={f.indicatorId} onChange={(e) => setF({ ...f, indicatorId: e.target.value })} />
      <Input label="Due date" type="date" min={inDays(0)} max={inDays(365)} value={f.dueOn} onChange={(e) => setF({ ...f, dueOn: e.target.value })} />
      <div className="sm:col-span-2">
        <label htmlFor="evr-note" className="mb-1 block text-sm font-medium text-slate-700">Note to the organisation (optional)</label>
        <textarea id="evr-note" rows={2} maxLength={2000} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500" />
      </div>
      {err && <p role="alert" className="text-sm text-rose-700 sm:col-span-2">{err}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" size="sm" disabled={busy || !ready || f.title.trim().length < 3 || !f.dueOn}><Send className="h-4 w-4" /> Send request</Button>
        {!startOpen && <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>}
      </div>
    </form>
  )
}

function RequestRow({ r, side, active, options, onRefreshOptions, act }: {
  r: EvidenceRequest; side: 'organization' | 'reviewer' | 'observer'; active: boolean; options: Option[]; onRefreshOptions: () => void
  act: (fn: () => Promise<unknown>, ok: string) => Promise<void>
}) {
  const [pick, setPick] = useState('')
  const [note, setNote] = useState('')
  const [viewing, setViewing] = useState<{ url: string; name: string } | null>(null)
  // Engagement reviewers have always downloaded; an independent assessor views only unless the organisation allows it.
  const [allowDl, setAllowDl] = useState(!!r.engagementId)
  const base = `/api/evidence-requests/${encodeURIComponent(r.id)}`
  const waitingOnOrg = r.status === 'open' || r.status === 'more_needed'
  const linked = new Set(r.items.map((i) => i.evidenceId))
  const choices = options.filter((o) => !linked.has(o.id))
  return (
    <li className={`rounded-xl border p-4 ${r.overdue ? 'border-rose-200 bg-rose-50/30' : 'border-slate-200'}`}>
      {viewing && <EvidenceViewer url={viewing.url} name={viewing.name} onClose={() => setViewing(null)} />}
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold text-slate-900">{r.title}</p>
        <Badge className={STATUS[r.status].cls}>{STATUS[r.status].label}</Badge>
        {r.overdue && <Badge className="bg-rose-100 text-rose-800"><Clock className="mr-1 inline h-3 w-3" />Overdue</Badge>}
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Due {fmt(r.dueOn)}{r.indicatorId ? ` · ${r.indicatorId}` : ''} · asked by {r.requestedBy} on {fmt(r.createdAt)}
      </p>
      {r.note && <p className="mt-2 text-sm text-slate-700">{r.note}</p>}
      {r.status === 'more_needed' && r.reviewNote && <p className="mt-2 rounded-lg bg-rose-50 p-2 text-sm text-rose-800"><strong>More needed:</strong> {r.reviewNote}</p>}
      {r.status === 'accepted' && r.reviewNote && <p className="mt-2 text-sm text-emerald-800">{r.reviewNote}</p>}
      {r.submissionNote && <p className="mt-2 text-sm text-slate-600"><strong>Organisation's note:</strong> {r.submissionNote}</p>}

      {r.items.length > 0 && (
        <ul className="mt-3 space-y-1">
          {r.items.map((i) => (
            <ItemRow key={i.evidenceId} i={i} base={base} side={side} active={active} canRemove={waitingOnOrg}
              submitted={r.status !== 'open'} onView={() => setViewing({ url: `${base}/items/${i.evidenceId}/view`, name: i.name })} act={act} />
          ))}
        </ul>
      )}

      {side === 'organization' && waitingOnOrg && active && (
        <div className="mt-3 space-y-2 rounded-lg bg-slate-50 p-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[14rem] flex-1">
              <Select label="Link a document from your Evidence registry" placeholder={choices.length ? 'Choose a document' : 'No documents yet: upload one first'}
                value={pick} onChange={setPick} options={choices.map((o) => ({ value: String(o.id), label: o.name }))} />
            </div>
            <label className="flex items-center gap-2 pb-2 text-sm text-slate-700" title="Otherwise the reviewer can only view a copy stamped with their name, and can ask you for permission">
              <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={allowDl} onChange={(e) => setAllowDl(e.target.checked)} /> Allow download
            </label>
            <Button size="sm" variant="outline" disabled={!pick}
              onClick={() => void act(() => call(`${base}/items`, { method: 'POST', json: { evidenceId: Number(pick), allowDownload: allowDl } }).then(() => setPick('')), allowDl ? 'Linked: download allowed' : 'Linked: view only')}>
              <Paperclip className="h-4 w-4" /> Link
            </Button>
          </div>
          <p className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <Link to="/app/workspaces" target="_blank" className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline"><Upload className="h-3.5 w-3.5" /> Upload to your Evidence registry</Link>
            <button type="button" onClick={onRefreshOptions} className="inline-flex items-center gap-1 text-slate-600 underline"><RefreshCw className="h-3.5 w-3.5" /> Refresh the list after uploading</button>
          </p>
          <Input label="Note to the reviewer (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <Button size="sm" disabled={!r.items.length}
            onClick={() => void act(() => call(`${base}/submit`, { method: 'POST', json: { note: note || undefined } }).then(() => setNote('')), 'Submitted. The reviewer has been told.')}>
            <Send className="h-4 w-4" /> Mark as submitted
          </Button>
        </div>
      )}

      {side === 'reviewer' && active && r.status === 'submitted' && (
        <div className="mt-3 space-y-2 rounded-lg bg-slate-50 p-3">
          <Input label="Note to the organisation (required to ask for more)" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => void act(() => call(`${base}/review`, { method: 'POST', json: { decision: 'accept', note: note || undefined } }).then(() => setNote('')), 'Accepted')}>
              <CheckCircle2 className="h-4 w-4" /> Accept
            </Button>
            <Button size="sm" variant="outline" disabled={!note.trim()}
              onClick={() => void act(() => call(`${base}/review`, { method: 'POST', json: { decision: 'more', note } }).then(() => setNote('')), 'Asked for more')}>
              Ask for more
            </Button>
          </div>
        </div>
      )}
      {side === 'reviewer' && active && waitingOnOrg && (
        <button type="button" className="mt-2 text-xs text-slate-500 underline"
          onClick={() => void act(() => call(`${base}/cancel`, { method: 'POST', json: {} }), 'Request withdrawn')}>Withdraw request</button>
      )}
    </li>
  )
}

/** "Evidence waiting" summary for the Engagements list: requests on my organisation, submissions to my review. */
export function EvidenceWaiting() {
  const [d, setD] = useState<{ forMyOrganisation: EvidenceRequest[]; awaitingMyReview: Array<EvidenceRequest & { organization: string }> } | null>(null)
  useEffect(() => { void call('/api/evidence-requests?mine=1').then(setD, () => {}) }, [])
  if (!d || (!d.forMyOrganisation.length && !d.awaitingMyReview.length)) return null
  const rows = [
    ...d.forMyOrganisation.map((r) => ({ r, label: `Requested from your organisation: ${r.title}`, hint: `due ${fmt(r.dueOn)}${r.overdue ? ' · overdue' : ''}` })),
    ...d.awaitingMyReview.map((r) => ({ r, label: `${r.organization} submitted: ${r.title}`, hint: 'to review' })),
  ]
  return (
    <Card className="border-amber-200">
      <CardHeader><CardTitle className="flex items-center gap-2"><Inbox className="h-4 w-4 text-amber-600" /> Evidence waiting ({rows.length})</CardTitle></CardHeader>
      <CardContent>
        <ul className="space-y-1 text-sm">
          {rows.map(({ r, label, hint }) => (
            <li key={r.id}>
              {r.engagementId
                ? <Link to="/engagements/$id" params={{ id: r.engagementId }} className="font-medium text-emerald-700 underline">{label}</Link>
                : <a href="#assessor-evidence" className="font-medium text-emerald-700 underline">{label}</a>}
              <span className={`ml-2 text-xs ${r.overdue ? 'text-rose-700' : 'text-slate-500'}`}>{hint}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

type AssessorRequest = EvidenceRequest & { organization: string; side: 'organization' | 'reviewer' | 'observer'; active: boolean }
type AssessedOrg = { id: string; name: string }

/**
 * Evidence requests from an organisation's independent assessor (no engagement). The organisation answers
 * here; the assessor asks and reviews here. Hidden when the caller has none and assesses no organisation.
 */
export function AssessorEvidence() {
  const [rows, setRows] = useState<AssessorRequest[] | null>(null)
  const [orgs, setOrgs] = useState<AssessedOrg[]>([])
  const [options, setOptions] = useState<Option[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [orgId, setOrgId] = useState('')
  const load = useCallback(() => call<{ requests: AssessorRequest[] }>('/api/evidence-requests?assessor=1').then((d) => setRows(d.requests), () => setRows([])), [])
  const answering = rows?.find((r) => r.side === 'organization')?.orgId
  const loadOptions = useCallback(() => {
    if (answering) void call<{ options: Option[] }>(`/api/evidence-requests/options?orgId=${encodeURIComponent(answering)}`).then((o) => setOptions(o.options), () => {})
  }, [answering])
  useEffect(() => { void load(); void call<{ organisations: AssessedOrg[] }>('/api/evidence-requests/assessor-orgs').then((d) => setOrgs(d.organisations), () => {}) }, [load])
  useEffect(() => { loadOptions() }, [loadOptions])
  if (!rows || (!rows.length && !orgs.length)) return null
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setMsg(null)
    try { await fn(); setMsg({ ok: true, text: ok }); await load() } catch (e) { setMsg({ ok: false, text: (e as Error).message }) }
  }
  return (
    <div id="assessor-evidence" className="scroll-mt-20"><Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Inbox className="h-4 w-4 text-emerald-600" /> Evidence for your independent assessment</CardTitle>
        <p className="text-sm text-slate-500">
          Documents an independent assessor asked for. The organisation uploads them to its Evidence registry, links them here and submits;
          the assessor can view only what is submitted to a request, on CRAFT and stamped with their name and the time; they cannot download it, and every view is logged.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {orgs.length > 0 && (
          <NewRequest onDone={load} ready={!!orgId}
            send={(f) => call('/api/evidence-requests', { method: 'POST', json: { orgId, ...f } })}>
            <Select label="Organisation" placeholder="Choose an organisation you assess" value={orgId} onChange={setOrgId}
              options={orgs.map((o) => ({ value: o.id, label: o.name }))} />
          </NewRequest>
        )}
        {!rows.length && <p className="text-sm text-slate-500">No evidence requested yet.</p>}
        <ul className="space-y-3">
          {rows.map((r) => (
            <div key={r.id}>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{r.organization}</p>
              <RequestRow r={r} side={r.side} active={r.active} options={options} onRefreshOptions={loadOptions} act={act} />
            </div>
          ))}
        </ul>
        {msg && <p role={msg.ok ? 'status' : 'alert'} className={msg.ok ? 'text-sm text-emerald-700' : 'text-sm text-rose-700'}>{msg.text}</p>}
      </CardContent>
    </Card></div>
  )
}

/** Super Admin: ask organisations for evidence in an independent assessor's name, and follow what they sent. */
export function RequestEvidenceForAssessor() {
  const [assessor, setAssessor] = useState('')
  const email = assessor.trim().toLowerCase()
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  const [orgs, setOrgs] = useState<AssessedOrg[] | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [rows, setRows] = useState<AssessorRequest[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const loadRows = useCallback(() => {
    if (valid) void call<{ requests: AssessorRequest[] }>(`/api/evidence-requests?assessor=1&for=${encodeURIComponent(email)}`).then((d) => setRows(d.requests), () => setRows([]))
  }, [email, valid])
  useEffect(() => {
    setOrgs(null); setRows([]); setMsg(null)
    if (!valid) return
    void call<{ organisations: AssessedOrg[] }>(`/api/evidence-requests/assessor-orgs?assessor=${encodeURIComponent(email)}`)
      .then((d) => { setOrgs(d.organisations); setPicked(new Set(d.organisations.map((o) => o.id))) }, (e) => setMsg({ ok: false, text: e.message }))
    loadRows()
  }, [email, valid, loadRows])
  const send = async (f: RequestFields) => {
    const failed: string[] = []
    for (const id of picked) {
      try { await call('/api/evidence-requests', { method: 'POST', json: { orgId: id, onBehalfOf: email, ...f } }) } catch (e) { failed.push(`${orgs?.find((o) => o.id === id)?.name ?? id}: ${(e as Error).message}`) }
    }
    const sent = picked.size - failed.length
    setMsg(failed.length ? { ok: false, text: `Sent to ${sent}. Not sent: ${failed.join('; ')}` } : { ok: true, text: `Sent to ${sent} organisation${sent === 1 ? '' : 's'}. They have been emailed; replies go to ${email}.` })
    if (failed.length && !sent) throw new Error('Nothing was sent')
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Inbox className="h-4 w-4 text-emerald-600" /> Request evidence for an independent assessor</CardTitle>
        <p className="text-sm text-slate-500">
          Ask the organisations an independent assessor assesses to upload evidence. The email says the request comes from the assessor and
          that you sent it on their behalf; replies go to the assessor, who reviews what is submitted. Reminders go out when a request is overdue.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <Input label="Independent assessor's email" placeholder="assessor@example.com" value={assessor} onChange={(e) => setAssessor(e.target.value)} />
        {valid && orgs && !orgs.length && <p className="text-sm text-amber-700">This person is not the independent assessor of any organisation yet. Organisations name them by accepting the assessor's invitation.</p>}
        {valid && orgs && orgs.length > 0 && (
          <NewRequest startOpen ready={picked.size > 0} send={send} onDone={loadRows}>
            <fieldset className="space-y-1">
              <legend className="mb-1 text-sm font-medium text-slate-700">Organisations ({picked.size} of {orgs.length})</legend>
              {orgs.map((o) => (
                <label key={o.id} className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={picked.has(o.id)}
                    onChange={(e) => { const n = new Set(picked); if (e.target.checked) n.add(o.id); else n.delete(o.id); setPicked(n) }} />
                  {o.name}
                </label>
              ))}
            </fieldset>
          </NewRequest>
        )}
        {msg && <p role={msg.ok ? 'status' : 'alert'} className={msg.ok ? 'text-sm text-emerald-700' : 'text-sm text-rose-700'}>{msg.text}</p>}
        {rows.length > 0 && (
          <ul className="space-y-3">
            {rows.map((r) => (
              <div key={r.id}>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{r.organization}</p>
                <RequestRow r={r} side="observer" active={r.active} options={[]} onRefreshOptions={() => {}} act={async () => {}} />
              </div>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
