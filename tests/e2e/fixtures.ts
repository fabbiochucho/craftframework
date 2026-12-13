import { test as base, expect, type BrowserContext, type Page, type Route } from '@playwright/test'

import { CONSENT_POLICY_VERSION, CONSENT_STORAGE_KEY } from '../../src/lib/consent'

const API_ORIGIN = `http://127.0.0.1:${process.env.E2E_API_PORT ?? 8899}`
const WEB_ORIGIN = `http://localhost:${process.env.E2E_WEB_PORT ?? 3000}`
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')

// Unsigned, runtime-generated session token. Only the test API server reads it;
// the production function verifies real Netlify Identity sessions instead.
export function fakeSession(email: string) {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const token = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: `e2e-${email}`, email, exp })}.`
  return { token, exp }
}

// Forwards the app's /api calls to the test API server. Every context needs it,
// including extra ones a spec opens for a second user; idempotent per context.
const forwarded = new WeakSet<BrowserContext>()
export async function forwardApi(context: BrowserContext) {
  if (forwarded.has(context)) return
  forwarded.add(context)
  // Only this test fixture redirects APIs; deployed bundles retain normal auth.
  await context.route(/\/api\//, async (route: Route) => {
    const req = route.request()
    const url = new URL(req.url())
    try {
      const response = await route.fetch({ url: `${API_ORIGIN}${url.pathname}${url.search}`, headers: await req.allHeaders() })
      await route.fulfill({ response })
    } catch (error) {
      // A short test can end, or move to the next page, while a background request is still in flight; that is not a failure.
      if (!/Test ended|Target page, context or browser has been closed|Request context disposed|Fetch response has been disposed/.test(String(error))) throw error
    }
  })
}

/** Installs the test-only sign-in (browser session + /api forwarding) for one user. */
export async function signInAs(context: BrowserContext, email: string) {
  await forwardApi(context)
  const { token, exp } = fakeSession(email)
  await context.addCookies([{ name: 'nf_jwt', value: token, url: WEB_ORIGIN }])
  await context.addInitScript(([e, t, x]) => {
    localStorage.setItem('gotrue.user', JSON.stringify({
      url: `${location.origin}/.netlify/identity`,
      token: { access_token: t, token_type: 'bearer', expires_in: 3600, expires_at: (x as number) * 1000, refresh_token: 'e2e-placeholder' },
      id: `e2e-${e}`, email: e, aud: '', role: '', app_metadata: { provider: 'email' }, user_metadata: { full_name: 'E2E User' },
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }))
  }, [email, token, exp] as const)
}

type ConsentMode = 'rejected' | 'ask'
export const test = base.extend<{ signedIn: Page; apiRoutes: void; consent: ConsentMode; consentInit: void }>({
  // Most specs are not about analytics: they start with the banner already answered ("reject") so it never
  // overlaps the page. consent.spec.ts opts out with test.use({ consent: 'ask' }).
  consent: ['rejected', { option: true }],
  consentInit: [async ({ context, consent }, use) => {
    if (consent === 'rejected') {
      await context.addInitScript(([key, version]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ analytics: false, replay: false, timestamp: new Date().toISOString(), policyVersion: version }))
      }, [CONSENT_STORAGE_KEY, CONSENT_POLICY_VERSION] as const)
    }
    await use()
  }, { auto: true }],
  apiRoutes: [async ({ context }, use) => {
    await forwardApi(context)
    await use()
  }, { auto: true }],
  signedIn: async ({ page, context, request }, use) => {
    const reset = await request.post(`${API_ORIGIN}/__test/reset`)
    expect(reset.status()).toBe(204)
    await signInAs(context, 'owner@acme.example')
    const cookies = await context.cookies(WEB_ORIGIN)
    const session = cookies.find(cookie => cookie.name === 'nf_jwt')!.value
    const profile = await request.put(`${API_ORIGIN}/api/legacy-state`, {
      headers: { cookie: `nf_jwt=${session}` },
      data: {
        orgId: 'self_owner_acme_example', key: 'entity-profile',
        value: { orgName: 'E2E Institution', archetype: 'civil_society', country: 'Kenya', sector: 'health', onboardingComplete: true },
      },
    })
    expect(profile.status()).toBe(200)
    await use(page)
  },
})
export { expect }
