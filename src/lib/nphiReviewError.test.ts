import assert from 'node:assert/strict'
import { nphiLoadError } from './nphiReviewError.ts'

// Missing assessment (#232): never the server's bare "Not found"; say what happened and where to go.
const missing = nphiLoadError(404, 'Not found')
assert.notEqual(missing, 'Not found')
assert.match(missing, /no NPHI, JEE or SPAR assessment at this link/)
assert.match(missing, /dashboard/)
assert.match(nphiLoadError(403, 'Forbidden'), /Only the institute/)
assert.equal(nphiLoadError(500, 'Database is busy'), 'Database is busy')
assert.equal(nphiLoadError(500), 'This assessment could not be loaded.')
console.log('nphiReviewError.test.ts: all assertions passed')
