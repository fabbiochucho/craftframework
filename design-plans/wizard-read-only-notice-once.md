# The Assessment Wizard states "read-only" once, not twice

Written against: 538b206081de57f6860f64ec1250f2d10aa37493 (main, 10 December 2026)

## Evidence chain

- Surface: route `/assessment`, rendered by `src/pages/AssessmentPage.tsx`, when a reviewer or administrator is viewing a client organisation's workspace (the "Viewing" selector in the sidebar is set to another organisation).
- Problem: the sentence "Client workspace. Read-only." appears twice at the top of the page, one directly under the other, separated only by the "My timestamped assessment revisions" link. Seen on the live site on 10 December 2026.
- Design evidence:
  - `src/pages/AssessmentPage.tsx:102`: the code comment above the status line says "One line for the answers and the organisation's own settings (scope, mandate, profile)."
  - `src/pages/AssessmentPage.tsx:103`: `<LegacySaveStatus status={[evidenceStatus, statementStatus, ...]} />`
  - `src/lib/legacy-state.tsx:144`: `LegacySaveStatus` prints `Client workspace. Read-only.` when the combined status is `'read-only'`.
  - `src/pages/AssessmentPage.tsx:105-111`: a second `<p role="status">` prints either the independent assessor's message or, for everyone else, the same `Client workspace. Read-only.`
- Owner: `src/pages/AssessmentPage.tsx` for the second paragraph. `src/lib/legacy-state.tsx` owns the first and is not changed.
- Scope and affected surfaces: one condition in `src/pages/AssessmentPage.tsx`.
- Uncertainty: the second paragraph is shown when any of the scope, mandate or profile settings is read-only. The first line is read-only only when the answer stores (`evidenceStatus`, `statementStatus`) are. This plan assumes that, outside the independent assessor's view, those two always agree. See the stop condition.

## Design decision

Show the second paragraph only to the independent assessor, whose message is different and useful ("You are assessing X. Its own answers and settings cannot be changed here; your independent scores and notes are saved as you enter them."). For every other read-only viewer, the first line already says "Client workspace. Read-only." and the second is a repeat.

## Reuse

- `LegacySaveStatus` in `src/lib/legacy-state.tsx` stays the single owner of the save and read-only status line.
- Exemplar: the same page's own comment, "One line".

No new primitive is required.

## Changes

1. `src/pages/AssessmentPage.tsx`, the block that starts `{[lensSaveStatus, mandateSaveStatus, profileSaveStatus].includes('read-only') && (` (lines 105 to 111 at the commit above)
   - Change: render the paragraph only when `isIndependent` is true as well, and make its content the independent assessor's sentence alone. The `: 'Client workspace. Read-only.'` branch is removed.
   - Preserve: the independent assessor's sentence word for word, `role="status"`, and the classes. Leave the `LegacySaveStatus` line and the archive link above it untouched.
   - Verify: viewing a client workspace as a reviewer shows "Client workspace. Read-only." exactly once. Viewing as that organisation's independent assessor still shows the "You are assessing..." sentence.

## Scope

- Inherit: `/assessment` for reviewers, administrators and funders viewing a client workspace.
- Verify: `/assessment` in your own workspace (no read-only line at all); the independent assessor's view; the demo session (shows "Illustrative demo. Changes are not saved.").
- Exclude: `src/lib/legacy-state.tsx`; the blue "Viewing X, a client workspace" banner in `src/components/AppLayout.tsx`; the other pages that use `LegacySaveStatus`; any change to what a read-only viewer can do.

## Validation

- Product: as an administrator, choose a client organisation in the sidebar "Viewing" selector and open the Assessment Wizard. The read-only notice appears once.
- Interface: `/assessment` in four states: own workspace, client workspace as reviewer, client workspace as its independent assessor, demo session. Phone width and desktop width.
- System: no new status component and no second read-only string. A search of `src` for `Client workspace. Read-only.` returns only `src/lib/legacy-state.tsx`.
- Repository: `npm run typecheck` → passes. `npm test` → passes. `grep -rn "Client workspace. Read-only" src` → one match, in `src/lib/legacy-state.tsx`.

## Stop conditions

- Stop if there is a state where a non-independent viewer has the scope, mandate or profile settings read-only while `evidenceStatus` and `statementStatus` are not (for example a team member who may answer but may not change settings). In that state the removed line was the only notice; report it instead of applying the change, because the right message there is a product decision.
- Stop if an end-to-end test asserts on the second line.

## Design documentation

- After acceptance and validation: none.
