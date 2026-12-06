import { useEffect, useState, useSyncExternalStore } from 'react'
import { X } from 'lucide-react'
import { useEntityProfileCtx } from '../lib/context'
import { COUNTRIES } from '../lib/countries'
import { localDay, season, type Season } from '../lib/season'
import { Card, CardContent, CardHeader, CardTitle, Switch } from './ui'

// Celebration days (src/lib/season.ts decides which day it is): a greeting and the day's colours under the header;
// the logo dresses up (a Santa hat at Christmas, an egg and a chick at Easter, the country's flag colours on its own days, each
// United Nations day's own badge); and once a day something crosses the screen (Santa's sleigh and reindeer at
// Christmas, the day's own pieces drifting down otherwise).
// All of it is decoration: the badge and the pieces are hidden from screen readers and never take a click, nothing
// moves when the reader has asked for reduced motion, and one switch in Settings turns it all off.
// The choices are kept in this browser only.

// Flag colours, in the order they appear on the flag, for a country's own days. Drawn as stripes because flag emoji
// show as two letters on Windows. A country not listed gets the party popper.
const FLAGS: Record<string, string[]> = {
  NG: ['#008751', '#FFFFFF', '#008751'], GH: ['#CE1126', '#FCD116', '#006B3F'], KE: ['#000000', '#BB0000', '#006600'],
  ZA: ['#E03C31', '#FFFFFF', '#007749', '#FFB81C', '#001489'], UG: ['#000000', '#FCDC04', '#D90000'], TZ: ['#1EB53A', '#FCD116', '#000000', '#00A3DD'],
  RW: ['#00A1DE', '#FAD201', '#20603D'], CM: ['#007A5E', '#CE1126', '#FCD116'], SN: ['#00853F', '#FDEF42', '#E31B23'],
  CI: ['#F77F00', '#FFFFFF', '#009E60'], BJ: ['#008751', '#FCD116', '#E8112D'], TG: ['#006A4E', '#FFCE00', '#D21034'],
  SL: ['#1EB53A', '#FFFFFF', '#0072C6'], LR: ['#BF0A30', '#FFFFFF', '#002868'], GM: ['#CE1126', '#0C1C8C', '#3A7728'],
  ZM: ['#198A00', '#DE2010', '#000000', '#EF7D00'], ZW: ['#006400', '#FFD200', '#D40000', '#000000'], MW: ['#000000', '#CE1126', '#339E35'],
  ET: ['#078930', '#FCDD09', '#DA121A'], EG: ['#CE1126', '#FFFFFF', '#000000'], US: ['#B22234', '#FFFFFF', '#3C3B6E'],
}
const Flag = ({ colours, className }: { colours: string[]; className: string }) => (
  <span aria-hidden className={`inline-flex shrink-0 overflow-hidden rounded-sm ring-1 ring-black/30 ${className}`}>
    {colours.map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}
  </span>
)

const OFF = 'craft:celebrations-off'
const HIDDEN = 'craft:celebration-hidden'
const PLAYED = 'craft:celebration-played'
const read = (k: string) => { try { return window.localStorage.getItem(k) } catch { return null } }
const write = (k: string, v: string | null) => { try { v === null ? window.localStorage.removeItem(k) : window.localStorage.setItem(k, v) } catch { /* private window: the choice lasts for this page only */ } }

// One small store so the banner, the badge and the Settings switch agree without a reload.
let version = 0
const listeners = new Set<() => void>()
const changed = () => { version++; listeners.forEach((f) => f()) }
const subscribe = (f: () => void) => (listeners.add(f), () => void listeners.delete(f))
const useVersion = () => useSyncExternalStore(subscribe, () => version, () => 0)

/** Today's celebration for this organisation's country, or null. Null on the server and until the page has loaded. */
export function useCelebration(): (Season & { flag: string[] | null; day: string }) | null {
  const { entityProfile } = useEntityProfileCtx()
  const [day, setDay] = useState('')
  useVersion()
  // After mount, so the server and the first paint agree (the server does not know the reader's date).
  // `?celebrationDay=2026-12-25` shows any day's look, for checking it ahead of time.
  useEffect(() => {
    const preview = new URLSearchParams(window.location.search).get('celebrationDay') ?? ''
    setDay(/^\d{4}-\d{2}-\d{2}$/.test(preview) ? preview : localDay())
  }, [])
  if (!day || read(OFF)) return null
  const country = COUNTRIES.find((c) => c.code === entityProfile.country)
  const s = season(day, entityProfile.country ?? '', country?.name ?? '')
  return s ? { ...s, flag: s.key === 'national' ? FLAGS[entityProfile.country ?? ''] ?? null : null, day } : null
}

/** The band and the greeting, under the header. "Hide" puts the greeting away for today; the colours stay. */
export function CelebrationBanner() {
  const s = useCelebration()
  if (!s) return null
  const hidden = read(HIDDEN) === s.day
  return (
    <div className="print:hidden">
      <div aria-hidden className="h-1" style={{ background: `linear-gradient(90deg, ${s.colours[0]} 0 33%, ${s.colours[1]} 33% 66%, ${s.colours[2]} 66%)` }} />
      {!hidden && (
        <div role="status" className={`flex items-center gap-3 border-b px-6 py-2 text-sm ${s.tone}`}>
          {s.flag ? <Flag colours={s.flag} className="h-4 w-6" /> : <span aria-hidden className="text-lg leading-none">{s.badge}</span>}
          <p className="min-w-0 flex-1"><span className="font-semibold">{s.greeting}.</span> {s.line}</p>
          <button type="button" onClick={() => { write(HIDDEN, s.day); changed() }} aria-label="Hide this greeting for today" title="Hide for today. Turn celebrations off in Settings."
            className="rounded p-1 opacity-70 hover:bg-black/5 hover:opacity-100"><X className="h-4 w-4" /></button>
        </div>
      )}
      <Drift season={s} />
    </div>
  )
}

/** Put inside a `relative` wrapper round the logo. */
export function LogoBadge() {
  const s = useCelebration()
  if (!s) return null
  return (
    <>
      {s.key === 'christmas' && (
        // A Santa hat on the logo's top-left corner, drawn here so nothing is downloaded.
        <svg aria-hidden viewBox="0 0 40 32" className="pointer-events-none absolute -left-1 -top-2.5 h-5 w-6 -rotate-[16deg] select-none">
          <path d="M6 24 C10 8 22 2 34 6 C28 8 30 16 31 24 Z" fill="#C62828" stroke="#8E1B1B" strokeWidth="1" />
          <rect x="3" y="22" width="31" height="7" rx="3.5" fill="#fff" stroke="#D9CFC2" strokeWidth="1" />
          <circle cx="35" cy="6" r="4" fill="#fff" stroke="#D9CFC2" strokeWidth="1" />
        </svg>
      )}
      {s.key === 'easter' && <span aria-hidden className="pointer-events-none absolute -left-2 -top-2 -rotate-12 select-none text-sm leading-none">🥚</span>}
      {s.flag ? <Flag colours={s.flag} className="pointer-events-none absolute -bottom-1 -right-2 h-3 w-[1.125rem]" />
        : <span aria-hidden className="pointer-events-none absolute -bottom-1.5 -right-2 select-none text-sm leading-none">{s.key === 'easter' ? '🐣' : s.badge}</span>}
    </>
  )
}

// A few pieces drift down once on the first visit of a celebration day. The animation exists only inside
// `prefers-reduced-motion: no-preference` (src/styles.css), so with reduced motion nothing is drawn at all.
function Drift({ season: s }: { season: Season & { day: string } }) {
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    if ((!s.pieces.length && s.key !== 'christmas') || read(PLAYED) === s.day) return
    if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return
    write(PLAYED, s.day)
    setPlaying(true)
    const t = window.setTimeout(() => setPlaying(false), 6000)
    return () => window.clearTimeout(t)
  }, [s.day, s.key, s.pieces.length])
  if (!playing) return null
  if (s.key === 'christmas') {
    // Santa's sleigh crosses once, right to left, reindeer leading. The emoji face left, as they travel.
    return (
      <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
        <div className="celebration-sleigh absolute left-0 top-[16vh] select-none items-end whitespace-nowrap text-4xl leading-none">
          <span>🦌🦌🦌</span><span className="text-5xl">🛷</span><span className="-ml-8 mb-4 text-3xl">🎅</span><span className="text-xl"> ✨</span>
        </div>
      </div>
    )
  }
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {s.pieces.map((p, i) => (
        <span key={i} className="celebration-piece absolute top-0 select-none" style={{ left: `${((i + 0.5) / s.pieces.length) * 100}%`, fontSize: 26 + (i % 3) * 6, animationDelay: `${(i % 4) * 0.25}s` }}>{p}</span>
      ))}
    </div>
  )
}

/** The switch in Settings. */
export function CelebrationSetting() {
  useVersion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const on = ready && !read(OFF)
  return (
    <Card>
      <CardHeader><CardTitle>Celebration days</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <div className="flex items-center gap-3">
          <Switch checked={on} disabled={!ready} onChange={(next) => { write(OFF, next ? null : '1'); changed() }} label="Show greetings and festive colours on celebration days" />
          <span aria-hidden className="text-sm text-slate-700">Show greetings and festive colours on celebration days</span>
        </div>
        <p className="text-xs text-slate-500">New Year, Christmas, Easter, Eid, Africa Day, United Nations international days and your country's own days (for example Independence Day), from the country on your organisation profile. Decoration only, worked out in your browser; this choice is kept in this browser.</p>
      </CardContent>
    </Card>
  )
}
