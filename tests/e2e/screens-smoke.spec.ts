import type { Page } from '@playwright/test'
import { test, expect, signInAs } from './fixtures'

// Screens no other browser test opens: each one loads, stays on its own address and shows its main heading.

const PUBLIC: [string, string | RegExp][] = [
  ['/architecture', /institutional intelligence and capital-readiness architecture/],
  ['/benchmarks', 'CRAFT Benchmarks'],
  ['/contact', /build fiduciary trust together/],
  ['/demo', 'Explore CRAFT with live sample data'],
  ['/launch', /CRAFT Launch & Press Kit/],
  ['/open-source', 'Sovereign. Transparent. Community-Driven.'],
  ['/pre-assessment', /Truly Ready for Direct G2G, DFI and Donor Funding/],
]

const SIGNED_IN: [string, string | RegExp][] = [
  ['/frameworks', 'Assessment Frameworks'],
  ['/findings', 'Identified Gaps'],
  ['/reports', 'Reports & Exports'],
  ['/narrative-report', /Sustainability & Regulatory Implementation Plan/],
  ['/issb-disclosures', /ISSB S1\/S2 & CSRD Disclosures/],
  ['/regulatory-compliance', /Global Regulatory & Statutory Compliance/],
  ['/risk', /What could a risk cost/],
  ['/obligations', /Obligations Register/],
  ['/informal-economy', /Simplified ROCA \/ CPI Assessment/],
  ['/awards', 'Awards & Issues'],
  ['/settings', 'Organization & Team'],
  ['/inbox', 'Inbox'],
  ['/audit-log', 'Audit Log'],
  ['/help', 'Help & Glossary'],
]

test('public screens load and show their heading', async ({ page }) => {
  for (const [path, heading] of PUBLIC) {
    const res = await page.goto(path)
    expect(res!.status(), path).toBe(200)
    await expect(page.getByRole('heading', { level: 1, name: heading }), path).toBeVisible()
  }
})

test('signed-in screens load for an organisation and show their heading', async ({ signedIn: page }) => {
  test.setTimeout(240_000)
  for (const [path, heading] of SIGNED_IN) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: heading }), path).toBeVisible()
    expect(new URL(page.url()).pathname, path).toBe(path)
  }
})

// The remaining screens, where the heading depends on the person's role or the screen sends them elsewhere:
// each must load and must never show the "Something went wrong" screen.
const REST = [
  '/badge', '/compliance', '/for/esg-reporting', '/for/government', '/for/public-health-institutes', '/guide', '/institute', '/verify', '/wallboard',
  '/admin', '/admin/analytics', '/admin/portfolio', '/app/org/audit-log', '/app/org/members', '/curation', '/dashboard/trust-delta',
  '/finance-triangulation', '/invitations', '/networks', '/panel', '/referrals', '/start', '/training', '/training/assessment', '/training/manage',
  '/validations', '/vaults', '/engagements', '/data-room', '/evidence',
]

async function noErrorScreen(page: Page, paths: string[]) {
  for (const path of paths) {
    await page.goto(path)
    await expect(page.locator('body'), path).not.toBeEmpty()
    // Saved data arrives after the first paint, and that is when a screen can fail.
    await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {})
    await expect(page.getByRole('heading', { name: 'Something went wrong' }), path).toHaveCount(0)
  }
}

test('the remaining screens never show the error screen to an organisation', async ({ signedIn: page }) => {
  test.setTimeout(420_000)
  await noErrorScreen(page, REST)
})

test('the admin screens never show the error screen to the Super Admin', async ({ page, context, request }) => {
  test.setTimeout(240_000)
  expect((await request.post(`http://127.0.0.1:${process.env.E2E_API_PORT ?? 8899}/__test/reset`)).status()).toBe(204)
  await signInAs(context, 'fabbiochucho@gmail.com')
  await noErrorScreen(page, ['/admin', '/admin/analytics', '/admin/portfolio', '/curation', '/training/manage', '/audit-log', '/networks', '/validations', '/directory'])
})

// Celebration days (src/lib/season.ts): `?celebrationDay=` shows any day's look.
test('a celebration day shows its greeting, which can be hidden for the day or switched off in Settings', async ({ signedIn: page }) => {
  await page.goto('/dashboard?celebrationDay=2026-07-15')
  await expect(page.getByRole('heading').first()).toBeVisible()
  await expect(page.getByText('Merry Christmas')).toHaveCount(0)

  await page.goto('/dashboard?celebrationDay=2026-12-25')
  await expect(page.getByText('Merry Christmas.')).toBeVisible()
  await page.getByRole('button', { name: 'Hide this greeting for today' }).click()
  await expect(page.getByText('Merry Christmas.')).toHaveCount(0)

  // Another day greets again; the Settings switch then turns every day off.
  await page.goto('/settings?celebrationDay=2026-12-26')
  await expect(page.getByText('Happy Boxing Day.')).toBeVisible()
  await page.getByRole('switch', { name: 'Show greetings and festive colours on celebration days' }).click()
  await expect(page.getByText('Happy Boxing Day.')).toHaveCount(0)
  await page.goto('/dashboard?celebrationDay=2027-01-01')
  await expect(page.getByRole('heading').first()).toBeVisible()
  await expect(page.getByText('Happy New Year.')).toHaveCount(0)
})
