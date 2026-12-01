import assert from 'node:assert/strict'
import { readLocal } from './safeStorage.ts'

assert.equal(readLocal('lang', () => ({ getItem: () => 'fr' })), 'fr')
assert.equal(readLocal('lang', () => ({ getItem: () => null })), null)
// Firefox with storage blocked: the read itself throws.
assert.equal(readLocal('lang', () => ({ getItem: () => { throw new Error('NS_ERROR_ABORT') } })), null)
// Some browsers throw on touching `localStorage` at all.
assert.equal(readLocal('lang', () => { throw new DOMException('The operation is insecure.', 'SecurityError') }), null)
// No `localStorage` global (server render).
assert.equal(readLocal('lang'), null)
console.log('safeStorage.test.ts: all assertions passed')
