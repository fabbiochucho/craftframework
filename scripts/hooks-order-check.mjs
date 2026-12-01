// Fails when a React hook is called after an early `return` in the same function. That makes React see a different
// number of hooks from one render to the next and the screen is replaced by "Something went wrong" (React error #310):
// it is how Sent invitations crashed the Admin → Portfolios tab (#196).
// Usage: node scripts/hooks-order-check.mjs     Self-check: node scripts/hooks-order-check.mjs --self-test
// ponytail: only this one rule (a hook after a statement that can return). Hooks inside loops or plain `if` blocks are
// not checked; switch to eslint-plugin-react-hooks if those start to appear.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

const isFunction = (n) => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n)

/** Does `node` contain something matching `test`, not counting nested functions (they have their own hooks and returns)? */
function has(node, test) {
  if (test(node)) return true
  return !!ts.forEachChild(node, (child) => (isFunction(child) ? undefined : has(child, test) || undefined))
}
const isHookCall = (n) => {
  if (!ts.isCallExpression(n)) return false
  const name = ts.isIdentifier(n.expression) ? n.expression.text : ts.isPropertyAccessExpression(n.expression) ? n.expression.name.text : ''
  return /^use[A-Z]/.test(name)
}

/** Hooks called after an early return, as "file:line name" strings. */
export function problems(file, source) {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const out = []
  const visit = (node) => {
    if (isFunction(node) && node.body && ts.isBlock(node.body)) {
      let returned = false
      for (const statement of node.body.statements) {
        if (returned && !ts.isFunctionDeclaration(statement)) {
          const report = (n) => {
            if (isHookCall(n)) out.push(`${file}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1} ${n.expression.getText()} is called after an early return`)
            ts.forEachChild(n, (child) => { if (!isFunction(child)) report(child) })
          }
          report(statement)
        }
        if (!ts.isFunctionDeclaration(statement) && has(statement, ts.isReturnStatement)) returned = true
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return out
}

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    return e.isDirectory() ? files(p) : /\.tsx?$/.test(e.name) && !/\.(test|gen)\.tsx?$/.test(e.name) ? [p] : []
  })
}

if (process.argv.includes('--self-test')) {
  // The #196 bug as it was written.
  const bad = `function SentInvitations() {
    const [rows, setRows] = useState(null)
    useEffect(() => {}, [])
    if (!rows || !rows.length) return null
    const [fixing, setFixing] = useState(null)
    return <div>{fixing}</div>
  }`
  assert.deepEqual(problems('bad.tsx', bad), ['bad.tsx:5 useState is called after an early return'])
  assert.deepEqual(problems('good.tsx', bad.replace(/\n\s+const \[fixing[^\n]+/, '').replace('useEffect', 'const [fixing, setFixing] = useState(null)\n    useEffect')), [])
  // A return inside a callback is not an early return of the component; a nested component has its own hooks.
  assert.deepEqual(problems('ok.tsx', `function A() { const load = () => { if (!x) return }; useEffect(load, []); if (!y) return null; function B() { useState(1); return null } return <B /> }`), [])
  assert.equal(problems('m.tsx', `const A = () => { if (a) { return null } const v = React.useMemo(() => 1, []); return v }`).length, 1)
  console.log('hooks-order-check: self-test passed')
} else {
  const found = files('src').flatMap((f) => problems(f.replaceAll('\\', '/'), readFileSync(f, 'utf8')))
  if (found.length) { console.error(`Hooks called after an early return (React error #310):\n- ${found.join('\n- ')}`); process.exit(1) }
  console.log('hooks-order-check: no hook is called after an early return')
}
