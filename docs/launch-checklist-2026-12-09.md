# Checklist for 9 December 2026

One page: what to merge, in what order, what to check, and how to switch each feature on.
Everything new is **off by default**; merging does not switch anything on.

## Before the day

- [x] **Data Protection Officer approves the privacy wording** (`/privacy`: "Public benchmarks", "Telegram", "The
      drafting assistant"; `/subprocessors`: Anthropic and Telegram rows). Ask the DPO to confirm three points:
      (1) Netlify AI gateway / Anthropic terms on retention and on not training on what we send;
      (2) that no validation notice text sent to Telegram contains scores; (3) the lawful bases chosen.
      Also ask the DPO to approve the paragraph added by #254, "The audit log when an institution is deleted":
      entries are kept with people shown as "removed person", email addresses removed and before/after values
      dropped. There is **no retention period yet**; ask the DPO and counsel to set one.
      Recorded 4 December: the owner confirmed the DPO's approval of the privacy wording. The retention period for
      the audit log is still to be set.
      If the date slips, change `PRIVACY_EFFECTIVE_DATE` in `src/pages/PrivacyPage.tsx`.
- [x] Name a second Copilot curator (approval needs two people). They work at `/curation`; Admin stays Super Admin only.
      Named on 4 December and `COPILOT_CURATORS` set in Netlify for all contexts. It takes effect on the next deploy.
      The curator needs a CRAFT account under that email.
- [x] `COPILOT_ENABLED=true` set in Netlify on 4 December at the owner's instruction, ahead of the order under
      "Switching each feature on". It takes effect once #246 is deployed. Until two curators have approved templates,
      every request is routed to an expert and nothing is drafted. **Still to do before organisations rely on it:**
      load and approve the starter templates, and run levels 1 and 2 of `evals/copilot/README.md`.
- [x] Confirm `FIELD_ENCRYPTION_KEY` is set in Netlify (or set `DRAFT_KEY_SECRET`). #243 encrypts unsent answers
      with it; without one, production cannot issue the key and unsent answers are not kept on the device.
      Checked 4 December: `FIELD_ENCRYPTION_KEY` and `FIELD_ENCRYPTION_KEY_VERSION` exist in the production
      context (names only were read, not values).
- [ ] Create the Telegram bot with @BotFather and keep the token (`docs/telegram.md`, step 1).

## Merge order

Merge one at a time, bottom of the stack first. After each merge, retarget the next pull request to `main`, wait for
**Validate** to go green and for the Netlify deploy to finish, then do the check in the right-hand column.

| # | Pull request | Check after the Netlify deploy |
| - | --- | --- |
| 1 | #243 Copilot assessment-archive follow-ups | Open a capacity assessment, type an answer, reload: the answer is still there. |
| 2 | #244 Public benchmarks | `/benchmarks` opens (empty is correct). Deploy log shows the `benchmarks` migration applied. |
| 3 | #245 Dignity & Agency audit | Dashboard and assessment pages read normally; no layout change. |
| 4 | #246 Gap-to-Action Copilot | Admin → Copilot opens. No "Draft a starting point" link appears to organisations yet. |
| 5 | #247 Telegram channel | Settings shows **no** Telegram card yet (the token is not set). |
| 6 | #248 Hausa, Yoruba, Igbo, Amharic | The language menu lists the four new languages; pick one and a page translates. |
| 7 | #249 Launch readiness | `/privacy` shows the 9 December date and the three new sections. Admin → System Configuration shows the "Telegram and benchmarks" card; Admin → Copilot shows the status line. |
| 8 | #252 Pre-launch gaps | Sign in as an organisation and as the Super Admin; the dashboard, assessment and Admin pages open with no error screen. |
| 9 | #253 Post-launch gaps | Admin → Audit log lists entries and exports. Admin → Analytics opens; an amber notice appears only if some organisations have an unrecognised type. |
| 10 | #254 Validation decisions | Deploy log shows six migrations applied (`20261202140000` to `20261202190000`). Dashboard radar shows "Index method 2026-12". `/privacy` has the audit log paragraph. As a validator, Engagements opens. |
| 11 | #251 Dependency advisories (based on `main`, independent of the stack) | Update the branch first so Validate runs against the merged stack. Sign in and save an assessment. |
| 12 | Dependabot #241 and #242 together | See "Dependabot" below. Sign in, open an assessment and save: the database still answers. |

#250 is the Dependabot pre-test and is **never merged**: close it after step 12.

**Dependency check (added 4 December).** A high-severity advisory against `dompurify` (below 3.5.0, arriving through
`posthog-js`) was published on 4 December and turns `dependency-security` red on any branch whose lockfile still has
3.4.x. The fix (lockfile only, 3.5.1) is on #251 and #254. The pull requests between them (#243 to #253) were green
before the advisory and will go red if their checks run again. After #251 or #254 is in `main`, press **Update
branch** on the next pull request to bring the fix in; or merge #251 first (it is based on `main`) so every later
pull request picks it up when retargeted.

**What changes for people on the day #254 is deployed**
- Every composite index value moves for every organisation (ten domains now count that fed no index before).
  The dashboard says so; earlier values are not comparable.
- The next morning's daily job emails each accredited validator the December rule change. From then they must
  read it and answer four questions on the Engagements page before starting or finalising an independent
  validation. Validators who registered on or after 2 December are not asked.
- Deleting an institution keeps its audit entries, with its people's identities removed.

After every deploy, also: sign in, open the dashboard, and look at Sentry for new errors for ten minutes.
If a deploy breaks something: Netlify → Deploys → the previous deploy → **Publish deploy**. Migrations only add
tables and columns, so the previous deploy keeps working.

## Dependabot

Pre-tested on 1 December with all three merged onto the whole stack: install, typecheck, unit tests and build.
The database and browser suites need CI: confirm **Validate** is green on the pre-test pull request before step 8.

- #240 (minor and patch group): Dependabot closed it on 3 December and replaced it with #255 (19 updates).
  #255 was **not** in the pre-test and its `dependency-security` check is failing: do not merge it for the release.
  Look at it after 9 December.
- #241 drizzle-kit rc.6 and #242 drizzle-orm rc.6: safe **only after step 7 is merged**. rc.6 wraps database errors,
  which fails the old `db/neonCompat.test.ts`; step 7 carries the fix, and the Neon workaround itself still works
  under rc.6. Ask Dependabot to rebase (`@dependabot rebase`) after step 10, then merge the two together.
  The pre-test covered the stack up to #249 only: wait for **Validate** to be green on the rebased pull requests,
  because #252 to #254 add database code the pre-test never ran against rc.6.

## Environment variables (Netlify → Site configuration → Environment variables)

| Variable | Value | Needed for |
| --- | --- | --- |
| `COPILOT_CURATORS` | Comma-separated emails of the curators (besides the super admin) | Copilot |
| `COPILOT_ENABLED` | `true`, set **last** (see below) | Copilot |
| `TELEGRAM_BOT_TOKEN` | Token from @BotFather (mark as secret) | Telegram |
| `TELEGRAM_BOT_USERNAME` | The bot's username, without `@` | Telegram |
| `TELEGRAM_WEBHOOK_SECRET` | Long random string: letters, digits, `_` and `-` only | Telegram |

`ANTHROPIC_API_KEY` and `ANTHROPIC_BASE_URL` are supplied by Netlify's AI gateway; do not set them by hand.
Checked 4 December (names only): `COPILOT_CURATORS` and `COPILOT_ENABLED` are set; the three `TELEGRAM_*` variables are not (the bot is not created yet).
`RESEND_API_KEY` and `INVITE_FROM_EMAIL` are set, so reminder and rule-change emails will send from that address.
A changed variable takes effect only after a new deploy (Deploys → Trigger deploy).

## Switching each feature on

**Public benchmarks** (no approval gate beyond the privacy wording)
1. Organisations opt in from their own Capacity Assessment page.
2. Admin → System Configuration → **Refresh benchmarks now** (or wait for the nightly run).
3. Nothing shows for a group until five organisations are in it.

**Telegram** (only after the DPO has approved)
1. Set the three `TELEGRAM_*` variables and redeploy.
2. Admin → System Configuration → **Connect Telegram**. Expect "Telegram is connected".
3. Settings → Telegram → link your own chat; send `/status` to the bot and get a reply.

**Copilot** (only after the DPO has approved)
1. Set `COPILOT_CURATORS` and redeploy. Admin → Copilot status line shows at least 2 curators.
2. One curator presses **Load starter templates (drafts)**. The second curator opens `/curation`, reads each one
   and presses **Approve**. To change a template or add the capacity domain ids it covers, press **Edit**: the editor
   becomes its author, so the *other* curator then approves it.
3. Run the pre-deployment tests in `evals/copilot/README.md` (levels 1 and 2) on the approved library.
4. Set `COPILOT_ENABLED=true` and redeploy. The status line shows "Switched on".
5. As a test organisation, score a domain 2 or lower and press **Draft a starting point**.

**To switch off quickly:** Copilot: Admin → Features → Gap-to-Action Copilot → off for everyone (immediate), then unset
`COPILOT_ENABLED`. Telegram: unset `TELEGRAM_BOT_TOKEN` and redeploy.
