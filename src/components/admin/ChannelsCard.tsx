import { useCallback, useEffect, useState } from 'react'
import { Button, Card, CardContent, CardHeader, CardTitle } from '../ui'

// Admin → System Configuration: the two one-off actions that used to need the browser console.
// Both endpoints are super-admin only (netlify/functions/telegram.mts, benchmarks.mts).
export function ChannelsCard() {
  const [telegram, setTelegram] = useState<{ configured: boolean; bot: string | null } | null>(null)
  const [published, setPublished] = useState<{ computedAt: string | null; modules: unknown[] } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const load = useCallback(() => {
    fetch('/api/telegram/link').then((r) => (r.ok ? r.json() : null)).then(setTelegram).catch(() => {})
    // Bypass the hour-long public cache so a refresh shows straight away.
    fetch('/api/benchmarks', { cache: 'reload' }).then((r) => (r.ok ? r.json() : null)).then(setPublished).catch(() => {})
  }, [])
  useEffect(load, [load])
  const run = async (path: string, ok: (body: any) => string, failed: string) => {
    setBusy(path); setMessage(null)
    try {
      const r = await fetch(path, { method: 'POST' })
      const body = await r.json().catch(() => ({}))
      setMessage(r.ok ? ok(body) : body.error ?? failed)
      if (r.ok) load()
    } catch { setMessage(failed) } finally { setBusy(null) }
  }
  return (
    <Card>
      <CardHeader><CardTitle>Telegram and benchmarks</CardTitle></CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="space-y-2">
          <p className="text-slate-700">
            <b>Telegram:</b>{' '}
            {!telegram ? 'checking…' : telegram.configured && telegram.bot ? `bot @${telegram.bot} is configured.` : 'not set up. Set TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME and TELEGRAM_WEBHOOK_SECRET in Netlify and redeploy first.'}
          </p>
          <Button size="sm" variant="outline" disabled={busy !== null || !telegram?.configured}
            onClick={() => void run('/api/telegram/setup', () => 'Telegram is connected: the bot now sends its messages to this site.', 'Telegram did not accept the connection. Check the bot token and the webhook secret.')}>
            {busy === '/api/telegram/setup' ? 'Connecting…' : 'Connect Telegram'}
          </Button>
          <p className="text-xs text-slate-500">Needed once after the bot is created, and again if the site address or the webhook secret changes.</p>
        </div>
        <div className="space-y-2 border-t pt-4">
          <p className="text-slate-700">
            <b>Public benchmarks:</b>{' '}
            {!published ? 'checking…' : published.computedAt ? `last published ${new Date(published.computedAt).toLocaleString()} (${published.modules.length} module${published.modules.length === 1 ? '' : 's'}).` : 'nothing published yet.'}
          </p>
          <Button size="sm" variant="outline" disabled={busy !== null}
            onClick={() => void run('/api/benchmarks/refresh', (b) => `Benchmarks recomputed: ${b.modules} module${b.modules === 1 ? '' : 's'} published.`, 'Could not recompute the benchmarks.')}>
            {busy === '/api/benchmarks/refresh' ? 'Refreshing…' : 'Refresh benchmarks now'}
          </Button>
          <p className="text-xs text-slate-500">They also refresh by themselves every night. Groups of fewer than five organisations are never published.</p>
        </div>
        {message && <p role="status" className="text-slate-700">{message}</p>}
      </CardContent>
    </Card>
  )
}
