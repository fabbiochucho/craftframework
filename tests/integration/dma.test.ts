// Double materiality assessment in the encrypted tenant store: save and reload, tenant isolation, read-only reviewers.
import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { rows, truncateAll } from './harness.ts'
import { DMA_KEY, ESRS_VERSION, dmaResult, emptyAssessment, type DmaAssessment } from '../../src/lib/dma.ts'

const handler = (await import(new URL('../../netlify/functions/legacy-state.mts', import.meta.url).href)).default

async function call(email: string, method: 'GET' | 'PUT', value?: unknown) {
  ;(globalThis as any).__craftTestIdentity = { email }
  return handler(new Request(`http://localhost/api/legacy-state?orgId=tenant&key=${DMA_KEY}`, {
    method, headers: { 'content-type': 'application/json' },
    body: method === 'PUT' ? JSON.stringify({ orgId: 'tenant', key: DMA_KEY, value }) : undefined,
  }))
}

describe('double materiality assessment storage', () => {
  beforeEach(async () => {
    await truncateAll()
    await rows("INSERT INTO users(id,email,org_id,role) VALUES('owner','owner@example.com','tenant','assessor'),('other','other@example.com','other','assessor')")
  })
  it('saves and reloads an assessment, keeps tenants apart, and lets a read-only reviewer view but not edit', async () => {
    const dma: DmaAssessment = { ...emptyAssessment(), esrsVersion: ESRS_VERSION, stakeholders: 'Staff survey', approvedBy: 'Board, 12 September 2026', matters: [
      { id: 'E1', topic: 'E1', name: 'Climate change', source: 'esrs', financial: { kind: 'risk', trigger: 'Flooding', magnitude: 5, likelihood: 4 } },
    ] }
    assert.equal((await call('owner@example.com', 'PUT', dma)).status, 200)
    const [stored] = await rows('SELECT value FROM legacy_workspace_state WHERE key = $1', [DMA_KEY])
    assert.ok(stored.value.startsWith('enc:') && !stored.value.includes('Flooding'), 'stored encrypted')
    const back = (await (await call('owner@example.com', 'GET')).json()).value as DmaAssessment
    assert.deepEqual(back, dma)
    assert.deepEqual(dmaResult(back).standards, ['ESRS 2', 'E1'])

    assert.equal((await call('other@example.com', 'GET')).status, 403, 'another tenant cannot read it')
    await rows("INSERT INTO access_grants(id,org_id,grantee,level,status) VALUES('grant','tenant','other@example.com','read','active')")
    assert.equal((await call('other@example.com', 'GET')).status, 200, 'a read-only reviewer can view')
    assert.equal((await call('other@example.com', 'PUT', emptyAssessment())).status, 403, 'and cannot edit')
    assert.deepEqual((await (await call('owner@example.com', 'GET')).json()).value, dma, 'the assessment is unchanged')
  })
})
