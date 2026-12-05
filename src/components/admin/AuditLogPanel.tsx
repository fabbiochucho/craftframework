// Super Admin: the whole audit log, filtered and paged on the server, with the before and after values where recorded.
import { useEffect, useState } from 'react'
import { Lock } from 'lucide-react'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Table, Tbody, Td, Th, Thead } from '../ui'

type Row = { id: string; timestamp: string; actor: string; action: string; target: string; category: string; before: unknown; after: unknown }
type Page = { rows: Row[]; total: number; page: number; pageSize: number }
const FILTERS = [['actor', 'Actor'], ['action', 'Action contains'], ['target', 'Target contains'], ['from', 'From'], ['to', 'To']] as const
type Filters = Record<(typeof FILTERS)[number][0], string>
const NONE: Filters = { actor: '', action: '', target: '', from: '', to: '' }

export function AuditLogPanel() {
  const [draft, setDraft] = useState<Filters>(NONE)
  const [query, setQuery] = useState<Filters & { page: number }>({ ...NONE, page: 1 })
  const [data, setData] = useState<Page | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== '').map(([k, v]) => [k, String(v)]))
    fetch(`/api/audit?${qs}`)
      .then(async (r) => { if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? 'The audit log could not be loaded.'); return r.json() })
      .then((d: Page) => { if (live) { setData(d); setError('') } })
      .catch((e: Error) => { if (live) setError(e.message) })
    return () => { live = false }
  }, [query])
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Lock className="h-4 w-4" /> Security Audit Log</CardTitle>
        <form className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6" onSubmit={(e) => { e.preventDefault(); setQuery({ ...draft, page: 1 }) }}>
          {FILTERS.map(([key, label]) => (
            <Input key={key} label={label} type={key === 'from' || key === 'to' ? 'date' : 'text'} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
          ))}
          <div className="flex items-end gap-2">
            <Button type="submit" size="sm">Filter</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => { setDraft(NONE); setQuery({ ...NONE, page: 1 }) }}>Clear</Button>
          </div>
        </form>
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      </CardHeader>
      <CardContent className="p-0">
        <Table className="rounded-none border-0">
          <Thead><tr><Th>Timestamp</Th><Th>Actor</Th><Th>Action</Th><Th>Target</Th><Th>Category</Th></tr></Thead>
          <Tbody>
            {data?.rows.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">No entries match.</td></tr>}
            {data?.rows.map((e) => (
              <tr key={e.id} className="align-top">
                <Td><span className="font-mono text-xs text-slate-500">{e.timestamp}</span></Td>
                <Td className="text-xs">{e.actor}</Td>
                <Td className="text-sm">
                  {e.action}
                  {(e.before != null || e.after != null) && (
                    <details className="mt-1 text-xs text-slate-600">
                      <summary className="cursor-pointer">Before and after</summary>
                      <pre className="mt-1 whitespace-pre-wrap rounded bg-slate-50 p-2">Before: {JSON.stringify(e.before, null, 1) ?? 'none'}{'\n'}After: {JSON.stringify(e.after, null, 1) ?? 'none'}</pre>
                    </details>
                  )}
                </Td>
                <Td className="text-xs text-slate-500">{e.target}</Td>
                <Td><Badge className="bg-slate-100 text-slate-600">{e.category}</Badge></Td>
              </tr>
            ))}
          </Tbody>
        </Table>
        {data && (
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-slate-600">
            <span>{data.total} {data.total === 1 ? 'entry' : 'entries'} · page {data.page} of {pages}</span>
            <span className="flex gap-2">
              <Button size="sm" variant="outline" disabled={data.page <= 1} onClick={() => setQuery({ ...query, page: query.page - 1 })}>Previous</Button>
              <Button size="sm" variant="outline" disabled={data.page >= pages} onClick={() => setQuery({ ...query, page: query.page + 1 })}>Next</Button>
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
