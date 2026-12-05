import { test, expect } from './fixtures'

const API = `http://127.0.0.1:${process.env.E2E_API_PORT ?? 8899}`

// An IFC Performance Standards requirement answered "Not in place" is saved, and becomes an action in the Capacity Plan.
test('an IFC gap answered on the readiness check appears as a Capacity Plan action', async ({ signedIn: page, request, context }) => {
  const session = (await context.cookies()).find((c) => c.name === 'nf_jwt')!.value
  await page.goto('/assessment/ifc-ps')
  await expect(page.getByText('0 of 16 requirements answered')).toBeVisible()
  await page.locator('main select').first().selectOption('no')
  await expect(page.getByText('1 of 16 requirements answered')).toBeVisible()
  await expect.poll(async () => {
    const r = await request.get(`${API}/api/legacy-state?orgId=self_owner_acme_example&key=ifc-ps:assessment`, { headers: { cookie: `nf_jwt=${session}` } })
    return (await r.json()).value?.answers?.['PS1.1']?.status
  }).toBe('no')

  await page.goto('/cip')
  const row = page.getByRole('row', { name: /IFC-PS1\.1/ })
  await expect(row).toContainText('Put this in place, then note the evidence in the IFC Performance Standards check.')
  await expect(row).toContainText('Senior management has approved an environmental and social policy')
  await expect(row).toContainText('Sustainability lead')
  await expect(row).toContainText('High')
  await page.screenshot({ path: 'test-results/ifc-plan-action.png', fullPage: true })
})
