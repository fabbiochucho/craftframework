# The capacity plan has one name everywhere a user meets it

Written against: 538b206081de57f6860f64ec1250f2d10aa37493 (main, 10 December 2026)

## Evidence chain

- Surface: route `/cip`, rendered by `src/pages/CIPPage.tsx` inside `src/components/AppLayout.tsx`.
- Problem: one plan carries three names on a single path. The sidebar link reads "Capacity Plan". The page it opens is labelled "Capacity Development Plan" above the title, titled "Strengthening Plan" (or "N-Month Strengthening Plan" once it has actions), and its empty state says "The Capacity Development Plan is built from...". The Reports page and the CSV export call the same thing "Capacity Plan".
- Design evidence:
  - `src/components/AppLayout.tsx:65`: `{ to: '/cip', label: 'Capacity Plan', icon: TrendingUp }`
  - `src/pages/CIPPage.tsx:58`: label `Capacity Development Plan`
  - `src/pages/CIPPage.tsx:61`: title `` `${t.planMonths}-Month Strengthening Plan` `` or `'Strengthening Plan'`
  - `src/pages/CIPPage.tsx:78`: empty-state sentence `The Capacity Development Plan is built from the gaps in your assessment.`
  - `src/pages/ReportsPage.tsx:197`: card heading `Capacity Plan (CSV)`
  - `src/pages/ReportsPage.tsx:44`: CSV header `` `CRAFT ${t.planMonths}-Month Capacity Plan` ``
  - Owner's wording, 10 December 2026: the plan is to be described as a "targeted, time-bound capacity plan".
- Owner: `src/pages/CIPPage.tsx`.
- Scope and affected surfaces: three strings in `src/pages/CIPPage.tsx`. No other file renders "Strengthening Plan" or "Capacity Development Plan" to users (checked with a search of `src`, `tests` and `public`).
- Uncertainty: `AGENTS.md` describes `CIPPage.tsx` as the "Capacity Development Plan table". That file is developer guidance, not user-facing text, and three of the four user-facing places plus the owner's own wording say "Capacity Plan". If the owner prefers a different name, the same three strings change to that name instead and the sidebar, Reports and CSV follow.

## Design decision

Call it "Capacity Plan" on the plan page: the small label above the title, the title itself, and the empty-state sentence. The name a person clicks in the sidebar is then the name of the page they land on and of the file they export.

Keep the plan length in the title when the plan has actions, because the length is the user's own setting and the CSV header already prints it the same way.

## Reuse

- The existing strings in `src/components/AppLayout.tsx:65` and `src/pages/ReportsPage.tsx:44` and `:197` are the wording to match. No new component, token or style.
- Exemplar: `src/pages/ReportsPage.tsx:44` for the "N-Month Capacity Plan" form.

No new primitive is required.

## Changes

1. `src/pages/CIPPage.tsx`, the label above the title (line 58 at the commit above)
   - Change: the text `Capacity Development Plan` becomes `Capacity Plan`.
   - Preserve: the `TrendingUp` icon, the element and all classes.
   - Verify: the label above the title on `/cip` reads "Capacity Plan".

2. `src/pages/CIPPage.tsx`, the `<h1>` (line 61)
   - Change: `` `${t.planMonths}-Month Strengthening Plan` `` becomes `` `${t.planMonths}-Month Capacity Plan` ``, and `'Strengthening Plan'` becomes `'Capacity Plan'`.
   - Preserve: the condition on `plan.length`, the heading level and all classes.
   - Verify: with no actions the title is "Capacity Plan"; with actions it is, for example, "24-Month Capacity Plan", identical to the first cell of the exported CSV.

3. `src/pages/CIPPage.tsx`, the empty-state paragraph (line 78)
   - Change: `The Capacity Development Plan is built from the gaps in your assessment.` becomes `The Capacity Plan is built from the gaps in your assessment.`
   - Preserve: the rest of the paragraph and the link to the Assessment Wizard.
   - Verify: the empty state reads "The Capacity Plan is built from...".

With changes 1 and 2 both applied, the label and the title say the same words on an empty plan. If that reads as a repeat when you look at the page, remove the small label (the `<p>` holding the icon and text) and keep the title; do not rename either to something else.

## Scope

- Inherit: `/cip` for every role that can open it, including the read-only client view.
- Verify: `src/pages/ReportsPage.tsx` and the sidebar already say "Capacity Plan" and need no change. `src/components/ValidationCipCard.tsx` and `src/pages/ValidationsPage.tsx` use "Improvement plan" for the validator's follow-up plan, which is a different thing.
- Exclude: the comment at `src/lib/data.ts:1150`; the "Capacity Improvement Plan" wording in launch copy and emails under `public/` and `src/lib/launch.ts`; the Capacity Assessment's own "Improvement plan" tab; any change to how the plan is built or exported.

## Validation

- Product: from the dashboard, click "Capacity Plan" in the sidebar. The page that opens is titled with the same words. Export the CSV from Reports; its first cell uses the same name.
- Interface: `/cip` with an empty plan and with at least one action; at phone width and desktop width; in a read-only client workspace.
- System: no new strings elsewhere, no new component. A search of `src` for `Strengthening Plan` and `Capacity Development Plan` returns only the comment in `src/lib/data.ts`.
- Repository: `npm run typecheck` → passes. `npm test` → passes. `grep -rn "Strengthening Plan" src tests` → no matches.

## Stop conditions

- Stop if a test or translation key is found to depend on the text "Strengthening Plan" or "Capacity Development Plan".
- Stop if the owner names a different preferred term; apply that term to the same three strings and to the sidebar, Reports heading and CSV header instead.

## Design documentation

- After acceptance and validation: in `AGENTS.md`, change the `CIPPage.tsx` line from "Capacity Development Plan table" to "Capacity Plan table", and add under Conventions: "The plan built from assessment gaps is called the Capacity Plan in the interface."
