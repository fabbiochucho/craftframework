# Checklist for 9 December 2026

One page: what to merge, in what order, what to check, and how to switch each feature on.
Everything new is **off by default**; merging does not switch anything on.

## Before the day

- [ ] **Data Protection Officer approves the privacy wording** (`/privacy`: "Public benchmarks", "Telegram", "The
      drafting assistant"; `/subprocessors`: Anthropic and Telegram rows). Ask the DPO to confirm three points:
      (1) Netlify AI gateway / Anthropic terms on retention and on not training on what we send;
      (2) that no validation notice text sent to Telegram contains scores; (3) the lawful bases chosen.
      If the date slips, change `PRIVACY_EFFECTIVE_DATE` in `src/pages/PrivacyPage.tsx`.
- [ ] Name a second Copilot curator (approval needs two people). They work at `/curation`; Admin stays Super Admin only.
- [ ] Confirm `FIELD_ENCRYPTION_KEY` is set in Netlify (or set `DRAFT_KEY_SECRET`). #243 encrypts unsent answers
      with it; without one, production cannot issue the key and unsent answers are not kept on the device.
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
| 7 | Launch readiness (this branch) | `/privacy` shows the 9 December date and the three new sections. Admin → System Configuration shows the "Telegram and benchmarks" card; Admin → Copilot shows the status line. |
| 8 | Dependabot #240, then #241 and #242 together | See "Dependabot" below. Sign in, open an assessment and save: the database still answers. |

After every deploy, also: sign in, open the dashboard, and look at Sentry for new errors for ten minutes.
If a deploy breaks something: Netlify → Deploys → the previous deploy → **Publish deploy**. Migrations only add
tables and columns, so the previous deploy keeps working.

## Dependabot

Pre-tested on 1 December with all three merged onto the whole stack: install, typecheck, unit tests and build.
The database and browser suites need CI: confirm **Validate** is green on the pre-test pull request before step 8.

- #240 (minor and patch group): safe.
- #241 drizzle-kit rc.6 and #242 drizzle-orm rc.6: safe **only after step 7 is merged**. rc.6 wraps database errors,
  which fails the old `db/neonCompat.test.ts`; step 7 carries the fix, and the Neon workaround itself still works
  under rc.6. Ask Dependabot to rebase (`@dependabot rebase`) after step 7, then merge the two together.

## Environment variables (Netlify → Site configuration → Environment variables)

| Variable | Value | Needed for |
| --- | --- | --- |
| `COPILOT_CURATORS` | Comma-separated emails of the curators (besides the super admin) | Copilot |
| `COPILOT_ENABLED` | `true`, set **last** (see below) | Copilot |
| `TELEGRAM_BOT_TOKEN` | Token from @BotFather (mark as secret) | Telegram |
| `TELEGRAM_BOT_USERNAME` | The bot's username, without `@` | Telegram |
| `TELEGRAM_WEBHOOK_SECRET` | Long random string: letters, digits, `_` and `-` only | Telegram |

`ANTHROPIC_API_KEY` and `ANTHROPIC_BASE_URL` are supplied by Netlify's AI gateway; do not set them by hand.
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
