import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { BadgeCheck, Search } from 'lucide-react'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Tabs } from '../components/ui'
import { ValidatorFeedback } from '../components/ValidatorFeedback'
import { trackEvent } from '../lib/analytics'
import { FIRM_KINDS, natureOptions, type FirmKind } from '../lib/validatorDirectory'

// Validator system PR 1: the signed-in three-way directory (validators,
// validator firms, funding partners, opted-in organisations) and the forms for
// a person's own profiles. Every rule is enforced by /api/directory and
// /api/firms; this page only reflects what the server allows.

type Kind = 'validators' | 'firms' | 'organizations'
type Me = {
  email: string
  isAdmin: boolean
  isFunder: boolean
  canBrowseOrganizations: boolean
  validator: null | {
    id: string; name: string; bio: string; competencies: string[]; frameworks: string[]; countries: string[]; languages: string[]
    accreditation: string; level: string; badges?: Array<{ key: string; name: string }>; specialisms?: Array<{ key: string; name: string }>; credentials: Array<{ id: string; body: string; membershipNumber: string; status: string }>
  }
  firms: Array<FirmProfile & { role: string }>
  invitations: Array<{ id: string; name: string; kind: FirmKind }>
  organization: null | { name: string; id: string | null; listed: boolean; summary: string }
  proposals: Array<{ id: string; proposedBy: string; summary: string; createdAt: string }>
}
type FirmProfile = {
  id: string; kind: FirmKind; name: string; nature: string; summary: string; competencies: string[]
  countries: string[]; sectors: string[]; ticketSize: string | null; teamSize: number
}

async function api<T = any>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(path, {
    ...init, cache: 'no-store',
    headers: init?.json !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: init?.json !== undefined ? JSON.stringify(init.json) : undefined,
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new Error(body?.error === 'mfa_required' ? 'Multi-factor sign-in required' : body?.error || `Request failed (${res.status})`)
  return body as T
}

const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)
const joined = (l?: string[] | null) => (l ?? []).join(', ')
const KIND_LABEL: Record<FirmKind, string> = { validator_firm: 'Validator firm', funding_partner: 'Funding partner' }
const ACCREDITATION_STYLE: Record<string, string> = {
  accredited: 'bg-emerald-100 text-emerald-800', lapsed: 'bg-amber-100 text-amber-800',
  registered: 'bg-slate-100 text-slate-700', suspended: 'bg-rose-100 text-rose-800',
}
const ACCREDITATION_LABEL: Record<string, string> = { accredited: 'CRAFT-accredited', lapsed: 'Accreditation lapsed', registered: 'Registered', suspended: 'Suspended' }

// A firm's own title for the person is shown with the firm, never as the CRAFT level.
const firmWithTitle = (f: { name: string; title?: string | null }) => (f.title ? `${f.name} (${f.title === 'lead' ? 'Lead' : 'Senior'} there)` : f.name)

function Accreditation({ value, level, badges, specialisms }: { value: string; level?: string; badges?: Array<{ key: string; name: string }>; specialisms?: Array<{ key: string; name: string }> }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      <Badge className={ACCREDITATION_STYLE[value] ?? ''}>{ACCREDITATION_LABEL[value] ?? value}</Badge>
      {level && <Badge variant="outline" className="text-slate-600">{level}</Badge>}
      {specialisms?.map((s) => <Badge key={s.key} className="bg-emerald-100 text-emerald-800">Specialist: {s.name}</Badge>)}
      {badges?.map((b) => <Badge key={b.key} className="bg-indigo-100 text-indigo-800">{b.name}</Badge>)}
    </span>
  )
}

function Textarea({ label, value, onChange, rows = 3 }: { label: string; value: string; onChange: (v: string) => void; rows?: number }) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500" />
    </label>
  )
}

function Status({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null
  return <p role="status" className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-rose-700'}`}>{msg.text}</p>
}

export function DirectoryPage() {
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('search')
  const reload = () => api<Me>('/api/directory/me').then(setMe, (e) => setError(e.message))
  useEffect(() => { void reload() }, [])

  return (
    <div className="space-y-6">
      <div>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-500"><Search className="h-4 w-4 text-emerald-600" /> Independent validation</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-emerald-900">Validator Directory</h1>
        <p className="mt-1 text-sm text-slate-500">Find validators, validator firms and funding partners. Profiles show professional details only — never scores, evidence or contact details.</p>
      </div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <Tabs tabs={[{ id: 'search', label: 'Search' }, { id: 'profile', label: 'My profiles' }]} active={tab} onChange={setTab} />
      {me && tab === 'search' && <SearchPanel me={me} />}
      {me && tab === 'profile' && <MyProfiles me={me} reload={reload} />}
    </div>
  )
}

function SearchPanel({ me }: { me: Me }) {
  const [type, setType] = useState('validators')
  const [q, setQ] = useState('')
  const [country, setCountry] = useState('')
  const [results, setResults] = useState<any[] | null>(null)
  const [error, setError] = useState('')
  const run = async (e?: React.FormEvent) => {
    e?.preventDefault()
    setError('')
    try {
      const found = await api<any[]>(`/api/directory/search?${new URLSearchParams({ type, q, country })}`)
      setResults(found)
      // Only the kind searched and whether anything matched; never the keywords or country.
      if (e) void trackEvent({ event: 'directory_search', type: type as 'validators' | 'firms' | 'funders' | 'organizations', has_results: found.length > 0 })
    } catch (err: any) { setError(err.message) }
  }
  useEffect(() => { void run() }, [type])
  const types = [
    { value: 'validators', label: 'Validators' }, { value: 'firms', label: 'Validator firms' }, { value: 'funders', label: 'Funding partners' },
    ...(me.canBrowseOrganizations ? [{ value: 'organizations', label: 'Organisations (opted in)' }] : []),
  ]
  const kindFor = (t: string): Kind => (t === 'validators' ? 'validators' : t === 'organizations' ? 'organizations' : 'firms')
  return (
    <div className="space-y-4">
      <form onSubmit={run} className="grid gap-3 sm:grid-cols-[12rem_1fr_12rem_auto] sm:items-end">
        <Select label="Looking for" options={types} value={type} onChange={setType} />
        <Input label="Keywords" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, competency, sector…" />
        <Input label="Country" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. Kenya" />
        <Button type="submit">Search</Button>
      </form>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {results && !results.length && <p className="text-sm text-slate-500">No profiles match.</p>}
      <ul className="grid gap-3 md:grid-cols-2">
        {results?.map((r) => (
          <li key={r.id}>
            <Link to="/directory/$kind/$id" params={{ kind: kindFor(type), id: r.id }} className="block h-full rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500">
              <p className="font-semibold text-slate-800">{r.name}</p>
              <p className="mt-0.5 text-sm text-slate-500">
                {type === 'validators' ? joined(r.firms?.map(firmWithTitle)) || 'Independent' : type === 'organizations' ? [r.country, r.sector].filter(Boolean).join(' · ') : r.nature}
              </p>
              {type === 'validators' && <div className="mt-2"><Accreditation value={r.accreditation} level={r.level} badges={r.badges} specialisms={r.specialisms} /></div>}
              {type === 'organizations' && r.currentRung != null && <p className="mt-2 text-sm text-slate-600">Capital Readiness rung {r.currentRung} (self-assessed)</p>}
              {(r.competencies?.length || r.countries?.length) ? <p className="mt-2 text-xs text-slate-500">{[joined(r.competencies), joined(r.countries)].filter(Boolean).join(' · ')}</p> : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function MyProfiles({ me, reload }: { me: Me; reload: () => void }) {
  return (
    <div className="space-y-6">
      {me.invitations.map((inv) => (
        <Card key={inv.id} className="border-amber-200 bg-amber-50/50">
          <CardContent className="flex flex-wrap items-center gap-3 pt-6">
            <p className="text-sm text-slate-700">{inv.name} ({KIND_LABEL[inv.kind]}) added you to its team.</p>
            <Button size="sm" onClick={() => void api('/api/firms', { method: 'PUT', json: { firmId: inv.id, email: me.email, status: 'active' } }).then(reload)}>Accept</Button>
          </CardContent>
        </Card>
      ))}
      <ValidatorForm me={me} reload={reload} />
      {me.firms.map((f) => <FirmForm key={f.id} firm={f} reload={reload} />)}
      <FirmForm reload={reload} />
      <OrgListing me={me} reload={reload} />
      <ProposalsCard />
    </div>
  )
}

function ValidatorForm({ me, reload }: { me: Me; reload: () => void }) {
  const v = me.validator
  const [f, setF] = useState({ name: v?.name ?? '', bio: v?.bio ?? '', competencies: joined(v?.competencies), frameworks: joined(v?.frameworks), countries: joined(v?.countries), languages: joined(v?.languages) })
  const [cred, setCred] = useState({ body: '', membershipNumber: '' })
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); setMsg({ ok: true, text: ok }); reload() } catch (e: any) { setMsg({ ok: false, text: e.message }) }
  }
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  return (
    <Card>
      <CardHeader>
        <CardTitle>My validator profile</CardTitle>
        <p className="text-sm text-slate-500">Anyone can register as a validator. Accreditation is earned only by completing the <Link to="/training" className="text-emerald-700 underline">training and assessment</Link>, and renewed each year. It cannot be granted by anyone.</p>
        {v && <div className="mt-2"><Accreditation value={v.accreditation} level={v.level} badges={v.badges} specialisms={v.specialisms} /></div>}
      </CardHeader>
      <CardContent className="space-y-3">
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
          e.preventDefault()
          void act(async () => {
            await api('/api/directory/me/validator', { method: 'PUT', json: { name: f.name, bio: f.bio, competencies: list(f.competencies), frameworks: list(f.frameworks), countries: list(f.countries), languages: list(f.languages) } })
            if (!v) void trackEvent({ event: 'validator_profile_created' })
          }, 'Profile saved')
        }}>
          <Input label="Professional name" required value={f.name} onChange={set('name')} />
          <Input label="Competencies (comma-separated)" value={f.competencies} onChange={set('competencies')} />
          <Input label="Frameworks" value={f.frameworks} onChange={set('frameworks')} placeholder="CRAFT Capital Readiness Ladder" />
          <Input label="Countries" value={f.countries} onChange={set('countries')} />
          <Input label="Languages" value={f.languages} onChange={set('languages')} />
          <div className="sm:col-span-2"><Textarea label="Bio" value={f.bio} onChange={(bio) => setF({ ...f, bio })} /></div>
          <div><Button type="submit">{v ? 'Save profile' : 'Create validator profile'}</Button></div>
        </form>
        {v && (
          <div className="flex flex-wrap items-center gap-2">
            {confirmDelete ? (
              <>
                <span className="text-sm text-slate-600">Delete your validator profile and memberships? Finalised validations keep their records.</span>
                <Button type="button" variant="destructive" onClick={() => void act(() => api('/api/directory/me/validator', { method: 'DELETE' }).then(() => setConfirmDelete(false)), 'Profile deleted')}>Yes, delete</Button>
                <Button type="button" variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Button>
              </>
            ) : (
              <Button type="button" variant="ghost" onClick={() => setConfirmDelete(true)}>Delete my validator profile</Button>
            )}
          </div>
        )}
        {v && (
          <div className="border-t border-slate-100 pt-3">
            <h4 className="text-sm font-semibold text-slate-700">Professional memberships</h4>
            <p className="text-xs text-slate-500">Membership numbers are shown on your public profile so anyone can check them on the body's register. They show as self-declared until the CRAFT programme team verifies them.</p>
            <ul className="mt-2 space-y-1">
              {v.credentials.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-2 text-sm">
                  {c.body} · {c.membershipNumber}
                  <Badge className={c.status === 'verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}>{c.status}</Badge>
                  <Button type="button" size="sm" variant="ghost" onClick={() => void act(() => api(`/api/directory/me/credentials/${c.id}`, { method: 'DELETE' }), 'Membership removed')}>Remove</Button>
                </li>
              ))}
            </ul>
            <form className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={(e) => {
              e.preventDefault()
              void act(() => api('/api/directory/me/credentials', { method: 'POST', json: cred }).then(() => setCred({ body: '', membershipNumber: '' })), 'Membership added')
            }}>
              <Input label="Professional body" required value={cred.body} onChange={(e) => setCred({ ...cred, body: e.target.value })} placeholder="e.g. ICAN, ACCA" />
              <Input label="Membership number" required value={cred.membershipNumber} onChange={(e) => setCred({ ...cred, membershipNumber: e.target.value })} />
              <Button type="submit" variant="outline">Add</Button>
            </form>
          </div>
        )}
        <Status msg={msg} />
      </CardContent>
    </Card>
  )
}

function FirmForm({ firm, reload }: { firm?: FirmProfile & { role: string }; reload: () => void }) {
  const [kind, setKind] = useState<FirmKind>(firm?.kind ?? 'validator_firm')
  const [f, setF] = useState({ name: firm?.name ?? '', nature: firm?.nature ?? '', summary: firm?.summary ?? '', competencies: joined(firm?.competencies), countries: joined(firm?.countries), sectors: joined(firm?.sectors), ticketSize: firm?.ticketSize ?? '' })
  const [seats, setSeats] = useState<Array<{ email: string; role: string; status: string; seniority?: string | null }>>([])
  const [seat, setSeat] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const owner = !firm || firm.role === 'owner'
  const loadSeats = () => { if (firm) void api(`/api/firms?firmId=${encodeURIComponent(firm.id)}`).then(setSeats, () => {}) }
  useEffect(loadSeats, [firm?.id])
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); setMsg({ ok: true, text: ok }); loadSeats(); reload() } catch (e: any) { setMsg({ ok: false, text: e.message }) }
  }
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const funder = kind === 'funding_partner'
  const payload = { name: f.name, nature: f.nature, summary: f.summary, competencies: list(f.competencies), countries: list(f.countries), sectors: list(f.sectors), ticketSize: f.ticketSize || null }
  return (
    <Card>
      <CardHeader>
        <CardTitle>{firm ? `${KIND_LABEL[firm.kind]}: ${firm.name}` : 'Register a validator firm or funding partner'}</CardTitle>
        {firm && <Link to="/directory/$kind/$id" params={{ kind: 'firms', id: firm.id }} className="text-sm text-emerald-700 hover:underline">View directory profile</Link>}
      </CardHeader>
      <CardContent className="space-y-3">
        <fieldset disabled={!owner} className="grid gap-3 sm:grid-cols-2">
          {!firm && <Select label="Profile type" options={FIRM_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))} value={kind} onChange={(k) => { setKind(k as FirmKind); setF({ ...f, nature: '' }) }} />}
          <Input label="Name" required value={f.name} onChange={set('name')} />
          <Select label={funder ? 'Investor type' : 'Nature'} placeholder="Choose…" options={natureOptions(kind).map((n) => ({ value: n, label: n }))} value={f.nature} onChange={(nature) => setF({ ...f, nature })} />
          <Input label={funder ? 'Focus areas' : 'Competencies'} value={f.competencies} onChange={set('competencies')} />
          <Input label="Countries" value={f.countries} onChange={set('countries')} />
          {funder && <Input label="Focus sectors" value={f.sectors} onChange={set('sectors')} />}
          {funder && <Input label="Ticket size (optional)" value={f.ticketSize} onChange={set('ticketSize')} placeholder="e.g. USD 50k–500k" />}
          <div className="sm:col-span-2"><Textarea label="Summary" value={f.summary} onChange={(summary) => setF({ ...f, summary })} /></div>
          <div>
            <Button type="button" onClick={() => void act(
              () => firm ? api('/api/firms', { method: 'PATCH', json: { firmId: firm.id, ...payload } }) : api('/api/firms', { method: 'POST', json: { kind, ...payload } }).then(() => setF({ name: '', nature: '', summary: '', competencies: '', countries: '', sectors: '', ticketSize: '' })),
              firm ? 'Profile saved' : 'Profile created',
            )}>{firm ? 'Save' : 'Create profile'}</Button>
          </div>
        </fieldset>
        {firm && (
          <div className="border-t border-slate-100 pt-3">
            <h4 className="text-sm font-semibold text-slate-700">{funder ? 'Staff' : 'Team members'}</h4>
            <ul className="mt-1 space-y-1 text-sm">
              {seats.map((s) => (
                <li key={s.email} className="flex flex-wrap items-center gap-2">
                  {s.email} <Badge variant="outline" className="text-slate-500">{s.role === 'owner' ? 'moderator' : 'member'}</Badge>
                  {s.status !== 'active' && <Badge className="bg-amber-100 text-amber-800">{s.status}</Badge>}
                  {!funder && (owner && s.status === 'active'
                    ? <select aria-label={`Title for ${s.email}`} className="rounded border border-slate-300 px-1 py-0.5 text-xs" value={s.seniority ?? ''}
                        onChange={(e) => void act(() => api('/api/firms', { method: 'PUT', json: { firmId: firm.id, email: s.email, seniority: e.target.value || null } }), 'Title saved')}>
                        <option value="">No title</option><option value="senior">Senior</option><option value="lead">Lead</option>
                      </select>
                    : s.seniority && <Badge variant="outline" className="text-slate-600">{s.seniority === 'lead' ? 'Lead' : 'Senior'}</Badge>)}
                  {owner && s.role !== 'owner' && <Button size="sm" variant="ghost" onClick={() => void act(() => api(`/api/firms?firmId=${encodeURIComponent(firm.id)}&email=${encodeURIComponent(s.email)}`, { method: 'DELETE' }), 'Removed')}>Remove</Button>}
                  {owner && s.status === 'active' && <Button size="sm" variant="ghost" onClick={() => void act(() => api('/api/firms', { method: 'PUT', json: { firmId: firm.id, email: s.email, role: s.role === 'owner' ? 'consultant' : 'owner' } }), s.role === 'owner' ? 'No longer a moderator' : 'Now a moderator')}>{s.role === 'owner' ? 'Remove as moderator' : 'Make moderator'}</Button>}
                </li>
              ))}
            </ul>
            {owner && (
              <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={(e) => {
                e.preventDefault()
                void act(() => api('/api/firms', { method: 'PUT', json: { firmId: firm.id, email: seat } }).then(() => setSeat('')), 'Member added')
              }}>
                <div className="min-w-[14rem] flex-1"><Input label="Add by email" type="email" required value={seat} onChange={(e) => setSeat(e.target.value)} /></div>
                <Button type="submit" variant="outline">Add</Button>
              </form>
            )}
          </div>
        )}
        <Status msg={msg} />
      </CardContent>
    </Card>
  )
}

function OrgListing({ me, reload }: { me: Me; reload: () => void }) {
  const [listed, setListed] = useState(me.organization?.listed ?? false)
  const [summary, setSummary] = useState(me.organization?.summary ?? '')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  if (!me.organization) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle>Organisation listing: {me.organization.name}</CardTitle>
        <p className="text-sm text-slate-500">Off by default. When on, signed-in funding partners can find a brief profile: name, country, sector, your self-assessed Capital Readiness rung and this summary. Never scores, evidence or comments.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <input type="checkbox" checked={listed} onChange={(e) => setListed(e.target.checked)} className="h-4 w-4 accent-emerald-600" />
          List my organisation in the directory
        </label>
        <Textarea label="Brief summary" value={summary} onChange={setSummary} rows={2} />
        <Button onClick={async () => {
          try { await api('/api/directory/me/organization', { method: 'PUT', json: { listed, summary } }); setMsg({ ok: true, text: listed ? 'Listed' : 'Not listed' }); reload() } catch (e: any) { setMsg({ ok: false, text: e.message }) }
        }}>Save listing</Button>
        <Status msg={msg} />
        {me.proposals.length > 0 && (
          <div className="space-y-3 border-t border-slate-100 pt-3">
            <h4 className="text-sm font-semibold text-slate-700">Proposed listings awaiting your decision</h4>
            <p className="text-xs text-slate-500">A consultant with access to your organisation suggested this listing. It is not live until you approve it.</p>
            {me.proposals.map((p) => <ProposalDecision key={p.id} proposal={p} reload={reload} />)}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function ProposalDecision({ proposal, reload }: { proposal: Me['proposals'][number]; reload: () => void }) {
  const [summary, setSummary] = useState(proposal.summary)
  const [reason, setReason] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const decide = async (action: 'approve' | 'reject') => {
    try {
      await api(`/api/directory/proposals/${proposal.id}/${action}`, { method: 'POST', json: action === 'approve' ? { summary } : { reason } })
      reload()
    } catch (e: any) { setMsg({ ok: false, text: e.message }) }
  }
  return (
    <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/50 p-3">
      <p className="text-xs text-slate-600">Proposed by {proposal.proposedBy}</p>
      <Textarea label="Summary (you can edit it before approving)" value={summary} onChange={setSummary} rows={2} />
      <Input label="Reason for rejecting (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={!summary.trim()} onClick={() => void decide('approve')}>Approve and list</Button>
        <Button size="sm" variant="outline" onClick={() => void decide('reject')}>Reject</Button>
      </div>
      <Status msg={msg} />
    </div>
  )
}

// A consultant with an active access grant proposes a listing for a client organisation.
function ProposalsCard() {
  const [orgs, setOrgs] = useState<string[]>([])
  const [mine, setMine] = useState<Array<{ id: string; orgName: string; summary: string; status: string; reason: string | null }>>([])
  const [orgId, setOrgId] = useState('')
  const [summary, setSummary] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const load = () => {
    void api<Me>('/api/directory/me').then(async (m) => {
      const grants = await api<Array<{ orgId: string; status: string }>>(`/api/access-grants?grantee=${encodeURIComponent(m.email)}`).catch(() => [])
      setOrgs([...new Set(grants.filter((g) => g.status === 'active').map((g) => g.orgId))])
    }, () => {})
    void api('/api/directory/proposals').then(setMine, () => {})
  }
  useEffect(load, [])
  if (!orgs.length && !mine.length) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle>Propose a listing for a client organisation</CardTitle>
        <p className="text-sm text-slate-500">You can only suggest a draft summary. The organisation's own staff decide whether it goes live.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {orgs.length > 0 && (
          <form className="grid gap-3" onSubmit={(e) => {
            e.preventDefault()
            void api('/api/directory/proposals', { method: 'POST', json: { orgId, summary } })
              .then(() => { setMsg({ ok: true, text: 'Proposal sent to the organisation' }); setSummary(''); load() }, (err) => setMsg({ ok: false, text: err.message }))
          }}>
            <Select label="Organisation" placeholder="Choose…" options={orgs.map((o) => ({ value: o, label: o }))} value={orgId} onChange={setOrgId} />
            <Textarea label="Draft summary" value={summary} onChange={setSummary} rows={2} />
            <div><Button type="submit" disabled={!orgId || !summary.trim()}>Send proposal</Button></div>
          </form>
        )}
        <Status msg={msg} />
        <ul className="space-y-1 text-sm">
          {mine.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2">
              {p.orgName} <Badge variant="outline" className="text-slate-600">{p.status}</Badge>
              {p.reason && <span className="text-xs text-slate-500">“{p.reason}”</span>}
              {p.status === 'pending' && <Button size="sm" variant="ghost" onClick={() => void api(`/api/directory/proposals/${p.id}`, { method: 'DELETE' }).then(load)}>Withdraw</Button>}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

// Brief profile page: /directory/$kind/$id
export function DirectoryProfilePage({ kind, id }: { kind: string; id: string }) {
  const [p, setP] = useState<any>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [error, setError] = useState('')
  const load = () => api(`/api/directory/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`).then(setP, (e) => setError(e.message))
  useEffect(() => {
    void load()
    void api<Me>('/api/directory/me').then((m) => setIsAdmin(m.isAdmin), () => {})
  }, [kind, id])
  if (error) return <p role="alert" className="text-sm text-rose-700">{error}</p>
  if (!p) return <p className="text-sm text-slate-500">Loading…</p>
  const tags = (label: string, l?: string[] | null) => l?.length ? <p className="text-sm"><span className="font-medium text-slate-700">{label}:</span> {joined(l)}</p> : null
  return (
    <div className="space-y-6">
      <Link to="/directory" className="text-sm text-emerald-700 hover:underline">← Directory</Link>
      <a href={`/engagements?${new URLSearchParams(kind === 'validators' ? { validatorId: id } : kind === 'organizations' ? { organizationProfileId: id } : { [p?.kind === 'funding_partner' ? 'funderFirmId' : 'validatorFirmId']: id })}`} className="ml-4 text-sm font-semibold text-emerald-700 hover:underline">Start an engagement</a>
      <Card>
        <CardHeader>
          <h1 className="font-display text-2xl font-bold text-emerald-900">{p.name}</h1>
          <p className="text-sm text-slate-500">
            {kind === 'validators' ? (p.firms?.length ? p.firms.map(firmWithTitle).join(', ') : 'Independent validator')
              : kind === 'organizations' ? [p.country, p.sector].filter(Boolean).join(' · ') : `${KIND_LABEL[p.kind as FirmKind]} · ${p.nature}`}
          </p>
          {kind === 'validators' && <div className="mt-2"><Accreditation value={p.accreditation} level={p.level} badges={p.badges} specialisms={p.specialisms} /></div>}
          {kind === 'validators' && p.accreditedUntil && p.accreditation !== 'registered' && (
            <p className="mt-1 text-xs text-slate-500">{p.accreditation === 'lapsed' ? 'Accreditation lapsed on' : 'Accredited until'} {new Date(p.accreditedUntil).toLocaleDateString()}</p>
          )}
        </CardHeader>
        <CardContent className="space-y-2">
          {(p.bio || p.summary) && <p className="whitespace-pre-line text-sm text-slate-700">{p.bio || p.summary}</p>}
          {kind === 'organizations' && <p className="text-sm">Capital Readiness rung: {p.currentRung ?? '—'} <span className="text-slate-500">(self-assessed)</span></p>}
          {tags(kind === 'validators' ? 'Competencies' : p.kind === 'funding_partner' ? 'Focus areas' : 'Competencies', p.competencies)}
          {tags('Frameworks', p.frameworks)}
          {tags('Countries', p.countries)}
          {tags('Languages', p.languages)}
          {tags('Focus sectors', p.sectors)}
          {p.ticketSize && <p className="text-sm"><span className="font-medium text-slate-700">Ticket size:</span> {p.ticketSize}</p>}
          {kind === 'firms' && p.rating?.count > 0 && <p className="text-sm text-slate-600">Rated {p.rating.average} out of 5 from {p.rating.count} {p.rating.count === 1 ? 'rating' : 'ratings'} of its validators’ work</p>}
          {kind === 'firms' && <p className="text-sm text-slate-600">{p.teamSize} {p.kind === 'funding_partner' ? 'staff' : 'team members'}</p>}
          {p.team?.length > 0 && (
            <ul className="text-sm">{p.team.map((t: any) => <li key={t.id}><Link to="/directory/$kind/$id" params={{ kind: 'validators', id: t.id }} className="text-emerald-700 hover:underline">{t.name}</Link></li>)}</ul>
          )}
          {p.credentials?.length > 0 && (
            <div>
              <h2 className="mt-2 text-sm font-semibold text-slate-700">Professional memberships</h2>
              <ul className="space-y-1">
                {p.credentials.map((c: any) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-2 text-sm">
                    {c.body} · {c.membershipNumber}
                    <Badge className={c.status === 'verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}>
                      {c.status === 'verified' && <BadgeCheck className="mr-1 h-3 w-3" />}{c.status}
                    </Badge>
                    {isAdmin && <Button size="sm" variant="ghost" onClick={() => void api(`/api/directory/admin/credentials/${c.id}`, { method: 'PUT', json: { verified: c.status !== 'verified' } }).then(load, (e) => setError(e.message))}>
                      {c.status === 'verified' ? 'Mark self-declared' : 'Mark verified'}
                    </Button>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>
      {kind === 'validators' && p.quality && <ValidatorFeedback quality={p.quality} isAdmin={isAdmin} onChanged={load} />}
      {isAdmin && kind === 'validators' && <AccreditationAdmin profile={p} onDone={load} />}
    </div>
  )
}

function AccreditationAdmin({ profile, onDone }: { profile: any; onDone: () => void }) {
  const suspended = profile.accreditation === 'suspended'
  const [reason, setReason] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Suspension (platform admin)</CardTitle>
        <p className="text-sm text-slate-500">Accreditation is earned through the training programme and cannot be granted here. You can suspend a validator, or reinstate one (which restores only what they already earned), with a recorded reason.</p>
        {profile.accreditationReason && <p className="text-sm text-slate-500">Last recorded reason: {profile.accreditationReason}</p>}
      </CardHeader>
      <CardContent className="grid gap-3">
        <Textarea label="Reason (recorded in the audit log)" value={reason} onChange={setReason} rows={2} />
        <div>
          <Button disabled={!reason.trim()} variant={suspended ? 'primary' : 'outline'} onClick={async () => {
            try {
              await api(`/api/directory/admin/validators/${profile.id}`, { method: 'PUT', json: { status: suspended ? 'registered' : 'suspended', reason } })
              setMsg({ ok: true, text: suspended ? 'Reinstated' : 'Suspended' }); setReason(''); onDone()
            } catch (e: any) { setMsg({ ok: false, text: e.message }) }
          }}>{suspended ? 'Reinstate' : 'Suspend'}</Button>
        </div>
        <Status msg={msg} />
        <div className="border-t border-slate-200 pt-3">
          <p className="text-sm font-medium text-slate-700">CRAFT title: {profile.level}</p>
          <p className="text-xs text-slate-500">Senior and Lead are awarded here, never automatically, and show only while accreditation is current. Uses the reason above.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {([['senior', 'Award Senior'], ['lead', 'Award Lead'], [null, 'Remove title']] as const).map(([seniority, label]) => (
              <Button key={label} size="sm" variant="outline" disabled={!reason.trim()} onClick={async () => {
                try {
                  await api(`/api/directory/admin/validators/${profile.id}`, { method: 'PUT', json: { seniority, reason } })
                  setMsg({ ok: true, text: 'Title saved' }); setReason(''); onDone()
                } catch (e: any) { setMsg({ ok: false, text: e.message }) }
              }}>{label}</Button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
