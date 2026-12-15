# CRAFT live test pack

Two things to send your testers: the invitation, and the sheet they use to confirm the emails CRAFT sends them.
Fill in every `[square bracket]` before sending.

---

## 1. Tester invitation

**Subject:** Help test CRAFT before launch: your part takes about [2 to 3] hours

Hello [name],

Thank you for agreeing to test CRAFT. You are **[Tester 1: the organisation being checked / Tester 2: the validator / Tester 3: the funder, Senior Validator and Review Panel]**.

**What you need**

- The checklist: https://claude.ai/artifact/UdiZ9TQzpd76wqFREcUHB9 (open it and pick your tab).
- The site under test: https://craftframework.becomechange.institute
- One email address of your own that supports "+" aliases (Gmail and Outlook do).

**Before you start**

1. Register each role with your own address plus an alias, for example `ada+org@gmail.com`. Each alias is a separate CRAFT account, and every email still lands in your one inbox.
2. Choose your own passwords. Do not send them to anyone, including me.
3. Start every organisation, firm and profile name with `QA –` so the test data can be found and removed afterwards.
4. This is the live site, and it sends real emails. Upload only harmless test files. Never use real documents or personal data.

**How to record results**

- Mark each check Pass, Fail or Blocked in your tab.
- For every Fail, add a bug with the steps to repeat it. A screenshot helps: email it to craftframework@becomechange.institute with the bug's title as the subject.
- [Choose one and delete the other.]
  - You have a Claude account: sign in to claude.ai first, and your marks are shared with the rest of us as you go.
  - You do not have a Claude account: your marks are saved on your device only. When you finish, press "Copy my report" and paste it into an email to craftframework@becomechange.institute.
- Fill in the email confirmation sheet below as each email arrives.

**Timetable**

Some checks wait for another tester, so please keep to these dates.

| Phase | What happens | By |
|---|---|---|
| 1. Accounts | Everyone registers and finishes onboarding | [date] |
| 2. Profiles and firms | Directory profiles, the validator firm, the funder firm | [date] |
| 3. Training | Validators train; the Super Admin marks the work | [date] |
| 4. A validation | The organisation requests it; the validator reviews and finalises | [date] |
| 5. After the validation | Sharing with the funder, follow-ups, ratings | [date] |
| 6. Re-review and Review Panel | Second checks, disputes, an appeal | [date] |
| 7. Any time | Public pages, phone, keyboard-only and privacy checks | [date] |

**Stop and tell me at once if** you can see another organisation's data, or anything else that looks serious. Email craftframework@becomechange.institute and do not carry on with that check.

Thank you,
[your name]

---

## 2. Email confirmation sheet

One row per email. Fill it in when the email arrives, or at the end of the phase if it never does.
Check the spam folder before marking "Not received".

**Tester:** [name]  **Tab:** [Tester 1 / 2 / 3 / Super Admin]  **Inbox used:** [address]

| # | Email to expect | What triggers it | Alias it should reach | Received (time) | Inbox or spam | Sender shown | Subject shown | Link in it works | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Sign-up confirmation | Registering an account | each alias | | | | | | |
| 2 | Welcome | Finishing onboarding | each alias | | | | | | |
| 3 | Password reset | "Forgot your password?" on the sign-in page | one alias | | | | | | |
| 4 | Invitation to join | Another tester invites you | the invited alias | | | | | | |
| 5 | "CRAFT: your invitation was accepted" | Someone accepts your invitation | the inviter | | | | | | |
| 6 | Validation notices | Requesting, reviewing and finalising a validation | organisation and validator | | | | | | |
| 7 | "CRAFT: ... is waiting for your review" | A colleague submits something you can approve (see below) | the approver, never the submitter | | | | | | |
| 8 | "CRAFT Copilot: ... to approve" | The Super Admin presses "Email the other curators" | the second curator | | | | | | |
| 9 | Support ticket reply | Sending a message to support and getting an answer | the alias that asked | | | | | | |
| 10 | "CRAFT report: ..." with a PDF attached | An admin emails a report from a workspace | a member of that organisation | | | | | | |
| 11 | "Re: your CRAFT support issue #..." | Support replies to a workspace support issue | the alias that raised it | | | | | | |

**Row 7 has five triggers.** Record one row for each that your tab reaches:

| Trigger | Who should get it | Who must not |
|---|---|---|
| A workspace governance assessment is submitted for review | Workspace owners and admins | The submitter and the creator |
| Evidence is uploaded to a workspace | Workspace owners and admins | The uploader |
| A desk review document is provided or marked not available | The organisation's admins and its assessor | The provider |
| A validator marks an indicator "not applicable" | The engagement's other Leads | The validator who marked it |
| A training case or capstone is submitted | Programme team, Lead Validators, Super Admin | The learner |

Two things to test on purpose for row 7:

- **The submitter gets nothing.** Mark it a Fail if the person who submitted receives the email.
- **Once a week.** Do the same thing twice on the same day (for example upload two evidence files). The approver should get one email, not two.

**Changed on 14 December 2026:** report emails from a workspace (with the PDF attached), scheduled report emails and replies to workspace support issues were moved to the same email provider as everything else. They have not been sent for real yet, so check them with extra care: that the email arrives, and that the PDF opens.

### For the Super Admin, after each phase

1. Open Admin on CRAFT and look at the email log: each email type shows sent, failed and not-configured counts. Any "failed" or "not configured" is a finding.
2. Open the Resend dashboard and look up each tester's address: this is the only place that shows whether a message was delivered, bounced or marked as spam.
3. Compare both with the testers' sheets. An email that Resend shows as delivered but a tester did not see is a spam-folder or alias problem, not a CRAFT bug.
