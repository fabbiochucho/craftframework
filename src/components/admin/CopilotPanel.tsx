import { useCallback, useEffect, useState } from 'react'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from '../ui'
import { TEMPLATE_KINDS } from '../../lib/copilot'
import { useAuthCtx } from '../../lib/context'

type Template = { id: number; title: string; kind: string; domains: string[]; keywords: string[]; archetypes: string[]; countries: string[]; body: string; source: string; status: string; createdBy: string; approvedBy: string | null }
type Status = { enabled: boolean; model: string; templates: { draft: number; approved: number; retired: number }; curators: number; waiting: number; starterAvailable: number }
type Question = { id: number; orgId: string; domainName: string; note: string; createdAt: string }

const split = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)
const blank = { title: '', kind: 'sop', domains: '', keywords: '', archetypes: '', countries: '', body: '', source: '' }

// Admin → Copilot: curate the approved template library (a second curator approves each one) and answer questions the
// library did not cover. Only approved templates are ever given to the model.
export function CopilotPanel() {
  const [templates, setTemplates] = useState<Template[]>([])
  const [queue, setQueue] = useState<Question[]>([])
  const [status, setStatus] = useState<Status | null>(null)
  const [denied, setDenied] = useState(false)
  const [editing, setEditing] = useState<number | null>(null)
  const [form, setForm] = useState(blank)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [message, setMessage] = useState<string | null>(null)
  // Drafts ticked for approving or retiring together.
  const [picked, setPicked] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const me = useAuthCtx().currentUser?.email?.toLowerCase() ?? ''
  const load = useCallback(async () => {
    const [t, q, s] = await Promise.all([fetch('/api/copilot/templates'), fetch('/api/copilot/queue'), fetch('/api/copilot/status')])
    setDenied(t.status === 401 || t.status === 403)
    if (t.ok) setTemplates(await t.json())
    if (q.ok) setQueue(await q.json())
    if (s.ok) setStatus(await s.json())
  }, [])
  useEffect(() => { void load() }, [load])
  const send = async (path: string, method: string, body?: unknown) => {
    const r = await fetch(`/api/copilot${path}`, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
    const out = await r.json().catch(() => ({}))
    setMessage(!r.ok ? out.error ?? 'Could not save.' : typeof out.added === 'number' ? `${out.added} starter template(s) added as drafts${out.skipped ? `; ${out.skipped} already in the library` : ''}. Another curator must review and approve each one.` : 'Saved.')
    if (r.ok) await load()
    return r.ok
  }
  const notify = async () => {
    const r = await fetch('/api/copilot/notify', { method: 'POST' })
    const out = await r.json().catch(() => ({}))
    const n = out.notified
    setMessage(!r.ok ? out.error ?? 'Could not send.' : n.accepted
      ? `Email sent to ${n.accepted} other curator${n.accepted === 1 ? '' : 's'}. A copy is in their CRAFT inbox.`
      : n.not_configured ? 'Email is not set up on this site, so nothing was sent. A copy is in the other curator\'s CRAFT inbox.'
      : n.failed ? 'The email provider did not accept the message. A copy is in the other curator\'s CRAFT inbox.'
      : 'Nothing is waiting for the other curators.')
  }
  // Several drafts at once. Each goes through the same call as its own button, so the server still refuses a draft
  // the caller wrote or last edited, and each change is recorded separately.
  const drafts = templates.filter((t) => t.status === 'draft')
  const mine = (t: Template) => t.createdBy.toLowerCase() === me
  const approvable = drafts.filter((t) => !mine(t))
  const bulk = async (action: 'approve' | 'retire') => {
    const chosen = drafts.filter((t) => picked.includes(t.id))
    const targets = action === 'approve' ? chosen.filter((t) => !mine(t)) : chosen
    const skipped = chosen.length - targets.length
    if (!targets.length) { setMessage('None of the selected drafts can be approved by you: a second curator must approve a draft you loaded or last edited.'); return }
    const question = action === 'approve'
      ? `Approve ${targets.length} template${targets.length === 1 ? '' : 's'}?\n\nDo this only if you have read each one. Approved templates are given to the Copilot model.`
      : `Retire ${targets.length} template${targets.length === 1 ? '' : 's'}? Retired templates are no longer used.`
    if (!window.confirm(question)) return
    setBusy(true)
    let done = 0
    const failed: string[] = []
    for (const t of targets) {
      const r = await fetch(`/api/copilot/templates/${t.id}/${action}`, { method: 'POST', headers: { 'content-type': 'application/json' } })
      if (r.ok) done += 1
      else failed.push(`${t.title}: ${(await r.json().catch(() => ({}))).error ?? 'could not save'}`)
    }
    setBusy(false)
    setPicked([])
    await load()
    setMessage(`${done} template${done === 1 ? '' : 's'} ${action === 'approve' ? 'approved' : 'retired'}.${skipped ? ` ${skipped} skipped: you loaded or last edited them, so another curator must approve them.` : ''}${failed.length ? ` Not done: ${failed.join('; ')}` : ''}`)
  }
  // One form adds a template or edits one. Saving an edit sends it back to draft with the editor as its author, so
  // a different curator has to approve it.
  const save = async () => {
    const body = { ...form, domains: split(form.domains), keywords: split(form.keywords), archetypes: split(form.archetypes), countries: split(form.countries) }
    if (await send(editing === null ? '/templates' : `/templates/${editing}`, editing === null ? 'POST' : 'PUT', body)) { setForm(blank); setEditing(null) }
  }
  const edit = (t: Template) => {
    setEditing(t.id)
    setForm({ title: t.title, kind: t.kind, domains: t.domains.join(', '), keywords: t.keywords.join(', '), archetypes: t.archetypes.join(', '), countries: t.countries.join(', '), body: t.body, source: t.source })
    document.getElementById('copilot-template-form')?.scrollIntoView({ behavior: 'smooth' })
  }
  if (denied) return <p role="alert" className="text-sm text-slate-700">This page is for Copilot curators only. If you should be one, ask the CRAFT Super Admin to add your email.</p>
  return (
    <div className="space-y-6">
      {status && (
        <p className="flex flex-wrap items-center gap-2 rounded border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          <Badge className={status.enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}>{status.enabled ? 'Switched on' : 'Switched off'}</Badge>
          <span>{status.templates.approved} approved template{status.templates.approved === 1 ? '' : 's'}, {status.templates.draft} waiting for approval · {status.curators} curator{status.curators === 1 ? '' : 's'} · {status.waiting} question{status.waiting === 1 ? '' : 's'} for an expert</span>
          {status.curators < 2 && <span className="text-amber-800">Approval needs a second person: add another curator (COPILOT_CURATORS).</span>}
          {status.enabled && !status.templates.approved && <span className="text-amber-800">No approved templates yet, so every request goes to an expert.</span>}
          {!status.enabled && <span className="text-slate-500">Switch on with COPILOT_ENABLED=true in Netlify, after the tests in evals/copilot pass.</span>}
        </p>
      )}
      {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
      <Card>
        <CardHeader><CardTitle>Questions for an expert ({queue.length})</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {!queue.length && <p className="text-sm text-slate-500">Nothing waiting. Questions arrive here when no approved template covers a gap.</p>}
          {queue.map((q) => (
            <div key={q.id} className="space-y-2 border-b pb-3 text-sm last:border-0">
              <p><b>{q.domainName}</b> · {q.orgId} · {new Date(q.createdAt).toLocaleDateString()}</p>
              {q.note && <p className="text-slate-600">{q.note}</p>}
              <Input label="Your answer" value={answers[q.id] ?? ''} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />
              <Button size="sm" onClick={() => void send(`/queue/${q.id}/answer`, 'POST', { answer: answers[q.id] ?? '' })}>Send answer</Button>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Template library</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-slate-600">A template is used only after a second curator approves it. Editing sends it back for approval.</p>
          {status && templates.length < status.starterAvailable && (
            <p><Button size="sm" variant="outline" onClick={() => void send('/templates/starter', 'POST')}>Load starter templates (drafts)</Button>{' '}
              <span className="text-xs text-slate-500">{status.starterAvailable} common procedures and policies. They arrive as drafts; whoever loads them cannot approve them.</span></p>
          )}
          {(drafts.length > 0 || !!status?.waiting) && (
            <p><Button size="sm" variant="outline" onClick={() => void notify()}>Email the other curators</Button>{' '}
              <span className="text-xs text-slate-500">Sends each of them how many drafts and questions are waiting, and the steps to approve.</span></p>
          )}
          {drafts.length > 1 && (
            <div className="flex flex-wrap items-center gap-3 rounded border border-slate-200 bg-slate-50 p-3">
              <label className="flex items-center gap-2 font-medium text-slate-800">
                <input type="checkbox" className="h-4 w-4 accent-emerald-700" checked={picked.length === drafts.length}
                  onChange={(e) => setPicked(e.target.checked ? drafts.map((t) => t.id) : [])} />
                Select all {drafts.length} drafts
              </label>
              <Button size="sm" disabled={busy || !picked.length} onClick={() => void bulk('approve')}>{busy ? 'Working…' : `Approve selected (${picked.length})`}</Button>
              <Button size="sm" variant="outline" disabled={busy || !picked.length} onClick={() => void bulk('retire')}>Retire selected</Button>
              <span className="text-xs text-slate-600">
                {approvable.length === drafts.length ? 'You can approve all of these.' : approvable.length
                  ? `You can approve ${approvable.length}; the other ${drafts.length - approvable.length} were loaded or last edited by you and need another curator.`
                  : 'You loaded or last edited all of these, so another curator must sign in to approve them.'}
              </span>
            </div>
          )}
          {templates.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center gap-2 border-b pb-2 last:border-0">
              {t.status === 'draft' && drafts.length > 1 && (
                <input type="checkbox" className="h-4 w-4 accent-emerald-700" aria-label={`Select ${t.title}`} checked={picked.includes(t.id)}
                  onChange={(e) => setPicked(e.target.checked ? [...picked, t.id] : picked.filter((x) => x !== t.id))} />
              )}
              <span className="font-medium">{t.title}</span>
              <Badge>{t.status}</Badge>
              <span className="text-xs text-slate-500">{t.domains.join(', ') || t.keywords.join(', ')} · by {t.createdBy}{t.approvedBy && ` · approved by ${t.approvedBy}`}</span>
              {t.status === 'draft' && <Button size="sm" variant="outline" onClick={() => void send(`/templates/${t.id}/approve`, 'POST')}>Approve</Button>}
              {t.status !== 'retired' && <Button size="sm" variant="outline" onClick={() => edit(t)}>Edit</Button>}
              {t.status !== 'retired' && <Button size="sm" variant="outline" onClick={() => void send(`/templates/${t.id}/retire`, 'POST')}>Retire</Button>}
              <details className="w-full">
                <summary className="cursor-pointer text-xs text-emerald-700">Read the text ({t.source})</summary>
                <pre className="mt-1 max-h-96 overflow-auto whitespace-pre-wrap rounded bg-slate-50 p-2 font-sans text-xs text-slate-700">{t.body}</pre>
              </details>
            </div>
          ))}
          <p id="copilot-template-form" className="scroll-mt-24 border-t pt-3 font-semibold text-slate-800">{editing === null ? 'Add a template' : 'Edit this template'}</p>
          {editing !== null && <p className="text-xs text-amber-800">Saving sends this template back to draft with you as its author, so another curator must approve it.</p>}
          <div className="grid gap-2 md:grid-cols-2">
            <Input label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <Select label="Kind" value={form.kind} onChange={(kind) => setForm({ ...form, kind })} options={TEMPLATE_KINDS.map((k) => ({ value: k.id, label: k.label }))} />
            <Input label="Domain ids (comma-separated)" value={form.domains} onChange={(e) => setForm({ ...form, domains: e.target.value })} />
            <Input label="Keywords (comma-separated)" value={form.keywords} onChange={(e) => setForm({ ...form, keywords: e.target.value })} />
            <Input label="Organisation types (blank = any)" value={form.archetypes} onChange={(e) => setForm({ ...form, archetypes: e.target.value })} />
            <Input label="Countries, ISO-2 (blank = any)" value={form.countries} onChange={(e) => setForm({ ...form, countries: e.target.value })} />
            <Input label="Source and licence" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} />
          </div>
          <label className="block text-sm font-medium text-slate-700">Template text
            <textarea className="mt-1 h-48 w-full rounded border border-slate-300 p-2 font-mono text-xs" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          </label>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => void save()}>{editing === null ? 'Add template (draft)' : 'Save changes (back to draft)'}</Button>
            {editing !== null && <Button size="sm" variant="outline" onClick={() => { setEditing(null); setForm(blank) }}>Cancel</Button>}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
