import { useEffect, useState } from 'react'
import { Link, useRouterState, useNavigate } from '@tanstack/react-router'
import { getUser, logout as identityLogout } from '@netlify/identity'
import { clearOfflineSession, setOfflineSession } from '../lib/offline/session'
import { cn } from '../lib/utils'
import { skipsOnboarding } from '../lib/onboardingRoutes'
import { readStartChoice, unconfiguredHome } from '../lib/startChoice'
import { navProfile, PROFILE_LABEL, showsAccreditation, showsLink } from '../lib/navProfile'
import { useAuthCtx, useWorkspace, useScoresCtx, useQuestionsCtx, useEntityProfileCtx } from '../lib/context'
import { Badge, Button } from './ui'
import { Footer } from './Footer'
import { Logo } from './Logo'
import { CelebrationBanner, LogoBadge } from './Celebration'
import { LanguageToggle } from './LanguageToggle'
import { SessionTimer } from './SessionTimer'
import { ComplianceDeadlineBadge } from './ComplianceDeadlineBadge'
import { MfaPrompt } from '../pages/workspace/shared'
import { useOfflineSecurity } from '../hooks/use-offline-security'
import { BRAND, getAccreditation, computeOrgScore } from '../lib/data'
import { useFeatures } from '../lib/useFeatures'
import { ShieldCheck, Handshake,
  LayoutDashboard, ClipboardList, Gauge, Briefcase, AlertTriangle, TrendingUp, FileBarChart, Calculator,
  Settings, ScrollText, HelpCircle, Shield, Network, Menu, X, LogOut, Building2,
  Users, Lock, CalendarClock, FolderCheck, BookOpen,
  BarChart3, Layers, Scale, Banknote, Eye, ArrowLeft, Globe, Leaf, Smartphone, FileText, Contact, GraduationCap, Send, Inbox,
} from 'lucide-react'

// The legacy /api endpoints answer 401 'mfa_required' when the account uses multi-factor sign-in
// and this browser has not entered a code. Many callers fire and forget, so watch every /api
// response once here instead of in each caller; the prompt reloads the page once verified.
// 403 'mfa_enrollment_required' means an organisation the person belongs to requires it and they have not turned it on.
function useLegacyMfaRequired() {
  const [needed, setNeeded] = useState<'verify' | 'enrol' | null>(null)
  useEffect(() => {
    const original = window.fetch
    window.fetch = async (...args) => {
      const res = await original(...args)
      const url = String(args[0] instanceof Request ? args[0].url : args[0])
      if ((res.status === 401 || res.status === 403) && (url.startsWith('/api/') || url.startsWith(`${location.origin}/api/`))) {
        void res.clone().json().then(b => {
          if (b?.error === 'mfa_required') setNeeded('verify')
          else if (b?.error === 'mfa_enrollment_required') setNeeded(n => n ?? 'enrol')
        }).catch(() => {})
      }
      return res
    }
    return () => { window.fetch = original }
  }, [])
  return needed
}

// ICARF v4.0 - a single, unified workspace. The core assessment process (v3
// lineage) and the explicit framework integrations (Pact OMT/OCA, Global Fund PR
// FCR, G7/OECD AI Governance, GFA Diagnostic) are now one continuous flow rather
// than two separate sections.
const workspaceNav = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/frameworks', label: 'Assessment Frameworks', icon: Layers },
  { to: '/assessment', label: 'Assessment Wizard', icon: ClipboardList },
  { to: '/capacity', label: 'Capacity Assessment', icon: Gauge },
  { to: '/assessment-archive', label: 'My Assessment Archive', icon: ClipboardList },
  { to: '/awards', label: 'Awards & Issues', icon: Briefcase },
  { to: '/findings', label: 'Findings', icon: AlertTriangle },
  { to: '/verify', label: 'Trust Delta & Verify', icon: Scale },
  { to: '/cip', label: 'Capacity Plan', icon: TrendingUp },
  { to: '/risk', label: 'Quantified Risk', icon: Calculator },
  { to: '/finance-triangulation', label: 'Finance Triangulation', icon: Banknote },
  { to: '/data-room', label: 'Data Room & Evidence', icon: FolderCheck },
  { to: '/obligations', label: 'Obligations & Compliance', icon: CalendarClock },
  { to: '/regulatory-compliance', label: 'Global Regulatory', icon: Globe },
  { to: '/issb-disclosures', label: 'ISSB & CSRD Disclosures', icon: Leaf },
  { to: '/narrative-report', label: 'Narrative Report Generator', icon: FileText },
  { to: '/informal-economy', label: 'Informal Economy Track', icon: Smartphone },
  { to: '/reports', label: 'Reports', icon: FileBarChart },
  { to: '/app/workspaces', label: 'Org Workspaces', icon: Building2 },
]
const orgNav = [
  { to: '/inbox', label: 'Inbox', icon: Inbox },
  { to: '/settings', label: 'Settings & Team', icon: Settings },
  { to: '/app/org/members', label: 'Org Members & RBAC', icon: Users },
  { to: '/directory', label: 'Validator Directory', icon: Contact },
  { to: '/training', label: 'Validator Training', icon: GraduationCap },
  { to: '/engagements', label: 'Validation Engagements', icon: Handshake },
  { to: '/invitations', label: 'Invitations', icon: Send },
  { to: '/validations', label: 'Validations', icon: ShieldCheck },
  { to: '/networks', label: 'Networks', icon: Network },
  { to: '/panel', label: 'Review Panel', icon: Scale },
  { to: '/audit-log', label: 'Audit Log', icon: ScrollText },
  { to: '/help', label: 'Help & Glossary', icon: HelpCircle },
  { to: '/guide', label: 'User Guide', icon: BookOpen },
]
const adminNav = [
  { to: '/admin', label: 'Super Admin', icon: Shield },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/portfolio', label: 'Portfolio Admin', icon: Network },
]

// Secure multi-tenant vault chrome (Zones 3 & 4).
export function AppLayout({ children }: { children: React.ReactNode }) {
  const { currentUser, setRole, logout, onboardingComplete, enterDemo, authReady, sessionTimeout } = useAuthCtx()
  // Unread inbox count for the sidebar; refreshed on each page change (so it clears after reading).
  const [unread, setUnread] = useState(0)
  const inboxPath = useRouterState({ select: (s) => s.location.pathname })
  const inboxUser = currentUser && !currentUser.isDemo ? currentUser.email : ''
  useEffect(() => {
    if (!inboxUser) return
    fetch('/api/inbox').then((r) => (r.ok ? r.json() : null)).then((d) => setUnread(d?.unread ?? 0), () => {})
  }, [inboxUser, inboxPath])
  const { currentOrg, organizations, activeClientOrgId, setActiveClient, isViewingClient } = useWorkspace()
  const { scores, implementationEvidence } = useScoresCtx()
  const { bankStatus } = useQuestionsCtx()
  const { entityProfile, profileSaveStatus } = useEntityProfileCtx()
  // The sidebar follows the sign-in type and start choice; "Show all pages" (kept in this browser) brings back every link.
  const [showAll, setShowAll] = useState(() => { try { return localStorage.getItem('craft-nav-all') === '1' } catch { return false } })
  const toggleShowAll = () => { const v = !showAll; setShowAll(v); try { localStorage.setItem('craft-nav-all', v ? '1' : '0') } catch { /* storage blocked */ } }
  const profile = navProfile(currentUser?.isDemo ? 'admin' : currentUser?.role ?? '', readStartChoice(), onboardingComplete && !!entityProfile.archetype)
  // The Data Room only works with the demo's sample data; real organisations keep evidence in their workspace's
  // Evidence registry (Org Workspaces), so the menu does not offer them a page that only points there.
  const shown = (to: string) => !(to === '/data-room' && !currentUser?.isDemo) && (showAll || showsLink(profile, to))
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const router = useRouterState()
  const navigate = useNavigate()
  const pathname = router.location.pathname
  const mfaNeeded = useLegacyMfaRequired()
  const { offFor } = useFeatures(!!currentUser && !currentUser.isDemo)

  useEffect(() => {
    let cancelled = false
    setOfflineSession(null)
    if (authReady && currentUser && !currentUser.isDemo) {
      void getUser().then(user => {
        if (!cancelled && user && user.email === currentUser.email) {
          setOfflineSession({ userId: user.id, email: user.email, tenantId: currentUser.orgId })
        }
      }).catch(() => {})
    }
    return () => { cancelled = true; setOfflineSession(null) }
  }, [authReady, currentUser?.email, currentUser?.orgId, currentUser?.isDemo])

  // Sovereignty Shield. Wipe the on-device buffer after 15 minutes idle, drop
  // session state, and return to the login gateway with a timeout reason. Only
  // armed for signed-in, non-demo sessions (demo data is disposable anyway).
  useOfflineSecurity({
    enabled: Boolean(currentUser) && !currentUser?.isDemo,
    timeoutMs: sessionTimeout * 60 * 1000,
    onWipe: async () => {
      try {
        await identityLogout()
      } catch {
        /* identity may be absent in local/demo */
      }
      logout()
    },
  })

  // Route protection - bounce unauthenticated visitors to the gateway, unless a
  // `?demo=<role>` link was opened in a new tab, which bootstraps a seeded,
  // fully-isolated demo session in place.
  useEffect(() => {
    // Wait until Identity has resolved the initial session. Redirecting on the
    // transient null that exists while the session hydrates is what caused a
    // just-signed-in user to be bounced back to the login screen.
    if (!authReady) return
    if (!currentUser) {
      const demo =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('demo')
          : null
      if (demo === 'assessor' || demo === 'portfolio') {
        enterDemo(demo)
        return
      }
      navigate({ to: '/auth' })
      return
    }
    // The platform Super Admin runs CRAFT, and an independent assessor assesses other organisations;
    // neither is an assessed organisation, so neither is sent to set one up.
    if (onboardingComplete || currentUser?.role === 'super_admin' || currentUser?.role === 'independent') return
    // On a full page load sign-in starts as 'not set up' until the saved profile arrives; this effect runs before the
    // provider's, so read the profile itself, and never decide while it is still loading.
    if (profileSaveStatus === 'loading' || (entityProfile.onboardingComplete === true && !!entityProfile.archetype)) return
    // /app/workspaces is the newer platform's own self-sufficient entry point -
    // it already renders a "create your first organization" form (CreateOrg)
    // whenever the signed-in user has no org yet, so it must never be bounced
    // to the legacy /onboarding wizard. An earlier version of this check tried
    // to detect "already onboarded via the new system" with an async GET
    // /orgs call here instead, but that raced this effect's own navigate():
    // AppLayout renders children immediately regardless of this check, so a
    // user who had already started filling in CreateOrg could get yanked to
    // /onboarding mid-interaction once the fetch resolved - and a genuinely
    // brand-new user always has zero orgs on this very first load, before
    // they've had any chance to submit the form that would create one.
    // Excluding the route entirely removes the race instead of trying to win
    // it, and is correct for every caller: nothing under /app/workspaces
    // depends on the legacy entityProfile wizard having run.
    // The same holds for the rest of the /app/* platform (organization settings and members)
    // and for the validator system's pages (see skipsOnboarding).
    if (skipsOnboarding(pathname)) return
    // New people are first asked what brings them to CRAFT; those who chose 'my organisation' go to the wizard.
    navigate({ to: unconfiguredHome(readStartChoice()) })
  }, [authReady, currentUser, onboardingComplete, pathname, navigate, enterDemo, profileSaveStatus, entityProfile])

  // Before Identity resolves (always true on first server paint - GoTrue is a
  // client-only session), render a real, honest placeholder instead of an
  // empty body. Never the actual workspace content: that still only mounts
  // client-side once `currentUser` is known, same as before. This is purely
  // about giving crawlers and shared-link previews something meaningful to
  // see instead of a blank page - it changes nothing about who can reach the
  // real content.
  if (!currentUser) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-6 text-center">
        <Logo className="h-10 w-10" />
        <h1 className="font-display text-xl font-bold text-slate-900">{authReady ? 'Sign in to continue' : 'Opening your workspace…'}</h1>
        <p className="max-w-sm text-sm text-slate-500" role={authReady ? undefined : 'status'}>
          {authReady
            ? 'This CRAFT workspace is part of a secure, multi-tenant assessment platform. Sign in or start a demo session to view it.'
            : 'Checking your sign-in. This CRAFT workspace is part of a secure, multi-tenant assessment platform.'}
        </p>
        {authReady
          ? <Link to="/auth"><Button variant="primary" size="sm">Sign in</Button></Link>
          : <Link to="/auth" className="text-sm font-medium text-emerald-700 underline">Not signed in? Sign in</Link>}
      </div>
    )
  }

  const composite = currentOrg ? computeOrgScore(scores[currentOrg.id] || {}) : 0
  const accred = getAccreditation(composite, implementationEvidence)

  function NavItem({ to, label, Icon, accent }: { to: string; label: string; Icon: typeof Shield; accent?: 'admin' }) {
    const active = pathname === to || (to !== '/dashboard' && pathname.startsWith(to + '/'))
    return (
      <Link
        to={to}
        onClick={() => setSidebarOpen(false)}
        className={cn(
          'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition',
          active
            ? accent === 'admin'
              ? 'bg-amber-500 text-amber-950 shadow-sm'
              : 'bg-emerald-500/20 text-white ring-1 ring-inset ring-emerald-400/30'
            : 'text-slate-300 hover:bg-emerald-800/40 hover:text-white',
        )}
      >
        <Icon className={cn('h-4 w-4 shrink-0', active && accent !== 'admin' ? 'text-emerald-400' : !active ? 'text-slate-400' : '')} />
        {label}
      </Link>
    )
  }

  return (
    <div data-sensitive-workspace translate="no" className="flex h-screen bg-emerald-50/30 font-sans print:block print:h-auto print:bg-white">
      {sidebarOpen && (
        <div className="fixed inset-0 z-20 bg-black/40 lg:hidden print:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Vault sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 flex w-64 flex-col bg-gradient-to-b from-emerald-900 to-slate-900 transition-transform duration-300 lg:relative lg:translate-x-0 print:hidden',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center gap-3 border-b border-slate-700/60 px-5 py-5">
          <Link
            to="/dashboard"
            onClick={() => setSidebarOpen(false)}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-lg transition-opacity hover:opacity-80"
            aria-label={`${BRAND.product} - go to dashboard`}
          >
            <span className="relative shrink-0"><Logo className="h-9 w-9" /><LogoBadge /></span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-sm font-bold tracking-tight text-white">{BRAND.product}</p>
              <p className="text-[10px] text-slate-400">{BRAND.framework} · Secure Vault</p>
            </div>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="text-slate-400 hover:text-white lg:hidden">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Org tenant */}
        <div className="border-b border-slate-700/60 px-4 py-3">
          <div className="flex items-start gap-2.5">
            <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{currentUser.orgName}</p>
              <p className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400">
                <Lock className="h-2.5 w-2.5" /> <span title={`Isolated tenant · ${currentUser.orgId}`}>{profile === 'all' ? 'Isolated tenant' : PROFILE_LABEL[profile]}</span>
              </p>
            </div>
          </div>
          {showsAccreditation(profile) && <div className="mt-2 flex items-center justify-between rounded-md bg-slate-800/70 px-2.5 py-1.5">
            <span className="text-[10px] uppercase tracking-wide text-slate-400">Accreditation</span>
            <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">
              {accred.level}
            </span>
          </div>}
        </div>

        {/* Client switcher - Administrators, Portfolio Reviewers & the Super
            Admin can open any institution they administer or hold access to,
            read-only. */}
        {(currentUser.role === 'portfolio' || currentUser.role === 'admin' || currentUser.role === 'super_admin' || currentUser.role === 'independent') && !currentUser.isDemo && organizations.length > 0 && (
          <div className="border-b border-slate-700/60 px-4 py-3">
            <label className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-400/80">
              <Eye className="h-3 w-3" /> {currentUser.role === 'independent' ? 'Assessing' : 'Viewing'}
            </label>
            <select
              value={activeClientOrgId ?? ''}
              onChange={e => setActiveClient(e.target.value || null)}
              className="w-full rounded-md border border-slate-600 bg-slate-800/70 px-2 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
            >
              <option value="">{currentUser.role === 'independent' ? 'Choose an organisation' : 'My workspace'}</option>
              {organizations.filter(o => o.status !== 'archived').map(o => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
          </div>
        )}

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {workspaceNav.some(i => shown(i.to)) && <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-emerald-400/80">ICARF v4.0 Workspace</p>}
          {workspaceNav.filter(i => !offFor(i.to) && shown(i.to)).map(i => <NavItem key={i.to} to={i.to} label={i.label} Icon={i.icon} />)}
          <p className="mb-2 mt-4 px-2 text-xs font-semibold uppercase tracking-wider text-slate-500">{profile === 'all' || profile === 'organisation' ? 'Organization' : 'Your work'}</p>
          {orgNav.filter(i => !offFor(i.to) && shown(i.to)).map(i => <NavItem key={i.to} to={i.to} label={i.to === '/inbox' && unread ? `Inbox (${unread})` : i.label} Icon={i.icon} />)}
          {(currentUser.role === 'super_admin' || currentUser.role === 'admin' || currentUser.role === 'portfolio') && (
            <>
              <p className="mb-2 mt-4 px-2 text-xs font-semibold uppercase tracking-wider text-amber-500/80">Admin Portals</p>
              {adminNav
                .filter(i => currentUser.role === 'super_admin' || i.to === '/admin/portfolio')
                .map(i => <NavItem key={i.to} to={i.to} label={i.label} Icon={i.icon} accent="admin" />)}
            </>
          )}
          {profile !== 'all' && (
            <div className="mt-4 space-y-1 border-t border-slate-700/60 px-2 pt-3 text-[11px] text-slate-400">
              <p>Showing pages for: <span className="text-slate-200">{PROFILE_LABEL[profile]}</span></p>
              <button type="button" onClick={toggleShowAll} className="block underline hover:text-white">{showAll ? 'Show only my pages' : 'Show all pages'}</button>
              {currentUser.role === 'assessor' && <Link to="/start" className="block underline hover:text-white">Change what I use CRAFT for</Link>}
            </div>
          )}
        </nav>

        {/* Role switcher - demo sessions only */}
        {currentUser.isDemo && (
          <div className="border-t border-slate-700/60 px-4 py-3">
            <p className="mb-2 flex items-center gap-1 text-xs text-slate-500">
              <Users className="h-3 w-3" /> Demo Role Switcher
            </p>
            <div className="flex gap-1">
              {(['assessor', 'portfolio'] as const).map(r => (
                <button
                  key={r}
                  onClick={() => setRole(r)}
                  className={cn(
                    'flex-1 rounded-md py-1.5 text-[10px] font-semibold capitalize transition',
                    currentUser.role === r
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-700/70 text-slate-300 hover:bg-slate-600',
                  )}
                >
                  {r === 'portfolio' ? 'Portfolio' : r}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="border-t border-slate-700/60 px-4 py-3">
          <button
            onClick={async () => {
              // Clear the real Identity session first so it can't re-hydrate the
              // demo session on the next page load, then drop local app state.
              try { await clearOfflineSession() } catch { /* pending records remain locked */ }
              await identityLogout().catch(() => {})
              logout()
              navigate({ to: '/' })
            }}
            className="flex w-full items-center gap-2 text-xs text-slate-400 transition-colors hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden print:overflow-visible">
        <header className="flex shrink-0 items-center gap-4 border-b border-slate-200 bg-white px-6 py-3.5 print:hidden">
          <button onClick={() => setSidebarOpen(true)} className="text-slate-500 hover:text-slate-800 lg:hidden">
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2 text-sm">
            <Lock className="h-4 w-4 text-emerald-600" />
            <span className="font-semibold text-slate-700">Secure Workspace:</span>
            <span className="hidden text-slate-500 sm:inline">{currentOrg?.name ?? currentUser.orgName}</span>
          </div>
          <div className="flex-1" />
          <ComplianceDeadlineBadge orgId={currentOrg?.id} isDemo={currentUser?.isDemo ?? false} />
          {!currentUser.isDemo && (
            <Link to="/inbox" aria-label={unread ? `Inbox, ${unread} unread` : 'Inbox'} title="Messages and notifications"
              className="relative rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-emerald-700">
              <Inbox className="h-5 w-5" />
              {unread > 0 && <span className="absolute -right-1 -top-1 min-w-[1.1rem] rounded-full bg-rose-600 px-1 text-center text-[10px] font-bold leading-[1.1rem] text-white">{unread > 99 ? '99+' : unread}</span>}
            </Link>
          )}
          <LanguageToggle tone="light" />
          <Badge
            className={cn(
              'text-xs',
              currentUser.role === 'super_admin'
                ? 'bg-amber-100 text-amber-800'
                : currentUser.role === 'admin'
                  ? 'bg-indigo-100 text-indigo-700'
                  : currentUser.role === 'portfolio'
                    ? 'bg-blue-100 text-blue-700'
                    : currentUser.role === 'independent'
                      ? 'bg-violet-100 text-violet-700'
                      : 'bg-emerald-100 text-emerald-700',
            )}
          >
            {currentUser.role === 'super_admin'
              ? 'Super Admin'
              : currentUser.role === 'admin'
                ? 'Administrator'
                : currentUser.role === 'portfolio'
                  ? 'Portfolio Admin'
                  : currentUser.role === 'independent'
                    ? 'Independent Assessor'
                    : profile === 'all' ? 'Assessor' : PROFILE_LABEL[profile]}
          </Badge>
        </header>

        <div className="flex flex-1 flex-col overflow-y-auto print:overflow-visible">
          {currentUser.isDemo && (
            <div className="flex items-center justify-center gap-2 bg-amber-400 px-4 py-1.5 text-center text-xs font-semibold text-amber-950 print:hidden">
              <Users className="h-3.5 w-3.5" />
              Demo Mode: sample data for exploration only. Nothing here is saved to a live workspace.
            </div>
          )}
          {isViewingClient && currentOrg && (
            <div className="flex flex-wrap items-center justify-center gap-2 bg-blue-600 px-4 py-1.5 text-center text-xs font-semibold text-white print:hidden">
              <Eye className="h-3.5 w-3.5" />
              {/* One item, so the row's gap does not open a space before the comma. */}
              <span>Viewing <strong>{currentOrg.name}</strong>, a client workspace. Its 5-tier assessment is read-only here.</span>
              <button
                onClick={() => setActiveClient(null)}
                className="ml-1 inline-flex items-center gap-1 rounded bg-white/20 px-2 py-0.5 font-semibold hover:bg-white/30"
              >
                <ArrowLeft className="h-3 w-3" /> Return to my workspace
              </button>
            </div>
          )}
          <CelebrationBanner />
          <main id="main" tabIndex={-1} className="flex-1 p-6 outline-none print:p-0">{mfaNeeded === 'verify' ? <MfaPrompt />
            : mfaNeeded === 'enrol' && !pathname.startsWith('/app/security') ? <p role="alert" className="max-w-xl rounded-lg bg-amber-50 p-3 text-sm text-amber-900">An organisation you belong to requires multi-factor sign-in. <Link className="underline" to="/app/security">Turn it on in Account security</Link>, then come back.</p>
            : bankStatus === 'loading' ? <p className="p-6 text-sm text-slate-500" role="status">Loading the assessment…</p> : (
            <>
              {bankStatus === 'failed' && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800" role="alert">The full question bank could not be loaded, so only sample questions are shown. Refresh the page to try again.</p>}
              {offFor(pathname) ? <FeatureOff {...offFor(pathname)!} /> : children}
            </>
          )}</main>
          <div className="print:hidden"><Footer /></div>
        </div>
      </div>

      <SessionTimer />
    </div>
  )
}

function FeatureOff({ label, reason }: { label: string; reason: string }) {
  return (
    <div role="status" className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <h1 className="font-display text-xl font-bold text-emerald-900">{label} is switched off</h1>
      <p className="mt-2 text-sm text-slate-600">{reason || 'This part of CRAFT is not available for your organisation at the moment.'}</p>
      <p className="mt-4 text-sm text-slate-600">Your data is kept and will be here when it is switched back on. Questions: <a className="font-semibold text-emerald-700 underline" href={`mailto:${BRAND.contactEmail}`}>{BRAND.contactEmail}</a></p>
    </div>
  )
}

