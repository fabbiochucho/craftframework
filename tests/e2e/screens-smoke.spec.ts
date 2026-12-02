import { test, expect } from './fixtures'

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
